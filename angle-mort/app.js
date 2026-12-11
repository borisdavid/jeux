/* Angle Mort — interface téléphone.
   La salle (joueurs, réglages, victoires) est synchronisée par transactions. Pendant la partie, le téléphone envoie
   seulement ses commandes (déplacement, visée, tir) ; l'arbitre (la TV, sinon le téléphone de l'hôte) fait tourner
   le match et publie l'état 20 fois par seconde. Le téléphone anticipe son propre déplacement pour qu'il réponde tout de suite,
   et n'affiche les autres que dans son cône de vision. */
{
  const C = window.AM, D = window.AMDraw;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('am.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('am.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  const ui = { sheet: null };
  let tv = null;            // dernier signe de vie de l'écran TV { dev, ts }
  let lastSim = performance.now(), evSeen = {}, simMsg = null;
  let solo = null;          // entraînement contre les robots : { S, arb }
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const sw = col => `<span class="sw" style="background:${C.COLS[col] ? C.COLS[col][0] : '#888'}"></span>`;
  const swId = id => `<span class="sw" style="background:${cur() ? C.colOf(cur(), id) : '#888'}"></span>`;
  const cur = () => solo ? solo.S : S;

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

  // le terrain : un seul canvas, posé dans la page de jeu
  const cv = document.createElement('canvas'); cv.className = 'arena';
  const view = new D.View(cv, 'phone');
  view.onHurt = () => vib(40);

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (S) { toast('La salle a été fermée.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast('Salle introuvable : vérifie le code.'); leave(); return;
    }
    if (pendingCreate) {
      if (s.hostId !== myId) { const c = pendingCreate; pendingCreate = null; createRoom(c.players[0].name); return; }
      pendingCreate = null;
    }
    const old = S; S = s;
    if (pendingName && !C.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => C.join(st, myId, n)).then(ok => { if (!ok) render(); });
      return;
    }
    pendingName = null;
    const r = S.round;
    if (r && (!old || !old.round || old.round.id !== r.id)) { lastSim = performance.now(); resetPlay(); }
    if (r && r.over && old && old.round && old.round.id === r.id && !old.round.over && r.rank && r.rank[0] === myId) vib([60, 40, 60, 40, 120]);
    render();
  }
  function onSim(m) {
    if (!m) return;
    const r = curRound();
    if (r && m.r === r.id) lastSim = performance.now();
    view.feed(m);
    if (r && m.r === r.id) { simMsg = m; reconcile(m); events(m); }
  }
  // les événements de la partie : éliminations, objets ramassés, fin
  function events(m) {
    const r = curRound(), St = cur(); if (!r || !St) return;
    const me = m.ids.indexOf(solo ? 'me' : myId), seen = evSeen[m.r] || 0;
    const who = i => C.nameOf(St, m.ids[i]);
    (m.ev || []).forEach(e => {
      if (e.n <= seen) return;
      evSeen[m.r] = Math.max(evSeen[m.r] || 0, e.n);
      if (!seen && m.k > 6) return; // arrivé en cours de route : on ne rejoue pas les anciens
      if (e.k === 'kill') {
        feed(e, m, St);
        if (e.v === me) { vib(300); pop(e.a >= 0 && e.a !== me ? 'Éliminé·e' : 'Oups…', 'warn', e.a >= 0 && e.a !== me ? 'par ' + who(e.a) + ' (' + C.WEAPONS[e.w].name.toLowerCase() + ')' : 'ta propre explosion'); }
        else if (e.a === me) { vib([30, 30, 60]); pop('Touché !', '', who(e.v) + ' est à terre'); }
      } else if (e.k === 'pick' && e.i === me) {
        vib(25);
        if (e.t === C.SOIN) pop(C.ITEM.soin.ico + ' Soigné·e', '', '+' + C.ITEM.soin.heal + ' points de vie');
        else pop(C.WEAPONS[e.t].ico + ' ' + C.WEAPONS[e.t].name, '', C.WEAPONS[e.t].ammo + ' munitions');
      } else if (e.k === 'empty' && e.i === me) pop('Plus de munitions', 'warn', 'retour au pistolet');
      else if (e.k === 'end') { const w = e.i; if (w >= 0) pop(w === me ? 'Victoire !' : 'Fin de la partie', w === me ? '' : 'warn', w === me ? 'tu as le plus de frags' : who(w) + ' gagne'); }
    });
  }
  // le fil des éliminations, en haut de l'écran
  function feed(e, m, St) {
    const el = document.getElementById('kfeed'); if (!el) return;
    const id = i => m.ids[i];
    const d = document.createElement('div');
    d.innerHTML = e.a >= 0 && e.a !== e.v
      ? `${swId(id(e.a))}<b>${esc(C.nameOf(St, id(e.a)))}</b> ${C.WEAPONS[e.w].ico} ${swId(id(e.v))}${esc(C.nameOf(St, id(e.v)))}`
      : `💀 ${swId(id(e.v))}${esc(C.nameOf(St, id(e.v)))}`;
    el.appendChild(d); while (el.children.length > 3) el.firstChild.remove();
    setTimeout(() => d.remove(), 4000);
  }

  // fn(copie, heure serveur) modifie la copie ; renvoyer false annule sans message
  function commit(fn) {
    if (solo) { fn(solo.S, now()); render(); return Promise.resolve(true); }
    if (!S || !room) return Promise.resolve(false);
    return room.commit(c => {
      const next = clone(c);
      if (fn(next, now()) === false) throw SILENT;
      next.v = c.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (r.error && !r.error.silent) toast(r.error.user ? r.error.message : 'Erreur : ' + (r.error.message || r.error)); return false; }
      render(); return true;
    });
  }

  function newCode() { return Array.from({ length: 4 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); }
  function createRoom(name) { const c = newCode(); enterRoom(c, null, C.newRoom(c, myId, name, Date.now())); }
  let offs = [];
  function enterRoom(c, asName, create) {
    if (room) { offs.forEach(f => f()); room.close(); }
    stopSolo();
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false; view.reset();
    store.set('room', c);
    if (location.hash !== '#' + c) history.replaceState(null, '', location.pathname + location.search + '#' + c);
    room = Sync.open(c, {
      onState, onConn: on => { connected = on; document.querySelectorAll('.dot').forEach(d => d.classList.toggle('on', on)); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    offs = [room.sub('sim', onSim), room.sub('tv', v => { const was = !!tvDev(); tv = v; if (was !== !!tvDev() && !playing()) render(); })];
    render(); keepAwake();
  }
  function leave() {
    if (room) { offs.forEach(f => f()); offs = []; room.close(); room = null; }
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null; tv = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (code || solo)) { keepAwake(); if (room) room.reconnect(); } });

  // l'arbitre : actif seulement si la partie m'est confiée (pas de TV)
  const arb = new AMArbiter({
    room: { pub: (ch, o) => room && room.pub(ch, o), sub: (ch, fn) => room ? room.sub(ch, fn) : () => {} },
    dev: myId, getS: () => solo ? null : S, commit: fn => commit(fn),
    local: () => ({ id: myId, inp: input() }), onMsg: m => onSim(m)
  });
  const tvDev = () => tv && tv.dev && now() - (tv.ts || 0) < 6000 ? tv.dev : null;
  setInterval(() => {
    if (!S || !room || solo) return;
    AMChores({ S, dev: myId, lastSim, commit });
  }, 500);

  /* ---------- Mes commandes ---------- */
  function playing() { const r = S && S.round; return !solo && r && !r.over && C.player(S, myId) ? r : null; }
  function curRound() { return solo ? solo.S.round : S && S.round; }
  // les deux manettes : gauche = se déplacer, droite = viser (tir quand on pousse au bout)
  const JR = 58, FIRE_AT = 0.62;
  const sticks = { move: null, aim: null }; // { id, x, y, kx, ky }
  const keys = {};
  let mouse = null, mouseDown = false, tapFire = 0, aimA = null;
  function resetPlay() { sticks.move = sticks.aim = null; mouseDown = false; local = null; hist = []; rtt = 120; pingSeen = 0; sent = null; aimA = null; simMsg = null; }
  function input() {
    let mx = 0, my = 0, f = false;
    if (sticks.move) { mx = sticks.move.kx; my = sticks.move.ky; if (Math.hypot(mx, my) < 0.15) mx = my = 0; }
    const kx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), ky = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
    if (kx || ky) { const l = Math.hypot(kx, ky); mx = kx / l; my = ky / l; }
    if (sticks.aim) {
      const l = Math.hypot(sticks.aim.kx, sticks.aim.ky);
      if (l > 0.22) aimA = Math.atan2(sticks.aim.ky, sticks.aim.kx);
      if (l >= FIRE_AT) f = true;
    } else if (mouse && local) {
      const p = meScreen(); if (p) aimA = Math.atan2(mouse.y - p.y, mouse.x - p.x);
    } else if (mx || my) aimA = Math.atan2(my, mx);
    if (mouseDown || keys.f || performance.now() < tapFire) f = true;
    return { mx: Math.round(mx * 10) / 10, my: Math.round(my * 10) / 10, a: aimA, f };
  }
  let sent = null, sentAt = 0;
  function sendInput() {
    const r = playing(); if (!r || !room || r.auth === myId) return;
    const i = input(), t = performance.now();
    const pk = { r: r.id, mx: Math.round(i.mx * 100), my: Math.round(i.my * 100), a: i.a == null ? null : Math.round(i.a * 50) * 2, f: i.f ? 1 : 0 };
    const same = sent && sent.mx === pk.mx && sent.my === pk.my && sent.a === pk.a && sent.f === pk.f;
    if ((!same && t - sentAt > 45) || t - sentAt > 300) { sent = pk; sentAt = t; room.pub('i-' + myId, Object.assign({ c: Math.round(t) }, pk)); }
  }
  // la manette se pose là où le doigt touche
  function bindPads(el) {
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') { mouseDown = e.button === 0; return; }
      e.preventDefault();
      const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      const side = x < b.width / 2 ? 'move' : 'aim';
      if (sticks[side]) return;
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      const ox = Math.max(JR + 6, Math.min(b.width - JR - 6, x)), oy = Math.max(JR + 6, Math.min(b.height - JR - 6, y));
      sticks[side] = { id: e.pointerId, x: ox, y: oy, kx: 0, ky: 0, t0: performance.now(), far: false };
      moveStick(sticks[side], x, y);
      vib(6);
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') { const b = el.getBoundingClientRect(); mouse = { x: e.clientX - b.left, y: e.clientY - b.top }; return; }
      const b = el.getBoundingClientRect();
      ['move', 'aim'].forEach(k => { const s = sticks[k]; if (s && s.id === e.pointerId) moveStick(s, e.clientX - b.left, e.clientY - b.top); });
    });
    const up = e => {
      if (e.pointerType === 'mouse') { mouseDown = false; return; }
      ['move', 'aim'].forEach(k => {
        const s = sticks[k]; if (!s || s.id !== e.pointerId) return;
        // petite touche rapide à droite : un tir droit devant
        if (k === 'aim' && !s.far && performance.now() - s.t0 < 220) tapFire = performance.now() + 120;
        sticks[k] = null;
      });
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('mouseleave', () => { mouse = null; mouseDown = false; });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  function moveStick(s, x, y) {
    let dx = (x - s.x) / JR, dy = (y - s.y) / JR; const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    s.kx = dx; s.ky = dy; if (l > 0.3) s.far = true;
  }
  const KEYS = { ArrowLeft: 'l', q: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', z: 'u', w: 'u', ArrowDown: 'd', s: 'd', ' ': 'f' };
  document.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k && (playing() || solo)) { keys[k] = true; e.preventDefault(); } });
  document.addEventListener('keyup', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) keys[k] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; sticks.move = sticks.aim = null; mouseDown = false; });

  /* ---------- Anticipation de mon déplacement ----------
     Je bouge tout de suite sur mon écran ; quand l'arbitre répond, je compare sa position à la mienne d'il y a
     un aller-retour (le temps que mes commandes lui parviennent et reviennent), et je corrige l'écart en douceur. */
  let local = null, hist = [], rtt = 120, pingSeen = 0, lastT = 0;
  function myIndex(m) { return m ? m.ids.indexOf(solo ? 'me' : myId) : -1; }
  function reconcile(m) {
    const i = myIndex(m); if (i < 0) { local = null; return; }
    const h = m.p[i], dead = h[6] & C.F.dead, sx = h[0] / 2, sy = h[1] / 2, t = performance.now();
    const c = m.pg && m.pg[solo ? 'me' : myId];
    if (c && c > pingSeen) { pingSeen = c; const smp = Math.max(0, t - c); rtt = rtt * 0.8 + smp * 0.2; }
    if (dead || m.ph !== 'go') { local = dead ? null : { x: sx, y: sy, a: aimA != null ? aimA : h[2] / 100 }; hist = []; return; }
    if (!local) { local = { x: sx, y: sy, a: aimA != null ? aimA : h[2] / 100 }; hist = []; return; }
    // où étais-je il y a un aller-retour ?
    const want = t - rtt; let past = null;
    for (let k = hist.length - 1; k >= 0; k--) if (hist[k].t <= want) { past = hist[k]; break; }
    if (!past) past = hist[0] || local;
    const ex = sx - past.x, ey = sy - past.y, e = Math.hypot(ex, ey);
    if (e > 140) { local.x = sx; local.y = sy; hist = []; return; }
    if (e > 2) { [local.x, local.y] = C.slide(C.map(m.map), local.x, local.y, ex * 0.25, ey * 0.25, C.PR); hist.forEach(p => { p.x += ex * 0.25; p.y += ey * 0.25; }); }
  }
  function predict(t) {
    const m = simMsg, dt = Math.min(0.05, Math.max(0, (t - lastT) / 1000)); lastT = t;
    if (!m || !local) return;
    const i = input();
    if (i.a != null) local.a = i.a;
    if (m.ph === 'go' && (i.mx || i.my)) {
      let mx = i.mx, my = i.my; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      [local.x, local.y] = C.slide(C.map(m.map), local.x, local.y, mx * C.SPEED * dt, my * C.SPEED * dt, C.PR);
    }
    hist.push({ t, x: local.x, y: local.y }); while (hist.length && hist[0].t < t - 1500) hist.shift();
  }
  function meScreen() {
    if (!local) return null;
    const cam = view.camShown; if (!cam) return null;
    return { x: (local.x - cam.x) * view.sc / view.dpr + view.w / 2, y: (local.y - cam.y) * view.sc / view.dpr + view.h / 2 };
  }

  function pop(msg, cls, sub) {
    const el = document.getElementById('pop'); if (!el) return;
    el.innerHTML = esc(msg) + (sub ? `<small>${esc(sub)}</small>` : ''); el.className = 'popmsg show ' + (cls || '');
    clearTimeout(pop.t); pop.t = setTimeout(() => { el.className = 'popmsg'; }, 1700);
  }

  /* ---------- Dessin ---------- */
  function loop(t) {
    requestAnimationFrame(loop);
    const slot = document.getElementById('slot');
    if (!slot) return;
    if (cv.parentNode !== slot) slot.appendChild(cv);
    view.size(slot.clientWidth, slot.clientHeight);
    const r = curRound(), St = cur();
    predict(t);
    if (!solo) sendInput();
    const m = view.msg && r && view.msg.r === r.id ? view.msg : null;
    const me = myIndex(m);
    const joy = [];
    if (document.body.classList.contains('playing')) {
      const st = sticks.move, sa = sticks.aim;
      joy.push(st ? { x: st.x, y: st.y, kx: st.kx, ky: st.ky, r: JR, on: true } : { x: JR + 26, y: view.h - JR - 26, kx: 0, ky: 0, r: JR, on: false, label: 'bouger' });
      joy.push(sa ? { x: sa.x, y: sa.y, kx: sa.kx, ky: sa.ky, r: JR, on: true, fire: FIRE_AT, hot: Math.hypot(sa.kx, sa.ky) >= FIRE_AT } : { x: view.w - JR - 26, y: view.h - JR - 26, kx: 0, ky: 0, r: JR, on: false, fire: FIRE_AT, label: 'viser · tirer' });
      if (mouse || (window.Clavier && Clavier.on() && !st && !sa)) joy.length = 0;
    }
    if (m) {
      view.frame(t, { cols: m.ids.map(id => C.colOf(St, id)), names: m.ids.map(id => C.nameOf(St, id)), me, local: me >= 0 && local ? local : null, joy });
    } else view.frame(t, { joy });
    hud(r, m, me);
  }
  requestAnimationFrame(loop);
  // les infos en haut de l'écran
  let hudKey = '';
  function hud(r, m, me) {
    const el = document.getElementById('hud'); if (!el || !r) return;
    const St = cur();
    let left = '', mid = '', right = '', over = '';
    const cd = r.at - now();
    if (cd > 0) over = `<b class="cd">${Math.ceil(cd / 1000)}</b><span>Carte : ${esc(C.MAPS[r.map].name)}</span><span class="mut small"><span class="tch">Pouce gauche : bouger · pouce droit : viser, pousse au bout pour tirer</span><span class="kbd"><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches : bouger · souris : viser · clic ou <kbd>Espace</kbd> : tirer</span></span>`;
    if (!m) { mid = '<span class="mut">Connexion…</span>'; }
    else if (me >= 0) {
      const h = m.p[me], W = C.WEAPONS[h[4]], hp = h[3];
      left = `<div class="hp"><i style="width:${hp}%;background:${hp > 50 ? 'var(--kiwi)' : hp > 25 ? 'var(--gold)' : 'var(--red)'}"></i><span>${hp}</span></div>`;
      right = `<span class="wpn">${W.ico} ${esc(W.name)}${W.ammo ? ` <b>${h[5]}</b>` : ''}</span>`;
      const best = m.p.reduce((b, x, i) => !(x[6] & C.F.gone) && (b < 0 || x[10] > m.p[b][10]) ? i : b, -1);
      const mm = Math.floor(m.left / 60), ss = String(m.left % 60).padStart(2, '0');
      mid = `<span class="clock">${mm}:${ss}</span><span class="fr">${h[10]} <small>frag${Math.abs(h[10]) > 1 ? 's' : ''}</small>${best >= 0 && best !== me ? ` <small class="mut">· 1er ${esc(C.nameOf(St, m.ids[best]))} ${m.p[best][10]}</small>` : ''}</span>`;
      if (h[6] & C.F.dead && m.ph === 'go') over = `<b class="dead">À terre</b><span>Retour dans ${Math.max(1, Math.ceil(h[7] / 10))} s</span>`;
    }
    if (m && m.ph === 'end') over = '<b class="cd" style="font-size:34px">Fin !</b>';
    const html = `<div class="hl">${left}</div><div class="hm">${mid}</div><div class="hr">${right}</div>`;
    if (html !== hudKey) { hudKey = html; el.innerHTML = html; }
    const ov = document.getElementById('over');
    if (ov && ov.dataset.k !== over) { ov.dataset.k = over; ov.innerHTML = over; ov.classList.toggle('on', !!over); }
  }

  /* ---------- Entraînement contre les robots ---------- */
  function startSolo() {
    stopSolo();
    const nb = store.get('sbots', 3), mp = store.get('smap', 'hasard');
    const col = store.get('col', 0);
    const s = { players: [{ id: 'me', name: store.get('name', '') || 'Toi', col, wins: 0 }], settings: {}, round: null };
    s.round = { n: 1, id: 'solo-' + Date.now(), seed: (Math.random() * 2 ** 31) >>> 0, at: now() + 3000, auth: 'solo', map: C.pickMap(mp, store.get('slast', null)), time: store.get('stime', 3), frags: 0, ids: ['me'], bots: C.makeBots(nb, [col]), over: false };
    store.set('slast', s.round.map);
    solo = { S: s };
    resetPlay(); view.reset();
    solo.arb = new AMArbiter({
      room: { pub() {}, sub() { return () => {}; } }, dev: 'solo', getS: () => solo && solo.S,
      commit: fn => { fn(s, now()); setTimeout(() => { if (solo && solo.S === s) { ui.sheet = { k: 'soloend' }; render(); } }, 200); return Promise.resolve(true); },
      local: () => ({ id: 'me', inp: input() }), onMsg: m => onSim(m)
    });
    ui.sheet = null; render(); keepAwake();
  }
  function stopSolo() { if (solo) { solo.arb.destroy(); solo = null; view.reset(); resetPlay(); } }

  /* ---------- Écrans ---------- */
  let viewKey = '';
  function render() {
    const r = S && S.round;
    const key = solo ? 'solo' + solo.S.round.id : playing() ? 'play' + r.id : '';
    if (key && key === viewKey && !ui.sheet && !document.querySelector('.sheet-bg')) return;
    viewKey = key; hudKey = '';
    if (solo) $app.innerHTML = playView(true);
    else if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la salle ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else if (key) $app.innerHTML = playView(false);
    else if (r && r.over) $app.innerHTML = topbar() + `<div class="wrap">${resultView()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    const p = document.getElementById('pads'); if (p) bindPads(p);
    document.body.classList.toggle('playing', !!key);
  }

  function topbar() {
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la salle"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }
  const logo = `<div class="logo" aria-hidden="true"><svg viewBox="0 0 300 120" class="beam"><defs><radialGradient id="lg" cx="0" cy=".5" r="1"><stop offset="0" stop-color="#ffe6a6" stop-opacity=".75"/><stop offset="1" stop-color="#ffe6a6" stop-opacity="0"/></radialGradient></defs>
    <path d="M40 60 L300 4 L300 116 Z" fill="url(#lg)"/><rect x="150" y="18" width="34" height="34" fill="#596379"/><rect x="214" y="70" width="40" height="40" fill="#596379"/><circle cx="262" cy="36" r="11" fill="#ff5d5d"/><circle cx="40" cy="60" r="18" fill="#4fc3ff"/><rect x="50" y="56" width="26" height="8" fill="#20242e"/></svg><div class="word">Angle Mort</div></div>`;
  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><h1 class="sr">Angle Mort</h1>${logo}<p>Match à mort vu du dessus, un téléphone chacun.<br>Tu ne vois que ce qui est <b>devant toi</b> : les murs cachent les autres.<br>Ramasse les armes, surveille tes arrières.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la salle</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="16" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la salle</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle salle</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="16" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur salle (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle salle</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une salle</button></div>`}
      <div class="row"><button class="btn-soft" data-a="soloask">Contre des robots</button><button class="btn-line" data-a="rules">Les règles</button></div>
      <p class="mut small" style="text-align:center;margin-top:22px">1 à ${C.MAXP} joueurs (robots compris) · téléphone tenu à l’horizontale · écran TV facultatif</p></div>`;
  }
  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la salle</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="16" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }
  function players() {
    const r = S.round;
    return `<ul class="list">${S.players.slice().sort((a, b) => (b.wins || 0) - (a.wins || 0)).map(p => `<li>${p.id === myId ? `<button class="swb" data-a="colors" aria-label="Changer de couleur">${sw(p.col)}</button>` : sw(p.col)}
      <span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}</span>
      ${p.wins ? `<span class="tag">${p.wins} 🏆</span>` : ''}
      ${isHost() && p.id !== myId && !(r && !r.over) ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }
  function chips(a, opts, curV, dis) {
    return `<div class="chips">${opts.map(([v, l]) => `<button class="chip ${String(curV) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}" ${dis ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
  }
  function mapOpts() { return [['hasard', 'Au hasard']].concat(C.MKEYS.map(k => [k, C.MAPS[k].name])); }
  function settingsPanel() {
    const st = { ...C.DEF, ...S.settings }, dis = !isHost(), n = S.players.length, maxB = C.MAXP - n;
    const mp = C.MAPS[st.map];
    return `<div class="panel"><div class="kicker">Carte</div>${chips('map', mapOpts(), st.map, dis)}
      <p class="mut small" style="margin:8px 0 0">${mp ? esc(mp.txt) : 'Une carte différente à chaque partie.'}</p>
      <div class="kicker" style="margin-top:16px">Durée</div>${chips('time', Object.keys(C.TIMES).map(k => [k, C.TIMES[k]]), st.time, dis)}
      <div class="kicker" style="margin-top:16px">Victoire au bout de</div>${chips('frags', [[10, '10 frags'], [20, '20 frags'], [0, 'fin du temps']], st.frags, dis)}
      <div class="kicker" style="margin-top:16px">Robots</div>${chips('bots', [0, 1, 2, 3, 4, 5].filter(k => k <= maxB).map(k => [k, k ? String(k) : 'aucun']), Math.min(st.bots, maxB), dis)}
      <p class="mut small" style="margin:8px 0 0">Les robots complètent la partie (${C.MAXP} participants au plus).</p></div>`;
  }
  function lobby() {
    const n = S.players.length, st = { ...C.DEF, ...S.settings }, total = n + Math.min(st.bots, C.MAXP - n);
    return `<div class="panel" style="text-align:center"><div class="kicker">La salle</div>
        <p class="disp" style="font-size:30px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div>
        <p class="mut small" style="margin:10px 0 0">${tvDev() ? '📺 L’écran TV est branché : il montre toute la carte et fait tourner la partie.' : 'Facultatif : l’écran TV montre toute la carte et le cône de chacun, pour le public.'}</p></div>
      <h2>Joueurs (${n})</h2>${players()}
      <p class="mut small" style="margin:6px 0 0">Touche ta pastille pour changer de couleur. On peut rejoindre en pleine partie.</p>
      ${settingsPanel()}
      ${isHost() ? `<button class="btn-main" data-a="start" ${total < 2 ? 'disabled' : ''}>${total < 2 ? 'Ajoute un robot ou attends un joueur' : 'Lancer la partie'}</button>`
        : `<p class="mut" style="text-align:center">${nm(S.hostId)} lance la partie.</p>`}`;
  }
  function standings(r, St) {
    const ids = Object.keys(r.frags || {});
    const list = (r.rank && r.rank.length ? r.rank : ids).map(id => ({ id, f: r.frags[id] || 0, d: r.deaths[id] || 0 }));
    return `<ol class="list podium">${list.map((x, i) => `<li><span class="rk">${i + 1}</span>${swId(x.id)}<span class="grow">${esc(C.nameOf(St, x.id))}${x.id === myId || x.id === 'me' ? ' <span class="mut small">(toi)</span>' : ''}</span><span class="kd"><b>${x.f}</b> frag${Math.abs(x.f) > 1 ? 's' : ''} · ${x.d} mort${x.d > 1 ? 's' : ''}</span></li>`).join('')}</ol>`;
  }
  function resultView() {
    const r = S.round, w = r.rank && r.rank[0];
    const title = r.cancelled ? 'Partie annulée' : w === myId ? 'Tu gagnes la partie !' : w ? nm(w) + ' gagne la partie' : 'Partie terminée';
    return `<div class="result pop"><div class="kicker">Partie ${r.n} · ${esc(C.MAPS[r.map].name)}</div>${w === myId ? '<div class="crown">🏆</div>' : ''}<h1>${title}</h1>
      ${r.cancelled ? '<p class="mut">L’appareil qui faisait tourner la partie ne répond plus.</p>' : ''}</div>
      ${r.cancelled ? '' : standings(r, S)}
      ${isHost() ? '<div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-soft" data-a="lobby">Changer les réglages</button></div>'
        : `<p class="mut" style="text-align:center">${nm(S.hostId)} relance la partie.</p>`}
      <h2>Victoires</h2>${players()}`;
  }
  function playView(isSolo) {
    const p = isSolo ? solo.S.players[0] : C.player(S, myId);
    return `<div class="play" style="--me:${C.COLS[p.col] ? C.COLS[p.col][0] : '#fff'}">
      <div id="pads" class="field"><div class="slot" id="slot"></div>
        <div class="hud" id="hud"></div>
        <div class="ptop"><button class="ico small" data-a="${isSolo ? 'quitsolo' : 'menu'}" aria-label="${isSolo ? 'Arrêter' : 'Menu'}">${isSolo ? '✕' : '⋯'}</button></div>
        <div class="kfeed" id="kfeed"></div>
        <div id="over" class="over"></div>
        <div id="pop" class="popmsg"></div>
        <div class="kbhelp kbd"><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches : bouger · souris : viser · clic ou <kbd>Espace</kbd> : tirer</div>
        <div class="turn">↻ Tourne ton téléphone à l’horizontale pour mieux voir</div>
      </div>
    </div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Un <b>match à mort</b> vu du dessus : chacun pour soi, on élimine les autres, on revient en jeu ${C.RESPAWN} s plus tard sur un point d’apparition loin des autres (protégé ${String(C.SHIELD).replace('.', ',')} s, tant qu’on ne tire pas).</p>
      <p><b>Tu ne vois que devant toi</b> : un cône de lumière dans la direction où tu vises, plus un petit cercle tout autour de toi. Les murs arrêtent la lumière : personne ne te voit derrière un mur, et tu ne vois personne non plus.</p>
      <p><b>Les commandes</b> (téléphone à l’horizontale) : pouce gauche pour bouger, pouce droit pour viser. Pousse le pouce droit jusqu’au cercle en pointillés pour tirer ; une petite touche rapide à droite tire droit devant. Au clavier : ZQSD ou flèches, la souris pour viser, clic ou espace pour tirer.</p>
      <p><b>Les armes</b> se ramassent sur la carte (elles reviennent ${C.WEAPON_BACK} s après). Munitions vides : retour au pistolet.</p>
      <ul>${C.WEAPONS.map(W => `<li>${W.ico} <b>${esc(W.name)}</b> : ${esc(wtxt(W))}</li>`).join('')}<li>${C.ITEM.soin.ico} <b>Trousse de soin</b> : +${C.ITEM.soin.heal} points de vie</li></ul>
      <p><b>Les points</b> : +1 frag par adversaire éliminé, −1 si on s’élimine soi-même (bazooka). La partie s’arrête au bout du temps ou dès que quelqu’un atteint l’objectif de frags.</p>
      <p><b>L’écran TV</b> (facultatif) montre toute la carte, tout le monde et le cône de chacun : parfait pour le public… mais ne regardez pas la télé en jouant !</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'menu') return `<h2>Salle ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la salle</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      <button class="btn-soft" data-a="rules">Les règles</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button><button class="btn-soft" data-a="colors">Changer de couleur</button>' : ''}
      ${S && S.round && !S.round.over && isHost() ? '<button class="btn-soft" data-a="stopask">Arrêter la partie</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la salle</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'colors') {
      const used = S ? S.players.filter(p => p.id !== myId).map(p => p.col) : [];
      const cc = S ? (C.player(S, myId) || {}).col : store.get('col', 0);
      return `<h2>Ta couleur</h2><div class="cols">${C.COLS.map(([c, n], i) => `<button class="colb ${i === cc ? 'on' : ''}" data-a="setcol" data-v="${i}" style="--c:${c}"><span></span>${esc(n)}${used.includes(i) ? '<small>échange</small>' : ''}</button>`).join('')}</div>
        <button class="btn-line" data-a="close" style="margin-top:12px">Fermer</button>`;
    }
    if (s.k === 'soloask' || s.k === 'soloend') {
      const r = solo && solo.S.round;
      return `${s.k === 'soloend' && r ? `<h2>${r.rank && r.rank[0] === 'me' && (r.frags.me || 0) > (r.frags[r.rank[1]] || 0) ? 'Victoire !' : 'Fin de l’entraînement'}</h2>${standings(r, solo.S)}` : '<h2>Contre des robots</h2><p class="mut" style="margin-top:0">Une partie rien que pour toi, sans salle.</p>'}
      <div class="kicker" style="margin-top:14px">Robots</div>${chips('sbots', [1, 2, 3, 4, 5, 6, 7].map(k => [k, String(k)]), store.get('sbots', 3))}
      <div class="kicker" style="margin-top:14px">Carte</div>${chips('smap', mapOpts(), store.get('smap', 'hasard'))}
      <div class="kicker" style="margin-top:14px">Durée</div>${chips('stime', Object.keys(C.TIMES).map(k => [k, C.TIMES[k]]), store.get('stime', 3))}
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="solo">${s.k === 'soloend' ? 'Rejouer' : 'C’est parti'}</button><button class="btn-line" data-a="quitsolo">${s.k === 'soloend' ? 'Revenir à l’accueil' : 'Annuler'}</button></div>`;
    }
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="16" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }
  function wtxt(W) {
    if (W.k === 'pistolet') return 'l’arme de départ, munitions illimitées';
    if (W.k === 'mitra') return 'tire en rafale, peu précise (' + W.ammo + ' balles)';
    if (W.k === 'pompe') return 'dévastateur de près, inutile de loin (' + W.ammo + ' cartouches)';
    if (W.k === 'precision') return 'élimine presque d’un coup, vision plus longue mais plus étroite (' + W.ammo + ' balles)';
    if (W.k === 'bazooka') return 'roquette qui explose, attention à soi-même (' + W.ammo + ' roquettes)';
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Angle Mort', text: 'Viens jouer, salle ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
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
  // les boutons du jeu ne doivent pas poser une manette
  $app.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.stopPropagation(); }, true);
  function act(a, el) {
    const val = id => (document.getElementById(id) || {}).value || '';
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => C.join(s, myId, n)); break; }
      case 'soloask': { const n = val('nm').trim(); if (n) store.set('name', n); ui.sheet = { k: 'soloask' }; render(); break; }
      case 'solo': startSolo(); break;
      case 'sbots': store.set('sbots', +el.dataset.v); render(); break;
      case 'smap': store.set('smap', el.dataset.v); render(); break;
      case 'stime': store.set('stime', +el.dataset.v); render(); break;
      case 'quitsolo': stopSolo(); ui.sheet = null; render(); break;
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'colors': ui.sheet = { k: 'colors' }; render(); break;
      case 'setcol': { const v = +el.dataset.v; ui.sheet = null; if (S) commit(s => C.setColor(s, myId, v)); else { store.set('col', v); render(); } break; }
      case 'close': { ui.sheet = solo && solo.S.round.over ? { k: 'soloend' } : null; render(); break; }
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la salle ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => C.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Il ou elle pourra revenir avec le code.', () => commit(s => C.removePlayer(s, id)), 'Retirer'); break; }
      case 'map': case 'time': case 'frags': case 'bots': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.startRound(s, n, tvDev() || myId)); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'stopask': confirmThen('Arrêter la partie ?', 'On revient à la salle, sans vainqueur.', () => commit(s => C.toLobby(s)), 'Arrêter'); break;
    }
  }

  // démarrage : lien #CODE ou dernière salle
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__am = { get state() { return S; }, get view() { return view; }, get local() { return local; }, get solo() { return solo; }, input, sticks, myId, ui, get rtt() { return rtt; } };
}
