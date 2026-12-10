/* Angle Mort — dessin du match sur <canvas>.
   Téléphone : la caméra suit le joueur ; la carte est dans le noir, sauf ce que son cône de vision éclaire
   (les murs arrêtent la lumière) ; les autres n'apparaissent que là où il voit.
   TV : toute la carte, tous les joueurs, et le cône de chacun éclairé à sa couleur. */
(function (root) {
  const AM = root.AM, F = AM.F, TAU = Math.PI * 2;
  const GUN = [[22, 5], [27, 6], [28, 7], [38, 5], [30, 9]]; // longueur, épaisseur du canon selon l'arme

  function View(cv, mode) {
    this.cv = cv; this.ctx = cv.getContext('2d'); this.mode = mode || 'phone';
    this.w = 0; this.h = 0; this.dpr = 1; this.sc = 1;
    this.msg = null; this.prev = null; this.recv = 0; this.gap = 50;
    this.mapKey = null; this.lit = null; this.dark = null; this.imgSc = 0;
    this.fx = []; this.evSeen = 0; this.evR = null; this.hurt = []; this.myHs = null;
    this.cam = null;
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
  V.reset = function () { this.msg = null; this.prev = null; this.fx = []; this.evSeen = 0; this.evR = null; this.hurt = []; this.myHs = null; this.cam = null; };

  // la carte, peinte une fois à l'échelle de l'écran : version éclairée et version dans le noir
  V.paintMap = function (key, sc) {
    const m = AM.map(key);
    if (this.mapKey === key && Math.abs(this.imgSc - sc) < 0.01) return m;
    this.mapKey = key; this.imgSc = sc;
    const W = Math.ceil(m.W * sc), H = Math.ceil(m.H * sc);
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
    const lit = mk(), c = lit.getContext('2d'), T = AM.T * sc;
    // sol : dalles de béton
    c.fillStyle = '#1f2533'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (m.g[y * m.w + x]) continue;
      c.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,.018)' : 'rgba(0,0,0,.05)'; c.fillRect(x * T, y * T, T, T);
    }
    c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = Math.max(1, sc);
    c.beginPath(); for (let x = 1; x < m.w; x++) { c.moveTo(x * T, 0); c.lineTo(x * T, H); } for (let y = 1; y < m.h; y++) { c.moveTo(0, y * T); c.lineTo(W, y * T); } c.stroke();
    // murs : ombre portée, puis le dessus
    c.fillStyle = 'rgba(0,0,0,.35)';
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.g[y * m.w + x]) c.fillRect(x * T + 5 * sc, y * T + 6 * sc, T, T);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (!m.g[y * m.w + x]) continue;
      c.fillStyle = '#6e7a96'; c.fillRect(x * T, y * T, T + 0.5, T + 0.5);
    }
    // arêtes claires côté sol
    c.fillStyle = '#a3afc8'; const e = Math.max(1, 3 * sc);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (!m.g[y * m.w + x]) continue;
      if (!AM.solid(m, x, y - 1)) c.fillRect(x * T, y * T, T, e);
      if (!AM.solid(m, x - 1, y)) c.fillRect(x * T, y * T, e, T);
      if (!AM.solid(m, x, y + 1)) { c.fillStyle = '#4a536a'; c.fillRect(x * T, y * T + T - e, T, e); c.fillStyle = '#a3afc8'; }
    }
    const dark = mk(), d = dark.getContext('2d');
    d.drawImage(lit, 0, 0); d.fillStyle = this.mode === 'tv' ? 'rgba(6,8,14,.6)' : 'rgba(4,6,11,.74)'; d.fillRect(0, 0, W, H);
    this.lit = lit; this.dark = dark;
    return m;
  };

  // un message de l'arbitre
  V.feed = function (msg) {
    if (!msg) return;
    if (this.msg && this.msg.r === msg.r && msg.k <= this.msg.k) return;
    if (!this.msg || this.msg.r !== msg.r) { this.reset(); this.evR = msg.r; this.evSeen = msg.k > 4 ? Math.max(0, ...msg.ev.map(e => e.n)) : 0; }
    const t = performance.now();
    if (this.msg && this.msg.r === msg.r) { this.gap = Math.max(30, Math.min(150, this.gap * 0.8 + (t - this.recv) * 0.2)); this.prev = this.msg; }
    this.msg = msg; this.recv = t;
    (msg.ev || []).forEach(e => {
      if (e.n <= this.evSeen) return;
      this.evSeen = e.n;
      if (e.k === 'boom') this.fx.push({ k: 'boom', x: e.x, y: e.y, t0: t });
      if (e.k === 'kill') { const p = msg.p[e.v]; if (p) this.fx.push({ k: 'dead', x: p[0] / 2, y: p[1] / 2, i: e.v, t0: t }); }
    });
  };
  // position d'un joueur à l'instant de dessin : entre les deux derniers messages (un message de retard, mais fluide)
  V.pos = function (i, now) {
    const m = this.msg, c = m.p[i], p = this.prev && this.prev.p[i];
    let x = c[0] / 2, y = c[1] / 2, a = c[2] / 100;
    if (p && !(p[6] & F.dead) && !(c[6] & F.dead)) {
      const k = Math.max(0, Math.min(1, (now - this.recv) / this.gap));
      const px = p[0] / 2, py = p[1] / 2;
      if (Math.hypot(x - px, y - py) < 80) { x = px + (x - px) * k; y = py + (y - py) * k; a = p[2] / 100 + AM.angDiff(p[2] / 100, a) * k; }
    }
    return { x, y, a };
  };

  // o : { cols, names, me (indice ou -1), local: { x, y, a } (ma position anticipée), joy: [{ x, y, kx, ky, r, on }] (écran), fire (j'appuie) }
  V.frame = function (now, o) {
    o = o || {}; o.cols = o.cols || []; o.me = o.me == null ? -1 : o.me;
    const c = this.ctx, W = this.cv.width, H = this.cv.height, d = this.dpr, m0 = this.msg;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#07090f'; c.fillRect(0, 0, W, H);
    if (!m0) return;
    const tv = this.mode === 'tv', m = AM.map(m0.map);
    // l'échelle : la TV voit toute la carte ; le téléphone voit ~520 unités sur sa petite dimension
    const sc = tv ? Math.min(W / m.W, H / m.H) : Math.min(W, H) / 520 * Math.max(1, Math.min(1.25, Math.max(W, H) / Math.min(W, H) / 1.6));
    this.sc = sc;
    this.paintMap(m0.map, sc);
    const n = m0.p.length, P = [];
    for (let i = 0; i < n; i++) {
      const h = m0.p[i], pos = (i === o.me && o.local) ? o.local : this.pos(i, now);
      P.push({ i, x: pos.x, y: pos.y, a: pos.a, hp: h[3], w: h[4], ammo: h[5], f: h[6], resp: h[7], dead: !!(h[6] & F.dead), gone: !!(h[6] & F.gone) });
    }
    const me = o.me >= 0 ? P[o.me] : null;
    // caméra
    let cx = m.W / 2, cy = m.H / 2;
    if (!tv && me) {
      const look = Math.min(W, H) / sc * 0.22;
      const tx = me.x + (me.dead ? 0 : Math.cos(me.a) * look), ty = me.y + (me.dead ? 0 : Math.sin(me.a) * look);
      if (!this.cam || Math.hypot(this.cam.x - tx, this.cam.y - ty) > 600) this.cam = { x: tx, y: ty };
      this.cam.x += (tx - this.cam.x) * 0.12; this.cam.y += (ty - this.cam.y) * 0.12;
      cx = this.cam.x; cy = this.cam.y;
      // on ne montre pas trop l'extérieur de la carte
      const hw = W / sc / 2, hh = H / sc / 2, mg = 70;
      cx = hw * 2 > m.W + mg * 2 ? m.W / 2 : Math.max(hw - mg, Math.min(m.W - hw + mg, cx));
      cy = hh * 2 > m.H + mg * 2 ? m.H / 2 : Math.max(hh - mg, Math.min(m.H - hh + mg, cy));
    }
    this.camShown = { x: cx, y: cy };
    const ox = W / 2 - cx * sc, oy = H / 2 - cy * sc;
    c.setTransform(sc, 0, 0, sc, ox, oy);
    c.drawImage(this.dark, 0, 0, m.W, m.H);
    // les zones éclairées
    const polys = [];
    if (tv) P.forEach(p => { if (!p.dead && !p.gone) polys.push([p, AM.visPoly(m, p.x, p.y, p.a, p.w, 0.04)]); });
    else if (me && !me.dead && m0.ph !== 'end') polys.push([me, AM.visPoly(m, me.x, me.y, me.a, me.w, 0.02)]);
    const path = pts => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length; k += 2) c.lineTo(pts[k], pts[k + 1]); c.closePath(); };
    polys.forEach(([p, pts]) => {
      c.save(); path(pts); c.clip();
      c.drawImage(this.lit, 0, 0, m.W, m.H);
      // lampe torche : un halo chaud qui s'éteint au bout du cône
      const cn = AM.cone(p.w), g = c.createRadialGradient(p.x, p.y, 10, p.x, p.y, cn.vr);
      const col = tv ? (o.cols[p.i] || '#fff') : '#ffe6a6';
      g.addColorStop(0, hexA(col, tv ? 0.16 : 0.13)); g.addColorStop(1, hexA(col, 0));
      c.fillStyle = g; c.fillRect(p.x - cn.vr, p.y - cn.vr, cn.vr * 2, cn.vr * 2);
      c.restore();
    });
    // ce qui n'est visible que dans la lumière (téléphone) ; sur la TV, tout est visible
    const inLight = fn => {
      if (tv || !polys.length) { if (tv) fn(); return; }
      c.save(); path(polys[0][1]); c.clip(); fn(); c.restore();
    };
    // objets à ramasser : toujours dessinés (on connaît la carte), plus pâles dans le noir
    m.items.forEach((it, k) => {
      if (m0.it && m0.it[k] === '0') return;
      const isW = it.t !== AM.SOIN, def = isW ? AM.WEAPONS[it.t] : AM.ITEM.soin;
      const r = 15, pulse = 1 + 0.06 * Math.sin(now / 220 + k);
      c.beginPath(); c.arc(it.x, it.y, r * pulse, 0, TAU); c.fillStyle = 'rgba(10,12,20,.85)'; c.fill();
      c.lineWidth = 2.5; c.strokeStyle = def.col; c.stroke();
      c.font = `${r * 1.15}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#fff'; c.fillText(def.ico, it.x, it.y + 1);
    });
    if (!tv && polys.length === 0 && me && me.dead) { c.fillStyle = 'rgba(120,0,0,.12)'; c.fillRect(0, 0, m.W, m.H); }
    inLight(() => {
      // marques des joueurs tombés
      this.fx = this.fx.filter(f => now - f.t0 < (f.k === 'dead' ? 2500 : 600));
      this.fx.forEach(f => {
        const k = (now - f.t0) / (f.k === 'dead' ? 2500 : 600);
        if (f.k === 'dead') {
          c.globalAlpha = 1 - k; c.strokeStyle = o.cols[f.i] || '#fff'; c.lineWidth = 4; c.lineCap = 'round';
          c.beginPath(); c.moveTo(f.x - 10, f.y - 10); c.lineTo(f.x + 10, f.y + 10); c.moveTo(f.x + 10, f.y - 10); c.lineTo(f.x - 10, f.y + 10); c.stroke(); c.globalAlpha = 1;
        }
      });
      // les balles, prolongées depuis le dernier message
      const age = Math.min(0.12, (now - this.recv) / 1000);
      (m0.b || []).forEach(([x2, y2, a100, w, life]) => {
        const Wp = AM.WEAPONS[w], a = a100 / 100, dt = Math.min(age, life / AM.HZ);
        let x = x2 / 2, y = y2 / 2; const nx = x + Math.cos(a) * Wp.spd * dt, ny = y + Math.sin(a) * Wp.spd * dt;
        if (!AM.wallAt(m, nx, ny)) { x = nx; y = ny; }
        if (Wp.boom) {
          c.fillStyle = 'rgba(255,170,80,.35)'; c.beginPath(); c.arc(x - Math.cos(a) * 12, y - Math.sin(a) * 12, 8, 0, TAU); c.fill();
          c.fillStyle = Wp.col; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill();
          return;
        }
        const L = Wp.k === 'precision' ? 70 : Wp.k === 'pompe' ? 10 : 20;
        const g = c.createLinearGradient(x - Math.cos(a) * L, y - Math.sin(a) * L, x, y);
        g.addColorStop(0, hexA(Wp.col, 0)); g.addColorStop(1, Wp.col);
        c.strokeStyle = g; c.lineWidth = Wp.k === 'precision' ? 3.5 : 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L); c.lineTo(x, y); c.stroke();
      });
      // les autres joueurs
      P.forEach(p => { if (p !== me) this.player(c, p, o, now, tv); });
      // explosions
      this.fx.forEach(f => {
        if (f.k !== 'boom') return;
        const k = (now - f.t0) / 600, R = AM.WEAPONS[4].boom * (0.4 + 0.6 * Math.min(1, k * 2.5));
        const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
        g.addColorStop(0, `rgba(255,240,200,${0.9 * (1 - k)})`); g.addColorStop(0.5, `rgba(255,140,60,${0.7 * (1 - k)})`); g.addColorStop(1, 'rgba(255,80,40,0)');
        c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, R, 0, TAU); c.fill();
      });
    });
    // les explosions s'entendent : un éclat pâle même dans le noir (téléphone)
    if (!tv) this.fx.forEach(f => {
      if (f.k !== 'boom') return; const k = (now - f.t0) / 600;
      c.strokeStyle = `rgba(255,160,80,${0.5 * (1 - k)})`; c.lineWidth = 3; c.beginPath(); c.arc(f.x, f.y, 30 + 90 * k, 0, TAU); c.stroke();
    });
    if (me && !me.gone) this.player(c, me, o, now, tv, true);
    // le bord de la carte
    c.lineWidth = 4; c.strokeStyle = 'rgba(160,175,205,.35)'; c.strokeRect(0, 0, m.W, m.H);

    // ---- par-dessus, en coordonnées écran ----
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (!tv && me) {
      // d'où viennent les coups reçus
      const h = m0.p[o.me];
      if (this.myHs != null && h[8] > this.myHs && !me.dead) { this.hurt.push({ a: h[9] / 100, t0: now }); if (this.hurt.length > 4) this.hurt.shift(); this.onHurt && this.onHurt(); }
      this.myHs = h[8];
      this.hurt = this.hurt.filter(x => now - x.t0 < 900);
      const sx = me.x * sc + ox, sy = me.y * sc + oy;
      this.hurt.forEach(x => {
        const k = 1 - (now - x.t0) / 900, R = Math.min(W, H) * 0.22;
        c.strokeStyle = `rgba(255,60,60,${0.85 * k})`; c.lineWidth = 7 * d; c.lineCap = 'round';
        c.beginPath(); c.arc(sx, sy, R, x.a - 0.35, x.a + 0.35); c.stroke();
      });
      if (this.hurt.length) {
        const k = 1 - (now - this.hurt[this.hurt.length - 1].t0) / 900;
        const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
        g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(200,0,20,${0.35 * k})`);
        c.fillStyle = g; c.fillRect(0, 0, W, H);
      }
      // touché quelqu'un : petit viseur blanc
      if (h[6] & F.hit) {
        const tx = sx + Math.cos(me.a) * 70 * sc, ty = sy + Math.sin(me.a) * 70 * sc, s = 7 * d;
        c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2 * d;
        c.beginPath(); c.moveTo(tx - s, ty - s); c.lineTo(tx - s / 3, ty - s / 3); c.moveTo(tx + s, ty - s); c.lineTo(tx + s / 3, ty - s / 3); c.moveTo(tx - s, ty + s); c.lineTo(tx - s / 3, ty + s / 3); c.moveTo(tx + s, ty + s); c.lineTo(tx + s / 3, ty + s / 3); c.stroke();
      }
    }
    // les deux manettes virtuelles
    (o.joy || []).forEach(j => {
      if (!j) return;
      const x = j.x * d, y = j.y * d, r = j.r * d;
      c.globalAlpha = j.on ? 0.9 : 0.35;
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(255,255,255,.06)'; c.fill();
      c.lineWidth = 2 * d; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
      if (j.fire) { c.beginPath(); c.arc(x, y, r * j.fire, 0, TAU); c.setLineDash([4 * d, 5 * d]); c.strokeStyle = 'rgba(255,120,90,.55)'; c.stroke(); c.setLineDash([]); }
      c.beginPath(); c.arc(x + j.kx * r, y + j.ky * r, r * 0.42, 0, TAU);
      c.fillStyle = j.hot ? 'rgba(255,110,80,.85)' : 'rgba(255,255,255,.55)'; c.fill();
      if (j.label && !j.on) { c.fillStyle = 'rgba(255,255,255,.6)'; c.font = `700 ${11 * d}px "DM Sans",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(j.label, x, y + r + 14 * d); }
      c.globalAlpha = 1;
    });
  };
  // un joueur vu du dessus : le corps rond, le canon de son arme, son bouclier de retour
  V.player = function (c, p, o, now, tv, isMe) {
    if (p.dead || p.gone) return;
    const col = o.cols[p.i] || '#fff', R = AM.PR, [gl, gw] = GUN[p.w] || GUN[0], ca = Math.cos(p.a), sa = Math.sin(p.a);
    // éclair du canon
    if (p.f & F.fire) {
      const fx = p.x + ca * (gl + 6), fy = p.y + sa * (gl + 6), g = c.createRadialGradient(fx, fy, 0, fx, fy, 16);
      g.addColorStop(0, 'rgba(255,250,210,.95)'); g.addColorStop(1, 'rgba(255,180,60,0)');
      c.fillStyle = g; c.beginPath(); c.arc(fx, fy, 16, 0, TAU); c.fill();
    }
    // le canon
    c.save(); c.translate(p.x, p.y); c.rotate(p.a);
    c.fillStyle = '#20242e'; c.fillRect(4, -gw / 2, gl, gw);
    c.fillStyle = AM.WEAPONS[p.w].col; c.fillRect(gl - 1, -gw / 2, 5, gw);
    c.restore();
    // le corps
    c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.beginPath(); c.arc(p.x, p.y, R, 0, TAU); c.fillStyle = col; c.fill();
    c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(0,0,0,.45)'; c.stroke();
    // les épaules (indiquent l'orientation)
    c.beginPath(); c.arc(p.x + ca * 5, p.y + sa * 5, R * 0.48, 0, TAU); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill();
    if (p.f & F.shield) { c.setLineDash([5, 5]); c.lineDashOffset = -now / 40; c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, R + 7, 0, TAU); c.stroke(); c.setLineDash([]); }
    if (isMe && !tv) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, R + 3, 0, TAU); c.stroke(); }
    // prénom et barre de vie
    if (!isMe || tv) {
      const name = o.names && o.names[p.i];
      const y0 = p.y - R - (tv ? 12 : 10);
      const bw = 34;
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(p.x - bw / 2, y0, bw, 5);
      c.fillStyle = p.hp > 50 ? '#7ee06a' : p.hp > 25 ? '#ffd34d' : '#ff5d5d'; c.fillRect(p.x - bw / 2, y0, bw * p.hp / AM.HP, 5);
      if (name) {
        c.font = `700 ${tv ? 15 : 12}px "DM Sans",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'bottom';
        c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(name, p.x, y0 - 2); c.fillStyle = col; c.fillText(name, p.x, y0 - 2);
      }
    }
  };
  function hexA(hex, a) {
    const h = hex.replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  }

  root.AMDraw = { View, hexA };
})(this);
