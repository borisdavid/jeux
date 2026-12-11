/* Pétarade ! — interface téléphone.
   La salle (joueurs, réglages, manches, points) est synchronisée par transactions. Pendant une manche, le téléphone
   envoie seulement sa commande (direction + nombre d'appuis sur « pétard ») ; l'arbitre (la TV, sinon le téléphone
   qui lance) fait tourner la manche et publie l'arène 20 fois par seconde. Le téléphone anticipe son propre
   déplacement pour qu'il réponde tout de suite. */
{
  const C = window.PT, D = window.PTDraw;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pt.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('pt.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  const ui = { sheet: null };
  let tv = null;            // dernier signe de vie de l'écran TV { dev, ts }
  let lastSim = performance.now(), evSeen = {}, simMsg = null;
  let solo = null;          // partie contre les robots, sans salle : { S, arb }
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

  // l'arène : un seul canvas, déplacé dans la page affichée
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
    if (S.champ && old && !old.champ && S.champ.id === myId) vib([60, 40, 60, 40, 160]);
    render();
  }
  function onSim(m) {
    if (!m) return;
    const r = curRound();
    if (r && m.r === r.id) lastSim = performance.now();
    view.feed(m);
    if (r && m.r === r.id) { simMsg = m; reconcile(m); events(m); }
  }
  // les événements de la manche : éliminations, surprises, resserrement, fin
  function events(m) {
    const r = curRound(), St = cur(); if (!r || !St) return;
    const i0 = m.ids.indexOf(me()), seen = evSeen[m.r] || 0;
    const who = i => C.nameOf(St, m.ids[i]);
    (m.ev || []).forEach(e => {
      if (e.n <= seen) return;
      evSeen[m.r] = Math.max(evSeen[m.r] || 0, e.n);
      if (!seen && m.k > 6) return; // arrivé en cours de route : on ne rejoue pas les anciens
      if (e.k === 'out') {
        feed(e, m, St);
        if (e.v === i0) { vib(350); pop(e.h === 'borne' ? 'Écrasé·e !' : e.a === i0 ? 'Oups…' : 'Pfiou, éliminé·e', 'warn', e.h === 'borne' ? 'une borne t’est tombée dessus' : e.a === i0 ? 'ton propre pétard' : e.a >= 0 ? 'le pétard de ' + who(e.a) : ''); }
        else if (e.a === i0) { vib([30, 30, 70]); pop('Bien joué !', '', who(e.v) + ' est hors jeu'); }
      } else if (e.k === 'pick' && e.i === i0) { vib(25); const B = C.BONUS[e.t]; pop(B.ico + ' ' + B.name, '', B.txt); }
      else if (e.k === 'pop' && e.i === i0) { vib(120); pop('🫧 Ta bulle a éclaté', 'warn', 'la prochaine fois, c’est pour de vrai'); }
      else if (e.k === 'boom') { const p = i0 >= 0 && m.p[i0]; if (p && !(p[3] & C.F.dead)) { const x = e.c % m.w, y = (e.c - x) / m.w; if (Math.abs(x + 0.5 - p[0] / 100) + Math.abs(y + 0.5 - p[1] / 100) < 3) vib(18); } }
      else if (e.k === 'shrink') pop('L’arène se resserre !', 'warn', 'les bornes tombent du bord vers le centre');
      else if (e.k === 'end') pop(e.i < 0 ? 'Manche nulle' : e.i === i0 ? 'Gagné !' : who(e.i) + ' gagne', e.i === i0 ? '' : 'warn', e.i < 0 ? 'personne n’est resté debout' : e.i === i0 ? 'dernier debout' : 'la manche');
    });
  }
  // le fil des éliminations
  function feed(e, m, St) {
    const el = document.getElementById('kfeed'); if (!el) return;
    const id = i => m.ids[i];
    const d = document.createElement('div');
    d.innerHTML = e.a >= 0 && e.a !== e.v
      ? `${swId(id(e.a))}<b>${esc(C.nameOf(St, id(e.a)))}</b> 🧨 ${swId(id(e.v))}${esc(C.nameOf(St, id(e.v)))}`
      : `${e.h === 'borne' ? '🪨' : '💥'} ${swId(id(e.v))}${esc(C.nameOf(St, id(e.v)))}`;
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

  // l'arbitre : actif seulement si la manche m'est confiée (pas de TV)
  const arb = new PTArbiter({
    room: { pub: (ch, o) => room && room.pub(ch, o), sub: (ch, fn) => room ? room.sub(ch, fn) : () => {} },
    dev: myId, getS: () => solo ? null : S, commit: fn => commit(fn),
    local: () => ({ id: myId, inp: input() }), onMsg: m => onSim(m)
  });
  const tvDev = () => tv && tv.dev && now() - (tv.ts || 0) < 6000 ? tv.dev : null;
  setInterval(() => {
    tick();
    if (!S || !room || solo) return;
    PTChores({ S, dev: myId, isHost: isHost(), isTv: false, tvDev: tvDev(), lastSim, commit });
  }, 500);

  /* ---------- Mes commandes ---------- */
  function curRound() { return solo ? solo.S.round : S && S.round; }
  function playing() { const r = S && S.round; return !solo && r && !r.over && r.ids.includes(myId) && C.player(S, myId) ? r : null; }
  // pouce gauche : la manette (4 directions) ; pouce droit : le gros bouton « pétard »
  const JR = 56;
  let stick = null, bombPress = 0, btnOn = 0, dirNow = 0;
  const keys = {};
  function resetPlay() { stick = null; local = null; hist = []; rtt = 120; pingSeen = 0; sent = null; simMsg = null; bombPress = 0; dirNow = 0; }
  function stickDir() {
    if (!stick) return 0;
    const ax = Math.abs(stick.kx), ay = Math.abs(stick.ky);
    if (Math.hypot(stick.kx, stick.ky) < 0.28) return 0;
    // un peu d'hystérésis : on garde l'axe en cours tant que l'autre ne l'emporte pas nettement
    const horiz = dirNow === 2 || dirNow === 4 ? ax * 1.3 >= ay : ax > ay * 1.3;
    return horiz ? (stick.kx > 0 ? 2 : 4) : (stick.ky > 0 ? 3 : 1);
  }
  function input() {
    let d = stickDir();
    const kd = keys.u ? 1 : keys.r ? 2 : keys.d ? 3 : keys.l ? 4 : 0;
    if (kd) d = kd;
    dirNow = d;
    return { d, b: bombPress };
  }
  let sent = null, sentAt = 0;
  function sendInput() {
    const r = playing(); if (!r || !room || r.auth === myId) return;
    const i = input(), t = performance.now();
    const same = sent && sent.d === i.d && sent.b === i.b;
    if ((!same && t - sentAt > 30) || t - sentAt > 250) { sent = i; sentAt = t; room.pub('i-' + myId, { r: r.id, d: i.d, b: i.b, c: Math.round(t) }); }
  }
  function pressBomb() { bombPress++; btnOn = performance.now() + 140; vib(12); if (!solo) sendInput(); }
  // la manette se pose là où le pouce gauche touche ; tout le côté droit est le bouton
  function bindPads(el) {
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      if (x > b.width * 0.55) { pressBomb(); return; }
      if (stick) return;
      try { el.setPointerCapture(e.pointerId); } catch (er) {}
      stick = { id: e.pointerId, x: Math.max(JR + 6, Math.min(b.width * 0.55 - JR, x)), y: Math.max(JR + 6, Math.min(b.height - JR - 6, y)), kx: 0, ky: 0 };
      moveStick(x, y); vib(6);
    });
    el.addEventListener('pointermove', e => {
      if (!stick || stick.id !== e.pointerId) return;
      const b = el.getBoundingClientRect(); moveStick(e.clientX - b.left, e.clientY - b.top);
    });
    const up = e => { if (stick && stick.id === e.pointerId) stick = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  function moveStick(x, y) {
    let dx = (x - stick.x) / JR, dy = (y - stick.y) / JR; const l = Math.hypot(dx, dy);
    if (l > 1) { dx /= l; dy /= l; }
    // la manette suit le pouce s'il s'éloigne trop
    if (l > 1.6) { stick.x = x - dx * JR * 1.2; stick.y = y - dy * JR * 1.2; }
    const old = stickDir(); stick.kx = dx; stick.ky = dy;
    if (stickDir() !== old && stickDir()) vib(5);
  }
  const KEYS = { ArrowLeft: 'l', q: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', z: 'u', w: 'u', ArrowDown: 'd', s: 'd' };
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (!(playing() || solo)) return;
    if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) pressBomb(); e.preventDefault(); return; }
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (k) { for (const q in keys) keys[q] = false; keys[k] = true; e.preventDefault(); }
  });
  document.addEventListener('keyup', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) keys[k] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; stick = null; });

  /* ---------- Anticipation de mon déplacement ----------
     Je bouge tout de suite sur mon écran (mêmes règles de couloirs que l'arbitre) ; quand l'arbitre répond,
     je compare sa position à la mienne d'il y a un aller-retour et je corrige l'écart en douceur. */
  let local = null, hist = [], rtt = 120, pingSeen = 0, lastT = 0;
  function myIndex(m) { return m ? m.ids.indexOf(me()) : -1; }
  function reconcile(m) {
    const i = myIndex(m); if (i < 0) { local = null; return; }
    const h = m.p[i], dead = h[3] & C.F.dead, sx = h[0] / 100, sy = h[1] / 100, t = performance.now();
    const c = m.pg && m.pg[me()];
    if (c && c > pingSeen) { pingSeen = c; const smp = Math.max(0, t - c); rtt = rtt * 0.8 + smp * 0.2; }
    if (dead || m.ph !== 'go' || !local) { local = dead ? null : { x: sx, y: sy }; hist = []; return; }
    const want = t - rtt; let past = null;
    for (let k = hist.length - 1; k >= 0; k--) if (hist[k].t <= want) { past = hist[k]; break; }
    if (!past) past = hist[0] || local;
    const ex = sx - past.x, ey = sy - past.y, e = Math.abs(ex) + Math.abs(ey);
    if (e > 1.2) { local.x = sx; local.y = sy; hist = []; return; }
    if (e > 0.03) { local.x += ex * 0.25; local.y += ey * 0.25; hist.forEach(p => { p.x += ex * 0.25; p.y += ey * 0.25; }); }
  }
  function predict(t) {
    const m = simMsg, dt = Math.min(0.05, Math.max(0, (t - lastT) / 1000)); lastT = t;
    if (!m || !local) return;
    const i = myIndex(m), d = input().d;
    if (m.ph === 'go' && d && i >= 0) {
      const blk = C.blocker(m), v = C.speedOf(m.p[i][6]) * C.HZ * dt;
      [local.x, local.y] = C.move(local.x, local.y, d, v, blk);
    }
    hist.push({ t, x: local.x, y: local.y }); while (hist.length && hist[0].t < t - 1500) hist.shift();
  }

  function pop(msg, cls, sub) {
    const el = document.getElementById('pop'); if (!el) return;
    el.innerHTML = esc(msg) + (sub ? `<small>${esc(sub)}</small>` : ''); el.className = 'popmsg show ' + (cls || '');
    clearTimeout(pop.t); pop.t = setTimeout(() => { el.className = 'popmsg'; }, 1800);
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
      const portrait = H > W * 1.1, top = 50;
      let jx, jy, bx, by;
      if (portrait) {
        const ctl = Math.max(170, Math.min(250, H * 0.3));
        o.area = { x: 6, y: top + 6, w: W - 12, h: H - top - ctl - 6, top: true };
        jx = JR + 30; jy = H - ctl / 2 - 6; bx = W - 70; by = jy;
      } else {
        const side = Math.min(170, W * 0.2);
        o.area = { x: side, y: top - 6, w: W - side * 2, h: H - top };
        jx = side / 2 + 6; jy = H * 0.62; bx = W - side / 2 - 6; by = H * 0.62;
      }
      // au clavier (ordinateur) : pas de manette dessinée, sauf si on la prend à la souris
      const kb = window.Clavier && Clavier.on();
      o.joy = kb && !stick ? null : stick ? { x: stick.x, y: stick.y, kx: stick.kx, ky: stick.ky, r: JR, on: true, dir: dirNow } : { x: jx, y: jy, kx: 0, ky: 0, r: JR, on: false, dir: dirNow, label: 'se déplacer' };
      const h = m && i >= 0 ? m.p[i] : null, mine = m && i >= 0 ? (m.b || []).filter(b => b[3] === i).length : 0;
      if (!kb || performance.now() < btnOn) o.btn = { x: bx, y: by, r: 44, on: performance.now() < btnOn, ok: !!h && !(h[3] & C.F.dead) && mine < h[4], n: h ? h[4] - mine : null, max: h ? h[4] : null };
    }
    view.frame(t, o);
    hud(r, m, i);
  }
  requestAnimationFrame(loop);
  // les infos en haut de l'écran
  let hudKey = '';
  function hud(r, m, i) {
    const el = document.getElementById('hud'); if (!el || !r) return;
    const St = cur();
    let left = '', mid = '', over = '';
    const cd = r.at - now();
    if (cd > 0) over = `<b class="cd">${Math.ceil(cd / 1000)}</b><span>Manche ${r.n}</span><span class="mut small"><span class="tch">Pouce gauche : se déplacer · côté droit : poser un pétard</span><span class="kbd"><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> ou <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> : se déplacer · <kbd>Espace</kbd> : poser un pétard</span></span>`;
    if (!m) mid = '<span class="mut">Connexion…</span>';
    else {
      const alive = m.p.filter(h => !(h[3] & C.F.dead)).length;
      if (i >= 0) {
        const h = m.p[i];
        left = `<span class="stat" title="pétards">🧨<b>${h[4]}</b></span><span class="stat" title="portée">🔥<b>${h[5]}</b></span>${h[6] ? `<span class="stat">👟<b>${h[6]}</b></span>` : ''}${h[3] & C.F.kick ? '<span class="stat">🥾</span>' : ''}${h[3] & C.F.shield ? '<span class="stat">🫧</span>' : ''}`;
        if (h[3] & C.F.dead && m.ph === 'go') over = `<b class="dead">Hors jeu</b><span>Tu regardes la fin de la manche</span>`;
      }
      const mm = Math.floor(m.left / 60), ss = String(m.left % 60).padStart(2, '0');
      mid = `${m.sh ? '<span class="clock warn">Ça se resserre !</span>' : `<span class="clock">${mm}:${ss}</span>`}<span class="small mut">${plural(alive, 'joueur')} en piste</span>`;
    }
    if (m && m.ph === 'end') { const w = m.ev.find(e => e.k === 'end'); over = `<b class="cd" style="font-size:34px">${w && w.i >= 0 ? esc(C.nameOf(St, m.ids[w.i])) + ' gagne !' : 'Manche nulle'}</b>`; }
    const html = `<div class="hl">${left}</div><div class="hm">${mid}</div>`;
    if (html !== hudKey) { hudKey = html; el.innerHTML = html; }
    const ov = document.getElementById('over');
    if (ov && ov.dataset.k !== over) { ov.dataset.k = over; ov.innerHTML = over; ov.classList.toggle('on', !!over); ov.classList.toggle('low', /class="dead"/.test(over)); }
  }
  function tick() {
    const el = document.getElementById('next'), St = cur();
    if (el && St && St.next && !solo) { const s = Math.max(0, Math.ceil((St.next - now()) / 1000)); el.textContent = s > 0 ? 'Manche suivante dans ' + s + ' s' : 'C’est reparti…'; }
  }

  /* ---------- Contre des robots (sans salle) ---------- */
  function soloRoom() {
    const s = C.newRoom('SOLO', 'me', store.get('name', '') || 'Toi', now());
    s.players[0].col = store.get('col', 0);
    C.setSettings(s, { bots: store.get('sbots', 3), goal: store.get('sgoal', 3), rich: store.get('srich', false), time: 120 });
    return s;
  }
  function startSolo(again) {
    const s = again && solo && !solo.S.champ ? solo.S : soloRoom();
    if (solo) solo.arb.destroy();
    if (s.round && s.round.over) C.toLobby(s);
    C.startRound(s, now(), 'solo');
    s.round.at = now() + 3000;
    solo = { S: s };
    resetPlay(); view.reset();
    solo.arb = new PTArbiter({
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
    else if (S.champ) $app.innerHTML = topbar() + `<div class="wrap">${champView()}</div>`;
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
  const logo = `<div class="logo" aria-hidden="true"><svg viewBox="0 0 320 120" class="fire"><g class="burst"><g stroke="#ffd23f" stroke-width="5" stroke-linecap="round"><path d="M160 46 L160 14"/><path d="M182 52 L204 30"/><path d="M138 52 L116 30"/><path d="M190 70 L222 70"/><path d="M130 70 L98 70"/></g><g fill="#ff5f7e"><circle cx="160" cy="8" r="6"/><circle cx="210" cy="24" r="6"/><circle cx="110" cy="24" r="6"/></g><g fill="#4cc9ff"><circle cx="230" cy="70" r="5"/><circle cx="90" cy="70" r="5"/></g></g>
    <rect x="141" y="62" width="38" height="52" rx="11" fill="#e8344f"/><rect x="141" y="80" width="38" height="11" fill="#fff4e6"/><path d="M160 62 Q170 54 166 46" stroke="#f2e3c4" stroke-width="4" fill="none"/></svg><div class="word">Pétarade !</div></div>`;
  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><h1 class="sr">Pétarade !</h1>${logo}<p>Pose des pétards dans le jardin, fais sauter les cagettes,<br>ramasse les surprises… et sois le <b>dernier debout</b>.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la salle</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="16" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la salle</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle salle</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="16" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur salle (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:800"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle salle</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une salle</button></div>`}
      <div class="row"><button class="btn-soft" data-a="soloask">Contre des robots</button><button class="btn-line" data-a="rules">Les règles</button></div>
      <p class="mut small" style="text-align:center;margin-top:22px">2 à ${C.MAXP} participants (robots compris) · un téléphone chacun · écran TV facultatif</p></div>`;
  }
  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la salle</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="16" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }
  function players(withPts) {
    const r = S.round, list = withPts ? C.ranking(S) : S.players.concat(S.bots || []);
    return `<ul class="list">${list.map(p => { const isBot = !C.player(S, p.id); return `<li>${p.id === myId ? `<button class="swb" data-a="colors" aria-label="Changer de couleur">${sw(p.col)}</button>` : sw(p.col)}
      <span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${isBot ? ' <span class="tag">🤖</span>' : ''}</span>
      ${p.cups ? `<span class="tag">${p.cups} 👑</span>` : ''}${withPts ? `<span class="pts">${p.pts || 0}</span>` : ''}
      ${isHost() && !isBot && p.id !== myId && !(r && !r.over) ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`; }).join('')}</ul>`;
  }
  function chips(a, opts, curV, dis) {
    return `<div class="chips">${opts.map(([v, l]) => `<button class="chip ${String(curV) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}" ${dis ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
  }
  function settingsPanel() {
    const st = { ...C.DEF, ...S.settings }, dis = !isHost(), n = S.players.length, maxB = C.MAXP - n;
    return `<div class="panel"><div class="kicker">Partie en</div>${chips('goal', Object.keys(C.GOALS).map(k => [k, C.GOALS[k]]), st.goal, dis)}
      <p class="mut small" style="margin:8px 0 0">Le dernier debout gagne la manche ; le premier à ce nombre de manches gagne la partie.</p>
      <div class="kicker" style="margin-top:16px">Avant que l’arène se resserre</div>${chips('time', Object.keys(C.TIMES).map(k => [k, C.TIMES[k]]), st.time, dis)}
      <div class="kicker" style="margin-top:16px">Surprises dans les cagettes</div>${chips('rich', [[false, 'normal'], [true, 'beaucoup']], st.rich, dis)}
      <div class="kicker" style="margin-top:16px">Robots</div>${chips('bots', [0, 1, 2, 3, 4, 5].filter(k => k <= maxB).map(k => [k, k ? String(k) : 'aucun']), Math.min(st.bots, maxB), dis)}
      <p class="mut small" style="margin:8px 0 0">Les robots jouent comme les autres et marquent des points (${C.MAXP} participants au plus).</p></div>`;
  }
  function lobby() {
    const total = C.participants(S);
    return `<div class="panel" style="text-align:center"><div class="kicker">La salle</div>
        <p class="disp" style="font-size:30px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div>
        <p class="mut small" style="margin:10px 0 0">${tvDev() ? '📺 L’écran TV est branché : il montre l’arène en grand et fait tourner la partie.' : 'Facultatif : l’écran TV montre l’arène en grand, avec les prénoms.'}</p></div>
      <h2>Participants (${total})</h2>${players(false)}
      <p class="mut small" style="margin:6px 0 0">Touche ta pastille pour changer de couleur.</p>
      ${settingsPanel()}
      ${isHost() ? `<button class="btn-main" data-a="start" ${total < 2 ? 'disabled' : ''}>${total < 2 ? 'Ajoute un robot ou attends un joueur' : 'Lancer la partie'}</button>`
        : `<p class="mut" style="text-align:center">${nm(S.hostId)} lance la partie.</p>`}`;
  }
  function resultView() {
    const r = S.round;
    const title = r.cancelled ? 'Manche annulée' : r.win === myId ? 'Tu gagnes la manche !' : r.win ? nm(r.win) + ' gagne la manche' : 'Manche nulle';
    return `<div class="result pop"><div class="kicker">Manche ${r.n} · partie en ${r.goal} manches</div>${r.win === myId ? '<div class="crown">🎉</div>' : ''}<h1>${title}</h1>
      ${r.cancelled ? '<p class="mut">L’appareil qui faisait tourner l’arène ne répond plus.</p>' : !r.win ? '<p class="mut">Personne n’est resté debout : pas de point.</p>' : ''}</div>
      <p class="next" id="next"></p>
      <h2>Le score</h2>${players(true)}
      ${isHost() ? '<button class="btn-line" data-a="stopask" style="margin-top:14px">Arrêter la partie</button>' : ''}`;
  }
  function champView() {
    const w = C.who(S, S.champ.id), list = C.ranking(S);
    return `<div class="result pop"><div class="kicker">Partie terminée</div><div class="crown">👑</div><h1>${w ? esc(w.name) : '?'} remporte la partie !</h1></div>
      <ol class="list podium">${list.map((p, i) => `<li><span class="rk">${i + 1}</span>${sw(p.col)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}</span><span class="pts">${p.pts || 0} manche${(p.pts || 0) > 1 ? 's' : ''}</span></li>`).join('')}</ol>
      ${isHost() ? '<div class="stack"><button class="btn-main" data-a="again">Nouvelle partie</button><button class="btn-soft" data-a="againset">Changer les réglages</button></div>' : `<p class="mut" style="text-align:center">${nm(S.hostId)} peut lancer une nouvelle partie.</p>`}`;
  }
  function watchView() {
    const r = S.round;
    return `<div class="kicker" style="margin-top:12px">Manche ${r.n} en cours</div>
      <p class="mut" style="margin:0 0 12px">Tu joueras à la prochaine manche. En attendant, on regarde :</p>
      <div class="slot watch" id="slot"></div>${players(true)}`;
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
        <div class="kbhelp kbd"><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> ou flèches : se déplacer · <kbd>Espace</kbd> : poser un pétard</div>
      </div>
    </div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Chacun son petit bonhomme dans un jardin plein de <b>bornes de pierre</b> (indestructibles) et de <b>cagettes</b>. On pose des <b>pétards</b> : au bout de 2,4 s, ils éclatent en croix, sur 2 cases au départ.</p>
      <p>Les flammes font sauter les cagettes (parfois une surprise est cachée dedans), allument les autres pétards en chaîne… et mettent hors jeu tous ceux qu’elles touchent, toi compris.</p>
      <p><b>Le dernier debout gagne la manche</b> (si les derniers tombent ensemble, manche nulle). Le premier à gagner le nombre de manches choisi remporte la partie.</p>
      <p>Au bout du temps réglé, <b>l’arène se resserre</b> : des bornes tombent du bord vers le centre et écrasent ceux qui traînent.</p>
      <p><b>Les commandes</b> : pouce gauche pour se déplacer (la manette se pose où tu touches), une touche n’importe où sur la moitié droite pour poser un pétard. Au clavier : flèches ou ZQSD, espace pour un pétard.</p>
      <p><b>Les surprises</b> :</p>
      <ul>${C.BONUS.slice(1).map(B => `<li>${B.ico} <b>${esc(B.name)}</b> : ${esc(B.txt)}</li>`).join('')}</ul>
      <p>On peut traverser les autres joueurs, pas les pétards (sauf celui qu’on vient de poser sous ses pieds).</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'menu') return `<h2>Salle ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la salle</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      <button class="btn-soft" data-a="rules">Les règles</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button><button class="btn-soft" data-a="colors">Changer de couleur</button>' : ''}
      ${S && S.round && isHost() ? '<button class="btn-soft" data-a="stopask">Arrêter la partie</button>' : ''}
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
      const title = !end ? 'Contre des robots' : St.champ ? (St.champ.id === 'me' ? 'Tu remportes la partie ! 👑' : C.nameOf(St, St.champ.id) + ' remporte la partie') : r.win === 'me' ? 'Manche gagnée ! 🎉' : r.win ? C.nameOf(St, r.win) + ' gagne la manche' : 'Manche nulle';
      return `<h2>${esc(title)}</h2>${end ? `<ul class="list">${C.ranking(St).map(p => `<li>${sw(p.col)}<span class="grow">${esc(p.name)}${p.id === 'me' ? ' <span class="mut small">(toi)</span>' : ''}</span><span class="pts">${p.pts || 0}</span></li>`).join('')}</ul>`
        : '<p class="mut" style="margin-top:0">Une partie rien que pour toi, sans salle.</p>'}
      ${end && !St.champ ? '' : `<div class="kicker" style="margin-top:14px">Robots</div>${chips('sbots', [1, 2, 3, 4, 5, 6, 7].map(k => [k, String(k)]), store.get('sbots', 3))}
      <div class="kicker" style="margin-top:14px">Partie en</div>${chips('sgoal', Object.keys(C.GOALS).map(k => [k, C.GOALS[k]]), store.get('sgoal', 3))}
      <div class="kicker" style="margin-top:14px">Surprises</div>${chips('srich', [[false, 'normal'], [true, 'beaucoup']], store.get('srich', false))}`}
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="${end && !St.champ ? 'soloagain' : 'solo'}">${end && !St.champ ? 'Manche suivante' : end ? 'Nouvelle partie' : 'C’est parti'}</button><button class="btn-line" data-a="quitsolo">${end ? 'Revenir à l’accueil' : 'Annuler'}</button></div>`;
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
    try { if (navigator.share) { await navigator.share({ title: 'Pétarade !', text: 'Viens jouer, salle ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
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
      case 'sbots': store.set('sbots', +el.dataset.v); render(); break;
      case 'sgoal': store.set('sgoal', +el.dataset.v); render(); break;
      case 'srich': store.set('srich', el.dataset.v === 'true'); render(); break;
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
      case 'goal': case 'time': case 'rich': case 'bots': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.startRound(s, n, tvDev() || myId)); break;
      case 'again': commit((s, n) => { C.newMatch(s); C.startRound(s, n, tvDev() || myId); }); break;
      case 'againset': commit(s => C.newMatch(s)); break;
      case 'stopask': confirmThen('Arrêter la partie ?', 'On revient à la salle et les points repartent de zéro.', () => commit(s => C.newMatch(s)), 'Arrêter'); break;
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
  window.__pt = { get state() { return S; }, get view() { return view; }, get local() { return local; }, get solo() { return solo; }, input, myId, ui, pressBomb, get rtt() { return rtt; }, setStick: (kx, ky) => { stick = kx == null ? null : { id: -1, x: 80, y: 500, kx, ky }; } };
}
