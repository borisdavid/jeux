/* C’est du Pipeau ! — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.Pip;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pipeau.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('pipeau.' + k, JSON.stringify(v)); } catch (e) {} }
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
    if (!soft(old)) render();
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
    const fresh = !ga || ga.i !== gb.i || ga.n !== gb.n || (ga.phase !== 'answer' && gb.phase === 'answer');
    if (gb.phase === 'answer' && fresh) vib(120);
    if (ga && ga.phase !== gb.phase && ['debate', 'vote', 'reveal'].includes(gb.phase)) vib(gb.phase === 'reveal' ? [60, 40, 60] : 50);
    if (ga && gb.phase === 'answer' && ga.q.q !== gb.q.q && !fresh) toast('Nouvelle question !');
  }

  // carte cachée et curseurs remis à zéro à chaque nouvelle manche ou question
  function resetInput() {
    const g = S && S.game;
    const k = g ? [g.n, g.i, g.liars.join(','), g.q.q].join('|') : '';
    if (k === ui.rk) return;
    ui.rk = k; ui.show = false; ui.edit = false;
    if (g) { const mid = Math.round((g.q.min + g.q.max) / 2 / g.q.step) * g.q.step; ui.v = mid; ui.t = mid; ui.tSet = false; }
  }

  // pendant la saisie, une réponse d'un autre joueur ne doit pas effacer ce qu'on tape : on ne met à jour que le compteur
  function soft(old) {
    const ga = old && old.game, g = S && S.game;
    if (!ga || !g || g.phase !== 'answer' || ga.phase !== 'answer' || ga.q.q !== g.q.q || ga.i !== g.i || ga.n !== g.n || ui.sheet) return false;
    if (!document.querySelector('[data-form]') || (g.ans[myId] != null) !== (ga.ans[myId] != null)) return false;
    const el = document.querySelector('[data-prog]'); if (el) el.innerHTML = progress(g);
    return true;
  }

  /* ---------- Chrono : mise à jour légère + avancement de la partie ---------- */
  let stageKey = '', tickKey = '', tickAt = 0;
  function stage() {
    const g = S && S.game; if (!g) return '';
    return [g.n, g.i, g.phase, g.q.q].join('|');
  }
  setInterval(() => {
    if (!S || !S.game) return;
    const g = S.game, t = now();
    const k = stage(); if (k !== stageKey) { stageKey = k; render(); return; }
    updTimers(t);
    // l'hôte fait avancer la partie à l'heure ; les autres (et la TV) prennent le relais s'il ne répond plus
    if (C.due(S, isHost() ? t : t - 1500)) {
      const tk = k + '|' + g.debEnd + '|' + g.voteEnd;
      if (tk !== tickKey || t - tickAt > 2500) { tickKey = tk; tickAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    }
  }, 250);
  function updTimers(t) {
    document.querySelectorAll('[data-until]').forEach(el => {
      const until = +el.dataset.until, span = +el.dataset.span, left = Math.max(0, until - t);
      if (el.tagName === 'I') { el.style.width = (100 * left / span) + '%'; el.parentNode.classList.toggle('low', left < 20000); }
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
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>C’est du<br>Pipeau !</h1><p>Une question perso, des réponses chiffrées.<br>Tout le monde dit la vérité… sauf un.</p></div>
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
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs autour d’une table · ${n} questions · écran TV facultatif</p></div>`;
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
    return `<ul class="list">${C.ranking(S).map((p, i) => `<li>${opts.rank ? `<span class="mut" style="width:20px;text-align:right">${i + 1}</span>` : ''}${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${opts.stats ? `<br><span class="mut small">Pipeau ${p.lied || 0} fois (${p.escaped || 0} impuni${(p.escaped || 0) > 1 ? 's' : ''}) · ${plural(p.flair || 0, 'Pipeau')} démasqué${(p.flair || 0) > 1 ? 's' : ''}</span>` : ''}</span>
      ${opts.gain && g && g.res && g.res.pts[p.id] ? `<span class="small" style="color:var(--ok);font-weight:700">+${g.res.pts[p.id]}</span>` : ''}
      ${opts.score !== false ? `<span class="pts">${p.score}</span>` : ''}
      ${opts.kick ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }

  function settingsBlock() {
    const st = Object.assign({}, C.DEF, S.settings);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    return `<div class="panel"><div class="kicker">Réglages</div>
      <label>Questions</label><div class="chips">${Object.keys(C.LVL).map(k => chip('lvl', k, st.lvl, C.LVL[k])).join('')}</div>
      <label>Temps de débat</label><div class="chips">${C.DEBS.map(n => chip('deb', n, st.deb, (n / 60) + ' min')).join('')}</div>
      <label>Nombre de manches</label><div class="chips">${C.NS.map(n => chip('n', n, st.n, n ? n : 'Une par joueur')).join('')}</div>
      <label>Nombre de Pipeaux par manche</label><div class="chips">${chip('liars', 1, st.liars, '1')}${chip('liars', 2, st.liars, '2 (dès ' + C.LIARS2 + ' joueurs)')}</div></div>`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0;
    return `<div class="panel" style="text-align:center"><div class="kicker">Le salon</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Joueurs (${n})</h2>${scoreList({ score: ended, kick: true })}
      ${settingsBlock()}
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Lancer une nouvelle partie' : 'Lancer la partie') : 'Il faut au moins ' + C.MINP + ' joueurs'}</button>
      <p class="mut small" style="text-align:center">Asseyez-vous ensemble : chacun justifie sa réponse à voix haute, le téléphone sert à répondre et à voter.</p>`;
  }

  const timer = (until, span) => `<div class="bar"><i data-until="${until}" data-span="${span}" style="width:${Math.max(0, 100 * (until - now()) / span)}%"></i></div>`;
  const clock = until => `<div class="clock" data-until="${until}" data-fmt="mm">${mmss(until - now())}</div>`;
  const header = g => `<div class="kicker">Manche ${g.i + 1}/${g.total}${g.liars.length > 1 ? ' · 2 Pipeaux' : ''}</div>`;
  const qcard = g => `<div class="qcard"><div class="q">${esc(g.q.q)}</div><div class="scale">Réponse entre ${esc(C.fmt(g.q, g.q.min))} et ${esc(C.fmt(g.q, g.q.max))}, ou plus</div></div>`;
  const F = v => esc(C.fmt(S.game.q, v));

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    let h = header(g);
    if (g.phase === 'answer') return h + answerView(g);
    if (g.phase === 'debate') return h + debateView(g);
    if (g.phase === 'vote') return h + voteView(g);
    return h + revealView(g);
  }

  const progress = g => { const n = S.players.length, k = Object.keys(g.ans).length; return `${k}/${n} ont répondu<div class="who">${S.players.map(p => `<span title="${esc(p.name)}" style="opacity:${g.ans[p.id] != null ? 1 : .3}">${av(p.id, p.name)}</span>`).join('')}</div>`; };

  // un curseur + champ chiffré + boutons −/+ ; « Plus de … » au bout du curseur
  function slider(id, v, label, cls) {
    const q = S.game.q, o = C.over(q);
    return `<div class="inp ${cls || ''}" data-form><div class="lbl">${label}</div>
      <div class="big" id="${id}-big">${F(v)}</div>
      <div class="stepper"><button data-a="step" data-f="${id}" data-d="-1" aria-label="Moins">−</button>
        <input id="${id}-num" type="number" inputmode="numeric" min="${q.min}" max="${q.max}" value="${v === o ? '' : v}" placeholder="+${C.num(q.max)}" data-f="${id}" aria-label="${label}">
        <button data-a="step" data-f="${id}" data-d="1" aria-label="Plus">+</button></div>
      <input id="${id}-rng" type="range" min="${q.min}" max="${o}" step="${q.step}" value="${v}" data-f="${id}" aria-label="${label}">
      <div class="ends"><span>${F(q.min)}</span><span>Plus de ${esc(C.num(q.max))}</span></div></div>`;
  }
  const timid = () => S.game.liars.includes(myId) && Math.abs(ui.v - ui.t) < C.TIMID * (S.game.q.max - S.game.q.min);

  function answerView(g) {
    const liar = C.isLiar(g, myId), mine = g.ans[myId];
    let h = qcard(g);
    if (mine != null && !ui.edit) {
      h += `<div class="banner pop"><div class="mut small">Ta réponse${liar ? ' bidon' : ''}</div><div class="bigname">${F(mine)}</div>${liar ? `<p class="small" style="margin:6px 0 0">Ta vraie réponse (secrète) : ${F(g.truth[myId])}</p>` : ''}</div>
        <button class="btn-line" data-a="edit">Modifier ma réponse</button>`;
    } else if (!ui.show) {
      h += `<button class="card" data-a="flip"><b>Touche pour voir ton rôle</b><span class="mut small">Cache bien ton écran : un joueur va jouer du pipeau</span></button>`;
    } else if (liar) {
      h += `<button class="card liar" data-a="flip"><span class="role">Tu joues du pipeau !</span><span class="small">Donne en secret ta vraie réponse, puis invente-en une autre, bien loin de la vérité. Il faudra la défendre avec aplomb.${g.liars.length > 1 ? ' Un autre Pipeau joue aussi cette manche.' : ''}</span><span class="small" style="opacity:.75">Touche pour cacher</span></button>
        ${slider('t', ui.t, 'Ta vraie réponse (secrète)')}
        ${slider('v', ui.v, 'Ta réponse bidon (affichée à tous)', 'liar')}
        <div class="warn" id="warn">${timid() ? 'Trop proche de la vérité : un pipeau timide ne rapporte rien !' : ''}</div>
        <button class="btn-main btn-huge" data-a="send" style="margin-top:8px">Envoyer</button>`;
    } else {
      h += `<button class="card honest" data-a="flip"><span class="role">Tu es sincère</span><span class="small">Réponds la vérité. Ensuite, explique ta réponse à voix haute et repère celui qui raconte du pipeau.</span><span class="small" style="opacity:.75">Touche pour cacher</span></button>
        ${slider('v', ui.v, 'Ta réponse (sincère)')}
        <button class="btn-main btn-huge" data-a="send" style="margin-top:14px">Envoyer</button>`;
    }
    h += `<p class="mut small" style="text-align:center;margin-top:14px" data-prog>${progress(g)}</p>`;
    if (isHost() && Object.keys(g.ans).length < S.players.length) h += `<button class="btn-line" data-a="boardask">Afficher les réponses sans attendre</button>`;
    return h;
  }

  function boardList(g, opts) {
    opts = opts || {};
    const q = g.q, o = C.over(q), pos = v => 100 * (Math.min(v, o) - q.min) / (o - q.min);
    return `<ul class="board">${C.board(S).map(x => {
      const lie = opts.reveal && g.liars.includes(x.id), t = lie ? g.truth[x.id] : null;
      return `<li class="${x.id === myId ? 'me' : ''} ${lie ? 'liar' : ''}">${av(x.id, C.nameOf(S, x.id))}<span class="nm">${nm(x.id)}${lie ? ' <span class="tag hot">Pipeau</span>' : ''}</span><span class="val">${F(x.v)}${lie ? `<br><span class="small" style="font-family:'DM Sans';color:var(--ok)">vrai : ${F(t)}</span>` : ''}</span>
        <span class="track">${lie ? `<s style="left:${pos(t)}%"></s>` : ''}<i style="left:${pos(x.v)}%;background:${color(x.id)}"></i></span></li>`;
    }).join('')}</ul>`;
  }

  function debateView(g) {
    const liar = C.isLiar(g, myId);
    let h = qcard(g) + `<div class="panel"><div class="kicker">Les réponses</div>${boardList(g)}</div>
      <h2>Chacun s’explique !</h2><p class="mut" style="margin-top:0">À tour de rôle, justifiez votre réponse avec une anecdote. Posez des questions, cherchez la fausse note. ${liar ? '<b style="color:var(--ink)">Toi, défends ton pipeau avec aplomb.</b>' : ''}</p>
      ${clock(g.debEnd)}${timer(g.debEnd, g.deb * 1000)}`;
    if (isHost()) h += `<button class="btn-main" data-a="tovote">Passer au vote</button>`;
    return h;
  }

  function voteView(g) {
    const mine = g.votes[myId], n = S.players.length, k = Object.keys(g.votes).length;
    let h = `<h2 style="margin-top:6px">Qui joue du pipeau ?</h2>${clock(g.voteEnd)}${timer(g.voteEnd, C.VOTE_MS)}`;
    const cands = C.board(S).filter(x => x.id !== myId);
    h += `<div class="stack">${cands.map(x => `<button class="vote ${mine === x.id ? 'on' : ''}" data-a="vote" data-id="${x.id}">${av(x.id, C.nameOf(S, x.id))}<span class="grow">${nm(x.id)}</span><span class="v">${F(x.v)}</span>${mine === x.id ? ' ✓' : ''}</button>`).join('')}</div>`;
    h += `<p class="mut small" style="text-align:center;margin-top:12px">${mine ? 'Vote enregistré, tu peux encore changer d’avis. ' : ''}${k}/${n} ont voté${g.liars.length > 1 ? ' · 2 Pipeaux cette manche : désigne celui dont tu es le plus sûr' : ''}</p>`;
    h += `<div class="qcard" style="margin-top:16px"><div class="q" style="font-size:17px">${esc(g.q.q)}</div></div>`;
    return h;
  }

  function liarLine(g, id) {
    const L = g.res.liars[id];
    if (!L.answered) return `${nm(id)} n’a pas répondu.`;
    const bits = [];
    if (L.timid) bits.push('<b>Trop timide !</b> Sa réponse était trop proche de la vérité : 0 point.');
    else {
      bits.push(L.fooled ? `A berné ${plural(L.fooled, 'joueur')} : +${L.fooled * C.P.fooled}.` : 'N’a berné personne.');
      if (L.extreme) bits.push(`Réponse la plus ${L.v === C.board(S)[0].v ? 'basse' : 'haute'} : +${C.P.extreme}.`);
    }
    return bits.join(' ');
  }

  function revealView(g) {
    const R = g.res, mine = R.pts[myId] || 0, liar = C.isLiar(g, myId);
    let h = '';
    if (g.void) h = `<div class="banner pop"><div class="mut small">Manche annulée</div><div class="bigname">${g.liars.map(nm).join(' et ')}</div><p style="margin:8px 0 0">${g.liars.length > 1 ? 'étaient les Pipeaux' : 'était le Pipeau'} mais n’a pas répondu. Personne ne marque.</p></div>`;
    else for (const id of g.liars) {
      const L = R.liars[id];
      h += `<div class="banner ${L.caught ? 'ok' : 'ko'} pop"><div class="mut small">${L.caught ? 'Démasqué !' : 'Le Pipeau s’en sort !'}</div><div class="bigname">${nm(id)}</div>
        <p style="margin:8px 0 0">a répondu <b>${F(L.v)}</b> alors que la vérité est <b>${F(L.t)}</b>.</p><p class="small" style="margin:6px 0 0">${liarLine(g, id)}</p></div>`;
    }
    h += `<p style="text-align:center;margin:0 0 12px">${liar ? 'Tu jouais du pipeau · ' : ''}${mine ? `<b style="color:var(--ok)">+${mine} pour toi</b>` : '<span class="mut">0 point pour toi</span>'}</p>`;
    if (!g.void) {
      h += `<div class="panel"><div class="kicker">Les réponses</div>${boardList(g, { reveal: true })}</div>`;
      const ids = C.board(S).map(x => x.id).sort((a, b) => (R.count[b] || 0) - (R.count[a] || 0));
      h += `<div class="panel"><div class="kicker">Les votes</div><ul class="list">${ids.map(id => {
        const by = Object.keys(g.votes).filter(v => g.votes[v] === id);
        return `<li>${av(id, C.nameOf(S, id))}<span class="grow">${nm(id)}${g.liars.includes(id) ? ' <span class="tag hot">Pipeau</span>' : ''}${by.length ? `<br><span class="mut small">${by.map(nm).join(', ')}</span>` : ''}</span><b>${by.length}</b></li>`;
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
      <p>On joue assis ensemble, de ${C.MINP} à ${C.MAXP}. Un joueur crée la partie, les autres la rejoignent avec le code ou le QR code. Une télé (menu ⋯ › Écran TV) peut afficher les réponses sur une grande règle.</p>
      <p><b>1. La question.</b> Chaque manche pose une question perso à réponse chiffrée : « Combien de fois as-tu déménagé ? », « Sur 10, à quel point es-tu jaloux·se ? »… On peut aussi répondre « Plus de… » au bout de l’échelle.</p>
      <p><b>2. Les rôles.</b> En secret, un joueur est tiré au sort pour jouer du <b>pipeau</b> (chacun son tour, à peu près). Tous les autres sont <b>sincères</b> et répondent la vérité. Le Pipeau donne d’abord sa vraie réponse (secrète), puis une réponse bidon, celle que tout le monde verra.</p>
      <p><b>3. Le débat.</b> Les réponses s’affichent sur l’échelle. Chacun justifie la sienne à voix haute, avec une anecdote ; les autres questionnent.</p>
      <p><b>4. Le vote.</b> Chacun désigne en secret sur son téléphone qui joue du pipeau (le Pipeau vote aussi, pour brouiller les pistes).</p>
      <p><b>Les points.</b> Chaque sincère qui désigne le Pipeau : <b>+${C.P.flair}</b>, et <b>+${C.P.solo}</b> de plus s’il est le seul à l’avoir trouvé. Le Pipeau gagne <b>+${C.P.fooled}</b> par joueur berné (qui a voté pour quelqu’un d’autre), et <b>+${C.P.extreme}</b> si sa réponse est la plus basse ou la plus haute de toutes.</p>
      <p><b>Pipeau timide.</b> Si la réponse bidon est trop proche de la vraie (moins d’un quart de l’échelle d’écart), le Pipeau ne marque rien. Il faut oser !</p>
      <p>Option : 2 Pipeaux par manche à partir de ${C.LIARS2} joueurs (ils ne se connaissent pas).</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase === 'answer' ? '<button class="btn-soft" data-a="skipask">Changer de question</button><button class="btn-soft" data-a="boardask">Afficher les réponses sans attendre</button>' : ''}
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
    try { if (navigator.share) { await navigator.share({ title: 'C’est du Pipeau !', text: 'Rejoins la partie ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Curseurs de réponse (sans tout redessiner) ---------- */
  function setVal(f, v, from) {
    const q = S.game.q, o = C.over(q);
    v = Math.round(+v);
    if (!isFinite(v)) return;
    v = v > q.max ? (from === 'num' ? q.max : o) : Math.max(q.min, v);
    if (from === 'rng' && v !== o) v = Math.min(q.max, v);
    ui[f] = v; if (f === 't') ui.tSet = true;
    const big = document.getElementById(f + '-big'); if (big) big.textContent = C.fmt(q, v);
    const rng = document.getElementById(f + '-rng'); if (rng && from !== 'rng') rng.value = v;
    const num = document.getElementById(f + '-num'); if (num && from !== 'num') num.value = v === o ? '' : v;
    const w = document.getElementById('warn'); if (w) w.textContent = timid() ? 'Trop proche de la vérité : un pipeau timide ne rapporte rien !' : '';
  }
  $app.addEventListener('input', e => {
    const f = e.target.dataset.f; if (!f || !S || !S.game) return;
    if (e.target.type === 'range') setVal(f, e.target.value, 'rng');
    else if (e.target.value !== '') setVal(f, e.target.value, 'num');
  });

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
    else if (e.target.dataset.f) { e.preventDefault(); e.target.blur(); }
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
      case 'lvl': case 'deb': case 'n': case 'liars': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      // réponses
      case 'flip': ui.show = !ui.show; render(); break;
      case 'step': { const f = el.dataset.f, q = S.game.q, d = +el.dataset.d, cur = ui[f]; setVal(f, cur === C.over(q) ? (d < 0 ? q.max : cur) : cur + d, 'btn'); break; }
      case 'send': {
        const g = S.game, liar = C.isLiar(g, myId);
        if (liar && !ui.tSet) return toast('Indique d’abord ta vraie réponse (le curseur du haut).');
        const v = ui.v, t = ui.t;
        vib(20); ui.show = false; ui.edit = false;
        commit((s, n) => { C.answer(s, myId, v, liar ? t : null, n); });
        break;
      }
      case 'edit': ui.edit = true; ui.show = true; ui.v = S.game.ans[myId]; if (C.isLiar(S.game, myId)) { ui.t = S.game.truth[myId]; ui.tSet = true; } commit(s => C.unanswer(s, myId)); break;
      case 'skipask': confirmThen('Changer de question ?', 'Une autre question est tirée ; ceux qui ont déjà répondu devront recommencer.', () => commit(s => C.skipQuestion(s)), 'Changer'); break;
      case 'boardask': confirmThen('Afficher les réponses ?', 'Ceux qui n’ont pas encore répondu ne seront pas sur l’échelle (ils pourront quand même voter).', () => commit((s, n) => { if (!s.game || s.game.phase !== 'answer') return false; C.showBoard(s, n); }), 'Afficher'); break;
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
  window.__pipeau = { get state() { return S; }, myId, ui };
}
