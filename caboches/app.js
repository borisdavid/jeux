/* Caboches ! — interface téléphone.
   La salle (joueurs, file d'attente, réglages, victoires) est synchronisée par transactions. Pendant un match, le téléphone
   envoie seulement sa commande (gauche/droite + nombre d'appuis sur « saut » et « tir ») ; l'arbitre (la TV, sinon le
   téléphone qui lance) fait tourner le match et publie le terrain 20 fois par seconde. Le téléphone anticipe son propre
   déplacement pour qu'il réponde tout de suite. */
{
  const C = window.CB, D = window.CBDraw;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cb.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cb.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  const ui = { sheet: null };
  let tv = null;            // dernier signe de vie de l'écran TV { dev, ts }
  let lastSim = performance.now(), evSeen = {}, simMsg = null;
  let solo = null;          // match contre le robot, sans salle : { S, arb }
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const cur = () => solo ? solo.S : S;
  const me = () => solo ? 'me' : myId;
  const nm = id => esc(cur() ? C.nameOf(cur(), id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const sw = col => `<span class="sw" style="--c:${C.COLS[col] ? C.COLS[col][0] : '#888'}"></span>`;
  const swId = id => `<span class="sw" style="--c:${cur() ? C.colOf(cur(), id) : '#888'}"></span>`;

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

  // le terrain : un seul canvas, déplacé dans la page affichée
  const cv = document.createElement('canvas');
  const view = new D.View(cv, 'phone');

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
    if (r && r.over && old && old.round && old.round.id === r.id && !old.round.over && r.win === myId) vib([60, 40, 60, 40, 160]);
    render();
  }
  function onSim(m) {
    if (!m) return;
    const r = curRound();
    if (r && m.r === r.id) lastSim = performance.now();
    view.feed(m);
    if (r && m.r === r.id) { simMsg = m; reconcile(m); events(m); }
  }
  // les événements du match : buts, super frappes, poteau, fin
  function events(m) {
    const r = curRound(), St = cur(); if (!r || !St) return;
    const i0 = m.ids.indexOf(me()), seen = evSeen[m.r] || 0;
    const who = i => C.nameOf(St, m.ids[i]);
    (m.ev || []).forEach(e => {
      if (e.n <= seen) return;
      evSeen[m.r] = Math.max(evSeen[m.r] || 0, e.n);
      if (!seen && m.k > 6) return; // arrivé en cours de route : on ne rejoue pas les anciens
      if (e.k === 'goal') {
        const mine = e.s === i0, sub = e.sc.join(' – ');
        if (i0 < 0) pop('BUT !', '', who(e.s) + ' marque · ' + sub);
        else if (mine) { vib([40, 30, 120]); pop('BUUUT !', '', sub); }
        else { vib(200); pop('But encaissé', 'warn', sub); }
      } else if (e.k === 'super' && e.i === i0) { vib(40); pop('🔥 Super frappe !', '', ''); }
      else if (e.k === 'stun' && e.i === i0) { vib([80, 40, 80]); pop('Sonné·e !', 'warn', 'tu as pris la super frappe en pleine tête'); }
      else if (e.k === 'bar') { if (i0 >= 0) vib(15); }
      else if ((e.k === 'kick' || e.k === 'head' || e.k === 'foot') && e.i === i0) vib(12);
      else if (e.k === 'gold') pop('But en or !', '', 'égalité : le prochain but gagne');
      else if (e.k === 'end') {
        const win = e.i, why = e.why === 'forfait' ? ' (forfait)' : '';
        pop(win < 0 ? 'Match nul' : win === i0 ? 'Victoire !' : i0 >= 0 ? 'Défaite…' : who(win) + ' gagne', win === i0 || i0 < 0 ? '' : 'warn', m.sc.join(' – ') + why);
      }
    });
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
  function createRoom(name) { const c = newCode(), s = C.newRoom(c, myId, name, Date.now()); s.players[0].col = store.get('col', 0); enterRoom(c, null, s); }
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

  // l'arbitre : actif seulement si le match m'est confié (pas de TV)
  const arb = new CBArbiter({
    room: { pub: (ch, o) => room && room.pub(ch, o), sub: (ch, fn) => room ? room.sub(ch, fn) : () => {} },
    dev: myId, getS: () => solo ? null : S, commit: fn => commit(fn),
    local: () => playing() ? { id: myId, inp: input() } : null, onMsg: m => onSim(m)
  });
  const tvDev = () => tv && tv.dev && now() - (tv.ts || 0) < 6000 ? tv.dev : null;
  setInterval(() => {
    tick();
    if (!S || !room || solo) return;
    CBChores({ S, dev: myId, isHost: isHost(), isTv: false, tvDev: tvDev(), lastSim, commit });
  }, 500);

  /* ---------- Mes commandes ----------
     L'écran est coupé en quatre bandes verticales : ◀ | ▶ | tir | saut (on peut glisser le pouce de ◀ à ▶). */
  function curRound() { return solo ? solo.S.round : S && S.round; }
  function playing() { const r = S && S.round; return !solo && r && !r.over && r.ids.includes(myId) && C.player(S, myId) ? r : null; }
  const touches = new Map(); // pointeur → zone ('L', 'R', 'K', 'J')
  let jumps = 0, kicks = 0, jumpWant = 0, kickWant = 0, flash = { K: 0, J: 0 };
  let zones = { lr: 100, mid: 200, kj: 300 };
  const keys = {};
  function resetPlay() { touches.clear(); local = null; hist = []; rtt = 120; pingSeen = 0; sent = null; simMsg = null; jumps = kicks = 0; jumpWant = kickWant = 0; }
  function moveDir() {
    let l = keys.l, r = keys.r;
    touches.forEach(z => { if (z === 'L') l = true; if (z === 'R') r = true; });
    return l && !r ? -1 : r && !l ? 1 : 0;
  }
  function input() { return { m: moveDir(), j: jumps, k: kicks }; }
  let sent = null, sentAt = 0;
  function sendInput() {
    const r = playing(); if (!r || !room || r.auth === myId) return;
    const i = input(), t = performance.now();
    const same = sent && sent.m === i.m && sent.j === i.j && sent.k === i.k;
    if ((!same && t - sentAt > 25) || t - sentAt > 250) { sent = i; sentAt = t; room.pub('i-' + myId, { r: r.id, m: i.m, j: i.j, k: i.k, c: Math.round(t) }); }
  }
  function press(z) {
    if (z === 'J') { jumps++; jumpWant++; flash.J = performance.now() + 140; vib(8); }
    if (z === 'K') { kicks++; kickWant++; flash.K = performance.now() + 140; vib(10); }
    if (!solo) sendInput();
  }
  const zoneAt = x => x < zones.lr ? 'L' : x < zones.mid ? 'R' : x < zones.kj ? 'K' : 'J';
  function bindPads(el) {
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const b = el.getBoundingClientRect(), z = zoneAt(e.clientX - b.left);
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      touches.set(e.pointerId, z);
      if (z === 'K' || z === 'J') press(z); else { vib(5); if (!solo) sendInput(); }
    });
    el.addEventListener('pointermove', e => {
      const z0 = touches.get(e.pointerId); if (!z0 || (z0 !== 'L' && z0 !== 'R')) return;
      const b = el.getBoundingClientRect(), x = e.clientX - b.left;
      const z = x < zones.lr ? 'L' : x < zones.mid ? 'R' : z0; // on glisse entre ◀ et ▶ sans changer de côté
      if (z !== z0) { touches.set(e.pointerId, z); vib(4); }
    });
    const up = e => { touches.delete(e.pointerId); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  const KEYS = { ArrowLeft: 'l', q: 'l', a: 'l', ArrowRight: 'r', d: 'r' };
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (!(playing() || solo)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'ArrowUp' || k === 'z' || k === 'w') { if (!e.repeat) press('J'); e.preventDefault(); return; }
    if (k === ' ' || k === 'Enter' || k === 'ArrowDown' || k === 's') { if (!e.repeat) press('K'); e.preventDefault(); return; }
    if (KEYS[k]) { keys[KEYS[k]] = true; e.preventDefault(); }
  });
  document.addEventListener('keyup', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) keys[k] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; touches.clear(); });

  /* ---------- Anticipation de mon déplacement ----------
     Je bouge et je saute tout de suite sur mon écran (mêmes règles que l'arbitre) ; quand l'arbitre répond, je compare
     sa position à la mienne d'il y a un aller-retour et je corrige l'écart en douceur. */
  let local = null, hist = [], rtt = 120, pingSeen = 0, lastT = 0, acc = 0;
  function myIndex(m) { return m ? m.ids.indexOf(me()) : -1; }
  function reconcile(m) {
    const i = myIndex(m); if (i < 0) { local = null; return; }
    const h = m.p[i], sx = h[0] / 100, sy = h[1] / 100, t = performance.now();
    const c = m.pg && m.pg[me()];
    if (c && c > pingSeen) { pingSeen = c; const smp = Math.max(0, t - c); rtt = rtt * 0.8 + smp * 0.2; }
    if (m.ph !== 'go' || !local || (h[2] & C.F.stun)) {
      local = { x: sx, y: sy, vx: 0, vy: h[5] / 10, ground: !!(h[2] & C.F.ground), face: i ? -1 : 1, kick: local ? local.kick : 0, stun: h[2] & C.F.stun ? 1 : 0 };
      hist = []; jumpWant = 0; return;
    }
    const want = t - rtt; let past = null;
    for (let k = hist.length - 1; k >= 0; k--) if (hist[k].t <= want) { past = hist[k]; break; }
    if (!past) past = hist[0] || local;
    const ex = sx - past.x, ey = sy - past.y, e = Math.abs(ex) + Math.abs(ey);
    if (e > 1.5) { local.x = sx; local.y = sy; local.vy = h[5] / 10; hist = []; return; }
    if (e > 0.03) {
      local.x += ex * 0.25; local.y += ey * 0.25; hist.forEach(p => { p.x += ex * 0.25; p.y += ey * 0.25; });
      if (local.y < C.HY + 0.01) { local.y = C.HY; }
    }
  }
  function predict(t) {
    const m = simMsg, dt = Math.min(0.1, Math.max(0, (t - lastT) / 1000)); lastT = t;
    if (!m || !local) { jumpWant = kickWant = 0; return; }
    if (m.ph !== 'go') { jumpWant = kickWant = 0; return; }
    acc += dt;
    while (acc >= C.DT) {
      acc -= C.DT;
      if (kickWant && local.kick === 0) { local.kick = C.KT; } else if (local.kick > 0) local.kick--;
      kickWant = 0;
      local.ground = local.y <= C.HY + 1e-3 || local.ground;
      C.movePlayer(local, moveDir(), jumpWant > 0, 1);
      if (local.y <= C.HY + 1e-3) local.ground = true;
      // on ne traverse pas l'adversaire (position du dernier message)
      const o = m.p[1 - myIndex(m)];
      if (o) { const dx = local.x - o[0] / 100, dy = local.y - o[1] / 100, d = Math.hypot(dx, dy); if (d < 2 * C.R && d > 1e-6 && Math.abs(dy) < C.R) { local.x = o[0] / 100 + (dx < 0 ? -1 : 1) * Math.sqrt(4 * C.R * C.R - dy * dy); C.bound(local); } }
      jumpWant = 0;
    }
    hist.push({ t, x: local.x, y: local.y }); while (hist.length && hist[0].t < t - 1500) hist.shift();
  }

  function pop(msg, cls, sub) {
    const el = document.getElementById('pop'); if (!el) return;
    el.innerHTML = esc(msg) + (sub ? `<small>${esc(sub)}</small>` : ''); el.className = 'popmsg show ' + (cls || '');
    clearTimeout(pop.t); pop.t = setTimeout(() => { el.className = 'popmsg'; }, 1900);
  }

  /* ---------- Dessin ---------- */
  function loop(t) {
    requestAnimationFrame(loop);
    const slot = document.getElementById('slot');
    if (!slot) return;
    if (cv.parentNode !== slot) slot.appendChild(cv);
    const W = slot.clientWidth, H = slot.clientHeight;
    view.size(W, H);
    const r = curRound(), St = cur();
    predict(t);
    if (!solo) sendInput();
    const m = view.msg && r && view.msg.r === r.id ? view.msg : null;
    const i = myIndex(m);
    const inPlay = document.body.classList.contains('playing');
    const o = m ? { cols: m.ids.map(id => C.colOf(St, id)), names: m.ids.map(id => C.nameOf(St, id)), me: i, local: i >= 0 && local ? local : null } : {};
    if (inPlay) {
      const portrait = H > W * 1.05, top = 46, now2 = performance.now();
      let pads;
      if (portrait) {
        const fh = Math.min((W - 12) * (C.CEIL + 0.7) / C.W, H * 0.6);
        const rr = Math.min(48, W * 0.11), y = Math.max(top + fh + rr + 20, H - rr - 64);
        o.area = { x: 6, y: top + 4, w: W - 12, h: fh };
        pads = [[W * 0.13, y], [W * 0.37, y], [W * 0.63, y], [W * 0.87, y]];
        pads.r = rr;
      } else {
        const side = Math.max(120, Math.min(190, W * 0.18));
        o.area = { x: side, y: top, w: W - side * 2, h: H - top - 4 };
        const rr = Math.min(40, (side - 14) / 4), y = H - rr - 16;
        pads = [[6 + rr, y], [6 + rr * 3 + 4, y], [W - 6 - rr * 3 - 4, y], [W - 6 - rr, y]];
        pads.r = rr;
      }
      zones = { lr: (pads[0][0] + pads[1][0]) / 2, mid: W / 2, kj: (pads[2][0] + pads[3][0]) / 2 };
      const held = new Set(touches.values()); if (keys.l) held.add('L'); if (keys.r) held.add('R');
      const h = m && i >= 0 ? m.p[i] : null;
      o.pads = [
        { x: pads[0][0], y: pads[0][1], r: pads.r, ico: '◀', on: held.has('L') },
        { x: pads[1][0], y: pads[1][1], r: pads.r, ico: '▶', on: held.has('R') },
        { x: pads[2][0], y: pads[2][1], r: pads.r, ico: '🦶', label: h && h[4] >= 100 ? 'SUPER' : 'tir', on: now2 < flash.K, hot: h && h[4] >= 100, gauge: h ? h[4] : null },
        { x: pads[3][0], y: pads[3][1], r: pads.r, ico: '⤒', label: 'saut', on: now2 < flash.J }];
      // au clavier (ordinateur) : seul le bouton de tir reste dessiné (il montre la jauge du super tir)
      if (window.Clavier && Clavier.on() && !touches.size) o.pads = [o.pads[2]];
    }
    view.frame(t, o);
    hud(r, m, i);
  }
  requestAnimationFrame(loop);
  // le tableau d'affichage en haut de l'écran
  let hudKey = '';
  function hud(r, m, i) {
    const el = document.getElementById('hud'); if (!el || !r) return;
    const St = cur();
    let over = '';
    const cd = r.at - now();
    if (cd > 0) over = `<b class="cd">${Math.ceil(cd / 1000)}</b><span>Match ${r.n}</span><span class="mut small"><span class="tch">◀ ▶ pour courir · 🦶 pour frapper · ⤒ pour sauter</span><span class="kbd"><kbd>←</kbd> <kbd>→</kbd> (ou <kbd>Q</kbd> <kbd>D</kbd>) pour courir · <kbd>↑</kbd> ou <kbd>Z</kbd> pour sauter · <kbd>Espace</kbd> ou <kbd>↓</kbd> pour frapper</span></span>`;
    const ids = m ? m.ids : r.ids, sc = m ? m.sc : [0, 0];
    const side = k => `<span class="tm ${k ? 'r' : ''}">${swId(ids[k])}<span class="tn">${esc(C.nameOf(St, ids[k]))}</span></span>`;
    const clock = !m ? '…' : m.gold ? '<span class="gold">But en or</span>' : Math.floor(m.left / 60) + ':' + String(m.left % 60).padStart(2, '0');
    const html = `${side(0)}<span class="board"><b>${sc[0]}</b><span class="clk ${m && m.left <= 10 && !m.gold ? 'warn' : ''}">${clock}</span><b>${sc[1]}</b></span>${side(1)}`;
    if (html !== hudKey) { hudKey = html; el.innerHTML = html; }
    if (m && m.ph === 'end') { const w = m.ev.find(e => e.k === 'end'); over = `<b class="cd" style="font-size:34px">${w && w.i >= 0 ? esc(C.nameOf(St, m.ids[w.i])) + ' gagne !' : 'Match nul'}</b><span>${m.sc.join(' – ')}</span>`; }
    const ov = document.getElementById('over');
    if (ov && ov.dataset.k !== over) { ov.dataset.k = over; ov.innerHTML = over; ov.classList.toggle('on', !!over); }
  }
  function tick() {
    const el = document.getElementById('next'), St = cur();
    if (el && St && St.next && !solo) { const s = Math.max(0, Math.ceil((St.next - now()) / 1000)); el.textContent = s > 0 ? 'Match suivant dans ' + s + ' s' : 'C’est reparti…'; }
  }

  /* ---------- Contre le robot (sans salle) ---------- */
  function soloRoom() {
    const s = C.newRoom('SOLO', 'me', store.get('name', '') || 'Toi', now());
    s.players[0].col = store.get('col', 0);
    C.setSettings(s, { bot: store.get('slvl', 2), time: store.get('stime', 90) });
    return s;
  }
  function startSolo(again) {
    const s = again && solo ? solo.S : soloRoom();
    if (solo) solo.arb.destroy();
    if (s.round && s.round.over) C.toLobby(s);
    if (again) C.setSettings(s, { bot: store.get('slvl', 2), time: store.get('stime', 90) });
    C.startRound(s, now(), 'solo');
    // contre le robot, on garde toujours le même côté : à gauche
    if (s.round.ids[0] !== 'me') s.round.ids.reverse();
    s.round.at = now() + 3000;
    solo = { S: s };
    resetPlay(); view.reset();
    solo.arb = new CBArbiter({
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
    else if (r && !r.over) $app.innerHTML = topbar() + `<div class="wrap">${watchView()}</div>`;
    else if (r && r.over) $app.innerHTML = topbar() + `<div class="wrap">${resultView()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    const p = document.getElementById('pads'); if (p) bindPads(p);
    document.body.classList.toggle('playing', !!key);
    tick();
  }

  function topbar() {
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la salle"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }
  const logo = `<div class="logo" aria-hidden="true"><svg viewBox="0 0 320 130" class="heads">
    <rect x="0" y="112" width="320" height="18" rx="4" fill="#46a752"/>
    <g class="hl"><circle cx="92" cy="66" r="44" fill="#f2c7a5"/><path d="M48 62 A44 44 0 0 1 136 62 Z" fill="#3a2416"/><rect x="48" y="50" width="88" height="10" fill="#ff5d5d"/><ellipse cx="112" cy="70" rx="8" ry="10" fill="#fff"/><circle cx="116" cy="70" r="4.5" fill="#1d1a26"/><ellipse cx="128" cy="70" rx="7" ry="9" fill="#fff"/><circle cx="131" cy="70" r="4" fill="#1d1a26"/><path d="M112 90 Q122 97 130 88" stroke="#1d1a26" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>
    <g class="hr"><circle cx="228" cy="66" r="44" fill="#8d5a3b"/><path d="M184 62 A44 44 0 0 1 272 62 Z" fill="#111"/><rect x="184" y="50" width="88" height="10" fill="#3fa7ff"/><ellipse cx="208" cy="70" rx="8" ry="10" fill="#fff"/><circle cx="204" cy="70" r="4.5" fill="#1d1a26"/><ellipse cx="192" cy="70" rx="7" ry="9" fill="#fff"/><circle cx="189" cy="70" r="4" fill="#1d1a26"/><path d="M208 90 Q198 97 190 88" stroke="#1d1a26" stroke-width="3.5" fill="none" stroke-linecap="round"/></g>
    <g class="bl"><circle cx="160" cy="34" r="15" fill="#fbfbf7" stroke="#2b2738" stroke-width="2"/><circle cx="160" cy="34" r="5" fill="#2b2738"/><circle cx="149" cy="28" r="3.5" fill="#2b2738"/><circle cx="171" cy="28" r="3.5" fill="#2b2738"/><circle cx="153" cy="44" r="3.5" fill="#2b2738"/><circle cx="167" cy="44" r="3.5" fill="#2b2738"/></g></svg><div class="word">Caboches !</div></div>`;
  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><h1 class="sr">Caboches !</h1>${logo}<p>Du foot en 1 contre 1 avec de grosses têtes :<br>on court, on saute, on frappe… <b>et on marque</b>.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la salle</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="16" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la salle</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle salle</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="16" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur salle (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:800"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle salle</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une salle</button></div>`}
      <div class="row"><button class="btn-soft" data-a="soloask">Contre le robot</button><button class="btn-line" data-a="rules">Les règles</button></div>
      <p class="mut small" style="text-align:center;margin-top:22px">1 contre 1 · à plusieurs, le gagnant reste sur le terrain · écran TV facultatif · mieux à l’horizontale</p></div>`;
  }
  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la salle</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="16" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }
  // la liste : dans l'ordre de passage (salle) ou au classement (victoires)
  function players(withPts) {
    const r = S.round, q = S.queue || [];
    const list = withPts ? C.ranking(S) : q.map(id => C.who(S, id)).filter(Boolean);
    return `<ul class="list">${list.map(p => { const isBot = !C.player(S, p.id), pos = q.indexOf(p.id); return `<li>${p.id === myId ? `<button class="swb" data-a="colors" aria-label="Changer de couleur">${sw(p.col)}</button>` : sw(p.col)}
      <span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${isBot ? ' <span class="tag">🤖</span>' : ''}${!withPts && pos >= 2 ? ` <span class="tag">attend ${pos - 1}</span>` : ''}</span>
      ${withPts ? `<span class="mut small">${plural(p.gf || 0, 'but')}</span><span class="pts">${p.pts || 0}</span>` : ''}
      ${isHost() && !isBot && p.id !== myId && !(r && !r.over) ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`; }).join('')}</ul>`;
  }
  function chips(a, opts, curV, dis) {
    return `<div class="chips">${opts.map(([v, l]) => `<button class="chip ${String(curV) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}" ${dis ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
  }
  const levelChips = [[1, 'facile'], [2, 'moyen'], [3, 'costaud']];
  function settingsPanel() {
    const st = { ...C.DEF, ...S.settings }, dis = !isHost();
    return `<div class="panel"><div class="kicker">Durée d’un match</div>${chips('time', Object.keys(C.TIMES).map(k => [k, C.TIMES[k]]), st.time, dis)}
      <p class="mut small" style="margin:8px 0 0">Égalité à la fin : but en or (une minute au plus, sinon match nul).</p>
      <div class="kicker" style="margin-top:16px">Le robot</div>${chips('bot', [[0, 'aucun']].concat(levelChips), st.bot, dis)}
      <p class="mut small" style="margin:8px 0 0">Il prend son tour dans la file comme les autres.</p></div>`;
  }
  const pairTxt = () => { const q = C.nextPair(clone(S)); return q.length < 2 ? '' : `${swId(q[0])}<b>${nm(q[0])}</b> contre ${swId(q[1])}<b>${nm(q[1])}</b>`; };
  function lobby() {
    const total = C.participants(S);
    return `<div class="panel" style="text-align:center"><div class="kicker">La salle</div>
        <p class="disp" style="font-size:30px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div>
        <p class="mut small" style="margin:10px 0 0">${tvDev() ? '📺 L’écran TV est branché : il montre le terrain en grand et fait tourner les matchs.' : 'Facultatif : l’écran TV montre le terrain en grand, pour ceux qui attendent leur tour.'}</p></div>
      <h2>Ordre de passage (${total})</h2>${players(false)}
      <p class="mut small" style="margin:6px 0 0">Les deux premiers jouent ; le gagnant reste, le perdant repasse en fin de file. Touche ta pastille pour changer de couleur.</p>
      ${settingsPanel()}
      ${total >= 2 ? `<p style="text-align:center;margin:0 0 10px">Premier match : ${pairTxt()}</p>` : ''}
      ${isHost() ? `<button class="btn-main" data-a="start" ${total < 2 ? 'disabled' : ''}>${total < 2 ? 'Ajoute le robot ou attends un ami' : 'Coup d’envoi'}</button>`
        : `<p class="mut" style="text-align:center">${nm(S.hostId)} donne le coup d’envoi.</p>`}
      ${isHost() && S.players.concat(S.bots || []).some(p => p.mp) ? '<button class="btn-line" data-a="resetask" style="margin-top:10px">Remettre les victoires à zéro</button>' : ''}`;
  }
  function resultView() {
    const r = S.round, sc = r.sc || [0, 0];
    const title = r.cancelled ? 'Match annulé' : r.win === myId ? 'Tu gagnes le match !' : r.win ? nm(r.win) + ' gagne le match' : 'Match nul';
    const pair = pairTxt(), mine = C.nextPair(clone(S)).includes(myId);
    return `<div class="result pop"><div class="kicker">Match ${r.n}</div>${r.win === myId ? '<div class="crown">🏆</div>' : ''}<h1>${title}</h1>
      ${r.cancelled ? '<p class="mut">L’appareil qui faisait tourner le match ne répond plus.</p>' : `<p class="final">${swId(r.ids[0])}${nm(r.ids[0])} <b>${sc[0]} – ${sc[1]}</b> ${nm(r.ids[1])}${swId(r.ids[1])}</p>`}
      ${r.why === 'forfait' ? '<p class="mut">Victoire par forfait.</p>' : r.why === 'or' ? '<p class="mut">Sur un but en or !</p>' : ''}</div>
      ${pair ? `<div class="panel" style="text-align:center"><div class="kicker">Match suivant</div><p style="margin:0">${pair}</p>${mine ? '<p class="mut small" style="margin:6px 0 0">C’est toi ! Prépare tes pouces (et mets le téléphone à l’horizontale).</p>' : ''}</div>` : ''}
      <p class="next" id="next"></p>
      <h2>Victoires</h2>${players(true)}
      ${isHost() ? '<button class="btn-line" data-a="stopask" style="margin-top:14px">Revenir à la salle</button>' : ''}`;
  }
  function watchView() {
    const r = S.round, q = S.queue || [], pos = q.indexOf(myId);
    return `<div class="kicker" style="margin-top:12px">Match ${r.n} en cours</div>
      <p class="mut" style="margin:0 0 12px">${pos >= 2 ? (pos === 2 ? 'Tu affrontes le gagnant au prochain match.' : 'Encore ' + plural(pos - 2, 'match') + ' avant ton tour.') : 'Tu joues bientôt.'} En attendant, on regarde :</p>
      <div class="slot watch" id="slot"></div>${players(true)}`;
  }
  function playView(isSolo) {
    const p = isSolo ? solo.S.players[0] : C.player(S, myId);
    return `<div class="play" style="--me:${C.COLS[p.col] ? C.COLS[p.col][0] : '#fff'}">
      <div id="pads" class="field"><div class="slot" id="slot"></div>
        <div class="hud" id="hud"></div>
        <div class="ptop"><button class="ico small" data-a="${isSolo ? 'quitsolo' : 'menu'}" aria-label="${isSolo ? 'Arrêter' : 'Menu'}">${isSolo ? '✕' : '⋯'}</button></div>
        <div id="over" class="over"></div>
        <div id="pop" class="popmsg"></div>
        <div class="kbhelp kbd"><kbd>←</kbd> <kbd>→</kbd> ou <kbd>Q</kbd> <kbd>D</kbd> : courir · <kbd>↑</kbd> ou <kbd>Z</kbd> : sauter · <kbd>Espace</kbd> ou <kbd>↓</kbd> : frapper</div>
        <div class="turn">Tourne ton téléphone à l’horizontale, c’est plus confortable</div>
      </div>
    </div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Un match de foot en <b>1 contre 1</b>, vu de côté, avec de très grosses têtes. Chacun défend sa cage et doit marquer dans celle d’en face.</p>
      <p><b>Les commandes</b> (téléphone à l’horizontale de préférence) : ◀ ▶ à gauche pour courir, à droite 🦶 pour <b>frapper</b> et ⤒ pour <b>sauter</b>. Sauter sous le ballon, c’est faire une <b>tête</b>. Au clavier : ← → (ou Q D) pour courir, ↑ (ou Z) pour sauter, espace pour frapper.</p>
      <p><b>La frappe</b> : frappe tôt pour un tir rasant, un peu tard pour un tir lobé. On ne peut pas passer par-dessus les cages, et le toit renvoie le ballon.</p>
      <p><b>La super frappe</b> : la jauge autour du bouton 🦶 se remplit avec le temps et à chaque touche de balle. Pleine, ta prochaine frappe part comme une fusée enflammée… et sonne l’adversaire qui la prend en pleine tête.</p>
      <p><b>Le match</b> dure le temps choisi. Égalité à la fin : <b>but en or</b>, le prochain but gagne (une minute au plus, sinon match nul).</p>
      <p><b>À plusieurs</b> : chacun son tour dans la file d’attente, le gagnant reste sur le terrain, le perdant repasse en fin de file. On compte les victoires. Seul : joue contre le robot (facile, moyen ou costaud).</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'menu') return `<h2>Salle ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la salle</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      <button class="btn-soft" data-a="rules">Les règles</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button><button class="btn-soft" data-a="colors">Changer de couleur</button>' : ''}
      ${S && S.round && isHost() ? '<button class="btn-soft" data-a="stopask">Arrêter et revenir à la salle</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la salle</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'colors') {
      const used = S ? S.players.filter(p => p.id !== myId).map(p => p.col) : [];
      const cc = S ? (C.player(S, myId) || {}).col : store.get('col', 0);
      return `<h2>Ta couleur</h2><div class="cols">${C.COLS.map(([c, n], i) => `<button class="colb ${i === cc ? 'on' : ''}" data-a="setcol" data-v="${i}" style="--c:${c}"><span></span>${esc(n)}${used.includes(i) ? '<small>échange</small>' : ''}</button>`).join('')}</div>
        <button class="btn-line" data-a="close" style="margin-top:12px">Fermer</button>`;
    }
    if (s.k === 'soloask' || s.k === 'soloend') {
      const St = solo && solo.S, r = St && St.round, end = s.k === 'soloend' && r;
      const title = !end ? 'Contre le robot' : r.win === 'me' ? 'Victoire ! 🏆' : r.win ? 'Le robot gagne' : 'Match nul';
      const me0 = St && St.players[0], bt = St && (St.bots || [])[0];
      return `<h2>${esc(title)}</h2>${end ? `<p class="final">${esc(C.nameOf(St, r.ids[0]))} <b>${(r.sc || [0, 0]).join(' – ')}</b> ${esc(C.nameOf(St, r.ids[1]))}</p>
        <p class="mut small" style="text-align:center;margin-top:0">Depuis le début : ${me0 ? me0.pts || 0 : 0} victoire${me0 && me0.pts > 1 ? 's' : ''} pour toi, ${bt ? bt.pts || 0 : 0} pour le robot.</p>`
        : '<p class="mut" style="margin-top:0">Un match rien que pour toi, sans salle. Mets ton téléphone à l’horizontale.</p>'}
      <div class="kicker" style="margin-top:14px">Le robot</div>${chips('slvl', levelChips, store.get('slvl', 2))}
      <div class="kicker" style="margin-top:14px">Durée</div>${chips('stime', Object.keys(C.TIMES).map(k => [k, C.TIMES[k]]), store.get('stime', 90))}
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="${end ? 'soloagain' : 'solo'}">${end ? 'Revanche' : 'Coup d’envoi'}</button><button class="btn-line" data-a="quitsolo">${end ? 'Revenir à l’accueil' : 'Annuler'}</button></div>`;
    }
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="16" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Caboches !', text: 'Viens jouer, salle ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); e.stopPropagation(); act(m, e.target); }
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
      case 'soloask': { const n = val('nm').trim(); if (n) store.set('name', n); ui.sheet = { k: 'soloask' }; render(); break; }
      case 'solo': startSolo(false); break;
      case 'soloagain': startSolo(true); break;
      case 'slvl': store.set('slvl', +el.dataset.v); render(); break;
      case 'stime': store.set('stime', +el.dataset.v); render(); break;
      case 'quitsolo': stopSolo(); ui.sheet = null; render(); break;
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'colors': ui.sheet = { k: 'colors' }; render(); break;
      case 'setcol': { const v = +el.dataset.v; ui.sheet = null; store.set('col', v); if (S) commit(s => C.setColor(s, myId, v)); else render(); break; }
      case 'close': { ui.sheet = solo && solo.S.round.over ? { k: 'soloend' } : null; render(); break; }
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la salle ?', 'Tu seras retiré·e de la file (un match en cours est perdu par forfait).', () => commit(s => C.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Il ou elle pourra revenir avec le code.', () => commit(s => C.removePlayer(s, id)), 'Retirer'); break; }
      case 'time': case 'bot': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.startRound(s, n, tvDev() || myId)); break;
      case 'stopask': confirmThen('Revenir à la salle ?', 'Le match en cours s’arrête ; les victoires sont gardées.', () => commit(s => C.toLobby(s)), 'Revenir'); break;
      case 'resetask': confirmThen('Remettre à zéro ?', 'Les victoires et les buts de tout le monde repartent de zéro.', () => commit(s => C.newMatch(s)), 'Remettre à zéro'); break;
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
  window.__cb = { get state() { return S; }, get view() { return view; }, get local() { return local; }, get solo() { return solo; }, input, myId, ui, press, get rtt() { return rtt; }, keys };
}
