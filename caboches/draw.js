/* Caboches ! — dessin du terrain sur <canvas>, vu de côté : ciel de fin de journée, immeubles, grillage,
   pelouse rayée, deux cages avec leur toit et leur filet, joueurs à grosse tête (les yeux suivent le ballon),
   ballon, frappes, super frappe enflammée. Même dessin sur le téléphone (avec les boutons par-dessus) et sur la TV. */
(function (root) {
  const CB = root.CB, F = CB.F, TAU = Math.PI * 2;
  const SKIN = ['#f2c7a5', '#8d5a3b', '#e0a878', '#5c3b28', '#f5d6bd', '#b97a50', '#d9956b', '#6e4630'];
  const HAIR = ['#3a2416', '#111', '#c9852b', '#1b1b1b', '#e2c15a', '#2b1a10', '#7a2c1a', '#222'];

  function View(cv, mode) {
    this.cv = cv; this.ctx = cv.getContext('2d'); this.mode = mode || 'phone';
    this.w = 0; this.h = 0; this.dpr = 1;
    this.msg = null; this.prev = null; this.recv = 0; this.gap = 50;
    this.bgKey = ''; this.bg = null; this.fx = []; this.evSeen = 0; this.trail = []; this.net = [0, 0];
  }
  const V = View.prototype;
  V.size = function (w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(80, Math.floor(w)); h = Math.max(60, Math.floor(h));
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
  };
  V.reset = function () { this.msg = null; this.prev = null; this.fx = []; this.evSeen = 0; this.trail = []; };

  // un message de l'arbitre
  V.feed = function (msg) {
    if (!msg) return;
    if (this.msg && this.msg.r === msg.r && msg.k <= this.msg.k) return;
    if (!this.msg || this.msg.r !== msg.r) { this.reset(); this.evSeen = msg.k > 4 ? Math.max(0, ...msg.ev.map(e => e.n)) : 0; }
    const t = performance.now();
    if (this.msg && this.msg.r === msg.r) { this.gap = Math.max(30, Math.min(150, this.gap * 0.8 + (t - this.recv) * 0.2)); this.prev = this.msg; }
    this.msg = msg; this.recv = t;
    (msg.ev || []).forEach(e => {
      if (e.n <= this.evSeen) return;
      this.evSeen = e.n;
      const b = msg.b;
      if (e.k === 'kick' || e.k === 'super') this.fx.push({ k: 'puff', x: b[0] / 100, y: b[1] / 100, t0: t, d: 380, big: e.k === 'super' });
      else if (e.k === 'head') this.fx.push({ k: 'ring', x: b[0] / 100, y: b[1] / 100, t0: t, d: 300 });
      else if (e.k === 'bar') this.fx.push({ k: 'ring', x: b[0] / 100, y: b[1] / 100, t0: t, d: 400, col: '#fff' });
      else if (e.k === 'goal') { this.net[e.s ? 0 : 1] = t; for (let i = 0; i < 40; i++) this.fx.push({ k: 'conf', x: e.s ? 1 : CB.W - 1, y: 2, vx: (e.s ? 1 : -1) * (2 + Math.random() * 6), vy: 4 + Math.random() * 7, c: i % 3, t0: t, d: 1600 + Math.random() * 600 }); }
      else if (e.k === 'stun') { const p = msg.p[e.i]; if (p) this.fx.push({ k: 'ring', x: p[0] / 100, y: p[1] / 100, t0: t, d: 500, col: '#ffd23f', big: true }); }
    });
  };
  // position à l'instant de dessin : entre les deux derniers messages (un message de retard, mais fluide)
  V.lerp = function (b, i) {
    const k = Math.max(0, Math.min(1.15, (performance.now() - this.recv) / this.gap));
    const c = this.msg, p = this.prev;
    let x = (b ? c.b : c.p[i])[0] / 100, y = (b ? c.b : c.p[i])[1] / 100;
    const q = p && (b ? p.b : p.p[i]);
    if (q && !(c.ph === 'go' && p.ph === 'goal') && !(c.ph === 'goal' && p.ph === 'go' && b)) {
      const px = q[0] / 100, py = q[1] / 100;
      if (Math.abs(x - px) + Math.abs(y - py) < 3) { x = px + (x - px) * k; y = py + (y - py) * k; }
    }
    return { x, y };
  };

  // le décor fixe, peint une fois pour une taille
  V.paintBg = function (w, h, sc, ox, oy) {
    const key = w + 'x' + h + '@' + sc.toFixed(2) + ',' + ox.toFixed(1) + ',' + oy.toFixed(1);
    if (this.bgKey === key) return this.bg;
    this.bgKey = key;
    const d = this.dpr, c0 = document.createElement('canvas'); c0.width = Math.ceil(w * d); c0.height = Math.ceil(h * d);
    const c = c0.getContext('2d'); c.scale(d, d);
    const X = x => ox + x * sc, Y = y => oy - y * sc;
    // ciel
    const sky = c.createLinearGradient(0, 0, 0, Y(0));
    sky.addColorStop(0, '#2a1d4d'); sky.addColorStop(0.55, '#a8456b'); sky.addColorStop(1, '#ffa45c');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    // soleil couchant
    const sun = c.createRadialGradient(X(CB.W * 0.62), Y(2.4), 0, X(CB.W * 0.62), Y(2.4), sc * 2.6);
    sun.addColorStop(0, 'rgba(255,230,150,.95)'); sun.addColorStop(0.35, 'rgba(255,190,110,.55)'); sun.addColorStop(1, 'rgba(255,170,90,0)');
    c.fillStyle = sun; c.fillRect(0, 0, w, h);
    // immeubles
    const bl = [[-0.5, 4.2, 2.2], [1.6, 5.6, 1.6], [3.1, 3.8, 2], [5, 6.4, 1.5], [6.4, 4.6, 2.3], [8.6, 5.2, 1.4], [9.9, 3.9, 2.1], [11.9, 6, 1.7], [13.5, 4.4, 2.2], [15.6, 5.4, 1.6]];
    bl.forEach(([x, hh, ww], i) => {
      c.fillStyle = i % 2 ? '#3a2552' : '#45295c'; c.fillRect(X(x), Y(hh + 1.2), ww * sc, (hh + 1.2) * sc);
      c.fillStyle = 'rgba(255,214,140,.55)';
      for (let yy = 1.8; yy < hh + 0.8; yy += 0.7) for (let xx = 0.25; xx < ww - 0.3; xx += 0.5) if (((xx * 7 + yy * 13 + i) | 0) % 3 === 0) c.fillRect(X(x + xx), Y(yy + 0.3), sc * 0.22, sc * 0.3);
    });
    // grillage
    c.fillStyle = 'rgba(30,20,40,.55)'; c.fillRect(0, Y(1.9), w, sc * 1.9);
    c.strokeStyle = 'rgba(210,200,230,.22)'; c.lineWidth = Math.max(1, sc * 0.03);
    c.beginPath();
    for (let x = -10; x < CB.W + 10; x += 0.45) { c.moveTo(X(x), Y(1.9)); c.lineTo(X(x + 1.9), Y(0)); c.moveTo(X(x + 1.9), Y(1.9)); c.lineTo(X(x), Y(0)); }
    c.stroke();
    c.fillStyle = 'rgba(160,150,180,.6)'; for (let x = 0; x <= CB.W; x += 2) c.fillRect(X(x) - sc * 0.04, Y(2), sc * 0.08, sc * 2);
    c.fillRect(0, Y(2), w, sc * 0.06);
    // pelouse (rayures) et terre sous le sol
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#3f9a4a' : '#46a752'; c.fillRect(X(i), Y(0), sc + 1, sc * 0.35); }
    c.fillStyle = '#2f7a39'; c.fillRect(0, Y(0) + sc * 0.35, w, h);
    c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(X(CB.W / 2) - sc * 0.04, Y(0), sc * 0.08, sc * 0.35);
    c.fillRect(X(CB.GD) - sc * 0.04, Y(0), sc * 0.08, sc * 0.35); c.fillRect(X(CB.W - CB.GD) - sc * 0.04, Y(0), sc * 0.08, sc * 0.35);
    this.bg = c0;
    return c0;
  };

  // o : { cols, names, me (indice ou -1), local: { x, y, kick }, area: { x, y, w, h }, pads: [...] }
  V.frame = function (now, o) {
    const c = this.ctx, d = this.dpr, W = this.w, H = this.h;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, W, H);
    o = o || {};
    const A = o.area || { x: 0, y: 0, w: W, h: H };
    // la vue : de x = 0 à 16, de y = -0.7 à 9
    const vw = CB.W, vh = CB.CEIL + 0.7, sc = Math.min(A.w / vw, A.h / vh);
    const ox = A.x + (A.w - vw * sc) / 2, oy = A.y + (A.h - vh * sc) / 2 + CB.CEIL * sc;
    this.sc = sc; this.ox = ox; this.oy = oy;
    const X = x => ox + x * sc, Y = y => oy - y * sc;
    c.fillStyle = '#1a1230'; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(ox, oy - CB.CEIL * sc, vw * sc, vh * sc); c.clip();
    c.drawImage(this.paintBg(W, H, sc, ox, oy), 0, 0, W, H);
    const m = this.msg;
    // les cages (le fond et le filet, derrière les joueurs)
    [0, 1].forEach(s => this.goalBack(c, X, Y, sc, s, now));
    if (m) {
      const cols = o.cols || [], fx = this.fx;
      // les joueurs
      m.p.forEach((h, i) => {
        if (h[2] & F.gone) return;
        let { x, y } = this.lerp(false, i);
        let kick = Math.max(0, h[3] - (now - this.recv) * 0.06);
        if (i === o.me && o.local) { x = o.local.x; y = o.local.y; if (o.local.kick != null) kick = o.local.kick; }
        this.head(c, X(x), Y(y), sc, cols[i] || '#ccc', i, { x, y, kick, face: i ? -1 : 1, flags: h[2], gauge: h[4], me: i === o.me, name: (o.names || [])[i], vy: h[5] / 10 }, now);
      });
      // le ballon
      const b = this.lerp(true), sup = m.b[2];
      this.trail.push({ x: b.x, y: b.y, t: now, s: sup }); while (this.trail.length && this.trail[0].t < now - 220) this.trail.shift();
      if (sup) this.trail.forEach(p => { const a = 1 - (now - p.t) / 220; if (!p.s) return; c.fillStyle = `rgba(255,${120 + 100 * a | 0},40,${0.55 * a})`; c.beginPath(); c.arc(X(p.x), Y(p.y), sc * CB.RB * (0.6 + a * 0.7), 0, TAU); c.fill(); });
      this.ball(c, X(b.x), Y(b.y), sc, b.x, sup, now);
      // effets
      this.fx = fx.filter(e => now - e.t0 < e.d);
      this.fx.forEach(e => {
        const k = (now - e.t0) / e.d;
        if (e.k === 'puff') { c.strokeStyle = e.big ? `rgba(255,150,40,${1 - k})` : `rgba(255,255,255,${0.8 - k * 0.8})`; c.lineWidth = sc * 0.08; c.beginPath(); c.arc(X(e.x), Y(e.y), sc * (0.4 + k * (e.big ? 1.6 : 0.9)), 0, TAU); c.stroke(); }
        else if (e.k === 'ring') { c.strokeStyle = e.col || 'rgba(255,255,255,.7)'; c.globalAlpha = 1 - k; c.lineWidth = sc * 0.06; c.beginPath(); c.arc(X(e.x), Y(e.y), sc * (0.3 + k * (e.big ? 1.4 : 0.7)), 0, TAU); c.stroke(); c.globalAlpha = 1; }
        else if (e.k === 'conf') { const t = (now - e.t0) / 1000, x = e.x + e.vx * t, y = e.y + e.vy * t - 6 * t * t; c.fillStyle = ['#ffd23f', '#ff5d5d', '#3fa7ff'][e.c]; c.globalAlpha = 1 - k; c.fillRect(X(x), Y(y), sc * 0.14, sc * 0.09); c.globalAlpha = 1; }
      });
    }
    // le devant des cages (poteau, toit)
    [0, 1].forEach(s => this.goalFront(c, X, Y, sc, s));
    c.restore();
    if (o.pads) this.pads(c, o.pads);
  };
  V.goalBack = function (c, X, Y, sc, s, now) {
    const x0 = s ? CB.W - CB.GD : 0, x1 = s ? CB.W : CB.GD, shake = Math.max(0, 1 - (now - (this.net[s] || 0)) / 700);
    c.fillStyle = 'rgba(20,14,30,.35)'; c.fillRect(X(x0), Y(CB.GH), (x1 - x0) * sc, CB.GH * sc);
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = Math.max(1, sc * 0.025);
    c.beginPath();
    const wob = t => shake ? Math.sin(t * 9 + now / 40) * shake * 0.12 : 0;
    for (let x = x0 + 0.2; x < x1; x += 0.25) { c.moveTo(X(x + wob(x)), Y(CB.GH)); c.lineTo(X(x + wob(x + 1)), Y(0)); }
    for (let y = 0.25; y < CB.GH; y += 0.25) { c.moveTo(X(x0), Y(y + wob(y))); c.lineTo(X(x1), Y(y + wob(y + 2))); }
    c.stroke();
  };
  V.goalFront = function (c, X, Y, sc, s) {
    const x0 = s ? CB.W - CB.GD : 0, x1 = s ? CB.W : CB.GD, post = s ? x0 : x1;
    c.fillStyle = '#f4f1ea'; c.fillRect(X(Math.min(x0, x1)), Y(CB.GH + CB.BT), CB.GD * sc, CB.BT * sc);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(X(Math.min(x0, x1)), Y(CB.GH + CB.BT * 0.35), CB.GD * sc, CB.BT * 0.35 * sc);
    c.fillStyle = '#f4f1ea'; c.fillRect(X(post) - sc * 0.08, Y(CB.GH + CB.BT), sc * 0.16, (CB.GH + CB.BT) * sc);
  };
  V.ball = function (c, x, y, sc, wx, sup, now) {
    const r = CB.RB * sc;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, this.oy + sc * 0.05, r * 0.9, r * 0.25, 0, 0, TAU); c.fill();
    if (sup) { c.fillStyle = 'rgba(255,140,40,.6)'; c.beginPath(); c.arc(x, y, r * 1.5, 0, TAU); c.fill(); }
    c.fillStyle = sup ? '#ffe3a0' : '#fbfbf7'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
    c.translate(x, y); c.rotate(wx / CB.RB);
    c.fillStyle = sup ? '#c2410c' : '#2b2738';
    for (let k = 0; k < 5; k++) { const a = k * TAU / 5; c.beginPath(); c.arc(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, r * 0.32, 0, TAU); c.fill(); }
    c.beginPath(); for (let k = 0; k < 5; k++) { const a = k * TAU / 5 - Math.PI / 2; c.lineTo(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32); } c.fill();
    c.restore();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = Math.max(1, sc * 0.03); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  };
  // un joueur : petit maillot, chaussure, grosse tête avec bandeau, yeux qui suivent le ballon
  V.head = function (c, x, y, sc, col, i, p, now) {
    const r = CB.R * sc, f = p.face, m = this.msg;
    // ombre
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, this.oy + sc * 0.05, r * 0.8 * Math.max(0.4, 1 - (p.y - CB.HY) / 5), r * 0.2, 0, 0, TAU); c.fill();
    // aura de super frappe prête
    if (p.flags & F.full) { const a = 0.35 + 0.25 * Math.sin(now / 120); c.fillStyle = `rgba(255,170,40,${a})`; c.beginPath(); c.arc(x, y, r * 1.28, 0, TAU); c.fill(); }
    // le corps (maillot) et la jambe
    const [fxw, fyw] = CB.footPos({ x: p.x, y: p.y, face: f, kick: p.kick });
    const fx = this.ox + fxw * sc, fy = this.oy - fyw * sc, hipx = x + f * 0.2 * sc, hipy = y + r * 0.72;
    c.fillStyle = col; rr(c, x - r * 0.45, y + r * 0.45, r * 0.9, r * 0.5, r * 0.2); c.fill();
    c.strokeStyle = '#f4f1ea'; c.lineWidth = sc * 0.13; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hipx, hipy); c.lineTo(fx, fy); c.stroke();
    // la chaussure
    c.save(); c.translate(fx, fy); if (f < 0) c.scale(-1, 1);
    c.fillStyle = shade(col, -0.35); rr(c, -CB.FR * sc * 0.9, -CB.FR * sc * 0.7, CB.FR * sc * 2.1, CB.FR * sc * 1.3, CB.FR * sc * 0.5); c.fill();
    c.fillStyle = '#fff'; c.fillRect(-CB.FR * sc * 0.9, CB.FR * sc * 0.35, CB.FR * sc * 2.1, CB.FR * sc * 0.25);
    c.restore();
    // la tête
    c.fillStyle = SKIN[i % SKIN.length]; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = Math.max(1, sc * 0.04); c.stroke();
    // cheveux (une touffe sur le dessus) et bandeau à la couleur du joueur
    c.fillStyle = HAIR[(i * 3 + 1) % HAIR.length];
    c.beginPath(); c.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill();
    for (let k = -2; k <= 2; k++) { c.beginPath(); c.arc(x + k * r * 0.3 - f * r * 0.1, y - r * 0.9, r * 0.22, 0, TAU); c.fill(); }
    c.fillStyle = col; c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.fillRect(x - r, y - r * 0.5, r * 2, r * 0.22); c.restore();
    // oreille
    c.fillStyle = shade(SKIN[i % SKIN.length], -0.12); c.beginPath(); c.arc(x - f * r * 0.55, y + r * 0.05, r * 0.16, 0, TAU); c.fill();
    // les yeux suivent le ballon
    const b = m ? m.b : null, stun = p.flags & F.stun;
    let lx = f, ly = 0;
    if (b) { const dx = b[0] / 100 - p.x, dy = -(b[1] / 100 - p.y), l = Math.hypot(dx, dy) || 1; lx = dx / l; ly = dy / l; }
    const ex = x + f * r * 0.38, ey = y - r * 0.12;
    [[-0.17, 1], [0.2, 0.92]].forEach(([o, s]) => {
      const cx = ex + f * o * r * 1.1, cy = ey;
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(cx, cy, r * 0.17 * s, r * 0.21 * s, 0, 0, TAU); c.fill();
      if (stun) { c.strokeStyle = '#2b2738'; c.lineWidth = sc * 0.04; c.beginPath(); c.moveTo(cx - r * 0.09, cy - r * 0.09); c.lineTo(cx + r * 0.09, cy + r * 0.09); c.moveTo(cx + r * 0.09, cy - r * 0.09); c.lineTo(cx - r * 0.09, cy + r * 0.09); c.stroke(); }
      else { c.fillStyle = '#1d1a26'; c.beginPath(); c.arc(cx + lx * r * 0.07, cy + ly * r * 0.09, r * 0.085 * s, 0, TAU); c.fill(); }
    });
    // sourcils et bouche
    c.strokeStyle = '#1d1a26'; c.lineWidth = Math.max(1, sc * 0.05);
    c.beginPath(); c.moveTo(ex - f * r * 0.32, ey - r * 0.33); c.lineTo(ex + f * r * 0.02, ey - r * 0.27 - (p.kick > 0 ? r * 0.05 : 0)); c.stroke();
    c.beginPath();
    if (p.kick > 0 || stun) { c.fillStyle = '#5a1f2b'; c.ellipse(x + f * r * 0.42, y + r * 0.42, r * 0.12, r * 0.1, 0, 0, TAU); c.fill(); }
    else { c.arc(x + f * r * 0.4, y + r * 0.3, r * 0.17, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke(); }
    // sonné : des étoiles qui tournent
    if (stun) { c.fillStyle = '#ffd23f'; for (let k = 0; k < 3; k++) { const a = now / 200 + k * TAU / 3; star(c, x + Math.cos(a) * r * 0.9, y - r * 1.15 + Math.sin(a) * r * 0.2, r * 0.18); } }
    // prénom (TV) ou repère « toi » (téléphone)
    if (this.mode === 'tv' && p.name) {
      c.font = `800 ${Math.max(11, sc * 0.42)}px Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom';
      c.fillStyle = 'rgba(0,0,0,.55)'; const tw = c.measureText(p.name).width + sc * 0.4;
      rr(c, x - tw / 2, y - r * 1.75, tw, sc * 0.55, sc * 0.2); c.fill(); c.fillStyle = '#fff'; c.fillText(p.name, x, y - r * 1.75 + sc * 0.5);
    } else if (p.me) {
      c.fillStyle = '#fff'; c.beginPath(); const ty = y - r * 1.3; c.moveTo(x - sc * 0.2, ty - sc * 0.25); c.lineTo(x + sc * 0.2, ty - sc * 0.25); c.lineTo(x, ty); c.closePath(); c.fill();
    }
  };
  // les boutons du téléphone : { x, y, r, ico, label, on, hot (super prête) }
  V.pads = function (c, pads) {
    pads.forEach(b => {
      c.globalAlpha = b.on ? 0.95 : 0.6;
      c.fillStyle = b.hot ? 'rgba(255,150,40,.55)' : b.on ? 'rgba(255,255,255,.4)' : 'rgba(20,14,36,.55)';
      c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill();
      c.strokeStyle = b.hot ? '#ffb347' : 'rgba(255,255,255,.55)'; c.lineWidth = 2.5; c.stroke();
      c.globalAlpha = 1;
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `${Math.round(b.r * 0.8)}px system-ui, sans-serif`; c.fillText(b.ico, b.x, b.y + (b.label ? -b.r * 0.08 : 0));
      if (b.label) { c.font = `800 ${Math.max(10, Math.round(b.r * 0.26))}px Nunito, sans-serif`; c.fillText(b.label, b.x, b.y + b.r * 0.58); }
      if (b.gauge != null) { c.strokeStyle = b.gauge >= 100 ? '#ffd23f' : 'rgba(255,200,80,.8)'; c.lineWidth = 5; c.beginPath(); c.arc(b.x, b.y, b.r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, b.gauge / 100)); c.stroke(); }
    });
  };

  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function star(c, x, y, r) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255;
    const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
    return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  }
  root.CBDraw = { View, shade };
})(this);
