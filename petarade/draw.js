/* Pétarade ! — dessin de l'arène sur <canvas>, vue du dessus : herbe de nuit, bornes de pierre, cagettes,
   pétards qui grésillent, flammes, petits bonshommes à chapeau pointu. Même dessin sur le téléphone (avec la manette
   et le gros bouton par-dessus) et sur la TV (avec les prénoms). */
(function (root) {
  const PT = root.PT, F = PT.F, TAU = Math.PI * 2;

  function View(cv, mode) {
    this.cv = cv; this.ctx = cv.getContext('2d'); this.mode = mode || 'phone';
    this.w = 0; this.h = 0; this.dpr = 1;
    this.msg = null; this.prev = null; this.recv = 0; this.gap = 50;
    this.bgKey = ''; this.bg = null; this.fx = []; this.evSeen = 0; this.box = null;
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
  V.reset = function () { this.msg = null; this.prev = null; this.fx = []; this.evSeen = 0; };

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
      if (e.k === 'out') { const p = msg.p[e.v]; if (p) this.fx.push({ k: 'out', x: p[0] / 100, y: p[1] / 100, i: e.v, t0: t, d: 1400 }); }
      else if (e.k === 'fall') this.fx.push({ k: 'fall', c: e.c, t0: t, d: 320 });
      else if (e.k === 'pop') { const p = msg.p[e.i]; if (p) this.fx.push({ k: 'pop', x: p[0] / 100, y: p[1] / 100, t0: t, d: 500 }); }
      else if (e.k === 'pick') { const p = msg.p[e.i]; if (p) this.fx.push({ k: 'pick', x: p[0] / 100, y: p[1] / 100, b: e.t, t0: t, d: 800 }); }
      else if (e.k === 'boom') this.fx.push({ k: 'boom', c: e.c, t0: t, d: 260 });
    });
  };
  // position d'un joueur à l'instant de dessin : entre les deux derniers messages (un message de retard, mais fluide)
  V.pos = function (i, now) {
    const m = this.msg, c = m.p[i], p = this.prev && this.prev.p[i];
    let x = c[0] / 100, y = c[1] / 100;
    if (p && !(p[3] & F.dead) && !(c[3] & F.dead)) {
      const k = Math.max(0, Math.min(1, (now - this.recv) / this.gap)), px = p[0] / 100, py = p[1] / 100;
      if (Math.abs(x - px) + Math.abs(y - py) < 1.5) { x = px + (x - px) * k; y = py + (y - py) * k; }
    }
    return { x, y };
  };

  // le décor fixe : herbe et bornes, peint une fois pour une taille de case
  V.paintBg = function (W, H, cs) {
    const key = W + 'x' + H + '@' + cs.toFixed(2);
    if (this.bgKey === key) return this.bg;
    this.bgKey = key;
    const c0 = document.createElement('canvas'); c0.width = Math.ceil(W * cs); c0.height = Math.ceil(H * cs);
    const c = c0.getContext('2d');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      c.fillStyle = (x + y) % 2 ? '#1d3a2c' : '#21422f'; c.fillRect(x * cs, y * cs, cs + 0.5, cs + 0.5);
      // brins d'herbe
      c.fillStyle = 'rgba(140,220,150,.07)';
      for (let k = 0; k < 3; k++) { const hx = x * cs + cs * (0.2 + 0.3 * ((x * 7 + y * 3 + k * 5) % 3)), hy = y * cs + cs * (0.25 + 0.25 * ((x * 5 + y * 11 + k) % 3)); c.fillRect(hx, hy, Math.max(1, cs * 0.04), cs * 0.12); }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (PT.pillar(W, H, x, y)) stone(c, x * cs, y * cs, cs, x === 0 || y === 0 || x === W - 1 || y === H - 1);
    this.bg = c0;
    return c0;
  };
  function stone(c, x, y, s, edge) {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + s * 0.06, y + s * 0.1, s, s);
    c.fillStyle = edge ? '#3d3556' : '#4e4570'; c.fillRect(x, y, s, s);
    c.fillStyle = edge ? '#51476f' : '#6a5f94'; c.fillRect(x + s * 0.08, y + s * 0.06, s * 0.84, s * 0.7);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x + s * 0.08, y + s * 0.06, s * 0.84, s * 0.1);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + s * 0.3, y + s * 0.3, s * 0.18, s * 0.12); c.fillRect(x + s * 0.58, y + s * 0.48, s * 0.14, s * 0.1);
  }
  function crate(c, x, y, s, burn, now) {
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + s * 0.08, y + s * 0.12, s * 0.9, s * 0.9);
    c.fillStyle = '#6b3f1d'; rr(c, x + s * 0.04, y + s * 0.04, s * 0.92, s * 0.92, s * 0.1); c.fill();
    c.fillStyle = burn ? '#d06a2c' : '#c9894a';
    for (let k = 0; k < 3; k++) { rr(c, x + s * 0.1, y + s * (0.1 + k * 0.28), s * 0.8, s * 0.22, s * 0.04); c.fill(); }
    c.fillStyle = 'rgba(255,240,200,.25)'; for (let k = 0; k < 3; k++) c.fillRect(x + s * 0.12, y + s * (0.11 + k * 0.28), s * 0.76, s * 0.04);
    if (burn) { c.fillStyle = `rgba(255,${120 + 60 * Math.sin(now / 50)},40,.55)`; c.fillRect(x, y, s, s); }
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // o : { cols, names, me (indice ou -1), local: { x, y } (ma position anticipée), area: { x, y, w, h } (où poser l'arène, en px CSS), joy, btn }
  V.frame = function (now, o) {
    o = o || {}; o.cols = o.cols || []; o.me = o.me == null ? -1 : o.me;
    const c = this.ctx, d = this.dpr, Wc = this.cv.width, Hc = this.cv.height, m = this.msg;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, Wc, Hc);
    if (m) {
      const W = m.w, H = m.h, A = o.area || { x: 0, y: 0, w: this.w, h: this.h };
      const cs = Math.max(4, Math.min(A.w / W, A.h / H)) * d;
      const ox = Math.round((A.x + A.w / 2) * d - W * cs / 2), oy = Math.round(A.top ? A.y * d : (A.y + A.h / 2) * d - H * cs / 2);
      this.box = { x: ox / d, y: oy / d, cs: cs / d };
      c.save(); c.translate(ox, oy);
      c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24 * d; c.fillStyle = '#000'; c.fillRect(0, 0, W * cs, H * cs); c.shadowBlur = 0;
      c.drawImage(this.paintBg(W, H, cs), 0, 0);
      this.fx = this.fx.filter(f => now - f.t0 < f.d);
      const falling = {}; this.fx.forEach(f => { if (f.k === 'fall') falling[f.c] = Math.max(0, Math.min(1, (now - f.t0) / f.d)); });
      // cagettes, surprises, bornes tombées
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const ch = m.g[y * W + x], X = x * cs, Y = y * cs;
        if (ch === 'x' || ch === '*') crate(c, X, Y, cs, ch === '*', now);
        else if (ch === '#' && !PT.pillar(W, H, x, y)) {
          const k = falling[y * W + x];
          if (k != null) { c.globalAlpha = 0.4 + 0.6 * k; c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(X + cs / 2, Y + cs / 2, cs * 0.5 * k, cs * 0.4 * k, 0, 0, TAU); c.fill(); stone(c, X, Y - (1 - k) * cs * 2.5, cs, false); c.globalAlpha = 1; }
          else stone(c, X, Y, cs, false);
        } else if (ch >= 'a' && ch <= 'e') {
          const B = PT.BONUS[ch.charCodeAt(0) - 96], bob = Math.sin(now / 260 + x + y) * cs * 0.04;
          c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(X + cs / 2, Y + cs * 0.82, cs * 0.28, cs * 0.08, 0, 0, TAU); c.fill();
          c.beginPath(); c.arc(X + cs / 2, Y + cs / 2 + bob, cs * 0.36, 0, TAU); c.fillStyle = '#1b1530'; c.fill();
          c.lineWidth = Math.max(1.5, cs * 0.07); c.strokeStyle = B.col; c.stroke();
          c.font = `${Math.round(cs * 0.42)}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(B.ico, X + cs / 2, Y + cs / 2 + bob + cs * 0.02);
        }
      }
      // pétards
      (m.b || []).forEach(([bx, by, t]) => bomb(c, bx / 100 * cs, by / 100 * cs, cs, t, now));
      // flammes
      const fl = new Set(m.f || []);
      const fade = Math.max(0, Math.min(1, 1 - (now - this.recv) / 600));
      if (fl.size) {
        const layer = (col, wk) => {
          c.fillStyle = col;
          fl.forEach(cc => {
            const x = cc % W, y = (cc - x) / W, X = x * cs + cs / 2, Y = y * cs + cs / 2, r = cs * wk * (0.92 + 0.08 * Math.sin(now / 40 + cc));
            c.beginPath(); c.arc(X, Y, r, 0, TAU); c.fill();
            if (fl.has(cc + 1) && x < W - 1) c.fillRect(X, Y - r, cs, r * 2);
            if (fl.has(cc + W)) c.fillRect(X - r, Y, r * 2, cs);
          });
        };
        c.globalAlpha = fade;
        layer('rgba(255,80,60,.85)', 0.48); layer('#ffae3b', 0.33); layer('#fff1b8', 0.17);
        c.globalAlpha = 1;
      }
      // éclairs d'explosion
      this.fx.forEach(f => {
        if (f.k !== 'boom') return;
        const k = Math.max(0, (now - f.t0) / f.d), x = f.c % W, y = (f.c - x) / W;
        c.fillStyle = `rgba(255,240,180,${0.45 * (1 - k)})`; c.beginPath(); c.arc(x * cs + cs / 2, y * cs + cs / 2, cs * 0.55 * (1 + k), 0, TAU); c.fill();
      });
      // joueurs (moi par-dessus)
      const n = m.p.length, order = [];
      for (let i = 0; i < n; i++) if (i !== o.me) order.push(i);
      if (o.me >= 0) order.push(o.me);
      order.forEach(i => {
        const h = m.p[i]; if (h[3] & F.dead) return;
        const pos = i === o.me && o.local ? o.local : this.pos(i, now);
        dude(c, pos.x * cs, pos.y * cs, cs, o.cols[i] || '#fff', h, now, i === o.me && this.mode !== 'tv');
        if (this.mode === 'tv' && o.names && o.names[i]) {
          c.font = `700 ${Math.round(Math.max(11 * d, cs * 0.3))}px "Nunito",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom';
          c.lineWidth = Math.max(2, cs * 0.08); c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(o.names[i], pos.x * cs, pos.y * cs - cs * 0.55); c.fillStyle = '#fff'; c.fillText(o.names[i], pos.x * cs, pos.y * cs - cs * 0.55);
        }
      });
      // effets
      this.fx.forEach(f => {
        const k = Math.max(0, Math.min(1, (now - f.t0) / f.d));
        if (f.k === 'out') {
          const X = f.x * cs, Y = f.y * cs, col = o.cols[f.i] || '#fff';
          c.fillStyle = `rgba(60,50,70,${0.7 * (1 - k)})`; c.beginPath(); c.arc(X, Y - k * cs * 0.6, cs * (0.3 + 0.5 * k), 0, TAU); c.fill();
          for (let j = 0; j < 10; j++) { const a = j / 10 * TAU + f.i, r = cs * (0.2 + 1.2 * k); c.fillStyle = j % 2 ? col : '#fff1b8'; c.globalAlpha = 1 - k; c.fillRect(X + Math.cos(a) * r, Y + Math.sin(a) * r - k * k * cs * 0.4, cs * 0.12, cs * 0.12); }
          c.globalAlpha = 1;
        } else if (f.k === 'pop') {
          c.strokeStyle = `rgba(158,231,255,${1 - k})`; c.lineWidth = cs * 0.06; c.beginPath(); c.arc(f.x * cs, f.y * cs, cs * (0.5 + k * 0.6), 0, TAU); c.stroke();
        } else if (f.k === 'pick') {
          const B = PT.BONUS[f.b]; c.globalAlpha = 1 - k;
          c.font = `${Math.round(cs * 0.4)}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(B.ico, f.x * cs, f.y * cs - cs * (0.6 + k * 0.7)); c.globalAlpha = 1;
        }
      });
      c.restore();
    }
    // la manette et le bouton (téléphone), en coordonnées écran
    c.setTransform(1, 0, 0, 1, 0, 0);
    (o.joy ? [o.joy] : []).forEach(j => {
      const x = j.x * d, y = j.y * d, r = j.r * d;
      c.globalAlpha = j.on ? 0.95 : 0.45;
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill();
      c.lineWidth = 2 * d; c.strokeStyle = 'rgba(255,255,255,.3)'; c.stroke();
      // les 4 directions
      for (let k = 1; k <= 4; k++) {
        const a = [0, -Math.PI / 2, 0, Math.PI / 2, Math.PI][k], on = j.dir === k;
        c.save(); c.translate(x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72); c.rotate(a);
        c.beginPath(); c.moveTo(r * 0.16, 0); c.lineTo(-r * 0.1, -r * 0.14); c.lineTo(-r * 0.1, r * 0.14); c.closePath();
        c.fillStyle = on ? '#ffd23f' : 'rgba(255,255,255,.45)'; c.fill(); c.restore();
      }
      c.beginPath(); c.arc(x + j.kx * r * 0.6, y + j.ky * r * 0.6, r * 0.36, 0, TAU); c.fillStyle = j.on ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.35)'; c.fill();
      if (j.label && !j.on) { c.fillStyle = 'rgba(255,255,255,.65)'; c.font = `700 ${11 * d}px "Nunito",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(j.label, x, y + r + 14 * d); }
      c.globalAlpha = 1;
    });
    if (o.btn) {
      const b = o.btn, x = b.x * d, y = b.y * d, r = b.r * d;
      c.globalAlpha = b.ok ? 1 : 0.5;
      c.beginPath(); c.arc(x, y + 5 * d, r, 0, TAU); c.fillStyle = '#7a1730'; c.fill();
      c.beginPath(); c.arc(x, y + (b.on ? 4 : 0) * d, r, 0, TAU); c.fillStyle = b.on ? '#ff8aa0' : '#ff5f7e'; c.fill();
      c.lineWidth = 3 * d; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
      c.font = `${Math.round(r * 0.8)}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🧨', x, y + (b.on ? 4 : 0) * d);
      if (b.n != null) { c.font = `900 ${Math.round(13 * d)}px "Nunito",system-ui,sans-serif`; c.fillStyle = '#fff'; c.fillText(b.n + ' / ' + b.max, x, y + r + 16 * d); }
      c.globalAlpha = 1;
    }
  };
  // un pétard posé : un bâton rouge à bande blanche, la mèche grésille de plus en plus vite
  function bomb(c, X, Y, cs, t, now) {
    const left = t / PT.FUSE, beat = 1 + Math.sin(now / (40 + 140 * left)) * 0.06 * (1.4 - left);
    c.save(); c.translate(X, Y); c.scale(beat, beat);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(cs * 0.04, cs * 0.3, cs * 0.3, cs * 0.1, 0, 0, TAU); c.fill();
    const w = cs * 0.42, h = cs * 0.58;
    c.fillStyle = left < 0.25 ? '#ff2b4f' : '#e8344f'; rr(c, -w / 2, -h / 2 + cs * 0.04, w, h, w * 0.3); c.fill();
    c.fillStyle = '#fff4e6'; c.fillRect(-w / 2, -h * 0.06, w, h * 0.2);
    c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-w * 0.32, -h * 0.4, w * 0.14, h * 0.7);
    // la mèche
    c.strokeStyle = '#f2e3c4'; c.lineWidth = Math.max(1.2, cs * 0.05); c.beginPath(); c.moveTo(0, -h / 2 + cs * 0.04); c.quadraticCurveTo(cs * 0.12, -h / 2 - cs * 0.06, cs * 0.06 + Math.sin(now / 60) * cs * 0.02, -h / 2 - cs * 0.14); c.stroke();
    const sx = cs * 0.06, sy = -h / 2 - cs * 0.16, sr = cs * (0.08 + 0.05 * Math.random());
    c.fillStyle = '#ffe680'; c.beginPath();
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + now / 90, rr2 = k % 2 ? sr * 0.4 : sr; c.lineTo(sx + Math.cos(a) * rr2, sy + Math.sin(a) * rr2); }
    c.closePath(); c.fill();
    c.restore();
  }
  // un petit bonhomme rond à chapeau pointu ; les yeux regardent où il va
  function dude(c, X, Y, cs, col, h, now, me) {
    const face = h[2], walk = h[3] & F.walk, bob = walk ? Math.abs(Math.sin(now / 75)) * cs * 0.07 : 0;
    if ((h[3] & F.safe) && Math.floor(now / 90) % 2) c.globalAlpha = 0.45;
    const R = cs * 0.36, y = Y - bob;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(X, Y + cs * 0.32, R * 0.85, R * 0.28, 0, 0, TAU); c.fill();
    if (me) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = Math.max(2, cs * 0.06); c.beginPath(); c.ellipse(X, Y + cs * 0.32, R * 1.1, R * 0.4, 0, 0, TAU); c.stroke(); }
    // pieds
    const ph = walk ? Math.sin(now / 75) * cs * 0.06 : 0;
    c.fillStyle = shade(col, -0.35);
    c.beginPath(); c.ellipse(X - R * 0.45, Y + cs * 0.27 + ph, R * 0.3, R * 0.2, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(X + R * 0.45, Y + cs * 0.27 - ph, R * 0.3, R * 0.2, 0, 0, TAU); c.fill();
    // corps
    c.beginPath(); c.arc(X, y, R, 0, TAU); c.fillStyle = col; c.fill();
    c.lineWidth = Math.max(1.5, cs * 0.05); c.strokeStyle = shade(col, -0.45); c.stroke();
    c.beginPath(); c.arc(X - R * 0.3, y - R * 0.35, R * 0.28, 0, TAU); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
    // chapeau de fête
    c.beginPath(); c.moveTo(X - R * 0.45, y - R * 0.78); c.lineTo(X + R * 0.45, y - R * 0.78); c.lineTo(X + R * 0.08, y - R * 1.75); c.closePath();
    c.fillStyle = '#fff4e6'; c.fill(); c.strokeStyle = shade(col, -0.45); c.lineWidth = Math.max(1, cs * 0.03); c.stroke();
    c.fillStyle = col; c.fillRect(X - R * 0.28, y - R * 1.15, R * 0.5, R * 0.14);
    c.beginPath(); c.arc(X + R * 0.08, y - R * 1.78, R * 0.15, 0, TAU); c.fillStyle = '#ffd23f'; c.fill();
    // yeux
    const [dx, dy] = PT.DIRS[face] || [0, 1], ex = dx * R * 0.28, ey = dy * R * 0.2 + R * 0.05;
    if (face !== 1) {
      [-1, 1].forEach(s => {
        const x0 = X + s * R * 0.32 + ex * 0.6, y0 = y + ey * 0.6;
        c.beginPath(); c.ellipse(x0, y0, R * 0.2, R * 0.26, 0, 0, TAU); c.fillStyle = '#fff'; c.fill();
        c.beginPath(); c.arc(x0 + dx * R * 0.08, y0 + dy * R * 0.08 + R * 0.04, R * 0.11, 0, TAU); c.fillStyle = '#1a1226'; c.fill();
      });
    }
    // bulle protectrice
    if (h[3] & F.shield) {
      c.beginPath(); c.arc(X, y, R * 1.45, 0, TAU); c.fillStyle = 'rgba(158,231,255,.18)'; c.fill();
      c.strokeStyle = 'rgba(200,245,255,.8)'; c.lineWidth = Math.max(1.5, cs * 0.04); c.stroke();
      c.beginPath(); c.arc(X - R * 0.6, y - R * 0.7, R * 0.22, 0, TAU); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill();
    }
    c.globalAlpha = 1;
  }
  function shade(hex, k) {
    const h = hex.replace('#', ''), n = parseInt(h, 16);
    const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`;
  }

  root.PTDraw = { View, shade };
})(this);
