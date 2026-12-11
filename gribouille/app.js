/* Gribouille ! — interface téléphone (et ordinateur). L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT) ;
   le dessin passe par les canaux « done » et « live » (voir draw.js). */
{
  const C = window.Grib, D = window.Draw;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('grib.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('grib.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  const ui = { sheet: null };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#ffd23f', '#7fd3ff', '#ff8a7a', '#8ee6b4', '#c9a6ff', '#ffb3c7', '#e8e08a', '#8fe3ee', '#ffc58a', '#b8c4ff'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name, cls) => `<span class="av ${cls || ''}" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const secs = ms => Math.max(0, Math.ceil(ms / 1000));

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- L'ardoise : créée une fois, déplacée d'un écran à l'autre ---------- */
  const bw = document.createElement('div'); bw.className = 'bw';
  const cBase = document.createElement('canvas'), cTop = document.createElement('canvas');
  bw.append(cBase, cTop);
  const board = D.Board(cBase, cTop);
  const pad = D.Pad(board, cTop, { pub: (ch, o) => { if (room) room.pub(ch, o); } });
  let lastDone = null, lastLive = null, adoptKey = null, unsub = [];
  const turnKey = g => g ? S.code + '.' + g.n + '.' + g.turn : null;
  const amDrawer = () => !!(S && S.game && S.game.drawer === myId && ['choose', 'draw', 'show'].includes(S.game.phase));
  function onDone(m) {
    lastDone = m;
    if (amDrawer()) { if (adoptKey && m && m.k === adoptKey) { adoptKey = null; pad.adopt(m); } return; }
    board.done(m);
  }
  function onLive(m) { lastLive = m; if (!amDrawer()) board.live(m); }
  // à chaque changement de tour : nouvelle feuille
  function syncBoard() {
    const g = S && S.game;
    if (!g || g.phase === 'end') return;
    const k = turnKey(g);
    if (board.key !== k) {
      board.setKey(k);
      if (!amDrawer()) { board.done(lastDone); board.live(lastLive); }
    }
    pad.on = g.phase === 'draw' && g.drawer === myId && now() < g.end;
    if (g.phase === 'draw' && g.drawer === myId && store.get('drew', null) !== k) {
      if (lastDone && lastDone.k === k && lastDone.s && lastDone.s.length) pad.adopt(lastDone);
      else pad.start(k);
      store.set('drew', k);
    } else if (g.phase === 'draw' && g.drawer === myId && board.rev < 0) {
      // téléphone rechargé pendant son tour : on reprend le dessin publié
      if (lastDone && lastDone.k === k) pad.adopt(lastDone); else { adoptKey = k; pad.rev = 0; board.rev = 0; }
    }
  }
  function fit() {
    const st = document.querySelector('.stage'); if (!st) return;
    const w = st.clientWidth - 20, h = st.clientHeight - 24;
    const W = Math.max(60, Math.min(w, h * 4 / 3));
    bw.style.width = W + 'px'; bw.style.height = (W * 3 / 4) + 'px';
  }
  function setVh() {
    const vv = window.visualViewport, h = vv ? vv.height : innerHeight;
    document.documentElement.style.setProperty('--vh', h + 'px');
    if (document.body.classList.contains('ingame')) window.scrollTo(0, 0);
    fit();
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', setVh); visualViewport.addEventListener('scroll', () => { if (document.body.classList.contains('ingame')) window.scrollTo(0, 0); }); }
  addEventListener('resize', setVh);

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
    syncBoard();
    if (!soft()) render();
  }

  // fn(copie, heure serveur) modifie la copie ; renvoyer false annule sans message.
  function commit(fn) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = clone(cur);
      if (fn(next, now()) === false) throw SILENT;
      next.v = cur.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (r.error && !r.error.silent) toast(r.error.user ? r.error.message : 'Erreur : ' + (r.error.message || r.error)); return false; }
      return true;
    });
  }

  function newCode() { return Array.from({ length: 4 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); }
  function createRoom(name) { const c = newCode(); enterRoom(c, null, C.newRoom(c, myId, name, Date.now())); }
  function enterRoom(c, asName, create) {
    if (room) { unsub.forEach(f => f()); unsub = []; room.close(); }
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false; lastDone = lastLive = null;
    store.set('room', c);
    if (location.hash !== '#' + c) history.replaceState(null, '', location.pathname + location.search + '#' + c);
    room = Sync.open(c, {
      onState, onConn: on => { connected = on; const d = document.querySelector('.top .dot'); if (d) d.classList.toggle('on', on); else render(); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    unsub = [room.sub('done', onDone), room.sub('live', onLive)];
    render(); keepAwake();
  }
  function leave() {
    if (room) { unsub.forEach(f => f()); unsub = []; room.close(); room = null; }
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
    const newTurn = !ga || ga.turn !== gb.turn || ga.n !== gb.n;
    if (gb.phase === 'choose' && gb.drawer === myId && (newTurn || ga.phase !== 'choose')) vib([60, 40, 60]);
    if (ga && !newTurn && gb.phase === 'draw' && !(ga.found || {})[myId] && (gb.found || {})[myId]) { vib([40, 30, 90]); }
    if (ga && !newTurn && gb.log && gb.log.length) {
      const last = ga.li || 0;
      gb.log.filter(e => e.i > last).forEach(e => {
        if (e.k === 'close' && e.id === myId) { vib(30); toast('« ' + e.x + ' » : presque !'); }
        if (e.k === 'ok' && gb.drawer === myId) vib(25);
      });
    }
  }

  /* ---------- Rendu : complet quand l'étape change, sinon par morceaux (pour garder le clavier ouvert) ---------- */
  let stageKey = '';
  function stage() {
    const g = S && S.game;
    if (!code) return 'home';
    if (!S) return 'wait';
    if (!C.player(S, myId)) return 'join';
    if (!g) return 'lobby|' + S.players.length;
    return [g.n, g.turn, g.phase, g.drawer === myId, !!(g.found && g.found[myId]), g.phase === 'draw' && now() >= g.end].join('|');
  }
  function soft() {
    const g = S && S.game;
    if (!g || ui.sheet || stage() !== stageKey || !document.querySelector('.game')) return false;
    upd();
    return true;
  }

  function render() {
    stageKey = stage();
    const focus = document.activeElement && document.activeElement.id === 'gs';
    const typed = (document.getElementById('gs') || {}).value || '';
    const inGame = !!(S && S.game && C.player(S, myId) && S.game.phase !== 'end');
    document.body.classList.toggle('ingame', inGame);
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else if (inGame) $app.innerHTML = gameView();
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game ? endView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet">${sheet()}</div></div>`);
    const slot = document.querySelector('.stage');
    if (slot) { slot.prepend(bw); setVh(); }
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    feedSig = stripSig = mskSig = '';
    const gs = document.getElementById('gs');
    if (gs) { gs.value = typed; if (focus && !ui.sheet) gs.focus({ preventScroll: true }); }
    upd();
  }

  function topbar(extra) {
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>${extra || ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Gri<em>bouille</em> !</h1><p>Un joueur dessine sur son téléphone,<br>les autres devinent en direct. Le plus rapide marque le plus.</p></div>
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
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs · ${C.allWords().length} mots · écran TV facultatif</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la partie</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function scoreList(opts) {
    opts = opts || {};
    return `<ul class="list">${C.ranking(S).map((p, i) => `<li>${opts.rank ? `<span class="mut" style="width:20px;text-align:right">${i + 1}</span>` : ''}${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${opts.stats ? `<br><span class="mut small">${plural(p.found || 0, 'mot')} trouvé${(p.found || 0) > 1 ? 's' : ''}</span>` : ''}</span>
      ${opts.score !== false ? `<span class="pts">${p.score}</span>` : ''}
      ${opts.kick ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }

  function settingsBlock() {
    const st = Object.assign({}, C.DEF, S.settings);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    return `<div class="panel"><div class="kicker">Réglages</div>
      <label>Mots</label><div class="chips">${Object.keys(C.MOTS).map(k => chip('mots', k, st.mots, C.MOTS[k])).join('')}</div>
      <label>Temps pour dessiner</label><div class="chips">${C.TIMES.map(n => chip('t', n, st.t, n + ' s')).join('')}</div>
      <label>Manches (chacun dessine une fois par manche)</label><div class="chips">${C.NS.map(n => chip('n', n, st.n, n)).join('')}</div>
      <label>Lettres dévoilées au fil du chrono</label><div class="chips">${Object.keys(C.HINTS).map(k => chip('hints', k, st.hints, C.HINTS[k])).join('')}</div></div>`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0;
    return `<div class="panel" style="text-align:center"><div class="kicker">L’atelier</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Joueurs (${n})</h2>${scoreList({ score: ended, kick: true })}
      ${settingsBlock()}
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Lancer une nouvelle partie' : 'Lancer la partie') : 'Il faut au moins ' + C.MINP + ' joueurs'}</button>
      <p class="mut small" style="text-align:center">À tour de rôle, chacun dessine un mot sur son téléphone ; les autres tapent leurs idées.</p>`;
  }

  /* ---------- L'écran de jeu ---------- */
  function gameView() {
    const g = S.game, me = g.drawer === myId;
    let bottom = '';
    if (g.phase === 'draw' && me) bottom = `<div class="feed dr" id="feed"></div>${tools()}`;
    else if (g.phase === 'draw' && g.found[myId]) bottom = `<div class="feed" id="feed"></div><div class="banner ok fade">Trouvé ! <b>+${g.found[myId].pts}</b> · c’était « ${esc(g.word)} »</div>`;
    else if (g.phase === 'draw') bottom = `<div class="feed" id="feed"></div><form class="guess" data-form autocomplete="off"><input id="gs" maxlength="${C.MAXLEN}" placeholder="Ta proposition…" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="send"><button type="submit">Envoyer</button></form>`;
    else bottom = `<div class="feed" id="feed"></div><div class="banner" id="bnr"></div>`;
    return `<div class="game">${topbar(`<span class="pts" id="myp"></span>`)}
      <div class="hdr"><div class="clock" id="clk"></div><div class="mask" id="msk"></div></div>
      <div class="stage">${overlay()}</div>
      <div class="strip" id="strip"></div>${bottom}</div>`;
  }
  function overlay() {
    const g = S.game;
    if (g.phase === 'choose') {
      if (g.drawer === myId) return `<div class="over fade"><div><div class="big">À toi de dessiner !</div><div class="mut small">Choisis un mot</div>
        <div class="choices">${g.choices.map((w, i) => `<button data-a="choose" data-i="${i}">${esc(w)}</button>`).join('')}</div></div></div>`;
      return `<div class="over fade"><div>${av(g.drawer, C.nameOf(S, g.drawer))}<div class="big" style="margin-top:8px">${nm(g.drawer)} choisit un mot…</div><div class="mut small">Manche ${g.round}/${g.total}</div></div></div>`;
    }
    if (g.phase === 'show') return `<div class="over show fade"><div class="card"><div class="mut">${{ all: 'Tout le monde a trouvé !', time: 'Temps écoulé !', skip: 'Tour passé', left: nm(g.drawer) + ' est parti·e' }[g.why] || ''} C’était…</div><div class="word pop">${esc(g.word || '—')}</div>
      <ul class="gains" style="margin:10px auto 0">${S.players.filter(p => g.gain && g.gain[p.id]).sort((a, b) => g.gain[b.id] - g.gain[a.id]).map(p => `<li>${av(p.id, p.name, 's')}<span class="grow">${esc(p.name)}${p.id === g.drawer ? ' ✏️' : ''}</span><span class="g">+${g.gain[p.id]}</span></li>`).join('') || '<li class="mut" style="justify-content:center">Personne n’a trouvé…</li>'}</ul>
      ${g.word && board.strokes.length ? '<button class="btn-small btn-line" data-a="save" style="margin-top:10px;width:auto">Garder le dessin</button>' : ''}</div></div>`;
    return '';
  }
  function tools() {
    const t = pad.tool;
    return `<div class="tools"><div class="pal">${D.COLORS.map(c => `<button data-a="col" data-c="${c}" class="${pad.color === c && t !== 'eraser' ? 'on' : ''}" style="background:${c}" aria-label="Couleur ${c}"></button>`).join('')}</div>
      <div class="trow">${D.SIZES.map(s => `<button class="sz ${pad.size === s ? 'on' : ''}" data-a="size" data-s="${s}" aria-label="Épaisseur ${s}"><i style="width:${Math.max(4, s * .55)}px;height:${Math.max(4, s * .55)}px"></i></button>`).join('')}
        <button class="${t === 'pen' ? 'on' : ''}" data-a="tool" data-t="pen" aria-label="Crayon">✏️</button><button class="${t === 'fill' ? 'on' : ''}" data-a="tool" data-t="fill" aria-label="Pot de peinture">🪣</button><button class="${t === 'eraser' ? 'on' : ''}" data-a="tool" data-t="eraser" aria-label="Gomme">🧽</button>
        <button data-a="undo" aria-label="Annuler" title="Annuler (Ctrl+Z)">↶</button><button data-a="clear" aria-label="Tout effacer">🗑️</button></div></div>`;
  }

  // mises à jour légères : chrono, mot masqué, joueurs, propositions
  let feedSig = '', stripSig = '', mskSig = '';
  function upd() {
    const g = S && S.game, el = id => document.getElementById(id);
    if (!g || !el('clk')) { feedSig = stripSig = mskSig = ''; return; }
    const t = now(), me = g.drawer === myId;
    const left = g.phase === 'draw' ? g.end - t : g.end - t;
    el('clk').textContent = secs(left);
    el('clk').classList.toggle('low', g.phase === 'draw' && left < 10000);
    const p = C.player(S, myId); if (el('myp')) el('myp').textContent = (p ? p.score : 0) + ' pts';
    // le mot
    let m = '';
    if (g.phase === 'choose') m = `<span class="mut" style="font:500 15px 'DM Sans';letter-spacing:0">Manche ${g.round}/${g.total} · ${me ? 'choisis ton mot' : nm(g.drawer) + ' choisit'}</span>`;
    else if (g.phase === 'show' || me || (g.found && g.found[myId])) m = `<span class="mask word">${esc(g.word || '')}</span>${me && g.phase === 'draw' ? '<small>à toi de le dessiner !</small>' : ''}`;
    else {
      const k = C.mask(g, t);
      m = k.map(ch => ch === ' ' ? '<span class="sp"></span>' : esc(ch)).join('') + `<small>${C.lengths(g.word).join(' + ')} lettres · ${nm(g.drawer)} dessine</small>`;
    }
    if (m !== mskSig) { mskSig = m; el('msk').innerHTML = m; el('msk').classList.toggle('word', /mask word/.test(m)); }
    // les joueurs
    const st = S.players.map(p => { const f = g.found && g.found[p.id]; return `<span class="pl ${f ? 'found' : ''} ${p.id === g.drawer ? 'drawer' : ''}">${av(p.id, p.name, 's')}${esc(p.name)}${p.id === g.drawer ? ' ✏️' : f ? ' ✓' : ''} <b>${p.score}</b></span>`; }).join('');
    if (st !== stripSig) { stripSig = st; el('strip').innerHTML = st; }
    // les propositions
    const fd = el('feed');
    if (fd) {
      const h = (g.log || []).map(e => e.k === 'ok' ? `<div class="ok">✓ ${nm(e.id)} a trouvé !</div>`
        : `<div class="${e.id === myId ? 'me' : ''}"><span class="nm">${nm(e.id)} :</span> ${esc(e.x)}${e.k === 'close' && e.id === myId ? ' <span class="cl">— presque !</span>' : ''}</div>`).join('')
        || `<div class="mut small">${g.phase === 'draw' ? (me ? 'Les propositions des autres s’affichent ici.' : 'Tape tes idées en bas : autant d’essais que tu veux.') : ''}</div>`;
      if (h !== feedSig) { feedSig = h; fd.innerHTML = h; fd.scrollTop = fd.scrollHeight; }
    }
    const b = el('bnr');
    if (b) b.innerHTML = g.phase === 'choose' ? (me ? 'Choisis vite : au bout de 15 s, un mot est pris au hasard.' : 'Prépare-toi à deviner !')
      : `${g.turn && isLast(g) ? 'Classement final' : 'Tour suivant'} dans ${secs(g.end - t)} s${isHost() ? ' · <button class="btn-small" data-a="skip" style="min-height:32px">Passer</button>' : ''}`;
  }
  const isLast = g => g.round >= g.total && !g.order.slice(g.ti + 1).some(id => C.player(S, id));

  function endView() {
    const ps = C.ranking(S), me = ps.findIndex(p => p.id === myId);
    const pod = [1, 0, 2].map(i => ps[i] ? `<div class="p${i + 1}"><div style="font-size:26px">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(ps[i].name)}</b><span class="small">${ps[i].score} pts</span></div>` : '<div style="visibility:hidden"></div>').join('');
    return `<div class="kicker">Partie terminée</div><h1 class="fade" style="font-size:40px;margin:4px 0 6px">${me === 0 ? 'Tu as gagné !' : esc(ps[0].name) + ' gagne !'}</h1>
      ${me > 0 ? `<p class="mut" style="margin:0">Tu finis ${me + 1}e sur ${ps.length}.</p>` : ''}
      <div class="pod">${pod}</div>
      ${scoreList({ rank: true, stats: true })}
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Changer les réglages</button></div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Dessine et devine, de ${C.MINP} à ${C.MAXP} joueurs. Un joueur crée la partie, les autres la rejoignent avec le code ou le QR code. Une télé (menu ⋯ › Écran TV) peut afficher le dessin en grand.</p>
      <p><b>1. Choisir.</b> À ton tour, choisis un mot parmi trois (15 secondes, sinon c’est le hasard).</p>
      <p><b>2. Dessiner.</b> Dessine-le du bout du doigt (ou à la souris) : couleurs, épaisseurs, pot de peinture, gomme, annuler, tout effacer. Pas de lettres ni de chiffres, c’est de la triche !</p>
      <p><b>3. Deviner.</b> Les autres voient le dessin en direct et tapent autant de propositions qu’ils veulent. Une réponse proche affiche « presque ! » (à toi seulement). Au fil du chrono, quelques lettres du mot se dévoilent.</p>
      <p><b>Les points.</b> Trouver tout de suite rapporte 300 points, à la dernière seconde 50. Le dessinateur gagne la moyenne des points de tous les devineurs : plus tout le monde trouve vite, mieux c’est. Le tour s’arrête quand tout le monde a trouvé ou à la fin du chrono. Une manche = chacun dessine une fois.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && ['choose', 'draw'].includes(g.phase) ? '<button class="btn-soft" data-a="skipask">Passer ce tour</button>' : ''}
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
    try { if (navigator.share) { await navigator.share({ title: 'Gribouille !', text: 'Rejoins la partie ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('submit', e => {
    e.preventDefault();
    const inp = document.getElementById('gs'); if (!inp) return;
    const x = C.tidy(inp.value); if (!x) return;
    inp.value = '';
    commit((s, n) => C.guess(s, myId, x, n));
  });
  // ordinateur : Ctrl+Z (ou Cmd+Z) annule le dernier trait
  addEventListener('keydown', e => { if (pad.on && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !(e.target && e.target.tagName === 'INPUT')) { e.preventDefault(); pad.undo(); } });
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
  // le bouton Envoyer ne doit pas fermer le clavier
  $app.addEventListener('pointerdown', e => { if (e.target.closest('.guess button')) e.preventDefault(); });

  function refreshTools() { const t = document.querySelector('.tools'); if (t) t.outerHTML = tools(); }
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
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)).then(render); break; }
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Ses points sont perdus.', () => commit((s, n) => C.removePlayer(s, id, n)), 'Retirer'); break; }
      case 't': case 'n': case 'mots': case 'hints': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      case 'choose': { const i = +el.dataset.i; vib(20); commit((s, n) => C.choose(s, myId, i, n)); break; }
      // outils
      case 'col': pad.color = el.dataset.c; if (pad.tool === 'eraser') pad.tool = 'pen'; refreshTools(); break;
      case 'size': pad.size = +el.dataset.s; if (pad.tool === 'fill') pad.tool = 'pen'; refreshTools(); break;
      case 'tool': pad.tool = el.dataset.t; refreshTools(); break;
      case 'undo': pad.undo(); vib(10); break;
      case 'clear': if (board.strokes.length) confirmThen('Tout effacer ?', 'Le dessin disparaît pour tout le monde.', () => pad.clear(), 'Effacer'); break;
      case 'save': { const a2 = document.createElement('a'); a2.href = board.snapshot(); a2.download = 'gribouille-' + (S.game.word || 'dessin').replace(/[^\wÀ-ÿ-]+/g, '-') + '.png'; document.body.appendChild(a2); a2.click(); a2.remove(); break; }
      // déroulé
      case 'skip': { const g0 = S.game, k0 = g0.turn + '|' + g0.phase; commit((s, n) => { const g = s.game; if (!g || g.turn + '|' + g.phase !== k0) return false; C.skip(s, n); }); break; }
      case 'skipask': confirmThen('Passer ce tour ?', 'Le mot est dévoilé et on passe au dessinateur suivant (les points déjà gagnés comptent).', () => commit((s, n) => { const g = s.game; if (!g || !['choose', 'draw'].includes(g.phase)) return false; C.skip(s, n); }), 'Passer'); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour au salon : les scores de cette partie sont perdus.', () => commit(s => { C.toLobby(s); s.players.forEach(p => { p.score = 0; }); }), 'Arrêter'); break;
    }
  }

  /* ---------- Chrono : mise à jour légère + avancement de la partie ---------- */
  let tickKey = '', tickAt = 0;
  setInterval(() => {
    if (!S || !S.game) return;
    const g = S.game, t = now();
    pad.on = g.phase === 'draw' && g.drawer === myId && t < g.end;
    if (stage() !== stageKey && !ui.sheet) { render(); }
    else upd();
    // l'hôte fait avancer la partie à l'heure ; les autres (et la TV) prennent le relais s'il ne répond plus
    if (C.due(S, isHost() ? t : t - 1500)) {
      const tk = [g.n, g.turn, g.phase].join('|');
      if (tk !== tickKey || t - tickAt > 2500) { tickKey = tk; tickAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    }
  }, 250);

  // démarrage : lien #CODE ou dernière partie
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__grib = { get state() { return S; }, myId, ui, board, pad };
}
