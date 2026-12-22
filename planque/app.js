/* Planque-toi ! — interface téléphone. L'état de la partie est synchronisé par sync.js ; chaque téléphone publie lui-même
   sa position (canal « p-ID », lu par son camp), ses signalements (« g-ID », lus par les chasseurs) et, à la fin, son
   tracé (« t-ID »). Le téléphone de l'hôte fait vivre les robots. Règles dans jeu.js. */
{
  const C = window.PLQ;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rid = n => Array.from({ length: n }, () => ALPHA[Math.random() * ALPHA.length | 0]).join('');
  const store = {
    get(k, d) { try { const v = localStorage.getItem('plq.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('plq.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = rid(12); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null, dirty = false;
  const ui = { sheet: null, zone: null, pocket: false, more: false, replay: null };
  const $app = document.getElementById('app'), $map = document.getElementById('map');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const now = () => Sync.now();
  const isHost = () => !!S && S.hostId === myId;
  const me = () => S && C.player(S, myId);
  const nm = id => esc(C.nameOf(S, id));
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const SILENT = { silent: true };
  const $ = id => document.getElementById(id);
  const txt = (id, v) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; };
  const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const ago = ms => ms < 15000 ? 'à l’instant' : ms < 60000 ? 'il y a ' + Math.round(ms / 5000) * 5 + ' s' : 'il y a ' + Math.round(ms / 60000) + ' min';
  const lasted = ms => ms < 60000 ? Math.round(ms / 1000) + ' s' : Math.round(ms / 60000) + ' min';

  const IC = {
    aim: '<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
    zone: '<circle cx="12" cy="12" r="9" stroke-dasharray="4 3"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>',
    pocket: '<path d="M4 5h16v8a8 8 0 0 1-16 0zM4 9h16"/>',
    help: '<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
    stop: '<path d="M8 5v14M16 5v14" stroke-width="4"/>'
  };
  const ic = k => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;

  function toast(msg, cls) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast ' + (cls || ''); t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3600);
    if (ui.pocket) txt('pkmsg', msg);
  }

  /* ---------- Sons et vibrations : les fuyards restent muets par défaut, un bip trahirait leur cachette ---------- */
  let AC = null;
  addEventListener('pointerdown', () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch (e) {} }, true);
  const soundOn = () => { const v = store.get('son', null); return v == null ? !(S && C.role(S, myId) === 'R') : v; };
  function beep(notes) {
    if (!AC || !soundOn()) return;
    let t = AC.currentTime + 0.02;
    notes.forEach(([f, d]) => { if (f) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d); } t += d; });
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const ALERTS = {
    go: [[200, 100, 200, 100, 500], [[523, .15], [659, .15], [784, .4]]], ping: [[120, 60, 120], [[880, .1], [0, .05], [880, .2]]],
    zone: [[300, 100, 300], [[440, .2], [370, .3]]], bad: [[400, 100, 400, 100, 400], [[330, .2], [0, .05], [330, .2], [0, .05], [330, .3]]],
    tag: [[600, 150, 600], [[988, .12], [784, .12], [988, .3]]], end: [[200, 80, 200, 80, 800], [[784, .15], [659, .15], [523, .15], [784, .5]]], soft: [[60], [[660, .12]]]
  };
  const alertMe = k => { vib(ALERTS[k][0]); beep(ALERTS[k][1]); };

  /* ---------- GPS ---------- */
  let pos = null, watchId = null, geoErr = '', askedAt = 0;
  function watch(on) {
    if (!navigator.geolocation) { geoErr = 'Ce navigateur ne donne pas la position.'; return; }
    if (!on || watchId != null) { if (!on && watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; } return; }
    const got = p => {
      const first = !pos;
      pos = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy || 0), t: now() };
      geoErr = ''; store.set('geo', true);
      if (first) { gotFirstFix(); if (!typing()) render(); }
      drawMap();
    };
    watchId = navigator.geolocation.watchPosition(got, e => {
      const old = geoErr; geoErr = e && e.code === 1 ? 'Accès à la position refusé. Autorise-le dans les réglages du navigateur, puis recharge la page.' : 'Position introuvable pour l’instant. Va à découvert, loin des murs.';
      if (e && e.code === 1) { watch(false); if (me() && me().gps) commit(s => C.setReady(s, myId, false)); }
      if (old !== geoErr && !typing()) render();
    }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  }
  function gotFirstFix() {
    if (!me()) return;
    if (!me().gps) commit(s => C.setReady(s, myId, true));
    if (isHost() && !S.zone && !S.game) commit(s => { if (s.zone) return false; C.setZone(s, { lat: pos.lat, lng: pos.lng }); });
  }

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
    if (old && C.player(old, myId) && !me()) { toast('Tu as été retiré·e de la partie.'); leave(); return; }
    if (pendingName && !me()) { const n = pendingName; pendingName = null; commit((st, t) => C.join(st, myId, n, t)).then(ok => { if (!ok) render(); }); return; }
    pendingName = null;
    if (me()) { if (store.get('geo', false) && watchId == null && !geoErr) watch(true); if (pos && !me().gps) gotFirstFix(); }
    newRound(); effects(old, S); subscribe();
    if (typing()) { dirty = true; return; }
    render();
  }
  const typing = () => { const a = document.activeElement; return !!(a && a.tagName === 'INPUT' && a.type !== 'range'); };
  document.addEventListener('focusout', () => setTimeout(() => { if (dirty && !typing()) { dirty = false; render(); } }, 60));

  function commit(fn) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = JSON.parse(JSON.stringify(cur));
      if (fn(next, now()) === false) throw SILENT;
      next.v = cur.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (r.error && !r.error.silent) toast(r.error.user ? r.error.message : 'Problème de connexion, réessaie.'); return false; }
      return true;
    });
  }
  function createRoom(name) { const c = rid(6); enterRoom(c, null, C.newRoom(c, myId, name, Date.now())); }
  function enterRoom(c, asName, create) {
    dropSubs(); if (room) room.close();
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false;
    store.set('room', c);
    if (location.hash !== '#' + c) history.replaceState(null, '', location.pathname + location.search + '#' + c);
    room = Sync.open(c, {
      onState, onConn: on => { connected = on; document.querySelectorAll('.dot').forEach(d => d.classList.toggle('on', on)); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    render(); keepAwake();
  }
  // en partant, on efface ce qu'on a publié
  const wipe = ids => ids.forEach(id => ['p-', 'g-', 't-'].forEach(k => room.pub(k + id, null)));
  function leave() {
    dropSubs(); if (room) { room.close(); room = null; }
    S = null; code = null; connected = false; pendingCreate = null; pos = null; watch(false);
    Object.assign(ui, { sheet: null, zone: null, pocket: false, replay: null });
    store.set('room', null); if (wake) { try { wake.release(); } catch (e) {} wake = null; }
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  let wake = null, wakeOk = 'wakeLock' in navigator, hiddenAt = 0;
  async function keepAwake() { try { if (wakeOk && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') { hiddenAt = Date.now(); return; }
    if (!code) return;
    keepAwake(); if (room) room.reconnect();
    if (watchId != null) { watch(false); watch(true); }
    if (S && C.running(S) && ['R', 'H'].includes(C.role(S, myId)) && hiddenAt && Date.now() - hiddenAt > 15000) toast('Ton téléphone était en veille : ta position ne partait plus. Utilise le mode poche.');
  });

  /* ---------- Canaux de positions ---------- */
  const chans = {}, subs = {};
  const val = ch => { const o = chans[ch]; return o && S && S.game && o.n === S.game.n ? o : null; };
  function subscribe() {
    const want = new Set();
    if (S && S.game && me()) {
      const g = S.game, r = C.role(S, myId), ids = S.players.map(p => p.id).filter(id => id !== myId);
      if (g.end) S.players.forEach(p => want.add('t-' + p.id));
      else {
        const bots = isHost() && S.players.some(p => p.bot && 'RH'.includes(g.roles[p.id]));
        ids.forEach(id => {
          const o = g.roles[id]; if (o !== 'R' && o !== 'H') return;
          if (o === r || r === 'A' || r === 'X' || bots || (r === 'R' && g.cfg.frisson) || (r === 'H' && muted(id))) want.add('p-' + id);
        });
        if (r === 'H' || bots) S.players.forEach(p => { if (g.roles[p.id] === 'R') want.add('g-' + p.id); });
      }
    }
    Object.keys(subs).forEach(k => { if (!want.has(k)) { subs[k](); delete subs[k]; delete chans[k]; } });
    want.forEach(k => { if (!subs[k]) subs[k] = room.sub(k, o => { chans[k] = o; if (k[0] === 't' && S && S.game && S.game.end && !typing()) render(); else drawMap(); }); });
  }
  function dropSubs() { Object.keys(subs).forEach(k => { subs[k](); delete subs[k]; delete chans[k]; }); }
  // téléphone muet : le signalement attendu n'est pas arrivé, on montre alors sa dernière position connue
  function muted(id) {
    const g = S.game, el = C.elapsed(S, now()), T = C.lastPing(g, el), o = val('g-' + id);
    return !!T && el > T + C.MUTE && !(o && o.T >= T);
  }

  /* ---------- Ce que chaque téléphone fait à chaque seconde ---------- */
  let L0 = null; // suivi local de la manche : { n, trail, sent: {}, out: {}, pub: {}, bots: {} }
  function newRound() {
    const g = S && S.game;
    if (!g) { L0 = null; ui.replay = null; return; }
    if (L0 && L0.n === g.n) return;
    const sv = store.get('run', null), k = code + '/' + g.n + '/' + g.t0;
    L0 = { n: g.n, k, trail: sv && sv.k === k ? sv.trail : [], sent: sv && sv.k === k ? sv.sent : {}, out: {}, pub: {}, bots: {}, cool: {}, near: 0, prev: null, saved: 0, done: false };
    ui.replay = null; ui.sheet = null; ui.zone = null; fitted = '';
  }
  const saveRun = () => { if (L0 && !L0.done) store.set('run', { k: L0.k, trail: L0.trail, sent: L0.sent }); };
  function duties(id, p, el) {
    const g = S.game, r = g.roles[id];
    if (!p || (r !== 'R' && r !== 'H')) return;
    const w = { n: g.n, lat: p.lat, lng: p.lng, acc: p.acc, el: Math.round(Math.max(0, el - Math.max(0, now() - p.t))) }, last = L0.pub[id];
    if (!last || el - last.at > 12000 || (el - last.at > 3500 && C.dist(last, w) > 4)) { L0.pub[id] = Object.assign({ at: el }, w); room.pub('p-' + id, w); }
    if (r !== 'R' || el < g.cfg.hide * C.MIN) return;
    const T = C.lastPing(g, el);
    if (T && !(L0.sent[id] >= T)) { L0.sent[id] = T; const q = Object.assign({ n: g.n }, C.pingOf(g, id, T, w)); L0.g = L0.g || {}; L0.g[id] = q; room.pub('g-' + id, q); if (id === myId) saveRun(); }
    // hors zone
    if (C.outside(g, el, p)) {
      const o = L0.out[id] = L0.out[id] || { since: el, live: 0 };
      if (el - o.since > C.OUT_SEEN && el - o.live > 3500) { o.live = el; room.pub('g-' + id, Object.assign({ T: T || 0, live: 1 }, w)); }
      if (el - o.since > C.OUT_DEAD && !o.dead) { o.dead = true; commit((s, t) => C.caught(s, id, null, 'zone', t)); }
    } else delete L0.out[id];
  }
  function botsTurn(el) {
    const g = S.game, hunt = el >= g.cfg.hide * C.MIN;
    S.players.filter(p => p.bot && 'RH'.includes(g.roles[p.id])).forEach(p => {
      const id = p.id, r = g.roles[id];
      let b = L0.bots[id];
      if (!b) {
        const seen = val('p-' + id), c = seen || (g.z ? g.z[0] : pos); if (!c) return;
        b = L0.bots[id] = { lat: c.lat, lng: c.lng, el }; if (!seen) Object.assign(b, C.offset(b, 5 + Math.random() * 15, Math.random() * 7));
      }
      let target = null;
      if (r === 'H') {
        const l = C.of(S, 'R').map(q => (q.id in L0.bots ? (L0.g || {})[q.id] : q.id === myId ? (L0.g || {})[myId] : val('g-' + q.id))).filter(o => o && o.lat).map(o => ({ o, d: C.dist(b, o) })).sort((a, c) => a.d - c.d);
        const t = l.find(x => !(L0.cool[id + x.o.lat] > el)); if (t) { if (t.d < 6) L0.cool[id + t.o.lat] = el + 120000; else target = { lat: t.o.lat, lng: t.o.lng }; }
      }
      C.botStep(g, r, b, el, target);
      const where = q => q === myId ? pos : L0.bots[q] || val('p-' + q);
      if (r === 'H' && hunt) C.of(S, 'R').forEach(q => { const w = where(q.id); if (w && C.dist(b, w) < 12 && !(L0.cool[id + q.id] > el)) { L0.cool[id + q.id] = el + 90000; commit((s, t) => C.tag(s, id, q.id, t)); } });
      const tr = b.tr = b.tr || [], sec = Math.round(el / 1000); if (!tr.length || sec - tr[tr.length - 1][0] >= 5) tr.push([sec, b.lat, b.lng]);
      duties(id, Object.assign({ acc: 5, t: now() }, b), el);
      const tg = g.tags.find(t => t.id === id);
      if (tg && !(L0.cool['a' + id] > el)) { L0.cool['a' + id] = el + 4000; const w = where(tg.by); commit((s, t) => C.answer(s, id, !!w && C.dist(w, b) <= C.BOT_TAG_M + Math.min(20, w.acc || 0), t)); }
    });
  }
  function loop() {
    if (!S || !S.game || !me() || !L0) return;
    const g = S.game, t = now(), r = C.role(S, myId);
    if (g.end) return finishUp();
    // immobile, certains téléphones n'envoient plus rien : on relance le suivi
    if (watchId != null && pos && t - pos.t > 20000 && Date.now() - askedAt > 15000) { askedAt = Date.now(); watch(false); watch(true); }
    const el = C.elapsed(S, t);
    if (!g.pause) {
      if (pos && (r === 'R' || r === 'H')) {
        duties(myId, pos, el);
        const sec = Math.round(el / 1000), a = L0.trail[L0.trail.length - 1];
        if (el >= 0 && t - pos.t < 15000 && (!a || (sec > a[0] && (C.dist(pos, { lat: a[1], lng: a[2] }) > 4 || sec - a[0] > 20)))) { L0.trail.push([sec, pos.lat, pos.lng]); if (t - L0.saved > 10000) { L0.saved = t; saveRun(); } }
      }
      if (isHost()) botsTurn(el);
      cues(el, r);
      if (C.due(S, isHost() ? t : t - 2500) && !(L0.tick > t - 3000)) { L0.tick = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
      L0.prev = el;
    }
    if (++L0.near % 5 === 0) subscribe();
    hud(); drawMap();
  }
  setInterval(loop, 1000);
  // passages importants entre deux secondes : départ des chasseurs, signalement, zone, dernière minute
  function cues(el, r) {
    const g = S.game, a = L0.prev; if (a == null || el - a > 20000) return;
    const cross = x => x != null && a < x && el >= x, h = g.cfg.hide * C.MIN;
    if (cross(h)) { alertMe('go'); toast(r === 'H' ? 'C’est parti, trouve-les !' : r === 'R' ? 'Les chasseurs sont lâchés.' : 'La chasse commence.'); render(); }
    C.pings(g).forEach(T => { if (cross(T)) { const j = C.jokerFor(g, myId, T); alertMe('ping'); toast(r === 'R' ? (j === 'leurre' ? 'Signalement : les chasseurs ont vu ton leurre.' : j === 'brouille' ? 'Signalement brouillé : ils n’ont rien vu.' : 'Les chasseurs viennent de voir où tu es. Bouge !') : 'Nouveau signalement !'); if (j) render(); } });
    if (g.cfg.zone === 'paliers' && g.z) g.z.slice(1).forEach(z => { if (cross(z.el - C.WARN)) { alertMe('zone'); toast('Couvre-feu dans 1 minute : rejoins le petit cercle.'); } if (cross(z.el)) { alertMe('zone'); toast('La zone a rétréci.'); } });
    if (g.cfg.zone === 'continu' && g.z && cross(g.z[1].el)) { alertMe('zone'); toast('La zone commence à rétrécir.'); }
    if (cross(C.total(S) - C.MIN)) { alertMe('soft'); toast('Dernière minute !'); }
    if (r === 'R' && el >= h) {
      const o = L0.out[myId]; if (o && !o.said) { o.said = true; alertMe('bad'); }
      if (g.cfg.frisson && pos) {
        const d = Math.min(...C.of(S, 'H').map(p => { const q = L0.bots[p.id] || val('p-' + p.id); return q && el - q.el < 40000 ? C.dist(pos, q) : 1e9; }));
        const close = d < C.FRISSON_M; if (close && !(L0.fris > el - 30000)) { L0.fris = el; vib([80, 80, 80, 80, 80]); beep([[220, .3]]); } L0.close = close;
      }
    }
  }
  // fin de manche : chacun publie son tracé et efface sa position en direct
  function finishUp() {
    if (L0.done) return; L0.done = true;
    const mine = [myId].concat(isHost() ? Object.keys(L0.bots) : []);
    if (L0.trail.length) room.pub('t-' + myId, { n: S.game.n, p: C.thin(L0.trail, 500), d: Math.round(C.length(L0.trail)) });
    Object.keys(L0.bots).forEach(id => { const tr = L0.bots[id].tr || []; if (tr.length) room.pub('t-' + id, { n: S.game.n, p: C.thin(tr, 500), d: Math.round(C.length(tr)) }); });
    mine.forEach(id => { room.pub('p-' + id, null); room.pub('g-' + id, null); });
    try { localStorage.removeItem('plq.run'); } catch (e) {}
  }

  function effects(a, b) {
    const ga = a && a.game, gb = b.game;
    if (a && gb && (!ga || ga.n !== gb.n)) { alertMe('go'); const r = gb.roles[myId]; toast(r === 'H' ? 'Tu es chasseur !' : r === 'R' ? 'Tu es fuyard, cache-toi !' : 'La partie commence.'); return; }
    if (!ga || !gb || ga.n !== gb.n) return;
    gb.log.filter(e => e.i > (ga.li || 0)).forEach(e => {
      const n = C.nameOf(b, e.id);
      if (e.k === 'out') {
        if (e.id === myId) { alertMe('bad'); toast(e.why === 'zone' ? 'Trop longtemps hors de la zone : tu es pris·e.' : gb.end ? 'Attrapé·e !' : gb.cfg.mode === 'infection' ? 'Attrapé·e ! Tu passes chez les chasseurs.' : 'Attrapé·e ! Tu peux suivre la fin sur la carte.'); }
        else { alertMe('soft'); toast(e.why === 'zone' ? n + ' est resté·e hors zone : éliminé·e.' : n + ' s’est fait attraper' + (e.by ? ' par ' + C.nameOf(b, e.by) : '') + '.'); }
      }
      if (e.k === 'non' && e.by === myId) { alertMe('soft'); toast(C.player(b, e.id) && C.player(b, e.id).bot ? 'Raté : ' + n + ' n’est pas à moins de ' + C.BOT_TAG_M + ' m.' : n + ' dit que non.'); }
      if (e.k === 'late') toast(n + ' arrive en renfort chez les chasseurs.');
    });
    if (gb.tags.some(t => t.id === myId) && !ga.tags.some(t => t.id === myId)) alertMe('tag');
    if (gb.pause && !ga.pause) { alertMe('bad'); }
    if (ga.pause && !gb.pause && !gb.end) { alertMe('soft'); toast('La partie reprend.'); }
    if (gb.end && !ga.end) { alertMe('end'); ui.pocket = false; ui.sheet = null; }
  }

  /* ---------- Carte ---------- */
  let map = null, layer = null, layerKind = '', items = {}, fitted = '', follow = false, lay = '';
  const FONDS = { plan: 'Plan', nuit: 'Nuit', sat: 'Satellite' };
  function initMap() {
    if (map) return;
    map = L.map($map, { zoomControl: false, attributionControl: false, zoomSnap: 0.5, maxZoom: 20 }).setView([46.6, 2.4], 6);
    L.control.attribution({ prefix: false, position: 'topleft' }).addTo(map);
    setLayer(store.get('fond', 'plan'));
    map.on('dragstart', () => { follow = false; });
    map.on('move', () => { if (ui.zone) { const c = map.getCenter(); ui.zone.lat = c.lat; ui.zone.lng = c.lng; drawMap(); } });
  }
  function setLayer(k) {
    if (layer) map.removeLayer(layer);
    layerKind = k; store.set('fond', k);
    layer = k === 'sat'
      ? L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}', { maxZoom: 20, maxNativeZoom: 19, attribution: '© IGN' })
      : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 20, maxNativeZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a>' });
    layer.addTo(map); document.documentElement.classList.toggle('night', k === 'nuit');
  }
  // disposition : '' (pas de carte), 'half' (en haut), 'full' (plein écran)
  function layout(k) {
    document.body.dataset.map = k; if (k) initMap();
    if (map && k !== lay) { map.invalidateSize({ animate: false }); fitted = ''; const on = k === 'full' || (S && S.game); ['dragging', 'touchZoom', 'doubleClickZoom', 'scrollWheelZoom'].forEach(h => map[h][on ? 'enable' : 'disable']()); }
    lay = k;
  }
  const bounds = z => L.latLng(z.lat, z.lng).toBounds(z.r * 2.15);
  function fit(key, z) { if (fitted === key || !z) return; fitted = key; map.fitBounds(bounds(z), { animate: false, padding: S && S.game && !S.game.end ? [10, 70] : [4, 4] }); }
  let frame = null;
  const put = (k, make, upd) => { if (!items[k]) items[k] = make().addTo(map); upd(items[k]); frame.add(k); };
  const circle = (k, z, st) => put('c' + k, () => L.circle([z.lat, z.lng], Object.assign({ radius: z.r, interactive: false }, st)), c => { c.setLatLng([z.lat, z.lng]); c.setRadius(z.r); c.setStyle(st); });
  const pin = (k, p, html, cls, op, z) => put('m' + k, () => L.marker([p.lat, p.lng], { interactive: false, keyboard: false, zIndexOffset: z || 0, icon: L.divIcon({ className: 'pin', iconSize: [0, 0], html: '' }) }), m => {
    m.setLatLng([p.lat, p.lng]); m.setOpacity(op == null ? 1 : op); const e = m.getElement(), h = `<div class="pi ${cls}">${html}</div>`; if (e && e._h !== h) { e._h = h; e.innerHTML = h; }
  });
  const RC = { H: '#d1271b', R: '#00707f' };
  function drawMap() {
    if (!map || !document.body.dataset.map) return;
    frame = new Set();
    const g = S && S.game, yel = { color: '#17203a', weight: 4, opacity: .95, fillColor: '#ffcf24', fillOpacity: .14 };
    if (ui.zone) circle('z', ui.zone, yel);
    else if (S && !g && S.zone) { circle('z', S.zone, yel); fit('lob' + S.zone.lat + S.zone.lng + S.zone.r, S.zone); }
    else if (g && g.end) drawReplay();
    else if (g) {
      const el = C.elapsed(S, now()), r = C.role(S, myId), z = C.zoneAt(g, el), nz = C.nextZone(g, el);
      if (z) { circle('z', z, { color: '#17203a', weight: 4, opacity: .95, fillOpacity: 0 }); fit('g' + g.n, z); } else if (pos) fit('g' + g.n, { lat: pos.lat, lng: pos.lng, r: 200 });
      if (nz) circle('n', nz, { color: '#d1271b', weight: 4, dashArray: '8 8', fillColor: '#ffcf24', fillOpacity: .25 });
      S.players.forEach(p => {
        const o = g.roles[p.id]; if (p.id === myId || (o !== 'R' && o !== 'H')) return;
        const all = r === 'A' || r === 'X', bot = L0 && L0.bots[p.id];
        if (o === r || all) { const q = bot ? Object.assign({ el }, bot) : val('p-' + p.id); if (q) { const old = el - q.el > 60000; pin(p.id, q, `<i></i><b>${esc(p.name)}${old ? ' · ' + ago(el - q.el) : ''}</b>`, o, old ? .55 : 1); } return; }
        if (r === 'H') {
          let q = bot && L0.g && L0.g[p.id] && !L0.out[p.id] ? L0.g[p.id] : val('g-' + p.id), mute = false;
          if (muted(p.id)) { const l = val('p-' + p.id); if (l) { q = l; mute = true; } }
          if (!q || q.lat == null) return;
          const age = Math.max(0, el - q.el);
          circle('a' + p.id, { lat: q.lat, lng: q.lng, r: Math.max(8, q.acc || 0) }, { color: RC.R, weight: 2, opacity: .7, fillColor: RC.R, fillOpacity: .15 });
          pin(p.id, q, `<i></i><b>${esc(p.name)} · ${q.live && age < 9000 ? 'en direct' : ago(age)}${mute ? ' · muet' : ''}</b>`, 'R seen' + (q.live && age < 9000 ? ' live' : ''), Math.max(.5, 1 - age / (12 * C.MIN)));
        }
      });
      if (g.pause && g.pause.sos && g.pause.sos.lat != null) pin('sos', g.pause.sos, `<i></i><b>${nm(g.pause.by)} demande de l’aide</b>`, 'sos', 1, 900);
    }
    if (pos && me() && !(g && g.end)) {
      const r = g ? C.role(S, myId) : '';
      circle('me', { lat: pos.lat, lng: pos.lng, r: Math.max(3, pos.acc) }, { color: RC[r] || '#17203a', weight: 1, opacity: .5, fillColor: RC[r] || '#17203a', fillOpacity: .12 });
      pin('me', pos, '<i></i>', 'me ' + (r || ''), 1, 1000);
      if (follow && !ui.zone) map.panTo([pos.lat, pos.lng], { animate: false });
    }
    Object.keys(items).forEach(k => { if (!frame.has(k)) { items[k].remove(); delete items[k]; } });
  }

  /* Rediffusion */
  const shades = { H: ['#d1271b', '#e8590c', '#a61e4d', '#c2410c', '#862e9c'], R: ['#00707f', '#1d6fd1', '#2b8a3e', '#4338ca', '#0b7a5c', '#1c5d99'] };
  function trackColor(id) { const g = S.game, r = g.start[id], l = Object.keys(g.start).filter(x => g.start[x] === r); return (shades[r] || ['#555'])[l.indexOf(id) % (shades[r] || [1]).length]; }
  function drawReplay() {
    const g = S.game, T = g.end.el / 1000, rp = ui.replay || (ui.replay = { t: T, on: false }), z = C.zoneAt(g, rp.t * 1000);
    if (g.z) { circle('z', z, { color: '#17203a', weight: 3, opacity: .8, fillOpacity: 0 }); fit('e' + g.n, g.z[0]); }
    S.players.forEach(p => {
      const o = val('t-' + p.id); if (!o || !o.p.length) return;
      if (!g.z) fit('e' + g.n, { lat: o.p[0][1], lng: o.p[0][2], r: 250 });
      const c = trackColor(p.id), pts = o.p.filter(x => x[0] <= rp.t).map(x => [x[1], x[2]]), h = C.trackAt(o.p, rp.t); pts.push([h.lat, h.lng]);
      put('l' + p.id, () => L.polyline(pts, { color: c, weight: 5, opacity: .85, interactive: false }), l => l.setLatLngs(pts));
      const out = g.out[p.id] && g.out[p.id].el / 1000 <= rp.t;
      pin('r' + p.id, h, `<i style="background:${c}"></i><b>${esc(p.name)}${out ? ' · pris·e' : ''}</b>`, '', 1);
    });
  }
  setInterval(() => {
    const rp = ui.replay; if (!rp || !rp.on || !S || !S.game || !S.game.end) return;
    const T = S.game.end.el / 1000; rp.t = Math.min(T, rp.t + T / 300); // toute la manche en 30 s
    if (rp.t >= T) { rp.on = false; const b = $('rpb'); if (b) b.innerHTML = ic('play'); }
    const s = $('rps'); if (s) s.value = rp.t; txt('rpt', clock(rp.t * 1000)); drawMap();
  }, 100);

  /* ---------- Rendu ---------- */
  function render() {
    dirty = false;
    const inR = !!me(), g = S && S.game; let v = 'home', h;
    if (!code) h = home();
    else if (!S) h = `<div class="page"><p class="wait">Connexion à la partie ${esc(code)}…</p><button class="linkish" data-a="leave">Annuler</button></div>`;
    else if (!inR) h = `<div class="page">${joinForm()}</div>`;
    else if (ui.zone && !g) { h = zoneEdit(); v = 'zone'; }
    else if (g && !g.end) { h = gameView(); v = 'game'; }
    else if (g) { h = endView(); v = 'end'; }
    else { h = lobby(); v = 'lobby'; }
    document.body.dataset.v = v;
    const y = scrollY; $app.innerHTML = h;
    if (v === 'lobby' || v === 'end') scrollTo(0, ui.lastV === v ? y : 0); ui.lastV = v;
    layout(v === 'zone' || v === 'game' ? 'full' : v === 'end' || (v === 'lobby' && S.zone && C.cfg(S).zone !== 'sans') ? 'half' : '');
    if (ui.sheet) { const sh = sheet(); if (sh) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" role="dialog" aria-modal="true">${sh}</div></div>`); else ui.sheet = null; }
    if (ui.pocket && v === 'game') $app.insertAdjacentHTML('beforeend', pocket()); else ui.pocket = false;
    const q = $('qrimg'); if (q) drawQR(q);
    hud(); drawMap();
  }

  const EYES = `<svg class="eyes" viewBox="0 0 320 190" aria-hidden="true"><circle cx="160" cy="96" r="92" fill="#fff3bf"/><path d="M0 190V128c14-22 34-26 48-12 6-34 44-46 62-18 12-30 62-34 78-4 16-24 54-20 62 10 18-14 50-8 54 18 8-4 14-2 16 2v66z" fill="#17203a"/><g class="blink"><g fill="#fff"><ellipse cx="132" cy="134" rx="17" ry="20"/><ellipse cx="180" cy="134" rx="17" ry="20"/></g><g class="look" fill="#17203a"><circle cx="137" cy="136" r="8"/><circle cx="185" cy="136" r="8"/></g></g></svg>`;
  function home() {
    const name = store.get('name', ''), h = (location.hash || '').replace('#', '').toUpperCase(), inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="page wrap${inv ? ' inv' : ''}"><div class="hero">${EYES}<h1>Planque-toi !</h1><p>Cache-cache en vrai, avec le GPS des téléphones. Les fuyards se cachent, les chasseurs les suivent à la trace.</p></div>
      ${inv ? `<div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la partie</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <button class="btn-main" data-a="join">Rejoindre la partie</button></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle partie</button>` : `
      <div class="panel"><label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur partie, ou ouvre le lien qu’ils t’ont envoyé.</p><div class="row"><input id="jc" aria-label="Code de la partie" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="ABCDEF"><button class="btn-main fit" data-a="join">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle partie</div><p class="opt-d">Tu places la zone de jeu sur la carte, puis tu invites les autres.</p><button class="btn-main" data-a="create">Créer une partie</button></div>`}
      <button class="linkish" data-a="rules">Comment on joue ?</button></div>`;
  }
  const joinForm = () => `<div class="panel" style="margin-top:40px"><h2>Rejoindre la partie</h2><label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille"><button class="btn-main" data-a="joinname">Entrer</button><p class="mut">Déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;

  const chips = (k, list, cur, lab) => `<div class="chips">${list.map(v => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" aria-pressed="${String(cur) === String(v)}" data-a="set" data-k="${k}" data-v="${v}">${lab(v)}</button>`).join('')}</div>`;
  const toggle = (k, on, t, d) => `<button class="tgl ${on ? 'on' : ''}" role="switch" aria-checked="${on}" data-a="set" data-k="${k}" data-v="${!on}"><span><b>${t}</b><small>${d}</small></span><i></i></button>`;
  function topbar() {
    return `<div class="top"><button class="code" data-a="share" aria-label="Inviter des joueurs, code ${esc(code)}"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span><button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">${ic('menu')}</button></div>`;
  }
  function lobby() {
    const c = C.cfg(S), h = isHost(), my = me(), playing = S.players.filter(p => p.wish !== 'A').length, ready = S.players.filter(p => p.gps || p.wish === 'A').length;
    const needZone = c.zone !== 'sans' && !S.zone, ok = playing >= 2 && !needZone;
    const why = needZone ? 'Active ta position ou place la zone' : playing < 2 ? 'Invite au moins une personne, ou ajoute un robot' : ready < S.players.length ? `${S.players.length - ready} sans position GPS` : 'Tout le monde est prêt';
    const nb = c.nh || C.autoHunters(playing);
    return `${topbar()}<div class="wrap body">
      ${pos ? '' : `<div class="panel hot"><div class="opt-t">Active ta position</div><p class="opt-d">Sans elle, tu ne peux pas jouer. Elle n’est partagée que pendant la manche, avec les joueurs de cette partie.</p>${geoErr ? `<p class="errt">${geoErr}</p>` : ''}<button class="btn-main" data-a="geo">${watchId != null && !geoErr ? 'Recherche du GPS…' : 'Activer ma position'}</button></div>`}
      ${h ? (c.zone === 'sans' ? '' : `<div class="zline"><span>${S.zone ? `Zone de <b>${C.fmtDist(S.zone.r * 2)}</b> de large` : 'La zone n’est pas encore placée'}</span><button class="btn-soft fit" data-a="zone">${S.zone ? 'Déplacer la zone' : 'Placer la zone'}</button></div>`)
        : S.zone && c.zone !== 'sans' ? `<div class="zline"><span>Zone de <b>${C.fmtDist(S.zone.r * 2)}</b> de large${pos ? ', centre à ' + C.fmtDist(C.dist(pos, S.zone)) + ' de toi' : ''}</span></div>` : ''}
      <h2>Mon rôle</h2><div class="chips four">${Object.keys(C.WISHES).map(w => `<button class="chip ${my.wish === w ? 'on' : ''}" aria-pressed="${my.wish === w}" data-a="wish" data-v="${w}">${C.WISHES[w]}</button>`).join('')}</div>
      ${my.wish === 'A' ? '<p class="mut">L’arbitre ne court pas : il voit tout le monde sur la carte.</p>' : ''}
      <h2>${plural(S.players.length, 'joueur')}</h2>
      <ul class="list">${S.players.map(p => `<li><span class="gps ${p.gps ? 'ok' : ''}"></span><span class="pn">${esc(p.name)}${p.id === myId ? ' (toi)' : ''}${p.id === S.hostId ? ' <small>hôte</small>' : ''}${p.wins ? ` <small>${plural(p.wins, 'victoire')}</small>` : ''}</span>
        ${h && p.id !== myId ? `<button class="mini" data-a="cycle" data-id="${p.id}" aria-label="Changer le rôle de ${esc(p.name)}">${C.WISHES[p.wish]}</button><button class="x" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}">✕</button>` : `<span class="mut">${p.gps || p.wish === 'A' ? C.WISHES[p.wish] : 'GPS à activer'}</span>`}</li>`).join('')}</ul>
      <div class="row two"><button class="btn-soft" data-a="share">Inviter</button>${h ? '<button class="btn-soft" data-a="bot">Ajouter un robot</button>' : ''}</div>
      <h2>Règles de la manche</h2>
      ${h ? `<div class="presets">${Object.keys(C.PRESETS).map(k => { const p = C.PRESETS[k], on = p.set.dur === c.dur && p.set.hide === c.hide && p.set.ping === c.ping; return `<button class="preset ${on ? 'on' : ''}" aria-pressed="${on}" data-a="set" data-k="preset" data-v="${k}"><b>${p.n}</b><small>${p.d}</small></button>`; }).join('')}</div>
      <div class="lab">Mode</div>${chips('mode', Object.keys(C.MODES), c.mode, v => C.MODES[v])}<p class="mut">${C.MODE_D[c.mode]}</p>
      <button class="btn-soft" data-a="more" aria-expanded="${ui.more}">${ui.more ? 'Masquer les réglages' : 'Régler en détail'}</button>
      ${ui.more ? `<div class="lab">Durée de la chasse</div>${chips('dur', C.DURS, c.dur, v => v < 60 ? v + ' min' : v === 60 ? '1 h' : '1 h 30')}
      <div class="lab">Avance pour se cacher</div>${chips('hide', C.HIDES, c.hide, v => v + ' min')}
      <div class="lab">Signalement des fuyards</div>${chips('ping', C.PINGS, c.ping, v => v ? 'toutes les ' + (v > 1 ? v + ' ' : '') + 'min' : 'jamais')}
      <div class="lab">Chasseurs</div>${chips('nh', C.NHS, c.nh, v => v || 'Auto (' + C.autoHunters(playing) + ')')}
      <div class="lab">Zone</div>${chips('zone', Object.keys(C.ZONES), c.zone, v => C.ZONES[v])}<p class="mut">${C.ZONE_D[c.zone]}</p>
      ${c.zone === 'continu' || c.zone === 'paliers' ? `<div class="lab">Où finit la zone</div>${chips('fin', Object.keys(C.FINS), c.fin, v => C.FINS[v])}` : ''}
      <div class="lab">Options</div>${toggle('jokers', c.jokers, 'Jokers', 'Un leurre ou un brouillage par fuyard, un radar pour les chasseurs')}${toggle('frisson', c.frisson, 'Frisson', 'Le téléphone du fuyard vibre si un chasseur est à moins de ' + C.FRISSON_M + ' m')}` : ''}`
      : `<ul class="sum"><li><b>${C.MODES[c.mode]}.</b> ${C.MODE_D[c.mode]}</li><li>${c.hide} min pour se cacher, puis ${c.dur} min de chasse avec ${plural(nb, 'chasseur')}</li><li>${c.ping ? 'Signalement toutes les ' + (c.ping > 1 ? c.ping + ' ' : '') + 'min' : 'Aucun signalement'}</li><li>${C.ZONE_D[c.zone]}</li>${c.jokers ? '<li>Jokers activés</li>' : ''}</ul>`}
      <div class="safe"><b>Avant de partir</b> Reste dans les lieux ouverts à tous, ne traverse pas en courant, ne grimpe pas. ${wakeOk ? 'Garde le téléphone allumé : en poche, utilise le mode poche.' : 'Règle la mise en veille de ton téléphone au maximum : verrouillé, il n’envoie plus ta position.'}</div>
      </div><div class="foot"><p id="why">${why}</p>${h ? `<button class="btn-main" data-a="start" ${ok ? '' : 'disabled'}>Lancer la manche</button>` : '<p class="wait2">L’hôte lance la manche.</p>'}</div>`;
  }
  const toR = v => Math.round(C.RMIN * Math.pow(C.RMAX / C.RMIN, v / 100) / 10) * 10, fromR = r => 100 * Math.log(r / C.RMIN) / Math.log(C.RMAX / C.RMIN);
  function zoneEdit() {
    return `<div class="hudtop"><div class="card tip">Glisse la carte pour déplacer la zone.</div></div>
      <div class="hudbot"><div class="side"><button class="ico" data-a="zhere" aria-label="Centrer sur ma position">${ic('aim')}</button><button class="ico" data-a="fond" aria-label="Changer le fond de carte">${ic('layers')}</button></div>
      <div class="card"><div class="zr"><span>Largeur</span><b id="zr">${C.fmtDist(ui.zone.r * 2)}</b></div><input type="range" id="zs" min="0" max="100" step="1" value="${fromR(ui.zone.r)}" aria-label="Largeur de la zone">
      <div class="row two"><button class="btn-soft" data-a="zcancel">Annuler</button><button class="btn-main" data-a="zok">Valider la zone</button></div></div></div>`;
  }

  const ROLE = { H: 'Chasseur', R: 'Fuyard', A: 'Arbitre', X: 'Attrapé·e' };
  function gameView() {
    const g = S.game, r = C.role(S, myId) || 'A', el = C.elapsed(S, now()), ph = C.phase(S, now()), tg = g.tags.find(t => t.id === myId), mine = g.tags.filter(t => t.by === myId && r === 'H');
    let act = '';
    if (g.pause) {
      const s = g.pause.sos;
      act = `<div class="card alert"><h2>${s ? nm(g.pause.by) + ' demande de l’aide' : 'Partie en pause'}</h2><p>${s ? (s.lat != null ? (pos && g.pause.by !== myId ? 'À ' + C.fmtDist(C.dist(pos, s)) + ' de toi. ' : '') + 'Sa position est sur la carte.' : 'Sa position n’est pas connue.') : 'Le chrono est arrêté, personne ne bouge.'}</p>
        ${s && s.lat != null && g.pause.by !== myId ? '<button class="btn-soft" data-a="sosview">Voir sur la carte</button>' : ''}${isHost() || g.pause.by === myId ? '<button class="btn-main" data-a="resume">Reprendre la partie</button>' : '<p class="mut">L’hôte relancera la partie.</p>'}</div>`;
    } else if (tg) act = `<div class="card alert R"><h2>${nm(tg.by)} t’a attrapé·e ?</h2><div class="row two"><button class="btn-soft" data-a="tagno">Non, raté</button><button class="btn-main" data-a="tagyes">Oui, je suis pris·e</button></div></div>`;
    else if (r === 'H' && ph === 'hide') act = `<div class="card big H"><p>Ferme les yeux et compte. Les fuyards se cachent encore</p><div class="count" id="cnt"></div></div>`;
    else if (r === 'H') act = mine.length ? mine.map(t => `<div class="card"><p>${nm(t.id)} doit confirmer sur son téléphone.</p><div class="row two"><button class="btn-soft" data-a="untag" data-id="${t.id}">Annuler</button></div></div>`).join('')
      : `<div class="row"><button class="btn-main H" data-a="tagask">J’ai attrapé quelqu’un</button>${g.cfg.jokers ? `<button class="btn-soft fit" data-a="radar" ${g.radar ? 'disabled' : ''}>${g.radar ? 'Radar utilisé' : 'Radar'}</button>` : ''}</div>`;
    else if (r === 'R') act = `<div class="row">${ph === 'hunt' ? '<button class="btn-main R" data-a="caughtask">On m’a attrapé·e</button>' : '<div class="card big R"><p>Cache-toi ! Les chasseurs partent dans</p><div class="count" id="cnt"></div></div>'}${g.cfg.jokers ? `<button class="btn-soft fit" data-a="joker" ${g.jk[myId] ? 'disabled' : ''}>${g.jk[myId] ? C.JOKERS[g.jk[myId].k] + (C.jokerPending(g, myId, el) ? ' prêt' : ' utilisé') : 'Joker'}</button>` : ''}</div>`;
    else act = `<div class="card"><p>${r === 'X' ? 'Tu es pris·e. Suis la fin de la manche ici, sans rien souffler aux autres.' : 'Tu vois tout le monde. Ne souffle rien !'}</p></div>`;
    return `<div class="hudtop"><div class="bar ${r}"><span class="dot ${connected ? 'on' : ''}"></span><b class="rl">${ROLE[r]}</b><span class="tm" id="tm"></span><button class="ico" data-a="menu" aria-label="Menu">${ic('menu')}</button></div>
      <div class="strip"><span id="st1"></span><span id="st2"></span></div><div id="warn" class="warn" hidden></div></div>
      <div class="hudbot"><div class="side"><button class="ico" data-a="help" aria-label="Besoin d’aide">${ic('help')}</button><button class="ico" data-a="fond" aria-label="Changer le fond de carte">${ic('layers')}</button>${g.z ? `<button class="ico" data-a="seez" aria-label="Voir toute la zone">${ic('zone')}</button>` : ''}<button class="ico" data-a="follow" aria-label="Me suivre sur la carte">${ic('aim')}</button><button class="ico" data-a="pocket" aria-label="Mode poche">${ic('pocket')}</button></div>${act}</div>`;
  }
  // textes qui changent chaque seconde
  function hud() {
    if (!S || !S.game || S.game.end || !me() || !L0) return;
    const g = S.game, el = C.elapsed(S, now()), h = g.cfg.hide * C.MIN, r = C.role(S, myId), hide = el < h;
    const left = hide ? h - el : C.total(S) - el; txt('tm', clock(left)); txt('cnt', clock(h - el)); txt('pktm', clock(left));
    const np = C.nextPing(g, el), rs = C.of(S, 'R').length;
    txt('st1', hide ? 'On se cache' : plural(rs, 'fuyard') + ' en jeu');
    txt('st2', np ? 'Signalement dans ' + clock(np - el) : g.cfg.ping ? 'Plus de signalement' : 'Aucun signalement');
    const w = $('warn'); if (!w) return;
    let m = '', bad = true; const o = L0.out[myId], nz = C.nextZone(g, el), z = C.zoneAt(g, el), plays = r === 'R' || r === 'H';
    if (plays && !pos) m = geoErr || 'Recherche du GPS…';
    else if (plays && now() - pos.t > 60000) m = 'GPS perdu depuis ' + lasted(now() - pos.t) + '. Va à découvert.';
    else if (r === 'R' && o && !g.pause) { const t = el - o.since; m = `Hors zone, reviens (${C.fmtDist(Math.max(1, C.dist(pos, z) - z.r))}) ! ` + (t < C.OUT_SEEN ? 'Visible dans ' + clock(C.OUT_SEEN - t) : 'Ils te voient. Éliminé·e dans ' + clock(C.OUT_DEAD - t)); }
    else if (nz) { m = 'Couvre-feu dans ' + clock(nz.left) + (r === 'R' && pos && C.dist(pos, nz) > nz.r ? ', rejoins le cercle rouge à ' + C.fmtDist(C.dist(pos, nz) - nz.r) : ''); bad = r === 'R'; }
    else if (r === 'R' && L0.close && !hide) m = 'Un chasseur est tout près…';
    else if (!connected) m = 'Hors ligne, reconnexion…';
    w.hidden = !m; w.className = 'warn' + (bad ? ' bad' : ''); if (w.textContent !== m) w.textContent = m;
    if (ui.pocket) { const t = g.tags.some(x => x.id === myId) ? 'Capture à confirmer : déverrouille' : g.pause ? 'Partie en pause : déverrouille' : m; if (t) txt('pkmsg', t); }
  }
  const pocket = () => `<div class="pocket"><div class="pkr">${ROLE[C.role(S, myId)] || ''}</div><div class="pkt" id="pktm"></div><div class="pkm" id="pkmsg">Mode poche : l’écran reste noir mais ta position part toujours. Ne verrouille pas le téléphone.</div><div class="unl"><span>Glisse jusqu’au bout pour rouvrir</span><input type="range" id="unl" min="0" max="100" value="0" aria-label="Glisser pour rouvrir"></div></div>`;

  function endView() {
    const g = S.game, res = C.results(S), w = g.end.win, d = id => { const o = val('t-' + id); return o ? C.fmtDist(o.d) + ' parcourus' : ''; };
    const rp = ui.replay || (ui.replay = { t: g.end.el / 1000, on: false }), any = S.players.some(p => val('t-' + p.id)), sw = id => `<i class="sw" style="background:${trackColor(id)}"></i>`;
    const line = (id, a) => `<li>${sw(id)}<span class="pn">${nm(id)}${C.winner(S, id) ? ' <small>gagne</small>' : ''}<em>${d(id)}</em></span><b>${a}</b></li>`;
    return `${topbar()}<div class="wrap body"><h2 class="verdict ${w || ''}">${w === 'R' ? 'Les fuyards ont tenu !' : w === 'H' ? 'Tous attrapés !' : 'Manche arrêtée'}</h2>
      ${any ? `<div class="replay"><button class="ico" id="rpb" data-a="rplay" aria-label="Revoir la manche">${ic(rp.on ? 'stop' : 'play')}</button><input type="range" id="rps" min="0" max="${g.end.el / 1000}" step="any" value="${rp.t}" aria-label="Moment de la manche"><span id="rpt">${clock(rp.t * 1000)}</span></div>` : '<p class="mut">Les tracés arrivent des téléphones…</p>'}
      <h2>Fuyards</h2><ul class="list">${res.runners.map(x => line(x.id, x.free ? 'libre' : 'tenu ' + lasted(x.el) + (x.why === 'zone' ? '<br><small>hors zone</small>' : x.by ? '<br><small>pris par ' + nm(x.by) + '</small>' : ''))).join('')}</ul>
      <h2>Chasseurs</h2><ul class="list">${res.hunters.map(x => line(x.id, plural(x.n, 'prise'))).join('')}</ul>
      <p class="mut">Les tracés sont effacés à la manche suivante ou quand chacun quitte la partie.</p></div>
      <div class="foot">${isHost() ? '<button class="btn-main" data-a="lobby">Préparer une autre manche</button>' : '<p class="wait2">L’hôte prépare la suite.</p>'}</div>`;
  }

  const url = () => location.origin + location.pathname + '#' + code;
  function drawQR(im) { try { const q = qrcode(0, 'M'); q.addData(url()); q.make(); im.src = q.createDataURL(6, 0); } catch (e) { im.remove(); } }
  function sheet() {
    const k = ui.sheet.k, g = S && S.game, close = '<button class="btn-soft" data-a="close">Fermer</button>';
    if (k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p><b>Se cacher.</b> L’hôte place une zone sur la carte. Les fuyards ont quelques minutes d’avance pour s’y cacher, les chasseurs comptent les yeux fermés.</p>
      <p><b>Chasser.</b> Toutes les quelques minutes, un signalement montre aux chasseurs où était chaque fuyard, et depuis combien de temps. Les fuyards ne voient jamais les chasseurs. Chaque camp voit les siens en direct.</p>
      <p><b>Attraper.</b> En vrai : une main sur l’épaule. Le chasseur touche « J’ai attrapé quelqu’un », le fuyard confirme.</p>
      <p><b>La zone rétrécit.</b> Hors zone 30 secondes, les chasseurs te voient en direct. Hors zone 2 minutes, tu es pris·e.</p>
      <p><b>Jokers.</b> Chaque fuyard en a un : le leurre envoie un faux endroit au prochain signalement, le brouillage n’envoie rien. Les chasseurs partagent un radar, qui déclenche un signalement immédiat.</p>
      <p><b>Gagner.</b> Les fuyards gagnent s’il en reste un à la fin du chrono. En infection, chaque fuyard pris rejoint les chasseurs.</p>
      <p><b>Le téléphone.</b> Verrouillé, il n’envoie plus ta position. Pour courir, passe en mode poche : écran noir, mais toujours actif. Si un téléphone ne répond plus, les chasseurs voient sa dernière position connue.</p>
      <p><b>Seul·e ?</b> Ajoute des robots : ils se promènent dans la zone sur la carte, et tu les attrapes en arrivant à moins de ${C.BOT_TAG_M} m.</p></div>${close}`;
    if (k === 'share') return `<h2>Inviter</h2><div class="bigcode">${esc(code)}</div><img class="qr" id="qrimg" alt="QR code de la partie"><button class="btn-main" data-a="sharego">Partager le lien</button>${close}`;
    if (k === 'menu') {
      const run = S && C.running(S);
      return `<h2>Menu</h2><div class="stack">${run ? '<button class="btn-soft" data-a="rules">Règles</button><button class="btn-soft" data-a="share">Inviter</button>' : ''}<button class="btn-soft" data-a="son">Son : ${soundOn() ? 'activé' : 'coupé'}</button>
        ${run && isHost() ? `${g.pause ? '' : '<button class="btn-soft" data-a="pause">Mettre en pause</button>'}<button class="btn-soft" data-a="judge">Déclarer un fuyard attrapé</button><button class="btn-soft" data-a="stopask">Arrêter la manche</button>` : ''}
        ${!run ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
        ${isHost() ? '' : '<button class="btn-soft" data-a="takehost">Devenir l’hôte</button>'}
        <button class="btn-soft danger" data-a="quitask">Quitter la partie</button>${isHost() ? '<button class="btn-soft danger" data-a="closeask">Fermer la partie pour tous</button>' : ''}${close}</div>`;
    }
    if (k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(me().name)}"><button class="btn-main" data-a="rename">Enregistrer</button>`;
    if (k === 'confirm') return `<h2>${esc(ui.sheet.t)}</h2><p>${esc(ui.sheet.d || '')}</p><div class="row two"><button class="btn-soft" data-a="close">Annuler</button><button class="btn-main" data-a="yes">${esc(ui.sheet.y)}</button></div>`;
    if (!g || g.end) return '';
    if (k === 'tag' || k === 'judge') return `<h2>${k === 'tag' ? 'Qui as-tu attrapé ?' : 'Qui est attrapé·e ?'}</h2><div class="stack">${C.of(S, 'R').map(p => `<button class="btn-soft" data-a="${k === 'tag' ? 'tag' : 'judged'}" data-id="${p.id}">${esc(p.name)}</button>`).join('')}${close}</div>`;
    if (k === 'caught') return `<h2>Qui t’a attrapé·e ?</h2><div class="stack">${C.of(S, 'H').map(p => `<button class="btn-soft" data-a="caught" data-id="${p.id}">${esc(p.name)}</button>`).join('')}<button class="btn-line" data-a="close">Personne, je continue</button></div>`;
    if (k === 'joker') return `<h2>Ton joker</h2><p>Un seul par manche.</p><div class="stack">${Object.keys(C.JOKERS).map(j => `<button class="opt" data-a="usejoker" data-v="${j}"><b>${C.JOKERS[j]}</b><span>${C.JOKER_D[j]}</span></button>`).join('')}${close}</div>`;
    if (k === 'help') return `<h2>Besoin d’aide</h2><p>En cas d’urgence, appelle les secours et donne ta position.</p><div class="coords">${pos ? pos.lat.toFixed(5) + ', ' + pos.lng.toFixed(5) + '<small>précision ' + pos.acc + ' m</small>' : 'Position inconnue'}</div><div class="stack"><a class="btn-main danger" href="tel:112">Appeler le 112</a><button class="btn-soft hold" id="sos"><span>Appuie 2 secondes : prévenir tous les joueurs</span></button><p class="mut">La partie s’arrête pour tout le monde et ta position s’affiche sur leur carte.</p>${close}</div>`;
    return '';
  }
  const ask = (t, d, y, fn) => { ui.sheet = { k: 'confirm', t, d, y }; ui.yes = fn; render(); };
  const open = (k, o) => { ui.sheet = Object.assign({ k }, o); render(); };

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id]; if (m) { e.preventDefault(); act(m, e.target); } }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); } });
  $app.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el || (el.classList.contains('sheet-bg') && e.target !== el)) return; act(el.dataset.a, el); });
  $app.addEventListener('input', e => {
    if (e.target.id === 'zs') { ui.zone.r = toR(+e.target.value); txt('zr', C.fmtDist(ui.zone.r * 2)); fitZone(); }
    if (e.target.id === 'rps') { ui.replay.t = +e.target.value; ui.replay.on = false; $('rpb').innerHTML = ic('play'); txt('rpt', clock(ui.replay.t * 1000)); drawMap(); }
    if (e.target.id === 'unl' && +e.target.value > 94) { ui.pocket = false; render(); }
  });
  $app.addEventListener('change', e => { if (e.target.id === 'unl') e.target.value = 0; });
  // pendant qu'on règle la zone, le centre reste celui choisi même si la carte s'ajuste
  function fitZone() { const z = ui.zone, keep = { lat: z.lat, lng: z.lng }; map.setView([z.lat, z.lng], Math.min(18, map.getBoundsZoom(bounds(z), false, L.point(30, 190))), { animate: false }); Object.assign(z, keep); drawMap(); }
  let holdT = null;
  const holdEnd = () => { clearTimeout(holdT); holdT = null; const b = $('sos'); if (b) b.classList.remove('go'); };
  $app.addEventListener('pointerdown', e => {
    const b = e.target.closest('#sos'); if (!b) return; b.classList.add('go');
    holdT = setTimeout(() => { holdEnd(); ui.sheet = null; const p = pos && { lat: pos.lat, lng: pos.lng }; commit((s, t) => { const g = s.game; if (!C.running(s)) return false; if (g.pause) { g.pause.by = myId; g.pause.sos = p || {}; } else C.pause(s, myId, t, p || {}); }).then(render); }, 2000);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => $app.addEventListener(k, holdEnd));
  $app.addEventListener('contextmenu', e => { if (e.target.closest('#sos')) e.preventDefault(); });

  function act(a, el) {
    const v = id => ($(id) || {}).value || '', id = el.dataset.id;
    switch (a) {
      case 'create': { const n = v('nm').trim(); if (!n) { toast('Entre ton prénom.'); $('nm').focus(); return; } store.set('name', n); createRoom(n); break; }
      case 'join': { const c = v('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Entre le code de la partie (6 caractères).'); const n = v('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = v('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit((s, t) => C.join(s, myId, n, t)); break; }
      case 'leave': leave(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.yes; ui.sheet = null; ui.yes = null; render(); if (f) f(); break; }
      case 'rules': case 'menu': case 'share': case 'help': case 'joker': case 'judge': open(a); break;
      case 'sharego': { const u = url(); if (navigator.share) navigator.share({ title: 'Planque-toi !', text: 'Viens jouer à cache-cache GPS avec nous !', url: u }).catch(() => {}); else navigator.clipboard.writeText(u).then(() => toast('Lien copié.'), () => toast(u)); break; }
      case 'son': store.set('son', !soundOn()); render(); break;
      case 'renameask': open('rename'); break;
      case 'rename': { const n = v('rn').trim(); ui.sheet = null; if (n) { store.set('name', n); commit(s => C.rename(s, myId, n)); } render(); break; }
      case 'takehost': ask('Devenir l’hôte ?', 'À faire si l’hôte est parti ou n’a plus de batterie.', 'Devenir l’hôte', () => commit(s => { s.hostId = myId; })); break;
      case 'quitask': ask('Quitter la partie ?', 'Ta position et ton tracé sont effacés.', 'Quitter', () => { if (L0) L0.done = true; wipe([myId]); commit((s, t) => C.removePlayer(s, myId, t)).then(leave); }); break;
      case 'closeask': ask('Fermer la partie pour tous ?', 'La partie, les positions et les tracés sont effacés.', 'Fermer', () => { wipe(S.players.map(p => p.id)); room.remove().then(leave); }); break;
      case 'kick': ask('Retirer ' + C.nameOf(S, id) + ' ?', '', 'Retirer', () => { wipe([id]); commit((s, t) => C.removePlayer(s, id, t)); }); break;
      // salon
      case 'geo': geoErr = ''; watch(true); keepAwake(); render(); break;
      case 'wish': commit(s => C.setWish(s, myId, el.dataset.v)); break;
      case 'cycle': commit(s => { const w = Object.keys(C.WISHES), p = C.player(s, id); if (!p) return false; const l = p.bot ? w.slice(0, 3) : w; C.setWish(s, id, l[(l.indexOf(p.wish) + 1) % l.length]); }); break;
      case 'bot': commit(s => C.addBot(s, 'auto')); break;
      case 'set': commit(s => C.setSettings(s, { [el.dataset.k]: el.dataset.v })); break;
      case 'more': ui.more = !ui.more; render(); break;
      case 'zone': {
        const z = S.zone || Object.assign({ r: S.zr || 300 }, pos ? { lat: pos.lat, lng: pos.lng } : { lat: 46.6, lng: 2.4 }), known = S.zone || pos;
        ui.zone = { lat: z.lat, lng: z.lng, r: z.r }; render();
        Object.assign(ui.zone, { lat: z.lat, lng: z.lng }); // l'ouverture de la carte a pu décaler le centre
        if (known) fitZone(); else { map.setView([z.lat, z.lng], 6); toast('Zoome sur l’endroit où vous jouez.'); }
        break;
      }
      case 'zhere': if (!pos) { watch(true); return toast('Recherche de ta position…'); } Object.assign(ui.zone, { lat: pos.lat, lng: pos.lng }); fitZone(); break;
      case 'zcancel': ui.zone = null; render(); break;
      case 'zok': { const z = ui.zone; ui.zone = null; commit(s => C.setZone(s, z)).then(render); break; }
      case 'start': { const miss = S.players.filter(p => !p.gps && p.wish !== 'A'); const go = () => { wipe(S.players.map(p => p.id)); commit((s, t) => C.start(s, t)); }; if (miss.length) ask('Lancer quand même ?', 'Sans position GPS : ' + miss.map(p => p.name).join(', ') + '.', 'Lancer', go); else go(); break; }
      // manche
      case 'fond': { const l = Object.keys(FONDS), k = l[(l.indexOf(layerKind) + 1) % l.length]; setLayer(k); toast('Carte : ' + FONDS[k] + (k === 'sat' ? ' (France)' : '')); break; }
      case 'follow': if (!pos) return toast('Position pas encore trouvée.'); follow = true; map.setView([pos.lat, pos.lng], Math.max(17, map.getZoom()), { animate: false }); break;
      case 'seez': follow = false; fitted = ''; drawMap(); break;
      case 'pocket': ui.pocket = true; ui.sheet = null; keepAwake(); render(); break;
      case 'tagask': { const l = C.of(S, 'R'); if (l.length === 1) act('tag', { dataset: { id: l[0].id } }); else open('tag'); break; }
      case 'tag': ui.sheet = null; render(); commit((s, t) => C.tag(s, myId, id, t)); break;
      case 'untag': commit(s => C.untag(s, id, myId)); break;
      case 'tagyes': commit((s, t) => C.answer(s, myId, true, t)); break;
      case 'tagno': commit((s, t) => C.answer(s, myId, false, t)); break;
      case 'caughtask': open('caught'); break;
      case 'caught': ui.sheet = null; commit((s, t) => C.caught(s, myId, id, 'pris', t)); break;
      case 'judged': ui.sheet = null; render(); commit((s, t) => C.caught(s, id, null, 'pris', t)); break;
      case 'radar': ask('Lancer le radar ?', 'Un signalement immédiat de tous les fuyards. Une seule fois pour toute l’équipe.', 'Lancer', () => commit((s, t) => C.useRadar(s, myId, t))); break;
      case 'usejoker': ui.sheet = null; render(); commit((s, t) => C.useJoker(s, myId, el.dataset.v, t)).then(ok => { if (ok) toast(C.JOKERS[el.dataset.v] + ' prêt pour le prochain signalement.'); }); break;
      case 'pause': ui.sheet = null; commit((s, t) => C.pause(s, myId, t)); break;
      case 'resume': commit((s, t) => C.resume(s, t)); break;
      case 'sosview': { const s = S.game.pause && S.game.pause.sos; if (s) { follow = false; map.setView([s.lat, s.lng], 17); } break; }
      case 'stopask': ask('Arrêter la manche ?', 'Personne ne gagne, on passe au bilan.', 'Arrêter', () => commit((s, t) => C.finish(s, t))); break;
      // fin
      case 'rplay': { const rp = ui.replay, T = S.game.end.el / 1000; rp.on = !rp.on; if (rp.on && rp.t >= T) rp.t = 0; $('rpb').innerHTML = ic(rp.on ? 'stop' : 'play'); break; }
      case 'lobby': wipe(S.players.map(p => p.id)); commit(s => C.toLobby(s)); break;
    }
  }
  
  // démarrage : lien #CODE ou dernière partie
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, ''), last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) { if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '')); else render(); }
  else if (last) enterRoom(last, null);
  else render();
  window.__plq = { get state() { return S; }, get pos() { return pos; }, get run() { return L0; }, myId, ui, chans, get map() { return map; } };
}
