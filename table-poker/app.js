/* Tapis — interface et synchronisation temps réel (MQTT sur WebSocket, message retenu = état de la table) */
{
  const E = window.Engine;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const store = {
    get(k, d) { try { const v = localStorage.getItem('tapis.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('tapis.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null;            // état de la table
  let code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { raise: false, raiseTo: 0, actFor: null, sheet: null, winners: {}, notFoundTimer: null };
  let lastTurnKey = '';

  const $app = document.getElementById('app');
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => Number(n || 0).toLocaleString('fr-FR');

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }

  /* ---------- Synchronisation (voir sync.js) ---------- */
  let room = null, key = null;
  const clone = o => JSON.parse(JSON.stringify(o));

  function onState(s) {
    if (!s || !s.code) {
      if (S) { toast('La partie a été fermée.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast(key && key.includes('~') ? 'Partie introuvable : vérifie le code et le mot de passe.' : 'Partie introuvable. Vérifie le code (et le mot de passe si la table en a un).');
      leave(); return;
    }
    if (pendingCreate) { // code déjà pris par une autre table : on en tire un autre
      if (s.hostId !== myId) { const c = pendingCreate; pendingCreate = null; createRoom(c, ui.createPw); return; }
      pendingCreate = null;
    }
    const old = S;
    S = s;
    fx(old, S);
    remember();
    if (pendingName && !E.player(S, myId)) {
      const n = pendingName; pendingName = null;
      const twin = S.players.find(p => p.name.toLowerCase() === n.toLowerCase());
      if (twin) { ui.sheet = { k: 'reclaim', id: twin.id, ask: n }; render(); return; }
      commit(st => E.addPlayer(st, myId, n)); return;
    }
    pendingName = null;
    vcSync();
    render();
  }

  /* ---------- Cartes virtuelles ---------- */
  const VC = window.Cards;
  let myPub = null;
  if (VC && window.crypto && crypto.subtle) VC.myKeys().then(k => { myPub = k.pub; vcSync(); }).catch(() => {});
  const vcOn = () => S && S.settings.cards === 'virtuelles';
  // déchiffre mes cartes et le tableau de la main en cours (gardés en mémoire, jamais diffusés)
  function vcDecrypt() {
    const h = S && S.hand;
    if (!h || !h.vc || !VC) return;
    const k = S.handNo + ':' + h.vc.eph;
    if (ui.vcKey === k) return;
    ui.vcKey = k; ui.hole = null; ui.boardSecret = null; ui.peek = false;
    if (h.vc.hole[myId]) VC.open(h.vc.eph, h.vc.hole[myId]).then(c => { if (ui.vcKey === k) { ui.hole = c; render(); vcSync(); } }).catch(() => {});
    if (h.vc.board[myId]) VC.open(h.vc.eph, h.vc.board[myId]).then(c => { if (ui.vcKey === k) { ui.boardSecret = c; vcSync(); } }).catch(() => {});
  }
  // tâches automatiques : publier ma clé, retourner le tableau au bon moment, montrer mes cartes à l'abattage
  function vcSync() {
    if (!S || !room) return;
    vcDecrypt();
    const me = E.player(S, myId), h = S.hand;
    if (me && myPub && me.pub !== myPub && ui.pubSent !== myPub) { ui.pubSent = myPub; commit(s => E.setPub(s, myId, myPub), { quiet: true, keepPrev: true }).then(ok => { if (!ok) ui.pubSent = null; }); return; }
    if (!h || !h.vc) return;
    const need = E.BOARD_CARDS[h.street] || 0;
    if (ui.boardSecret && (h.board || []).length < need) { const b = ui.boardSecret; commit(s => E.revealBoard(s, b), { quiet: true, keepPrev: true }); return; }
    if (h.street === 'showdown' && ui.hole && h.order.includes(myId) && !h.folded[myId] && !(h.shown || {})[myId] && (h.board || []).length >= 5) {
      const c = ui.hole; commit(s => E.showCards(s, myId, c), { quiet: true, keepPrev: true });
      return;
    }
    // cartes virtuelles : dès que toutes les mains sont connues, le pot part directement au meilleur jeu
    if (h.street === 'showdown' && !h.pending && suggestWinners(h).every(Boolean)) {
      commit(s => {
        const hh = s.hand;
        if (!hh || hh.street !== 'showdown' || hh.pending) { const e = new Error('inchangé'); e.user = true; throw e; }
        const w = suggestWinners(hh);
        if (!w.every(Boolean)) { const e = new Error('inchangé'); e.user = true; throw e; }
        const sc = handScores(hh), best = VC.name(sc[w[0][0]]);
        E.award(s, w, null, Date.now()); E.confirmAward(s);
        if (/désigne/.test(s.log[1] || '')) s.log.splice(1, 1);
        s.log[0] += ' · ' + best;
      }, { quiet: true });
    }
  }
  // meilleure main de chaque joueur dont les cartes sont montrées
  function handScores(h) {
    const out = {};
    if (!h || !VC || (h.board || []).length < 5) return out;
    for (const id in h.shown || {}) out[id] = VC.best(h.shown[id].concat(h.board));
    return out;
  }
  function suggestWinners(h) {
    const sc = handScores(h);
    return h.pots.map(p => {
      if (p.winners) return p.winners;
      if (p.elig.some(id => !sc[id])) return null;
      let best = null; p.elig.forEach(id => { if (!best || VC.cmp(sc[id], best) > 0) best = sc[id]; });
      return p.elig.filter(id => VC.cmp(sc[id], best) === 0);
    });
  }
  async function dealAndStart() {
    const order = E.nextOrder(S);
    const missing = order.map(id => E.player(S, id)).filter(p => !p.pub);
    if (missing.length) return toast(missing.map(p => p.name).join(', ') + ' doi' + (missing.length > 1 ? 'vent' : 't') + ' ouvrir ou recharger l’appli pour recevoir des cartes virtuelles.');
    let vc;
    try { vc = await VC.deal(order.map(id => ({ id, pub: E.player(S, id).pub }))); }
    catch (e) { return toast('Distribution impossible sur ce navigateur.'); }
    commit(s => { if (E.nextOrder(s).join() !== order.join()) { const e = new Error('La table a changé pendant la distribution, réessaie.'); e.user = true; throw e; } E.startHand(s, Date.now(), vc); });
  }

  // Applique une modification à l'état le plus récent puis la diffuse à toute la table.
  // Avec Firebase, c'est une transaction : deux actions simultanées ne peuvent pas s'écraser.
  function commit(fn, opts) {
    if (!S || !room) return Promise.resolve(false);
    opts = opts || {};
    return room.commit(cur => {
      const base = clone(cur); delete base.prev;
      const next = clone(base);
      fn(next);
      if (opts.keepPrev) { if (cur.prev) next.prev = cur.prev; }
      else if (!opts.noUndo) next.prev = JSON.stringify(base);
      next.v = cur.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (!opts.quiet && r.error) toast(r.error.user ? r.error.message : 'Erreur : ' + (r.error.message || r.error)); return false; }
      if (!opts.keepPrev) { ui.raise = false; ui.winners = {}; } // les tâches automatiques ne ferment pas le panneau de relance
      render();
      return true;
    });
  }

  function undo() {
    if (!S || !S.prev) return toast('Rien à annuler.');
    ui.sheet = null;
    room.commit(cur => {
      if (!cur.prev) { const e = new Error('Rien à annuler.'); e.user = true; throw e; }
      const p = JSON.parse(cur.prev);
      p.v = cur.v + 1; p.ts = Date.now(); p.log.unshift('↶ Dernière action annulée');
      if (p.log.length > 40) p.log.length = 40;
      return p;
    }).then(r => { if (!r.ok && r.error) toast(r.error.message || 'Erreur'); render(); });
  }

  // parties récentes (pour y revenir depuis l'accueil)
  function remember() {
    if (!S || !key) return;
    const list = store.get('recent', []).filter(r => r.key !== key);
    const me = E.player(S, myId);
    list.unshift({ key, code: S.code, at: Date.now(), players: S.players.map(p => p.name).slice(0, 6), me: me ? me.name : null, prot: key.includes('~') });
    store.set('recent', list.slice(0, 6));
  }

  async function createRoom(st, pw) {
    const c = Array.from({ length: 4 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join('');
    st.code = c;
    let k; try { k = await Sync.roomKey(c, pw); } catch (e) { return toast('Le mot de passe nécessite une connexion sécurisée (https).'); }
    ui.createPw = pw;
    enterRoom(k, null, st);
  }

  /* ---------- Sons et effets ---------- */
  let AC = null;
  const soundOn = () => store.get('sound', true);
  function unlockAudio() { try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} }
  document.addEventListener('pointerdown', unlockAudio, { passive: true });
  function tone(freqs, dur, type, vol) {
    if (!soundOn() || !AC) return;
    try {
      let t = AC.currentTime;
      for (const f of freqs) {
        const o = AC.createOscillator(), g = AC.createGain();
        o.type = type || 'sine'; o.frequency.value = f; o.connect(g); g.connect(AC.destination);
        g.gain.setValueAtTime(vol || 0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.start(t); o.stop(t + dur); t += dur * 0.7;
      }
    } catch (e) {}
  }
  const sfx = {
    turn: () => tone([660, 880], 0.18, 'triangle', 0.2),
    chip: () => { tone([2400], 0.04, 'square', 0.05); setTimeout(() => tone([2000], 0.04, 'square', 0.05), 60); },
    win: () => tone([523, 659, 784, 1046], 0.16, 'triangle', 0.18),
    alarm: () => tone([440, 330, 440, 330], 0.15, 'sawtooth', 0.12)
  };
  function fx(a, b) {
    if (!a || !b) return;
    const pa = a.hand ? E.pot(a) : 0, pb = b.hand ? E.pot(b) : 0;
    if (b.hand && pb > pa) { sfx.chip(); ui.bump = true; }
    if (b.last && (!a.last || a.last.handNo !== b.last.handNo) && !b.hand) { if (b.last.pay[myId]) sfx.win(); else sfx.chip(); ui.bump = true; }
  }

  function enterRoom(k, asName, create) {
    if (room) room.close();
    key = k; code = k.split('~')[0]; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false;
    store.set('room', { key: k });
    if (location.hash !== '#' + k) history.replaceState(null, '', '#' + k);
    document.body.classList.remove('home', 'inv');
    room = Sync.open(k, { onState, onConn: on => { connected = on; render(); }, onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données : vérifie les règles Firebase.' : 'Problème de connexion au serveur.'); leave(); } });
    render(); keepAwake();
  }

  function leave() {
    if (room) { room.close(); room = null; }
    S = null; code = null; key = null; connected = false; ui.sheet = null; pendingCreate = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    renderHome();
  }

  let wake = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && code) { keepAwake(); if (room) room.reconnect(); }
  });

  /* ---------- Accueil ---------- */
  function ago(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'à l’instant'; if (m < 60) return 'il y a ' + m + ' min';
    const h = Math.round(m / 60); if (h < 24) return 'il y a ' + h + ' h';
    return 'il y a ' + Math.round(h / 24) + ' j';
  }

  function renderHome() {
    document.body.classList.add('home'); document.body.classList.remove('inv');
    const nm = store.get('name', '');
    const ph = Sync.parseHash(location.hash);
    const recent = store.get('recent', []);
    $app.innerHTML = `
    <div class="wrap">
      <div class="hero">
        <div class="chips" aria-hidden="true"><span class="chip" style="background:#c43b35"></span><span class="chip" style="background:#1f5fa8"></span><span class="chip" style="background:#1d1d1d"></span></div>
        <h1>Tapis</h1>
        <p>Les cartes sur la table, les jetons dans le téléphone. Chacun rejoint la partie et joue ses mises depuis son écran.</p>
      </div>
      ${recent.length && !ph ? `<div class="panel"><h2>Parties récentes</h2><div class="list mt">${recent.map(r => `<button data-a="recent" data-k="${esc(r.key)}">${r.prot ? '🔒 ' : ''}<b>${esc(r.code)}</b> · ${esc((r.players || []).join(', '))}<br><span class="note" style="font-weight:400">${ago(r.at)}${r.me ? ' · tu jouais ' + esc(r.me) : ''}</span></button>`).join('')}</div></div>` : ''}
      <div id="homeForms">
      <form class="panel${ph ? ' invite' : ''}" id="fJoin">
        ${ph ? `<div class="kick">Tu es invité·e à rejoindre la table</div><div class="bigcode">${esc(ph.code)}</div>` : '<h2>Rejoindre une partie</h2>'}
        ${ph ? `<input id="jc" type="hidden" value="${esc(ph.code)}">` : `<label for="jc">Code de la table</label>
        <input id="jc" autocomplete="off" autocapitalize="characters" maxlength="6" placeholder="Ex. K7QF" value="">`}
        <label for="jn">Ton prénom</label>
        <input id="jn" maxlength="16" autocomplete="nickname" value="${esc(nm)}">
        ${ph && ph.key.includes('~') ? '<p class="note" style="text-align:left">🔒 Table protégée : le mot de passe est inclus dans ton lien.</p>'
          : '<label for="jp">Mot de passe <span style="opacity:.7">(si la table en a un)</span></label><input id="jp" autocomplete="off" autocapitalize="none">'}
        <button class="primary mt big">${ph ? 'Rejoindre la table' : 'Rejoindre'}</button>
      </form>
      ${ph ? '<button type="button" class="linkish" id="showNew">Pas invité·e ? Créer une nouvelle partie</button>' : ''}
      <form class="panel" id="fNew">
        <h2>Nouvelle partie</h2>
        <label for="nn">Ton prénom</label>
        <input id="nn" maxlength="16" autocomplete="nickname" value="${esc(nm)}">
        <div class="g3">
          <div><label for="ns">Tapis de départ</label><input id="ns" type="number" inputmode="numeric" min="1" value="1000"></div>
          <div><label for="nsb">Petite blinde</label><input id="nsb" type="number" inputmode="numeric" min="0" value="5"></div>
          <div><label for="nbb">Grosse blinde</label><input id="nbb" type="number" inputmode="numeric" min="1" value="10"></div>
        </div>
        <label for="nmode">Type de partie</label>
        <select id="nmode"><option value="cash">Partie libre (blindes fixes)</option><option value="tournoi">Tournoi (blindes qui montent toutes les 15 min)</option></select>
        <label for="ncards">Cartes</label>
        <select id="ncards"><option value="physiques">Physiques (on a un jeu de cartes)</option><option value="virtuelles">Virtuelles (pas de cartes : distribuées sur les téléphones)</option></select>
        <label for="npw">Mot de passe <span style="opacity:.7">(facultatif)</span></label>
        <input id="npw" autocomplete="off" autocapitalize="none" placeholder="Pour que personne d’autre n’entre">
        <button class="primary mt big">Créer la table</button>
      </form>
      </div>
      <p class="note">Texas Hold’em No Limit · cartes physiques, jetons virtuels${Sync.kind === 'firebase' ? '' : ' · synchro de secours'}</p>
    </div>`;
    const join = document.getElementById('fJoin'), nw = document.getElementById('fNew');
    if (!ph) join.parentNode.insertBefore(nw, join);
    else {
      document.body.classList.add('inv'); nw.hidden = true;
      document.getElementById('showNew').addEventListener('click', e => { nw.hidden = false; e.target.remove(); nw.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    }
    join.addEventListener('submit', async e => {
      e.preventDefault();
      const c = document.getElementById('jc').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const n = document.getElementById('jn').value.trim();
      if (c.length < 4) return toast('Entre le code de la table.');
      if (!n) return toast('Entre ton prénom.');
      store.set('name', n);
      let k = c;
      if (ph && ph.code === c && ph.key.includes('~')) k = ph.key;
      else { const pw = (document.getElementById('jp') || {}).value; if (pw) { try { k = await Sync.roomKey(c, pw); } catch (er) { return toast('Mot de passe impossible ici (connexion non sécurisée).'); } } }
      enterRoom(k, n);
    });
    nw.addEventListener('submit', e => {
      e.preventDefault();
      const n = document.getElementById('nn').value.trim();
      if (!n) return toast('Entre ton prénom.');
      store.set('name', n);
      const s = E.newRoom('', myId, { stack: +document.getElementById('ns').value || 1000, sb: +document.getElementById('nsb').value || 0, bb: +document.getElementById('nbb').value || 10, mode: document.getElementById('nmode').value, cards: document.getElementById('ncards').value });
      try { E.setSettings(s, s.settings); } catch (er) { return toast(er.message); }
      s.log = []; E.addPlayer(s, myId, n); s.v = 1; s.ts = Date.now();
      createRoom(s, document.getElementById('npw').value.trim());
    });
  }
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a=recent]'); if (!el) return;
    enterRoom(el.dataset.k, store.get('name', null));
  });

  /* ---------- Table ---------- */
  function render() {
    if (!code) return;
    if (!S) {
      $app.innerHTML = `<div class="top"><button class="code" data-a="menu">${esc(code)}</button><span class="dot ${connected ? 'on' : ''}"></span><span class="grow"></span><button class="ico" data-a="leave" aria-label="Quitter">✕</button></div>
        <p class="note" style="margin-top:30vh">${connected ? 'Recherche de la table…' : 'Connexion…'}</p>`;
      return;
    }
    const h = S.hand, me = E.player(S, myId);
    const pot = E.pot(S);
    const street = h ? h.street : null;
    const nCards = h ? E.BOARD_CARDS[street] : 0;
    let status = '';
    if (!h) status = S.players.length < 2 ? 'En attente des joueurs…' : 'Prêt pour la main n°' + (S.handNo + 1);
    else if (street === 'showdown') status = 'Abattage : qui gagne ?';
    else { const tp = E.player(S, h.toAct); status = h.toAct === myId ? 'À toi de jouer' : 'À ' + (tp ? tp.name : '?') + ' de jouer'; }

    // vibre quand c'est mon tour
    const tk = h ? S.handNo + ':' + street + ':' + h.toAct + ':' + h.cur : '';
    if (tk !== lastTurnKey) {
      ui.turnSeen = Date.now(); ui.shotWarned = 0;
      if (h && h.toAct === myId) { sfx.turn(); if (navigator.vibrate) { try { navigator.vibrate([120, 60, 120]); } catch (e) {} } }
    }
    if (tk !== lastTurnKey) ui.armed = null;
    lastTurnKey = tk;

    let side = '';
    if (h) {
      const pots = h.pots || E.computePots(S);
      if (pots.length > 1) side = pots.map((p, i) => (i ? 'Pot annexe ' + i : 'Pot principal') + ' ' + fmt(p.amount)).join(' · ');
    }

    const rows = S.players.map(p => {
      const inH = h && h.order.includes(p.id);
      const folded = inH && h.folded[p.id];
      const tags = [];
      if (p.id === myId) tags.push('<span class="tag me">toi</span>');
      if (h && h.dealer === p.id || !h && S.dealer === p.id) tags.push('<span class="tag d">D</span>');
      if (h && h.sb === p.id) tags.push('<span class="tag">PB</span>');
      if (h && h.bb === p.id) tags.push('<span class="tag">GB</span>');
      if (inH && h.allin[p.id] && !folded) tags.push('<span class="tag ai">tapis</span>');
      let sub = '';
      if (folded) sub = 'couché';
      else if (p.out) sub = 'absent';
      else if (!inH && h) sub = 'main suivante';
      else if (!h && p.stack === 0) { const el = (S.elim || []).find(e => e.id === p.id); sub = el ? 'éliminé(e) · ' + el.place + 'e' : 'plus de jetons'; }
      else if (inH && h.street !== 'showdown' && h.acted[p.id] && (h.bet[p.id] || 0) === 0) sub = 'check';
      const bet = inH && h.bet[p.id] ? 'mise ' + fmt(h.bet[p.id]) : '';
      const shownSrc = h ? (h.shown || {}) : (S.last && S.last.shown) || {};
      const boardSrc = h ? h.board : S.last && S.last.board;
      if (VC && shownSrc[p.id]) {
        const sc = boardSrc && boardSrc.length >= 5 ? VC.best(shownSrc[p.id].concat(boardSrc)) : null;
        sub = shownSrc[p.id].map(c => VC.text(c)).join(' ') + (sc ? ' · ' + VC.name(sc) : '');
      }
      return `<li class="pl ${h && h.toAct === p.id ? 'turn' : ''} ${folded ? 'fold' : ''}" data-a="player" data-id="${esc(p.id)}">
        <div class="nm">${esc(p.name)} ${tags.join('')}</div><div class="st">${fmt(p.stack)}</div>
        <div class="sub ${VC && (h ? (h.shown || {}) : (S.last && S.last.shown) || {})[p.id] ? 'shown' : ''}">${esc(sub)}</div><div class="bt">${bet}</div></li>`;
    }).join('');

    let banner = '';
    if (!h && S.last) {
      const parts = Object.keys(S.last.pay).map(id => { const p = E.player(S, id); return esc(p ? p.name : '?') + ' remporte ' + fmt(S.last.pay[id]); });
      const wid = Object.keys(S.last.pay)[0], L = S.last;
      const wn = VC && L.shown && L.shown[wid] && L.board && L.board.length >= 5 ? ' · ' + esc(VC.name(VC.best(L.shown[wid].concat(L.board)))) : '';
      banner = `<div class="banner"><b>Main n°${S.last.handNo}</b> : ${parts.join(', ')}${wn}</div>`;
    }
    if (!h && S.settings.mode === 'tournoi' && S.tourney && S.players.filter(p => p.stack > 0).length === 1) {
      banner = `<div class="banner champ">🏆 <b>${esc(S.players.find(p => p.stack > 0).name)}</b> remporte le tournoi !</div>` + banner;
    }

    const bump = ui.bump; ui.bump = false;
    $app.innerHTML = `
      <div class="top">
        <button class="code" data-a="share" aria-label="Partager le code">${esc(S.code)} <span style="font-size:14px;color:var(--mut);letter-spacing:0">partager</span></button>
        <span class="dot ${connected ? 'on' : ''}" title="${connected ? 'Connecté' : 'Hors ligne'}"></span>
        <span class="grow"></span>
        <button class="ico" data-a="menu" aria-label="Menu">☰</button>
      </div>
      <div class="wrap">
        <div class="felt">
          ${S.settings.mode === 'tournoi' ? `<div class="lvl" id="lvl">${esc(levelText())}</div>` : ''}
          <div class="street">${h ? E.STREET_LABEL[street] + ' · main n°' + S.handNo + ' · ' : ''}${S.hostId === myId ? `<button class="blinds" data-a="settings">Blindes ${fmt(S.settings.sb)} / ${fmt(S.settings.bb)} ✎</button>` : 'Blindes ' + fmt(S.settings.sb) + ' / ' + fmt(S.settings.bb)}</div>
          ${h && h.vc ? `<div class="cards vc" aria-label="Tableau">${[0, 1, 2, 3, 4].map(i => (h.board || [])[i] ? VC.html(h.board[i]) : `<i></i>`).join('')}</div>`
            : !h && S.last && S.last.board && S.last.board.length ? `<div class="cards vc" aria-label="Tableau de la main précédente">${S.last.board.map(c => VC.html(c)).join('')}</div>`
            : `<div class="cards" aria-label="${nCards} cartes au tableau">${[0, 1, 2, 3, 4].map(i => `<i class="${i < nCards ? 'on' : ''}"></i>`).join('')}</div>`}
          <div class="pot ${bump ? 'bump' : ''}">${fmt(pot)}<small>POT</small></div>
          ${side ? `<div class="side">${side}</div>` : ''}
          <div class="status">${esc(status)}</div>
        </div>
        ${banner}
        <ul class="players">${rows}</ul>
        <p class="note">Touchez un joueur pour gérer son tapis.</p>
      </div>
      <div class="dock"><div class="in">${dock(me)}</div></div>
      ${ui.sheet ? sheet() : ''}`;
    const r = document.getElementById('rg');
    if (r) r.addEventListener('input', () => { ui.raiseTo = +r.value; document.getElementById('ra').textContent = fmt(ui.raiseTo); });
    const dk = document.querySelector('.dock'); if (dk) document.body.style.paddingBottom = (dk.offsetHeight + 24) + 'px';
  }

  function holeHtml() {
    const h = S.hand;
    if (!h || !h.vc || !h.order.includes(myId) || h.folded[myId]) return '';
    if (!ui.hole) return `<div class="hole"><span class="note">Réception de tes cartes…</span></div>`;
    const sc = (h.board || []).length >= 3 ? VC.best(ui.hole.concat(h.board)) : null;
    return `<button class="hole" data-a="peek" aria-label="${ui.peek ? 'Cacher mes cartes' : 'Voir mes cartes'}">
      ${ui.peek ? ui.hole.map(c => VC.html(c, 'big')).join('') : VC.html(null, 'big') + VC.html(null, 'big')}
      <span class="hint">${ui.peek ? (sc ? esc(VC.name(sc)) + '<br>' : '') + 'Touche pour cacher' : 'Touche pour voir<br>tes cartes'}</span></button>`;
  }

  function dock(me) {
    const h = S.hand;
    const hole = holeHtml();
    const meLine = me ? `<div class="me"><span>Ton tapis</span><b>${fmt(me.stack)}</b></div>`
      : `<button class="primary big" data-a="sit">M’asseoir à la table</button>`;
    if (!h) {
      const ok = S.players.filter(p => !p.out && p.stack > 0).length >= 2;
      const rb = me && me.stack === 0 ? `<button class="ghost big mt" style="width:100%;margin:0 0 8px" data-a="myrebuy">Recaver (+${fmt(S.settings.stack)})</button>` : '';
      return `${meLine}${rb}<button class="primary big" data-a="start" ${ok ? '' : 'disabled'}>Distribuer la main n°${S.handNo + 1}</button>
        <p class="note">${ok ? (vcOn() ? 'Cartes virtuelles : chacun reçoit les siennes sur son téléphone.' : 'Le donneur appuie, puis distribue les cartes.') : 'Partage le code pour que les autres rejoignent.'}</p>`;
    }
    if (h.street === 'showdown') {
      const pots = h.pots;
      let hint = '';
      if (h.vc && !h.pending) {
        const sug = suggestWinners(h);
        if (sug.every(Boolean)) {
          if (ui.sugKey !== S.handNo) { ui.sugKey = S.handNo; pots.forEach((p, i) => { ui.winners[i] = sug[i].slice(); }); }
          const sc = handScores(h), w = sug[0];
          hint = `<p class="note" style="text-align:left;color:var(--brass)">Meilleure main : <b>${w.map(id => esc((E.player(S, id) || {}).name || '?')).join(' & ')}</b> · ${esc(VC.name(sc[w[0]]))}. Vérifie les cartes puis donne le pot.</p>`;
        } else hint = `<p class="note" style="text-align:left">En attente des cartes des joueurs… (ou choisis le gagnant à la main)</p>`;
      }
      const blocks = pots.map((p, i) => {
        if (p.winners) return '';
        const sel = ui.winners[i] || [];
        return `<div><b>${pots.length > 1 ? (i ? 'Pot annexe ' + i : 'Pot principal') + ' · ' : 'Pot · '}${fmt(p.amount)}</b>
          <div class="pick">${p.elig.map(id => { const pl = E.player(S, id); return `<button data-a="win" data-i="${i}" data-id="${esc(id)}" class="${sel.includes(id) ? 'sel' : ''}">${esc(pl ? pl.name : '?')}</button>`; }).join('')}</div></div>`;
      }).join('');
      if (h.pending) {
        const names = [...new Set(h.pending.w.flat())].map(id => { const pl = E.player(S, id); return esc(pl ? pl.name : '?'); }).join(', ');
        const by = E.player(S, h.pending.by);
        return `<div class="pending"><div><b>${names}</b> ${h.pending.w.flat().length > 1 ? 'se partagent le pot' : 'remporte le pot'}</div>
          <div class="note">Désigné par ${esc(by ? by.name : '?')} · validé dans <b id="pcount">${Math.ceil(pendingLeft() / 1000)}</b> s</div>
          <div class="bar"><i id="pbar" style="width:${100 * pendingLeft() / E.AWARD_DELAY}%"></i></div></div>
          <button class="fold big" style="width:100%" data-a="contest">✋ Contester</button>`;
      }
      return `<div class="me"><span>Qui a la meilleure main ? (plusieurs = partage)</span></div>${hint}${blocks}<button class="primary big" data-a="award">Donner le pot</button>`;
    }
    const actor = ui.actFor && ui.actFor === h.toAct ? ui.actFor : myId;
    if (h.toAct !== actor) {
      const tp = E.player(S, h.toAct);
      return `${hole}${meLine}<p class="note">En attente de <b>${esc(tp ? tp.name : '?')}</b>.</p>
        <button class="ghost mt" style="width:100%" data-a="actfor">Jouer à la place de ${esc(tp ? tp.name : '?')}</button>`;
    }
    const p = E.player(S, actor), toCall = E.toCall(S, actor), bet = h.bet[actor] || 0;
    const maxTo = bet + p.stack, minTo = Math.min(E.minRaiseTo(S), maxTo);
    const who = actor === myId ? '' : `<p class="note" style="color:var(--brass);margin:0 0 8px">Tu joues pour ${esc(p.name)}</p>`;
    const shot = S.settings.shot ? `<div class="shot ${shotLeft() <= 5 ? 'low' : ''}"><span>Temps de réflexion</span><b id="shot">${Math.max(0, Math.ceil(shotLeft()))} s</b></div>` : '';
    const head = `${actor === myId ? hole : ''}${who}${shot}<div class="me"><span>${toCall > 0 ? 'À suivre : <b style="font-size:18px">' + fmt(Math.min(toCall, p.stack)) + '</b>' : 'Personne n’a misé'}</span><span>Tapis <b>${fmt(p.stack)}</b></span></div>`;
    if (ui.raise) {
      if (!ui.raiseTo || ui.raiseTo < minTo || ui.raiseTo > maxTo) ui.raiseTo = minTo;
      const pot = E.pot(S), potTo = h.cur + pot + toCall;
      const q = [['Min', minTo], ['½ pot', Math.floor(h.cur + (pot + toCall) / 2)], ['Pot', potTo], ['Tapis', maxTo]]
        .map(([l, v]) => `<button data-a="rq" data-v="${Math.max(minTo, Math.min(maxTo, v))}">${l}</button>`).join('');
      return `${head}<div class="amt"><span id="ra">${fmt(ui.raiseTo)}</span></div>
        <input id="rg" type="range" min="${minTo}" max="${maxTo}" step="${Math.max(1, Math.min(S.settings.sb || 1, S.settings.bb))}" value="${ui.raiseTo}" aria-label="Montant">
        <div class="quick">${q}</div>
        <div class="row"><button class="ghost big" data-a="rcancel">Retour</button><button class="raise big" data-a="rok">${h.cur ? 'Relancer à' : 'Miser'} ${fmt(ui.raiseTo)}</button></div>`;
    }
    const canRaise = maxTo > h.cur;
    // double appui : le 1er met le bouton en surbrillance, le 2e valide
    const btn = (t, cls, label) => ui.armed === t
      ? `<button class="${cls} big armed" data-a="act" data-t="${t}">Confirmer<small>${label}</small></button>`
      : `<button class="${cls} big" data-a="act" data-t="${t}">${label}</button>`;
    return `${head}<div class="row">
      ${btn('fold', 'fold', 'Coucher')}
      ${toCall > 0 ? btn('call', 'call', toCall >= p.stack ? 'Tapis ' + fmt(p.stack) : 'Suivre ' + fmt(toCall)) : btn('check', 'chk', 'Check')}
      </div>
      <div class="row mt">
        ${canRaise && maxTo > minTo ? `<button class="raise big" data-a="raise">${h.cur ? 'Relancer' : 'Miser'}</button>` : ''}
        ${canRaise ? btn('allin', 'allin', 'Tapis (' + fmt(p.stack) + ')') : ''}
      </div>
      <p class="note">${ui.armed ? 'Touche à nouveau pour confirmer' : 'Deux appuis pour valider (anti-erreur)'}</p>`;
  }

  function sheet() {
    const sh = ui.sheet;
    let body = '';
    if (sh.k === 'menu') {
      const host = S.hostId === myId;
      body = `<h3>Table ${esc(S.code)}</h3><div class="list">
        <button data-a="share">Inviter des joueurs (QR code ou lien)</button>
        <button data-a="undo" ${S.prev ? '' : 'disabled'}>Annuler la dernière action</button>
        ${host ? '<button data-a="settings">Modifier les blindes et le tapis de recave</button>' : ''}
        <a class="lnk" href="spectateur.html${esc(location.search)}#${esc(key)}" target="_blank" rel="noopener">Écran spectateur (à ouvrir sur une TV ou un ordi)</a>
        <button data-a="settle">Bilan de la soirée (qui doit quoi)</button>
        <button data-a="stats">Statistiques</button>
        <button data-a="history">Historique</button>
        ${host && S.settings.mode === 'tournoi' && S.tourney ? `<button data-a="pause">${S.tourney.pausedAt ? 'Reprendre le chrono du tournoi' : 'Mettre le chrono du tournoi en pause'}</button><button data-a="resettour">Remettre le tournoi au niveau 1</button>` : ''}
        <button data-a="sound">Sons : ${soundOn() ? 'activés' : 'coupés'}</button>
        <button data-a="reclaimlist">Reprendre ma place (changement de téléphone)</button>
        ${S.hand ? '<button data-a="cancelhand">Annuler la main en cours (rendre les mises)</button>' : ''}
        <button data-a="leave">Quitter la table sur ce téléphone</button>
        ${host ? '<button data-a="close" style="color:#ffb3ad">Fermer la partie pour tout le monde</button>' : ''}
        <button class="ghost" data-a="x">Fermer</button></div>`;
    } else if (sh.k === 'history') {
      body = `<h3>Historique</h3><ul class="log">${S.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul><button class="ghost mt" style="width:100%" data-a="x">Fermer</button>`;
    } else if (sh.k === 'settings') {
      body = `<h3>Réglages</h3><form id="fs"><div class="g3">
        <div><label for="ss">Tapis / recave</label><input id="ss" type="number" inputmode="numeric" value="${S.settings.stack}"></div>
        <div><label for="ssb">Petite blinde</label><input id="ssb" type="number" inputmode="numeric" value="${S.settings.sb}"></div>
        <div><label for="sbb">Grosse blinde</label><input id="sbb" type="number" inputmode="numeric" value="${S.settings.bb}"></div></div>
        <label for="smode">Type de partie</label>
        <select id="smode"><option value="cash" ${S.settings.mode !== 'tournoi' ? 'selected' : ''}>Partie libre (blindes fixes)</option><option value="tournoi" ${S.settings.mode === 'tournoi' ? 'selected' : ''}>Tournoi (blindes qui montent)</option></select>
        <label for="scards">Cartes</label>
        <select id="scards"><option value="physiques" ${S.settings.cards !== 'virtuelles' ? 'selected' : ''}>Physiques (vous avez un jeu de cartes)</option><option value="virtuelles" ${S.settings.cards === 'virtuelles' ? 'selected' : ''}>Virtuelles (distribuées sur les téléphones)</option></select>
        <div class="g3">
          <div><label for="slv">Niveau (min)</label><input id="slv" type="number" inputmode="numeric" value="${S.settings.levelMin || 15}"></div>
          <div><label for="ssh">Réflexion (s, 0 = off)</label><input id="ssh" type="number" inputmode="numeric" value="${S.settings.shot || 0}"></div>
          <div><label for="sval">Valeur d’une cave (€)</label><input id="sval" type="text" inputmode="decimal" value="${S.settings.value || 0}"></div>
        </div>
        <p class="note">${S.settings.mode === 'tournoi' ? 'En tournoi, les blindes ci-dessus sont celles du niveau 1 ; elles doublent à peu près à chaque niveau. Changer la structure relance au niveau 1.' : S.hand ? 'Une main est en cours : les nouvelles blindes s’appliqueront dès la main suivante.' : 'Les nouvelles blindes s’appliquent dès la prochaine main.'}</p>
        <div class="row mt"><button type="button" class="ghost" data-a="x">Annuler</button><button class="primary">Enregistrer</button></div></form>`;
    } else if (sh.k === 'player') {
      const p = E.player(S, sh.id);
      if (!p) { ui.sheet = null; return ''; }
      const busy = !!(S.hand && S.hand.order.includes(p.id));
      body = `<h3>${esc(p.name)} · ${fmt(p.stack)}</h3>
        ${busy ? '<p class="note" style="text-align:left">Joue la main en cours : tapis modifiable après la main.</p>' : ''}
        <form id="fp"><label for="pst">Tapis</label><div class="row"><input id="pst" type="number" inputmode="numeric" value="${p.stack}" ${busy ? 'disabled' : ''}><button class="primary" ${busy ? 'disabled' : ''}>Valider</button></div></form>
        <div class="list mt">
        <button data-a="rebuy" ${busy ? 'disabled' : ''}>Recaver (+${fmt(S.settings.stack)})</button>
        <button data-a="out">${p.out ? 'Revenir en jeu' : 'S’absenter (ne reçoit pas de cartes)'}</button>
        <button data-a="up">Monter d’une place</button><button data-a="down">Descendre d’une place</button>
        ${p.id === myId ? `<p class="note" style="text-align:left">Ton code de récupération : <b style="font-size:20px;color:var(--ink);letter-spacing:.1em">${esc(p.pin || '')}</b><br>Garde-le pour reprendre ta place depuis un autre téléphone.</p><button data-a="rename">Changer de prénom</button>` : ''}
        <button data-a="kick" ${busy ? 'disabled' : ''} style="color:#ffb3ad">Retirer de la table</button>
        <button class="ghost" data-a="x">Fermer</button></div>`;
    } else if (sh.k === 'confirm') {
      body = `<h3>${esc(sh.title)}</h3><p>${esc(sh.text)}</p><div class="row"><button class="ghost" data-a="x">Non</button><button class="allin" data-a="yes">Oui</button></div>`;
    } else if (sh.k === 'rename') {
      body = `<h3>Ton prénom</h3><form id="fr"><input id="rn" maxlength="16" value="${esc((E.player(S, myId) || {}).name || '')}"><button class="primary mt">Valider</button></form>`;
    } else if (sh.k === 'reclaimlist') {
      body = `<h3>Reprendre ma place</h3><p class="note" style="text-align:left">Choisis ton nom. Il te faudra ton code de récupération (visible sur ton ancien téléphone en touchant ton nom, ou demande au créateur).</p>
        <div class="list">${S.players.filter(p => p.id !== myId).map(p => `<button data-a="reclaimpick" data-id="${esc(p.id)}">${esc(p.name)} · ${fmt(p.stack)}</button>`).join('')}<button class="ghost" data-a="x">Annuler</button></div>`;
    } else if (sh.k === 'reclaim') {
      const p = E.player(S, sh.id);
      body = `<h3>${sh.ask ? 'Un joueur « ' + esc(p ? p.name : '') + ' » est déjà à la table' : 'Reprendre la place de ' + esc(p ? p.name : '')}</h3>
        <p>${sh.ask ? 'C’est toi sur un autre téléphone ? Entre ton code de récupération pour retrouver ta place et ton tapis.' : 'Entre son code de récupération.'}</p>
        <form id="fk"><input id="pin" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="Code à 4 chiffres" style="text-align:center;letter-spacing:.3em;font-size:22px"><button class="primary mt big">Reprendre la place</button></form>
        ${sh.ask ? `<button class="ghost mt" style="width:100%" data-a="notme">Non, je suis un autre joueur</button>` : '<button class="ghost mt" style="width:100%" data-a="x">Annuler</button>'}
        ${S.hostId === myId ? '' : '<p class="note">Code oublié ? Le créateur de la table le voit en touchant ton nom.</p>'}`;
    } else if (sh.k === 'settle') {
      const B = E.settle(S), val = S.settings.value;
      const nm = id => { const p = E.player(S, id); return esc(p ? p.name : '?'); };
      body = `<h3>Bilan de la soirée</h3>
        <table class="tbl"><thead><tr><th>Joueur</th><th>Caves</th><th>Jetons</th><th>Gain</th>${val ? '<th>€</th>' : ''}</tr></thead><tbody>
        ${B.rows.map(r => `<tr><td>${esc(r.name)}</td><td>${r.buyins}</td><td>${fmt(r.chips)}</td><td class="${r.net > 0 ? 'up' : r.net < 0 ? 'down' : ''}">${r.net > 0 ? '+' : ''}${fmt(r.net)}</td>${val ? `<td class="${r.eur > 0 ? 'up' : r.eur < 0 ? 'down' : ''}">${r.eur > 0 ? '+' : ''}${eur(r.eur)}</td>` : ''}</tr>`).join('')}
        </tbody></table>
        ${val ? `<h3 class="mt">Remboursements</h3>${B.tx.length ? `<ul class="tx">${B.tx.map(t => `<li><b>${nm(t.from)}</b> doit <b class="up">${eur(t.eur)}</b> à <b>${nm(t.to)}</b></li>`).join('')}</ul>` : '<p class="note">Personne ne doit rien à personne.</p>'}
          <p class="note">1 cave = ${fmt(S.settings.stack)} jetons = ${eur(val)} · ${eur(B.pot)} en jeu au total</p>`
          : `<p class="note">${S.hostId === myId ? 'Indique la valeur d’une cave en euros dans les réglages pour voir qui doit combien à qui.' : 'Le créateur peut indiquer la valeur d’une cave en euros pour calculer les remboursements.'}</p>`}
        <div class="row mt"><button class="ghost" data-a="x">Fermer</button>${val ? '<button data-a="copysettle">Copier le bilan</button>' : ''}</div>`;
    } else if (sh.k === 'stats') {
      body = `<h3>Statistiques</h3>${statsHtml()}<button class="ghost mt" style="width:100%" data-a="x">Fermer</button>`;
    } else if (sh.k === 'share') {
      const url = location.origin + location.pathname + location.search + '#' + key;
      let qr = ''; try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createDataURL(6, 2); } catch (e) {}
      body = `<h3>Inviter des joueurs</h3>${qr ? `<img src="${qr}" alt="QR code pour rejoindre la table" style="display:block;margin:4px auto 10px;width:220px;height:220px;border-radius:12px;background:#fff;padding:8px;image-rendering:pixelated"><p class="note" style="text-align:center;margin-top:0">Les autres scannent ce QR code avec l’appareil photo de leur téléphone.</p>` : ''}<p>Code de la table : <b style="font-size:24px;letter-spacing:.08em">${esc(S.code)}</b>${key.includes('~') ? '<br><span class="note">Table protégée : le lien contient déjà le mot de passe. Avec le code seul, il faudra le mot de passe.</span>' : ''}</p>
        <input readonly value="${esc(url)}" id="surl"><div class="row mt"><button class="primary" data-a="copy">Copier le lien</button>${navigator.share ? '<button data-a="nshare">Envoyer…</button>' : ''}</div>
        <button class="ghost mt" style="width:100%" data-a="x">Fermer</button>`;
    }
    return `<div class="sheet" data-a="bg"><div class="box">${body}</div></div>`;
  }

  function confirmThen(title, text, fn) { ui.sheet = { k: 'confirm', title, text, fn }; render(); }

  const eur = v => (v == null ? '' : Number(v).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }));
  const mmss = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  function levelText() {
    if (!S || S.settings.mode !== 'tournoi') return '';
    if (!S.tourney) return 'Tournoi · le chrono démarre à la première main';
    const L = E.level(S, Date.now());
    return 'Niveau ' + (L.idx + 1) + ' · ' + (L.paused ? 'en pause' : (L.next ? 'prochain ' + L.next[0] + '/' + L.next[1] + ' dans ' + mmss(L.left) : 'dernier niveau'));
  }
  // compte à rebours local (insensible aux décalages d'horloge entre téléphones)
  function pendingLeft() {
    const p = S && S.hand && S.hand.pending; if (!p) return 0;
    const k = S.handNo + ':' + p.at;
    if (ui.pendKey !== k) { ui.pendKey = k; ui.pendSeen = p.by === myId ? p.at : Date.now(); }
    return Math.max(0, E.AWARD_DELAY - (Date.now() - ui.pendSeen));
  }
  function shotLeft() { return S && S.settings.shot ? S.settings.shot - (Date.now() - (ui.turnSeen || Date.now())) / 1000 : 99; }

  function statsHtml() {
    const st = S.stats || {}, ps = S.players;
    const pct = (a, b) => (b ? Math.round(100 * a / b) + ' %' : '–');
    const rows = ps.map(p => ({ p, x: st[p.id] || { hands: 0, won: 0, vpip: 0, raises: 0, calls: 0, best: 0 } }));
    const top = (f, min) => rows.filter(r => r.x.hands >= (min || 1)).sort((a, b) => f(b) - f(a))[0];
    const recs = [];
    if (S.best) recs.push(['Plus gros pot', fmt(S.best.amount) + ' · ' + S.best.ids.map(id => (E.player(S, id) || {}).name || '?').join(' & ') + ' (main ' + S.best.handNo + ')']);
    const w = top(r => r.x.won); if (w && w.x.won) recs.push(['Le plus de mains gagnées', w.p.name + ' · ' + w.x.won]);
    const ag = top(r => r.x.raises / r.x.hands, 3); if (ag && ag.x.raises) recs.push(['Le plus agressif', ag.p.name + ' · ' + (ag.x.raises / ag.x.hands).toFixed(1) + ' relance/main']);
    const lo = top(r => -(r.x.vpip / r.x.hands), 5); if (lo) recs.push(['Le plus prudent', lo.p.name + ' · joue ' + pct(lo.x.vpip, lo.x.hands) + ' des mains']);
    return `${recs.length ? `<ul class="recs">${recs.map(r => `<li><span>${esc(r[0])}</span><b>${esc(r[1])}</b></li>`).join('')}</ul>` : '<p class="note">Les stats apparaissent après quelques mains.</p>'}
      ${chartSvg(340, 170)}
      <table class="tbl"><thead><tr><th>Joueur</th><th>Mains</th><th>Gagnées</th><th>Joue</th><th>Relances</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.p.name)}</td><td>${r.x.hands}</td><td>${r.x.won}</td><td>${pct(r.x.vpip, r.x.hands)}</td><td>${r.x.raises}</td></tr>`).join('')}</tbody></table>
      <p class="note">« Joue » = part des mains où le joueur a mis des jetons volontairement avant le flop.</p>`;
  }
  const PAL = ['#e2b65c', '#5aa0e6', '#e0574f', '#7fe0a5', '#c38bf0', '#f08bc0', '#5fd0d3', '#f0a35a', '#b8c96a', '#9aa4ff', '#ff7f6b', '#d9d9d9'];
  function chartSvg(W, H) {
    const hist = (S.hist || []);
    if (hist.length < 2) return '';
    const pts = [{ n: hist[0].n - 1, s: Object.fromEntries(S.players.map(p => [p.id, S.settings.stack])) }].concat(hist);
    let max = -Infinity, min = Infinity; pts.forEach(h => Object.values(h.s).forEach(v => { if (v > max) max = v; if (v < min) min = v; })); const pad = Math.max(1, (max - min) * 0.1); max += pad; min = Math.max(0, min - pad);
    const X = i => 8 + (W - 16) * i / (pts.length - 1), Y = v => H - 18 - (H - 30) * (v - min) / ((max - min) || 1);
    const lines = S.players.map((p, k) => {
      const d = pts.map((h, i) => (h.s[p.id] == null ? null : (X(i).toFixed(1) + ',' + Y(h.s[p.id]).toFixed(1)))).filter(Boolean);
      return d.length > 1 ? `<polyline points="${d.join(' ')}" fill="none" stroke="${PAL[k % PAL.length]}" stroke-width="2.2" stroke-linejoin="round"/>` : '';
    }).join('');
    const legend = S.players.map((p, k) => `<span><i style="background:${PAL[k % PAL.length]}"></i>${esc(p.name)}</span>`).join('');
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Évolution des tapis"><line x1="8" x2="${W - 8}" y1="${Y(S.settings.stack)}" y2="${Y(S.settings.stack)}" stroke="rgba(255,255,255,.2)" stroke-dasharray="4 4"/>${lines}</svg><div class="legend">${legend}</div></div>`;
  }

  // horloge : chrono du tournoi, validation du gagnant, temps de réflexion
  setInterval(() => {
    if (!S) return;
    const lv = document.getElementById('lvl'); if (lv) lv.textContent = levelText();
    const h = S.hand;
    if (h && h.pending) {
      const left = pendingLeft();
      const c = document.getElementById('pcount'), b = document.getElementById('pbar');
      if (c) c.textContent = Math.ceil(left / 1000); if (b) b.style.width = (100 * left / E.AWARD_DELAY) + '%';
      const mine = h.pending.by === myId || !E.player(S, h.pending.by);
      if ((left <= 0 && mine) || (left <= -1) || (Date.now() - ui.pendSeen > E.AWARD_DELAY + 4000)) {
        if (!ui.confirming || ui.confirming !== ui.pendKey) { ui.confirming = ui.pendKey; commit(s => E.confirmAward(s), { quiet: true }).then(ok => { if (!ok) setTimeout(() => { ui.confirming = null; }, 1500); }); }
      }
    }
    if (h && S.settings.shot && h.toAct) {
      const left = shotLeft(), el = document.getElementById('shot');
      if (el) { el.textContent = Math.max(0, Math.ceil(left)) + ' s'; el.parentNode.classList.toggle('low', left <= 5); }
      if (h.toAct === myId) {
        if (left <= 10 && left > 0 && ui.shotWarned < 1) { ui.shotWarned = 1; sfx.turn(); }
        if (left <= 0 && ui.shotWarned < 2) { ui.shotWarned = 2; sfx.alarm(); try { navigator.vibrate && navigator.vibrate([300, 100, 300]); } catch (e) {} }
      }
    }
  }, 250);

  /* ---------- Événements ---------- */
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el) return;
    const a = el.dataset.a;
    if (a === 'bg') { if (e.target === el) { ui.sheet = null; render(); } return; }
    const h = S && S.hand;
    switch (a) {
      case 'x': ui.sheet = null; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'share': ui.sheet = { k: 'share' }; render(); break;
      case 'history': ui.sheet = { k: 'history' }; render(); break;
      case 'settings': if (S.hostId !== myId) { toast('Seul le créateur de la table peut changer les blindes.'); break; } ui.sheet = { k: 'settings' }; render(); break;
      case 'leave': leave(); break;
      case 'copy': {
        const u = document.getElementById('surl').value;
        (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('Lien copié !'), () => { const i = document.getElementById('surl'); i.select(); toast('Sélectionne et copie le lien.'); });
        break;
      }
      case 'nshare': navigator.share({ title: 'Table de poker ' + S.code, text: 'Rejoins la table ' + S.code, url: document.getElementById('surl').value }).catch(() => {}); break;
      case 'undo': undo(); break;
      case 'settle': ui.sheet = { k: 'settle' }; render(); break;
      case 'stats': ui.sheet = { k: 'stats' }; render(); break;
      case 'pause': ui.sheet = null; commit(s => E.pauseTourney(s, Date.now())); break;
      case 'resettour': confirmThen('Remettre le tournoi à zéro ?', 'Le chrono repart du niveau 1 à la prochaine main.', () => commit(s => E.resetTourney(s))); break;
      case 'sound': store.set('sound', !soundOn()); unlockAudio(); sfx.turn(); render(); break;
      case 'reclaimlist': ui.sheet = { k: 'reclaimlist' }; render(); break;
      case 'reclaimpick': ui.sheet = { k: 'reclaim', id: el.dataset.id }; render(); break;
      case 'notme': { ui.sheet = null; const n = store.get('name', 'Joueur'); commit(s => E.addPlayer(s, myId, n + ' 2')); break; }
      case 'contest': commit(s => E.contestAward(s, myId)); break;
      case 'copysettle': {
        const B = E.settle(S); const nm = id => (E.player(S, id) || {}).name || '?';
        const txt = 'Bilan poker (table ' + S.code + ')\n' + B.rows.map(r => r.name + ' : ' + (r.eur > 0 ? '+' : '') + eur(r.eur)).join('\n') + '\n\n' + (B.tx.map(t => nm(t.from) + ' → ' + nm(t.to) + ' : ' + eur(t.eur)).join('\n') || 'Personne ne doit rien.');
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Bilan copié !'), () => toast('Copie impossible sur ce navigateur.'));
        break;
      }
      case 'cancelhand': confirmThen('Annuler la main ?', 'Toutes les mises de cette main sont rendues aux joueurs.', () => commit(s => E.cancelHand(s))); break;
      case 'close': confirmThen('Fermer la partie ?', 'La table sera supprimée pour tous les joueurs.', () => { if (room) room.remove(); setTimeout(leave, 300); }); break;
      case 'yes': { const fn = ui.sheet && ui.sheet.fn; ui.sheet = null; if (fn) fn(); render(); break; }
      case 'sit': commit(s => E.addPlayer(s, myId, store.get('name', 'Joueur'))); break;
      case 'start': ui.actFor = null; if (vcOn() && VC) dealAndStart(); else commit(s => E.startHand(s)); break;
      case 'peek': ui.peek = !ui.peek; render(); break;
      case 'actfor': ui.actFor = h && h.toAct; render(); break;
      case 'act': {
        const t = el.dataset.t;
        clearTimeout(ui.armTimer);
        if (ui.armed !== t) { ui.armed = t; ui.armTimer = setTimeout(() => { ui.armed = null; render(); }, 4000); render(); break; }
        ui.armed = null;
        const actor = ui.actFor && h && ui.actFor === h.toAct ? ui.actFor : myId; commit(s => E.act(s, actor, t)); break;
      }
      case 'raise': ui.armed = null; ui.raise = true; ui.raiseTo = 0; render(); break;
      case 'rcancel': ui.raise = false; render(); break;
      case 'rq': ui.raiseTo = +el.dataset.v; render(); break;
      case 'rok': { const actor = ui.actFor && h && ui.actFor === h.toAct ? ui.actFor : myId; const v = ui.raiseTo; commit(s => E.act(s, actor, 'raise', v)); break; }
      case 'win': {
        const i = +el.dataset.i, id = el.dataset.id, cur = ui.winners[i] || [];
        ui.winners[i] = cur.includes(id) ? cur.filter(x => x !== id) : cur.concat(id); render(); break;
      }
      case 'award': { const w = h.pots.map((p, i) => ui.winners[i] || []); commit(s => E.award(s, w, myId, Date.now())); break; }
      case 'player': ui.sheet = { k: 'player', id: el.dataset.id }; render(); break;
      case 'myrebuy': commit(s => E.rebuy(s, myId)); break;
      case 'rebuy': { const id = ui.sheet.id; ui.sheet = null; commit(s => E.rebuy(s, id)); break; }
      case 'out': { const id = ui.sheet.id; ui.sheet = null; commit(s => E.toggleOut(s, id)); break; }
      case 'up': case 'down': { const id = ui.sheet.id; commit(s => E.movePlayer(s, id, a === 'up' ? -1 : 1), { noUndo: false }); ui.sheet = { k: 'player', id }; render(); break; }
      case 'rename': ui.sheet = { k: 'rename' }; render(); break;
      case 'kick': { const id = ui.sheet.id, p = E.player(S, id); confirmThen('Retirer ' + (p ? p.name : '') + ' ?', 'Ses jetons quittent la table.', () => commit(s => E.removePlayer(s, id))); break; }
    }
  });

  $app.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    if (f.id === 'fs') {
      const v = id => document.getElementById(id).value;
      const st = { stack: v('ss'), sb: v('ssb'), bb: v('sbb'), mode: v('smode'), levelMin: v('slv'), shot: v('ssh'), value: v('sval'), cards: v('scards') };
      ui.sheet = null; commit(s => E.setSettings(s, st));
    } else if (f.id === 'fp') {
      const id = ui.sheet.id, v = document.getElementById('pst').value; ui.sheet = null; commit(s => E.setStack(s, id, v));
    } else if (f.id === 'fk') {
      const target = ui.sheet.id, pin = document.getElementById('pin').value;
      commit(s => E.reclaim(s, myId, target, pin)).then(ok => { if (ok) { myId = target; store.set('id', myId); window.__tapis.myId = myId; if (window.Chat) Chat.me(myId); ui.sheet = null; toast('Place récupérée !'); render(); } });
    } else if (f.id === 'fr') {
      const n = document.getElementById('rn').value.trim(); if (!n) return; store.set('name', n); ui.sheet = null; commit(s => E.addPlayer(s, myId, n));
    }
  });

  window.addEventListener('hashchange', () => {
    const c = (location.hash || '').replace('#', '').toUpperCase();
    if (!code && c) renderHome();
  });

  /* ---------- Démarrage ---------- */
  const saved = store.get('room', null);
  const ph = Sync.parseHash(location.hash);
  const savedKey = saved && (saved.key || saved.code);
  if (savedKey && (!ph || ph.key === savedKey)) enterRoom(savedKey, store.get('name', null));
  else renderHome();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__tapis = { get state() { return S; }, myId, get key() { return key; }, sync: Sync.kind };
}
