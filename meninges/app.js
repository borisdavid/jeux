/* Méninges — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const M = window.Men;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('meninges.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('meninges.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null, D = null;
  let ui = { sheet: null, rk: '', sel: [], order: [], tiles: [], steps: [], a: null, op: null, busy: false };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#ff9f43', '#5ee6b0', '#ffd166', '#7fd3ff', '#c3a6ff', '#ffb3c7', '#c2ef7a', '#ffc58a', '#8fe3ee', '#e0c3a0'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? M.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');

  // dictionnaire (≈ 180 000 mots, ~400 Ko compressé)
  fetch('mots.txt').then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(t => { D = M.dico(t); M.setDico(D); render(); })
    .catch(() => toast('Impossible de charger le dictionnaire.'));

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
    if (pendingName && !M.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => M.join(st, myId, n)).then(ok => { if (!ok) render(); });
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
  function createRoom(name) { const c = newCode(); enterRoom(c, null, M.newRoom(c, myId, name, Date.now())); }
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
    if (ga && ga.phase === 'think' && gb.phase === 'reveal' && ga.i === gb.i) { const r = gb.res[myId]; vib(r && r.pts ? [60, 40, 60] : 40); }
    if (gb.phase === 'draw' && gb.drawer === myId && (!ga || ga.i !== gb.i || ga.n !== gb.n)) vib(120);
  }

  // remet à zéro la saisie à chaque nouvelle manche
  function resetInput() {
    const g = S && S.game;
    const k = g ? [g.n, g.i, g.phase === 'think' ? 'go' : ''].join('|') : '';
    if (k === ui.rk) return;
    ui.rk = k; ui.sel = []; ui.a = null; ui.op = null; ui.steps = [];
    if (g && g.phase === 'think') {
      if (g.kind === 'L') ui.order = [...g.letters].map((_, i) => i);
      else ui.tiles = g.plates.map((v, i) => ({ id: 'p' + i, v }));
    }
  }

  /* ---------- Chrono : mise à jour légère + avancement de la partie ---------- */
  let stageKey = '', tickKey = '', tickAt = 0;
  function stage() {
    const g = S && S.game; if (!g) return '';
    return [g.n, g.i, g.phase, g.phase === 'think' && now() < g.t0 ? 'pre' : 'go', g.letters, g.drawer].join('|');
  }
  setInterval(() => {
    if (!S || !S.game) return;
    const g = S.game, t = now();
    const k = stage(); if (k !== stageKey) { stageKey = k; render(); return; }
    document.querySelectorAll('[data-until]').forEach(el => {
      const until = +el.dataset.until, span = +el.dataset.span, left = Math.max(0, until - t);
      if (el.tagName === 'I') { el.style.width = (100 * left / span) + '%'; el.parentNode.classList.toggle('low', left < 10000); }
      else { el.textContent = Math.ceil(left / 1000); if (el.classList.contains('secs')) el.classList.toggle('low', left < 10000); }
    });
    // l'hôte fait avancer la partie à l'heure ; les autres (et la TV) prennent le relais s'il ne répond plus
    if (D && M.due(S, isHost() ? t : t - 1500)) {
      const tk = k + '|' + g.end + '|' + g.drawEnd;
      if (tk !== tickKey || t - tickAt > 2500) { tickKey = tk; tickAt = t; commit((s, n) => M.tick(s, D, n) ? undefined : false); }
    }
  }, 250);

  /* ---------- Écrans ---------- */
  function render() {
    stageKey = stage();
    resetInput();
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!M.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game ? gameView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
  }

  function topbar() {
    const me = S && M.player(S, myId);
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${S && S.game && me ? `<span class="pts">${me.score} pts</span>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  const tile = (c, cls, attrs) => `<span class="tile ${cls || ''}" ${attrs || ''}>${esc(c)}</span>`;

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><div class="logo">${[...'MÉNINGES'].map((c, i) => tile(c, i === 1 ? 'hot' : '')).join('')}</div><p>Des lettres pour le mot le plus long,<br>des plaques pour tomber pile sur le compte.</p></div>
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
      <p class="mut small" style="text-align:center;margin-top:22px">${D ? D.size.toLocaleString('fr-FR') + ' mots au dictionnaire' : 'Chargement du dictionnaire…'} · 1 à ${M.MAXP} joueurs · écran TV conseillé</p></div>`;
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
    return `<ul class="list">${M.ranking(S).map((p, i) => `<li>${opts.rank ? `<span class="mut" style="width:20px;text-align:right">${i + 1}</span>` : ''}${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${opts.stats ? `<br><span class="mut small">plus long mot : ${p.best || 0} lettres · ${plural(p.exact || 0, 'compte')} pile</span>` : ''}</span>
      ${opts.gain && g && g.res && g.res[p.id] && g.res[p.id].pts ? `<span class="small" style="color:var(--ok);font-weight:700">+${g.res[p.id].pts}</span>` : ''}
      ${opts.score !== false ? `<span class="pts">${p.score}</span>` : ''}
      ${opts.kick ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }

  function settingsBlock() {
    const st = Object.assign({}, M.DEF, S.settings);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    return `<div class="panel"><div class="kicker">Réglages</div>
      <label>Manches</label><div class="chips">${Object.keys(M.SEQ).map(k => chip('seq', k, st.seq, M.SEQ[k])).join('')}</div>
      <label>Nombre de manches</label><div class="chips">${[4, 6, 8, 10, 12].map(n => chip('n', n, st.n, n)).join('')}</div>
      <label>Temps de réflexion</label><div class="chips">${[30, 45, 60, 90].map(n => chip('dur', n, st.dur, n + ' s')).join('')}</div>
      ${st.seq !== 'C' ? `<label>Lettres par tirage</label><div class="chips">${[8, 9, 10].map(n => chip('nl', n, st.nl, n + ' lettres')).join('')}</div>` : ''}</div>`;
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
      <button class="btn-main" data-a="start" ${D ? '' : 'disabled'}>${D ? (ended ? 'Lancer une nouvelle partie' : 'Lancer la partie') : 'Chargement du dictionnaire…'}</button>
      <p class="mut small" style="text-align:center">Chacun son tour tire les lettres ou les plaques. Astuce : ouvre l’écran TV sur une télé ou un ordinateur.</p>`;
  }

  const timer = (until, span) => { const l = Math.max(0, until - now()); return `<div class="tline"><div class="bar ${l < 10000 ? 'low' : ''}"><i data-until="${until}" data-span="${span}" style="width:${100 * l / span}%"></i></div><b class="secs ${l < 10000 ? 'low' : ''}" data-until="${until}" data-span="1">${Math.ceil(l / 1000)}</b></div>`; };
  const header = g => `<div class="kicker">Manche ${g.i + 1}/${g.total} · ${g.kind === 'L' ? 'Lettres' : 'Calcul'}</div>`;

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    if (!D) return header(g) + `<p class="mut" style="text-align:center;margin-top:40px">Chargement du dictionnaire…</p>`;
    if (g.phase === 'draw') return header(g) + drawView(g);
    if (g.phase === 'think') return header(g) + (g.kind === 'L' ? lettersView(g) : numbersView(g));
    return header(g) + revealView(g);
  }

  function slots(g) {
    return `<div class="tiles" style="--n:${g.nl}">${Array.from({ length: g.nl }, (_, i) => g.letters[i] ? tile(g.letters[i], g.phase === 'draw' && i === g.letters.length - 1 ? 'pop' : '') : tile('', 'empty')).join('')}</div>`;
  }

  function drawView(g) {
    const mine = g.drawer === myId;
    if (g.kind === 'L') {
      let h = slots(g);
      if (!mine) return h + `<div class="banner"><div class="mut small">Au tirage</div><div class="big">${nm(g.drawer)}</div><p class="mut" style="margin:6px 0 0">choisit voyelle ou consonne…</p></div>`;
      const nv = M.vowels(g.letters);
      return h + `<div class="banner"><div class="big" style="font-size:30px">À toi de tirer !</div><p class="mut" style="margin:6px 0 0">${g.letters.length}/${g.nl} lettres · ${plural(nv, 'voyelle')} (au moins ${M.MINV[g.nl]})</p></div>
        <div class="row"><button class="btn-big" data-a="pickV" ${M.canPick(g, 'V') ? '' : 'disabled'}>Voyelle</button><button class="btn-big" data-a="pickC" ${M.canPick(g, 'C') ? '' : 'disabled'}>Consonne</button></div>
        <button class="btn-line" data-a="autoL" style="margin-top:10px">Compléter au hasard</button>
        <p class="mut small" style="text-align:center">Tirage automatique dans <b data-until="${g.drawEnd}" data-span="1">${Math.ceil((g.drawEnd - now()) / 1000)}</b> s</p>`;
    }
    if (!mine) return `<div class="banner"><div class="mut small">Au tirage</div><div class="big">${nm(g.drawer)}</div><p class="mut" style="margin:6px 0 0">choisit les plaques…</p></div>`;
    return `<div class="banner"><div class="big" style="font-size:30px">À toi de tirer !</div><p class="mut" style="margin:6px 0 0">Six plaques : combien de grandes (25, 50, 75, 100) ? Les autres seront des petites, de 1 à 10.</p></div>
      <div class="bigs">${[0, 1, 2, 3, 4].map(n => `<button class="btn-big" data-a="plates" data-v="${n}">${n}</button>`).join('')}</div>
      <p class="mut small" style="text-align:center">Tirage automatique dans <b data-until="${g.drawEnd}" data-span="1">${Math.ceil((g.drawEnd - now()) / 1000)}</b> s</p>`;
  }

  function waiting(g) {
    const n = S.players.length, k = Object.keys(g.ans).length;
    return `<p class="mut small" style="text-align:center;margin-top:12px">${k}/${n} ont validé</p>`;
  }

  function lettersView(g) {
    const t = now(), mine = g.ans[myId];
    if (t < g.t0) return `${slots(g)}<div class="count" data-until="${g.t0}" data-span="1">${Math.ceil((g.t0 - t) / 1000)}</div><p class="mut" style="text-align:center">Prêts ?</p>`;
    let h = timer(g.end, g.dur * 1000);
    if (mine) return h + slots(g) + `<div class="banner"><div class="mut small">Ton mot</div><div class="word">${[...mine.w].map(c => tile(c, 'sm')).join('')}</div><p class="mut" style="margin:8px 0 0">${plural(mine.w.length, 'lettre')} · vérifié à la fin du temps</p></div>
      <button class="btn-line" data-a="cancel">Changer de mot</button>${waiting(g)}`;
    const word = ui.sel.map(i => g.letters[i]).join('');
    h += `<div class="answer">${word ? [...word].map(c => tile(c, 'sm')).join('') : '<span class="mut">Touche les lettres pour former ton mot</span>'}</div>
      <div class="tiles pick" style="--n:${g.nl}">${ui.order.map(i => `<button class="tile ${ui.sel.includes(i) ? 'used' : ''}" data-a="lt" data-i="${i}" ${ui.sel.includes(i) ? 'disabled' : ''}>${g.letters[i]}</button>`).join('')}</div>
      <div class="row" style="margin-top:12px"><button class="btn-soft" data-a="back" aria-label="Effacer la dernière lettre">⌫</button><button class="btn-soft" data-a="clear">Effacer</button><button class="btn-soft" data-a="mix">Mélanger</button></div>
      <button class="btn-main" data-a="sendL" style="margin-top:12px" ${word.length ? '' : 'disabled'}>${word.length ? 'Valider ' + word + ' (' + word.length + ')' : 'Valider'}</button>${waiting(g)}`;
    return h;
  }

  // calcul en cours : nombres disponibles = plaques non utilisées + résultats intermédiaires
  function avail() { const used = new Set(ui.steps.flatMap(s => [s.a, s.b])); return ui.tiles.filter(t => !used.has(t.id)); }
  function closest(g) { return avail().reduce((b, t) => !b || Math.abs(t.v - g.target) < Math.abs(b.v - g.target) ? t : b, null); }
  const plaque = (v, cls, attrs) => `<button class="plaque ${cls || ''}" ${attrs || ''}>${v}</button>`;
  const stepTxt = s => `${s[0]} ${s[1] === '-' ? '−' : s[1]} ${s[2]} = <b>${s[3]}</b>`;

  function numbersView(g) {
    const t = now(), mine = g.ans[myId];
    const top = `<div class="target"><span class="mut small">Le compte</span><b>${g.target}</b></div>`;
    const plates = `<div class="plaques">${g.plates.map(v => plaque(v, 'ro')).join('')}</div>`;
    if (t < g.t0) return `${top}${plates}<div class="count" data-until="${g.t0}" data-span="1">${Math.ceil((g.t0 - t) / 1000)}</div>`;
    let h = timer(g.end, g.dur * 1000) + top;
    if (mine) {
      const d = Math.abs(mine.v - g.target);
      return h + plates + `<div class="banner"><div class="mut small">Ton compte</div><div class="big">${mine.v}</div><p class="mut" style="margin:6px 0 0">${d ? 'à ' + d + ' du compte' : 'Pile !'}</p>${mine.steps.length ? `<p class="steps">${mine.steps.map(stepTxt).join('<br>')}</p>` : ''}</div>
        <button class="btn-line" data-a="cancel">Reprendre mon calcul</button>${waiting(g)}`;
    }
    const av = avail(), c = closest(g), d = c ? Math.abs(c.v - g.target) : 0;
    h += `<div class="plaques">${av.map(x => plaque(x.v, (ui.a === x.id ? 'on ' : '') + (x.id[0] === 'r' ? 'res' : ''), `data-a="pl" data-id="${x.id}"`)).join('')}</div>
      <div class="ops">${['+', '-', '×', '÷'].map(o => `<button class="op ${ui.op === o ? 'on' : ''}" data-a="op" data-v="${o}" ${ui.a ? '' : 'disabled'}>${o === '-' ? '−' : o}</button>`).join('')}</div>
      <p class="mut small" style="text-align:center;margin:8px 0">${ui.a ? (ui.op ? 'Choisis le deuxième nombre' : 'Choisis une opération') : 'Choisis un nombre, une opération, puis un autre nombre'}</p>
      ${ui.steps.length ? `<p class="steps">${ui.steps.map(s => stepTxt([s.va, s.op, s.vb, s.rv])).join('<br>')}</p>` : ''}
      <div class="row"><button class="btn-soft" data-a="undo" ${ui.steps.length ? '' : 'disabled'}>Annuler</button><button class="btn-soft" data-a="reset" ${ui.steps.length ? '' : 'disabled'}>Recommencer</button></div>
      <button class="btn-main" data-a="sendC" style="margin-top:12px">Valider ${c ? c.v : ''} ${d ? '(à ' + d + ')' : '· pile !'}</button>${waiting(g)}`;
    return h;
  }

  function revealView(g) {
    const r = g.res[myId], mine = g.ans[myId];
    const ids = S.players.map(p => p.id).filter(id => g.ans[id]).sort((a, b) => (g.res[b].pts - g.res[a].pts) || (g.ans[a].t - g.ans[b].t));
    let h = '';
    if (g.kind === 'L') {
      h += slots(g);
      h += `<div class="banner pop ${r && r.pts ? 'ok' : mine ? 'ko' : ''}">${mine ? `<div class="word">${[...mine.w].map(c => tile(c, 'sm')).join('')}</div>
        <p style="margin:8px 0 0">${r.ok ? `${r.voted ? 'Accepté par vote' : 'Mot valide'} · <b>+${r.pts}</b>${mine.w.length === g.nl ? ' (toutes les lettres : points doublés !)' : ''}` : 'Pas dans le dictionnaire · 0'}</p>
        ${!r.ok ? (!r.claim ? '<button class="btn-soft" data-a="claim" style="margin-top:12px;background:rgba(255,255,255,.12)">Réclamer : ce mot existe !</button>'
          : r.claim.done === 'no' ? '<p class="small" style="margin:8px 0 0">Réclamation refusée par les autres joueurs.</p>'
          : `<p class="small" style="margin:8px 0 0">Réclamation en cours : ${r.claim.yes.length} pour, ${r.claim.no.length} contre</p>`) : ''}` : '<div class="big" style="font-size:30px">Pas de mot</div>'}</div>`;
      h += `<ul class="list">${ids.map(id => { const x = g.res[id], c = x.claim, voting = c && !c.done && id !== myId;
        return `<li style="flex-wrap:wrap">${av(id, M.nameOf(S, id))}<span class="grow">${nm(id)} <span class="mut">· ${esc(g.ans[id].w)}</span>${x.top ? ' <span class="tag">le plus long</span>' : ''}${x.voted ? ' <span class="tag">accepté par vote</span>' : ''}${c && c.done === 'no' ? ' <span class="tag">réclamation refusée</span>' : ''}</span><span style="color:${x.ok ? 'var(--ok)' : 'var(--ko)'};font-weight:700">${x.ok ? '+' + x.pts : '✗'}</span>
        ${voting ? `<div class="vote"><span class="small">${nm(id)} réclame : ce mot existe-t-il ?</span><div class="row"><button class="btn-small ${c.yes.includes(myId) ? 'yes' : ''}" data-a="vote" data-id="${id}" data-v="1">✓ Il existe (${c.yes.length})</button><button class="btn-small ${c.no.includes(myId) ? 'no' : ''}" data-a="vote" data-id="${id}" data-v="0">✗ Refusé (${c.no.length})</button></div></div>` : ''}</li>`; }).join('') || '<li class="mut">Personne n’a proposé de mot.</li>'}</ul>`;
      if (g.best && g.best.len) h += `<div class="panel"><div class="kicker">Le plus long possible : ${g.best.len} lettres</div><p style="margin:4px 0 0;word-break:break-word">${g.best.words.map(esc).join(' · ')}${g.best.count > g.best.words.length ? ' …' : ''}</p></div>`;
    } else {
      h += `<div class="target"><span class="mut small">Le compte</span><b>${g.target}</b></div><div class="plaques">${g.plates.map(v => plaque(v, 'ro')).join('')}</div>`;
      h += `<div class="banner pop ${r && r.pts ? 'ok' : mine ? 'ko' : ''}">${mine ? `<div class="big">${mine.v}</div><p style="margin:6px 0 0">${r.ok ? 'Le compte est trouvé' : 'à ' + r.d}${r.pts ? ' · <b>+' + r.pts + '</b>' : ''}</p>` : '<div class="big" style="font-size:30px">Pas de compte</div>'}</div>`;
      h += `<ul class="list">${ids.map(id => `<li>${av(id, M.nameOf(S, id))}<span class="grow">${nm(id)} <span class="mut">· ${g.ans[id].v}${g.res[id].d ? ' (à ' + g.res[id].d + ')' : ' pile'}</span>${g.ans[id].steps.length && g.res[id].top ? `<br><span class="mut small">${g.ans[id].steps.map(s => `${s[0]} ${s[1]} ${s[2]} = ${s[3]}`).join(' ; ')}</span>` : ''}</span><span style="font-weight:700;color:${g.res[id].pts ? 'var(--ok)' : 'var(--mut)'}">${g.res[id].pts ? '+' + g.res[id].pts : '0'}</span></li>`).join('') || '<li class="mut">Personne n’a proposé de compte.</li>'}</ul>`;
      if (g.best) h += `<div class="panel"><div class="kicker">${g.best.d ? 'Impossible de tomber pile : au mieux ' + g.best.v : 'Une solution'}</div><p class="steps" style="margin:4px 0 0">${g.best.steps.length ? g.best.steps.map(stepTxt).join('<br>') : 'Le compte est déjà une plaque !'}</p></div>`;
    }
    h += isHost() ? `<button class="btn-main" data-a="next" style="margin-top:14px">${g.i + 1 >= g.total ? 'Voir le classement final' : 'Manche suivante'}</button>`
      : `<p class="mut small" style="text-align:center;margin-top:14px">${nm(S.hostId)} lance la manche suivante.</p>`;
    h += `<h2>Classement</h2>${scoreList({ rank: true, gain: true })}`;
    return h;
  }

  function endView() {
    const ps = M.ranking(S), me = ps.findIndex(p => p.id === myId);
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
      <p>Un joueur crée la partie, les autres la rejoignent avec le code ou le QR code. Avec une télé ou un ordinateur, ouvrez l’<b>écran TV</b> (menu ⋯) : tout le monde y voit les tirages et les résultats.</p>
      <p>La partie alterne deux types de manches. À chaque manche, un joueur différent fait le tirage, puis tout le monde réfléchit en même temps sur son téléphone.</p>
      <p><b>Lettres.</b> Le tireur choisit « voyelle » ou « consonne » jusqu’à avoir 8, 9 ou 10 lettres (au moins 3 voyelles et 3 consonnes ; 2 voyelles pour 8 lettres). Formez le mot le plus long avec ces lettres, chacune une seule fois. Pluriels, féminins et verbes conjugués sont acceptés, pas les noms propres. Les accents ne comptent pas.</p>
      <p>Un mot valide rapporte <b>1 point par lettre</b>, et le double s’il utilise toutes les lettres. Un mot absent du dictionnaire rapporte 0 : prudence !</p>
      <p><b>Calcul.</b> Le tireur choisit combien de grandes plaques (25, 50, 75, 100) parmi les six ; le reste vient des petites (1 à 10). Un nombre entre 101 et 999 est tiré au hasard. Avec + − × ÷, approchez-vous le plus possible du compte. Chaque plaque sert au plus une fois, les résultats intermédiaires sont des entiers positifs.</p>
      <p>Compte exact : <b>${M.P.exact} points</b>. Sinon, le ou les plus proches marquent <b>${M.P.close} points</b>.</p>
      <p><b>Réclamation.</b> Si ton mot est refusé alors qu’il existe, touche « Réclamer » : les autres joueurs votent. Il est accepté si plus de la moitié d’entre eux dit oui, et il comptera ensuite comme valide pour le reste de la soirée.</p>
      <p>À la fin de chaque manche, on voit les propositions de chacun et la meilleure solution trouvée par l’ordinateur.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${S && M.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase === 'draw' ? '<button class="btn-soft" data-a="skip">Tirer au hasard tout de suite</button>' : ''}
      ${g && g.phase === 'think' ? '<button class="btn-soft" data-a="skipask">Arrêter le chrono</button>' : ''}
      ${g && g.phase === 'reveal' ? '<button class="btn-soft" data-a="next">Manche suivante</button>' : ''}
      ${g && g.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour au salon)</button>' : ''}
      ${S && M.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(M.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Méninges', text: 'Rejoins la partie ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  // garde seulement les étapes qui mènent au nombre choisi
  function trace(finalId) {
    const need = new Set([finalId]);
    for (let i = ui.steps.length - 1; i >= 0; i--) { const s = ui.steps[i]; if (need.has(s.r)) { need.add(s.a); need.add(s.b); } }
    return ui.steps.filter(s => need.has(s.r)).map(s => [s.va, s.op, s.vb, s.rv]);
  }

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
    const g = S && S.game;
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => M.join(s, myId, n)); break; }
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la partie ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => M.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => M.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); confirmThen('Retirer ' + M.nameOf(S, id) + ' ?', 'Ses points sont perdus.', () => commit(s => M.removePlayer(s, id)), 'Retirer'); break; }
      case 'seq': case 'n': case 'dur': case 'nl': { const v = el.dataset.v; commit(s => M.setSettings(s, { [a]: v })); break; }
      case 'start': if (!D) return; commit((s, n) => M.start(s, n)); break;
      // tirage
      case 'pickV': case 'pickC': if (ui.busy) return; ui.busy = true; commit((s, n) => M.pickLetter(s, myId, a === 'pickV' ? 'V' : 'C', n)).then(() => { ui.busy = false; }); break;
      case 'autoL': case 'skip': ui.sheet = null; commit((s, n) => { if (!s.game || s.game.phase !== 'draw') return false; M.skip(s, D, n); }); break;
      case 'plates': commit((s, n) => M.pickPlates(s, myId, +el.dataset.v, n)); break;
      // lettres
      case 'lt': { const i = +el.dataset.i; if (!ui.sel.includes(i)) { ui.sel.push(i); render(); } break; }
      case 'back': ui.sel.pop(); render(); break;
      case 'clear': ui.sel = []; render(); break;
      case 'mix': { const o = ui.order; for (let i = o.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; } render(); break; }
      case 'sendL': { const w = ui.sel.map(i => g.letters[i]).join(''); if (!w) return; commit((s, n) => M.answer(s, myId, { w }, n)); break; }
      case 'claim': commit(s => M.claim(s, myId)); break;
      case 'vote': commit(s => M.vote(s, myId, el.dataset.id, el.dataset.v === '1')); break;
      case 'cancel': commit(s => M.cancel(s, myId)); break;
      // calcul
      case 'pl': {
        const id = el.dataset.id;
        if (!ui.a || !ui.op || ui.a === id) { ui.a = ui.a === id ? null : id; ui.op = null; render(); break; }
        const A = ui.tiles.find(t => t.id === ui.a), B = ui.tiles.find(t => t.id === id);
        // le plus grand en premier pour − et ÷ (on n'oblige pas à choisir dans l'ordre)
        const swap = (ui.op === '-' || ui.op === '÷') && A.v < B.v;
        const x = swap ? B.v : A.v, y = swap ? A.v : B.v, ia = swap ? B.id : A.id, ib = swap ? A.id : B.id;
        const r = ui.op === '+' ? x + y : ui.op === '-' ? x - y : ui.op === '×' ? x * y : x / y;
        if (!(r > 0)) { toast('Le résultat doit être positif.'); break; }
        if (r !== Math.floor(r)) { toast('La division doit tomber juste.'); break; }
        const rid = 'r' + ui.steps.length + '_' + Date.now() % 1e6;
        ui.tiles.push({ id: rid, v: r });
        ui.steps.push({ a: ia, b: ib, va: x, vb: y, op: ui.op, r: rid, rv: r });
        ui.a = rid; ui.op = null; vib(15);
        if (r === g.target) toast('Pile ! Tu peux valider.');
        render(); break;
      }
      case 'op': ui.op = el.dataset.v; render(); break;
      case 'undo': { const s = ui.steps.pop(); if (s) ui.tiles = ui.tiles.filter(t => t.id !== s.r); ui.a = null; ui.op = null; render(); break; }
      case 'reset': ui.steps = []; ui.tiles = g.plates.map((v, i) => ({ id: 'p' + i, v })); ui.a = null; ui.op = null; render(); break;
      case 'sendC': { const c = closest(g); if (!c) return; const steps = trace(c.id); commit((s, n) => M.answer(s, myId, { v: c.v, steps }, n)); break; }
      // déroulé
      case 'next': ui.sheet = null; commit((s, n) => M.next(s, n)); break;
      case 'skipask': confirmThen('Arrêter le chrono ?', 'On passe tout de suite aux résultats.', () => commit((s, n) => { if (!s.game || s.game.phase !== 'think') return false; M.reveal(s, D, n); }), 'Arrêter'); break;
      case 'lobby': commit(s => M.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour au salon : les scores de cette partie sont perdus.', () => commit(s => { M.toLobby(s); s.players.forEach(p => { p.score = 0; }); }), 'Arrêter'); break;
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
  window.__men = { get state() { return S; }, myId, ui };
}
