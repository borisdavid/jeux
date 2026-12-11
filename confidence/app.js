/* Dans la Confidence — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.Conf;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('confidence.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('confidence.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, rk: '', show: false };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#f2b84b', '#7fd3ff', '#ff8a7a', '#9be39b', '#c9a6ff', '#ffb3c7', '#e8e08a', '#8fe3ee', '#ffc58a', '#b8c4ff'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const ROLE = { oracle: 'Oracle', complice: 'Complice', enqueteur: 'Enquêteur' };

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3000);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (S) { toast('La partie a été fermée.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast('Partie introuvable : vérifie le code.'); leave(); return;
    }
    if (pendingCreate) {
      if (s.hostId !== myId) { const c = pendingCreate; pendingCreate = null; createRoom(c.players[0].name); return; }
      pendingCreate = null;
    }
    const old = S; S = s;
    effects(old, S);
    if (pendingName && !C.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => C.join(st, myId, n)).then(ok => { if (!ok) render(); });
      return;
    }
    pendingName = null;
    render();
  }

  // fn(copie, heure serveur) modifie la copie ; renvoyer false annule sans message
  function commit(fn) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = clone(cur);
      if (fn(next, now()) === false) throw SILENT;
      next.v = cur.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (r.error && !r.error.silent) toast(r.error.user ? r.error.message : 'Erreur : ' + (r.error.message || r.error)); return false; }
      render(); return true;
    });
  }

  function newCode() { return Array.from({ length: 4 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); }
  function createRoom(name) { const c = newCode(); enterRoom(c, null, C.newRoom(c, myId, name, Date.now())); }
  function enterRoom(c, asName, create) {
    if (room) room.close();
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false;
    store.set('room', c);
    if (location.hash !== '#' + c) history.replaceState(null, '', location.pathname + location.search + '#' + c);
    room = Sync.open(c, {
      onState, onConn: on => { connected = on; render(); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    render(); keepAwake();
  }
  function leave() {
    if (room) { room.close(); room = null; }
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && code) { keepAwake(); if (room) room.reconnect(); } });

  function effects(a, b) {
    const ga = a && a.game, gb = b && b.game;
    if (!gb) return;
    const newRound = !ga || ga.i !== gb.i || ga.n !== gb.n || (gb.restarted && ga.oracle !== gb.oracle) || (ga.phase !== 'roles' && gb.phase === 'roles');
    if (gb.phase === 'roles' && newRound) vib(120);
    if (ga && ga.phase !== gb.phase && ['debate', 'vote', 'reveal'].includes(gb.phase)) vib(gb.phase === 'reveal' ? [60, 40, 60] : 50);
    if (ga && gb.phase === 'roles' && ga.word !== gb.word && C.role(gb, myId) === 'complice') { ui.show = false; toast('L’Oracle a changé de mot : regarde ta carte.'); vib(80); }
  }

  // carte cachée à chaque nouvelle manche
  function resetInput() {
    const g = S && S.game;
    const k = g ? [g.n, g.i, g.oracle, g.complice].join('|') : '';
    if (k === ui.rk) return;
    ui.rk = k; ui.show = false;
    if (ui.sheet && ui.sheet.k === 'found') ui.sheet = null;
  }

  /* ---------- Chrono : mise à jour légère + avancement de la partie ---------- */
  let stageKey = '', tickKey = '', tickAt = 0;
  function stage() {
    const g = S && S.game; if (!g) return '';
    return [g.n, g.i, g.phase, g.phase === 'ask' && now() < g.t0 ? 'pre' : 'go', g.word, g.oracle].join('|');
  }
  setInterval(() => {
    if (!S || !S.game) return;
    const g = S.game, t = now();
    const k = stage(); if (k !== stageKey) { stageKey = k; render(); return; }
    updTimers(t);
    // l'hôte fait avancer la partie à l'heure ; les autres (et la TV) prennent le relais s'il ne répond plus
    if (C.due(S, isHost() ? t : t - 1500)) {
      const tk = k + '|' + g.end + '|' + g.debEnd + '|' + g.voteEnd;
      if (tk !== tickKey || t - tickAt > 2500) { tickKey = tk; tickAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    }
  }, 250);
  function updTimers(t) {
    document.querySelectorAll('[data-until]').forEach(el => {
      const until = +el.dataset.until, span = +el.dataset.span, left = Math.max(0, until - t);
      if (el.tagName === 'I') { el.style.width = (100 * left / span) + '%'; el.parentNode.classList.toggle('low', left < 30000); }
      else el.textContent = el.dataset.fmt === 'mm' ? mmss(left) : Math.ceil(left / 1000);
    });
  }

  /* ---------- Écrans ---------- */
  function render() {
    stageKey = stage();
    resetInput();
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game ? gameView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
  }

  function topbar() {
    const me = S && C.player(S, myId);
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${S && S.game && me ? `<span class="pts">${me.score} pts</span>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    const n = C.pool('mix').length;
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><div class="stamp">Confidentiel</div><h1>Dans la<br>Confidence</h1><p>Un mot secret, des questions en oui ou non,<br>et quelqu’un qui en sait plus qu’il ne le dit.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la partie</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la partie</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle partie</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur partie (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle partie</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une partie</button></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs autour d’une table · ${n} mots secrets · écran TV facultatif</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la partie</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function scoreList(opts) {
    opts = opts || {};
    const g = S.game;
    return `<ul class="list">${C.ranking(S).map((p, i) => `<li>${opts.rank ? `<span class="mut" style="width:20px;text-align:right">${i + 1}</span>` : ''}${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${opts.stats ? `<br><span class="mut small">${plural(p.found || 0, 'mot')} trouvé${(p.found || 0) > 1 ? 's' : ''} · Complice : ${p.escaped || 0} fois impuni, ${p.caught || 0} fois démasqué</span>` : ''}</span>
      ${opts.gain && g && g.res && g.res.pts[p.id] ? `<span class="small" style="color:var(--ok);font-weight:700">+${g.res.pts[p.id]}</span>` : ''}
      ${opts.score !== false ? `<span class="pts">${p.score}</span>` : ''}
      ${opts.kick ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }

  function settingsBlock() {
    const st = Object.assign({}, C.DEF, S.settings);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    return `<div class="panel"><div class="kicker">Réglages</div>
      <label>Mots</label><div class="chips">${Object.keys(C.LVL).map(k => chip('lvl', k, st.lvl, C.LVL[k])).join('')}</div>
      <label>Temps pour trouver le mot</label><div class="chips">${C.DURS.map(n => chip('dur', n, st.dur, (n / 60) + ' min')).join('')}</div>
      <label>Nombre de manches</label><div class="chips">${C.NS.map(n => chip('n', n, st.n, n ? n : 'Chacun Oracle une fois')).join('')}</div></div>`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0;
    return `<div class="panel" style="text-align:center"><div class="kicker">Le salon</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.14em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Joueurs (${n})</h2>${scoreList({ score: ended, kick: true })}
      ${settingsBlock()}
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Lancer une nouvelle partie' : 'Lancer la partie') : 'Il faut au moins ' + C.MINP + ' joueurs'}</button>
      <p class="mut small" style="text-align:center">Asseyez-vous ensemble : les questions se posent à voix haute, le téléphone sert à recevoir son rôle, chronométrer et voter.</p>`;
  }

  const timer = (until, span) => `<div class="bar"><i data-until="${until}" data-span="${span}" style="width:${Math.max(0, 100 * (until - now()) / span)}%"></i></div>`;
  const clock = until => `<div class="clock" data-until="${until}" data-fmt="mm">${mmss(until - now())}</div>`;
  const header = g => `<div class="kicker">Manche ${g.i + 1}/${g.total} · Oracle : ${nm(g.oracle)}</div>`;

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    let h = header(g);
    if (g.phase === 'roles') return h + rolesView(g);
    if (g.phase === 'ask') return h + askView(g);
    if (g.phase === 'debate') return h + debateView(g);
    if (g.phase === 'vote') return h + voteView(g);
    return h + revealView(g);
  }

  // la carte de rôle, cachée par défaut (les voisins voient l'écran)
  function card(g) {
    const r = C.role(g, myId);
    if (!ui.show) return `<button class="card back" data-a="flip"><span class="stamp">Confidentiel</span><b>Touche pour voir ta carte</b><span class="mut small">Cache bien ton écran</span></button>`;
    let body;
    if (r === 'oracle') body = `<span class="role">Tu es l’Oracle</span><span class="mut small">Le mot à faire deviner</span><span class="word">${esc(g.word)}</span><span class="small">Tout le monde sait que tu es l’Oracle. Réponds seulement par « oui », « non » ou « je ne sais pas ».</span>`;
    else if (r === 'complice') body = `<span class="role ko">Tu es le Complice</span><span class="mut small">Toi aussi, tu connais le mot</span><span class="word">${esc(g.word)}</span><span class="small">Oriente les questions pour qu’on le trouve à temps… sans te faire repérer.</span>`;
    else body = `<span class="role">Tu es Enquêteur</span><span class="word" style="font-size:26px">Mot inconnu</span><span class="small">Pose des questions à ${nm(g.oracle)} pour trouver le mot. Méfie-toi : un Complice le connaît déjà.</span>`;
    return `<button class="card ${r}" data-a="flip">${body}<span class="mut small" style="margin-top:6px">Touche pour cacher</span></button>`;
  }

  function rolesView(g) {
    const r = C.role(g, myId), n = S.players.length, k = Object.keys(g.ready).length, me = g.ready[myId];
    let h = `<h2 style="margin-top:6px">Les rôles sont distribués</h2>${card(g)}`;
    if (r === 'oracle' && ui.show) h += `<button class="btn-line" data-a="reroll" ${g.rerolls >= C.REROLLS ? 'disabled' : ''} style="margin-top:10px">Autre mot (${C.REROLLS - g.rerolls} restant${C.REROLLS - g.rerolls > 1 ? 's' : ''})</button>`;
    h += me ? `<p class="mut" style="text-align:center;margin-top:16px">Prêt ! On attend les autres…</p>`
      : `<button class="btn-main" data-a="ready" style="margin-top:14px">J’ai vu ma carte</button>`;
    h += `<p class="mut small" style="text-align:center">${k}/${n} prêts · le chrono démarre quand tout le monde est prêt</p>`;
    h += `<div class="who">${S.players.map(p => `<span title="${esc(p.name)}" style="opacity:${g.ready[p.id] ? 1 : .3}">${av(p.id, p.name)}</span>`).join('')}</div>`;
    if ((isHost() || r === 'oracle') && k < n) h += `<button class="btn-line" data-a="goask" style="margin-top:14px">Lancer le chrono sans attendre</button>`;
    return h;
  }

  function askView(g) {
    const t = now(), r = C.role(g, myId);
    if (t < g.t0) return `<div class="count" data-until="${g.t0}" data-span="1">${Math.ceil((g.t0 - t) / 1000)}</div><p class="mut" style="text-align:center">${r === 'oracle' ? 'Prépare-toi à répondre…' : 'Préparez vos questions pour ' + nm(g.oracle) + '…'}</p>`;
    let h = clock(g.end) + timer(g.end, g.dur * 1000);
    if (r === 'oracle') {
      h += `<div class="banner"><div class="big" style="font-size:24px">Réponds à voix haute</div><p class="mut" style="margin:6px 0 0">« Oui », « Non » ou « Je ne sais pas ». Dès que quelqu’un dit le mot exact, touche le bouton.</p></div>
        <button class="btn-main btn-huge" data-a="foundask">Le mot est trouvé !</button>`;
    } else {
      h += `<div class="banner"><div class="big" style="font-size:24px">Posez vos questions à ${nm(g.oracle)}</div><p class="mut" style="margin:6px 0 0">Seulement des questions fermées : on répond par oui ou par non. Proposez des mots à voix haute.</p></div>`;
    }
    return h + `<div style="margin-top:14px">${card(g)}</div>`;
  }

  function debateView(g) {
    const r = C.role(g, myId);
    let h = `<div class="banner ok pop"><div class="mut small">Le mot était</div><div class="big">${esc(g.word)}</div><p style="margin:6px 0 0">trouvé par <b>${nm(g.foundBy)}</b> en ${mmss(g.foundAt - g.t0)}</p></div>
      <h2>Qui est le Complice ?</h2><p class="mut" style="margin-top:0">Débattez ! Qui posait des questions un peu trop justes ? Qui a trouvé trop vite ? ${r === 'complice' ? '<b style="color:var(--ink)">Toi, fais-toi discret.</b>' : ''}</p>
      ${clock(g.debEnd)}${timer(g.debEnd, g.deb * 1000)}<p class="mut small" style="text-align:center">Vote ensuite, en secret sur les téléphones</p>`;
    if (isHost()) h += `<button class="btn-main" data-a="tovote">Passer au vote</button>`;
    return h;
  }

  function voteView(g) {
    const mine = g.votes[myId], n = S.players.length, k = Object.keys(g.votes).length;
    let h = `<h2 style="margin-top:6px">Qui est le Complice ?</h2>${clock(g.voteEnd)}${timer(g.voteEnd, C.VOTE_MS)}`;
    const cands = S.players.filter(p => p.id !== g.oracle && p.id !== myId);
    h += `<div class="stack">${cands.map(p => `<button class="vote ${mine === p.id ? 'on' : ''}" data-a="vote" data-id="${p.id}">${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === g.foundBy ? ' <span class="tag">a trouvé le mot</span>' : ''}</span>${mine === p.id ? '✓' : ''}</button>`).join('')}</div>`;
    h += `<p class="mut small" style="text-align:center;margin-top:12px">${mine ? 'Vote enregistré, tu peux encore changer d’avis. ' : ''}${k}/${n} ont voté · en cas d’égalité, le Complice s’en sort</p>`;
    return h;
  }

  function revealView(g) {
    const R = g.res, cp = nm(g.complice), mine = R.pts[myId] || 0, r = C.role(g, myId);
    let h;
    if (!R.found) h = `<div class="banner ko pop"><div class="mut small">Temps écoulé ! Le mot était</div><div class="big">${esc(g.word)}</div><p style="margin:8px 0 0">Personne ne marque : même le Complice a échoué. Le Complice était <b>${cp}</b>.</p></div>`;
    else if (R.caught) h = `<div class="banner ok pop"><div class="mut small">Démasqué !</div><div class="big">${cp}</div><p style="margin:8px 0 0">était le Complice. Le mot : <b>${esc(g.word)}</b>.</p></div>`;
    else h = `<div class="banner ko pop"><div class="mut small">Le Complice s’en sort !</div><div class="big">${cp}</div><p style="margin:8px 0 0">${R.tie ? 'Égalité au vote : personne n’est accusé.' : R.accused ? nm(R.accused) + ' a été accusé à tort.' : 'Personne n’a voté.'} Le mot : <b>${esc(g.word)}</b>.</p></div>`;
    h += `<p style="text-align:center;margin:0 0 12px">${r === 'complice' ? 'Tu étais le Complice · ' : ''}${mine ? `<b style="color:var(--ok)">+${mine} pour toi</b>` : '<span class="mut">0 point pour toi</span>'}</p>`;
    if (R.found) {
      const ids = S.players.map(p => p.id).filter(id => id !== g.oracle).sort((a, b) => (R.count[b] || 0) - (R.count[a] || 0));
      h += `<div class="panel"><div class="kicker">Les votes</div><ul class="list">${ids.map(id => {
        const by = Object.keys(g.votes).filter(v => g.votes[v] === id);
        return `<li>${av(id, C.nameOf(S, id))}<span class="grow">${nm(id)}${id === g.complice ? ' <span class="tag hot">Complice</span>' : ''}${by.length ? `<br><span class="mut small">${by.map(nm).join(', ')}</span>` : ''}</span><b>${by.length}</b></li>`;
      }).join('')}</ul></div>`;
    }
    h += isHost() ? `<button class="btn-main" data-a="next" style="margin-top:14px">${g.i + 1 >= g.total ? 'Voir le classement final' : 'Manche suivante'}</button>`
      : `<p class="mut small" style="text-align:center;margin-top:14px">${nm(S.hostId)} lance la manche suivante.</p>`;
    h += `<h2>Classement</h2>${scoreList({ rank: true, gain: true })}`;
    return h;
  }

  function endView() {
    const ps = C.ranking(S), me = ps.findIndex(p => p.id === myId);
    const pod = [1, 0, 2].map(i => ps[i] ? `<div class="p${i + 1}"><div style="font-size:26px">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(ps[i].name)}</b><span class="small">${ps[i].score} pts</span></div>` : '<div style="visibility:hidden"></div>').join('');
    return `<div class="kicker">Partie terminée</div><h1 class="pop" style="font-size:40px;margin:4px 0 6px">${me === 0 ? 'Tu as gagné !' : esc(ps[0].name) + ' gagne !'}</h1>
      ${me > 0 ? `<p class="mut" style="margin:0">Tu finis ${me + 1}e sur ${ps.length}.</p>` : ''}
      <div class="pod">${pod}</div>
      ${scoreList({ rank: true, stats: true })}
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Changer les réglages</button></div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>On joue assis ensemble, de ${C.MINP} à ${C.MAXP}. Un joueur crée la partie, les autres la rejoignent avec le code ou le QR code. Une télé (menu ⋯ › Écran TV) peut afficher le chrono et les résultats.</p>
      <p><b>Les rôles.</b> À chaque manche, un joueur différent est l’<b>Oracle</b> : tout le monde le sait. Il reçoit un mot secret. Un autre joueur, tiré au sort en secret, est le <b>Complice</b> : il connaît aussi le mot. Tous les autres sont <b>Enquêteurs</b>.</p>
      <p><b>1. Les questions.</b> Le chrono démarre. Tout le monde pose à voix haute des questions à l’Oracle, qui ne répond que « oui », « non » ou « je ne sais pas ». Le Complice pose des questions lui aussi, et oriente discrètement le groupe vers le mot. Dès que quelqu’un dit le mot exact, l’Oracle touche « Le mot est trouvé ! » et indique qui l’a trouvé.</p>
      <p>Si le temps s’écoule avant, tout le monde a perdu la manche, Complice compris : personne ne marque.</p>
      <p><b>2. Le débat.</b> Le mot trouvé, on discute pour démasquer le Complice. Le débat dure autant que la recherche (entre ${C.DEB_MIN} s et ${C.DEB_MAX / 60} min) : un mot trouvé vite laisse peu de temps pour enquêter.</p>
      <p><b>3. Le vote.</b> Chacun vote en secret sur son téléphone, Oracle compris (lui non plus ne sait pas qui est le Complice). Le joueur le plus désigné est accusé ; en cas d’égalité en tête, personne ne l’est.</p>
      <p><b>Les points.</b> Complice démasqué : <b>+${C.P.team}</b> pour l’Oracle et chaque Enquêteur. Complice impuni : <b>+${C.P.escape}</b> pour lui (+${C.P.escapeFinder} s’il a trouvé le mot lui-même). Dans tous les cas, <b>+${C.P.flair}</b> à chaque joueur qui a voté contre le Complice, et <b>+${C.P.finder}</b> à l’Enquêteur qui a trouvé le mot.</p>
      <p>Astuce de Complice : ne trouvez pas le mot vous-même trop vite… mais pas trop tard non plus !</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'found') return `<h2>Qui a trouvé le mot ?</h2><div class="stack">${S.players.filter(p => p.id !== g.oracle).map(p => `<button class="vote" data-a="found" data-id="${p.id}">${av(p.id, p.name)}<span class="grow">${esc(p.name)}</span></button>`).join('')}</div>
      <button class="btn-line" data-a="close" style="margin-top:12px">Annuler</button>`;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase === 'roles' ? '<button class="btn-soft" data-a="goask">Lancer le chrono sans attendre</button>' : ''}
      ${g && g.phase === 'ask' && g.oracle !== myId ? '<button class="btn-soft" data-a="foundask">Le mot est trouvé (si l’Oracle n’a pas touché le bouton)</button>' : ''}
      ${g && g.phase === 'ask' ? '<button class="btn-soft" data-a="timeupask">Abandonner : le mot n’est pas trouvé</button>' : ''}
      ${g && g.phase === 'debate' ? '<button class="btn-soft" data-a="tovote">Passer au vote</button>' : ''}
      ${g && g.phase === 'vote' ? '<button class="btn-soft" data-a="endvoteask">Clore le vote maintenant</button>' : ''}
      ${g && g.phase === 'reveal' ? '<button class="btn-soft" data-a="next">Manche suivante</button>' : ''}
      ${g && g.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour au salon)</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Dans la Confidence', text: 'Rejoins la partie ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
  });
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    if (el.classList.contains('sheet-bg') && e.target !== el) return;
    act(el.dataset.a, el);
  });

  function act(a, el) {
    const val = id => (document.getElementById(id) || {}).value || '';
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => C.join(s, myId, n)); break; }
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la partie ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit((s, n) => C.removePlayer(s, myId, n)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Ses points sont perdus.', () => commit((s, n) => C.removePlayer(s, id, n)), 'Retirer'); break; }
      case 'lvl': case 'dur': case 'n': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      // rôles
      case 'flip': ui.show = !ui.show; render(); break;
      case 'reroll': commit(s => C.reroll(s, myId)); break;
      case 'ready': ui.show = false; commit((s, n) => C.setReady(s, myId, n)); break;
      case 'goask': ui.sheet = null; commit((s, n) => { if (!s.game || s.game.phase !== 'roles') return false; C.go(s, n); }); break;
      // questions
      case 'foundask': ui.sheet = { k: 'found' }; render(); break;
      case 'found': { const id = el.dataset.id; ui.sheet = null; commit((s, n) => { if (!s.game || s.game.phase !== 'ask') return false; C.found(s, id, n); }); break; }
      case 'timeupask': confirmThen('Le mot n’est pas trouvé ?', 'La manche s’arrête : personne ne marque.', () => commit((s, n) => { if (!s.game || s.game.phase !== 'ask') return false; C.reveal(s, n); }), 'Arrêter la manche'); break;
      // débat et vote
      case 'tovote': ui.sheet = null; commit((s, n) => { if (!s.game || s.game.phase !== 'debate') return false; C.toVote(s, n); }); break;
      case 'vote': { const id = el.dataset.id; if (S.game.votes[myId] === id) commit(s => C.unvote(s, myId)); else { vib(20); commit((s, n) => C.vote(s, myId, id, n)); } break; }
      case 'endvoteask': confirmThen('Clore le vote ?', 'On dépouille avec les votes déjà envoyés.', () => commit((s, n) => { if (!s.game || s.game.phase !== 'vote') return false; C.reveal(s, n); }), 'Dépouiller'); break;
      // déroulé
      case 'next': ui.sheet = null; commit((s, n) => C.next(s, n)); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour au salon : les scores de cette partie sont perdus.', () => commit(s => { C.toLobby(s); s.players.forEach(p => { p.score = 0; }); }), 'Arrêter'); break;
    }
  }

  // démarrage : lien #CODE ou dernière partie
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__conf = { get state() { return S; }, myId, ui };
}
