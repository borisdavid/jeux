/* Serpentins ! — dessin de l'arène sur <canvas> (TV et téléphones).
   Les traces sont peintes au fur et à mesure sur un calque à part ; à chaque image on pose le calque,
   puis les bonus et les têtes (prolongées un peu dans le temps pour rester fluides entre deux messages). */
(function (root) {
  const SP = root.SP;
  const BCOL = { self: '#7be05a', others: '#ff4f8b', all: '#4aa8ff' };

  function Arena(cv) {
    this.cv = cv; this.ctx = cv.getContext('2d');
    this.off = document.createElement('canvas'); this.octx = this.off.getContext('2d');
    this.tr = new SP.Trails(); this.msg = null; this.recv = 0; this.cols = []; this.last = []; this.sc = 1; this.w = 0; this.h = 0; this.dpr = 1;
    this.me = -1; // indice du joueur à mettre en valeur (téléphone)
  }
  const A = Arena.prototype;
  A.size = function (w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(60, Math.floor(w)); h = Math.max(40, Math.floor(h));
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    this.cv.width = this.off.width = Math.round(w * dpr); this.cv.height = this.off.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.sc = (w * dpr) / SP.W;
    this.repaint();
  };
  // largeur de trait à l'écran : jamais moins de 1,6 pixel, pour qu'on voie les traces sur un petit téléphone
  A.lw = function (w) { return Math.max(2 * this.dpr, w * this.sc); };
  A.repaint = function () {
    const c = this.octx; c.clearRect(0, 0, this.off.width, this.off.height);
    this.last = [];
    this.tr.p.forEach((arr, i) => this.paint(i, 0));
  };
  A.paint = function (i, from) {
    const arr = this.tr.p[i]; if (!arr) return;
    const c = this.octx, sc = this.sc / 2;
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = this.cols[i] || '#fff';
    let l = this.last[i];
    for (let j = from; j + 2 < arr.length; j += 3) {
      const x = arr[j] * sc, y = arr[j + 1] * sc, w = arr[j + 2];
      if (w && l) { c.lineWidth = this.lw(w); c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(x, y); c.stroke(); }
      l = [x, y];
    }
    this.last[i] = l;
  };
  A.setCols = function (cols) { if (cols.join() !== this.cols.join()) { this.cols = cols.slice(); this.repaint(); } };
  // un message de l'arbitre ; renvoie true s'il faut demander la copie complète des traces
  A.feed = function (msg) {
    if (!msg) return false;
    if (this.msg && this.msg.r === msg.r && msg.k <= this.msg.k) return this.tr.need;
    const fresh = !this.msg || this.msg.r !== msg.r;
    const res = this.tr.feed(msg);
    if (fresh || res === 'all') this.repaint();
    else if (res) res.forEach(([i, from]) => this.paint(i, from));
    this.msg = msg; this.recv = performance.now();
    return this.tr.need;
  };
  A.snap = function (s) { if (this.tr.snap(s)) this.repaint(); };
  A.reset = function () { this.tr.reset(null, 0); this.msg = null; this.repaint(); };
  // position des têtes, prolongée depuis le dernier message
  // local : { i, d } = ma propre tête, que je prolonge un peu plus loin avec ma direction actuelle (anticipation du réseau)
  A.heads = function (now, local) {
    const m = this.msg; if (!m) return [];
    const age = Math.max(0, (now - this.recv) / 1000);
    return m.h.map(([x2, y2, a100, f, d], i) => {
      let x = x2 / 2, y = y2 / 2, a = a100 / 100, dt = m.ph === 'go' ? Math.min(0.2, age) : 0;
      if (dt && local && local.i === i) { dt = Math.min(0.35, age + (local.lead || 0)); d = local.d * (f & SP.F.pagaille ? -1 : 1); }
      if (dt && !(f & SP.F.dead)) {
        const sp = m.sp * (f & SP.F.turbo ? 1.55 : 1), da = d * SP.turnRate(sp) * dt;
        const nx = x + Math.cos(a + da / 2) * sp * dt, ny = y + Math.sin(a + da / 2) * sp * dt;
        if (nx > 0 && ny > 0 && nx < SP.W && ny < SP.H) { x = nx; y = ny; a += da; }
      }
      return { i, x, y, a, f, dead: !!(f & SP.F.dead), pen: !!(f & SP.F.pen) };
    });
  };
  A.frame = function (now, o) {
    o = o || {};
    const c = this.ctx, W = this.cv.width, H = this.cv.height, sc = this.sc, m = this.msg, d = this.dpr;
    c.clearRect(0, 0, W, H);
    // le fond : nuit d'encre et petits points de papier quadrillé
    c.fillStyle = '#0d0f22'; c.fillRect(0, 0, W, H);
    if (W > 300) {
      c.fillStyle = 'rgba(255,255,255,.05)';
      const st = 45 * sc;
      for (let x = st; x < W; x += st) for (let y = st; y < H; y += st) c.fillRect(x - d, y - d, 2 * d, 2 * d);
    }
    c.drawImage(this.off, 0, 0);
    const live = m && o.r && m.r === o.r;
    if (live) {
      // bonus posés dans l'arène
      (m.b || []).forEach(([id, k, x, y]) => {
        const B = SP.BONUS[k]; if (!B) return;
        const r = SP.BR * sc, pulse = 1 + 0.08 * Math.sin(now / 180 + id);
        c.beginPath(); c.arc(x * sc, y * sc, r * pulse, 0, Math.PI * 2);
        c.fillStyle = 'rgba(13,15,34,.85)'; c.fill(); c.lineWidth = Math.max(1, 2.5 * sc); c.strokeStyle = BCOL[B.who]; c.stroke();
        c.font = `${Math.max(8, r * 1.15)}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(B.ico, x * sc, y * sc + r * 0.06);
      });
      // les têtes
      const hs = this.heads(now, o.local);
      hs.forEach(h => {
        const col = this.cols[h.i] || '#fff', x = h.x * sc, y = h.y * sc, gros = h.f & SP.F.gros;
        // le bout de trace entre le dernier point reçu et la tête
        const arr = this.tr.p[h.i];
        if (h.pen && !h.dead && arr && arr.length >= 3 && m.ph === 'go') {
          const lx = arr[arr.length - 3] * sc / 2, ly = arr[arr.length - 2] * sc / 2;
          if (Math.hypot(lx - x, ly - y) < 60 * sc) { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = this.lw(gros ? SP.WIDTH * 2.6 : SP.WIDTH); c.beginPath(); c.moveTo(lx, ly); c.lineTo(x, y); c.stroke(); }
        }
        const r = Math.max(3.5 * d, (gros ? 12 : 7.5) * sc);
        if (h.dead) {
          c.strokeStyle = col; c.lineWidth = Math.max(1, 2 * sc); c.globalAlpha = 0.8;
          const k = r * 1.4; c.beginPath(); c.moveTo(x - k, y - k); c.lineTo(x + k, y + k); c.moveTo(x + k, y - k); c.lineTo(x - k, y + k); c.stroke(); c.globalAlpha = 1;
          return;
        }
        if (h.f & SP.F.fantome) c.globalAlpha = 0.45 + 0.25 * Math.sin(now / 90);
        c.shadowColor = col; c.shadowBlur = 12 * d;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill();
        c.shadowBlur = 0;
        c.beginPath(); c.arc(x + Math.cos(h.a) * r * 0.3, y + Math.sin(h.a) * r * 0.3, r * 0.45, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
        c.globalAlpha = 1;
        if (h.f & SP.F.pagaille) { c.font = `${Math.max(9, 16 * sc)}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🔀', x, y - r - 9 * sc); }
        // avant le départ : une flèche montre la direction de chacun
        if (m.ph === 'cd' || h.i === this.me && o.ring) {
          const L = (m.ph === 'cd' ? 34 : 0) * sc + r * 2;
          if (m.ph === 'cd') {
            c.strokeStyle = col; c.lineWidth = Math.max(1.5 * d, 3 * sc); c.lineCap = 'round';
            const ex = x + Math.cos(h.a) * L, ey = y + Math.sin(h.a) * L;
            c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey);
            c.moveTo(ex, ey); c.lineTo(ex - Math.cos(h.a - 0.5) * 10 * sc - Math.cos(h.a - 0.5) * 3 * d, ey - Math.sin(h.a - 0.5) * 10 * sc - Math.sin(h.a - 0.5) * 3 * d);
            c.moveTo(ex, ey); c.lineTo(ex - Math.cos(h.a + 0.5) * 10 * sc - Math.cos(h.a + 0.5) * 3 * d, ey - Math.sin(h.a + 0.5) * 10 * sc - Math.sin(h.a + 0.5) * 3 * d);
            c.stroke();
          }
        }
        // sur la TV, avant le départ : le prénom à côté de chaque tête
        if (m.ph === 'cd' && o.names && o.names[h.i]) {
          c.font = `700 ${Math.max(11, 22 * sc)}px "DM Sans",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col;
          const ty = y + (Math.sin(h.a) > 0.3 ? -1 : 1) * (r + 26 * sc);
          c.fillText(o.names[h.i], x, ty);
        }
        // sur le téléphone : un anneau autour de sa propre tête
        if (h.i === this.me && o.ring) {
          c.strokeStyle = '#fff'; c.lineWidth = 1.5 * d; c.globalAlpha = 0.5 + 0.4 * Math.sin(now / 160);
          c.beginPath(); c.arc(x, y, r + 5 * d, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
        }
      });
    }
    // le bord : plein, ou en pointillés quand on peut passer de l'autre côté
    const open = live && m.wl > 0;
    c.lineWidth = Math.max(2, 4 * sc); c.strokeStyle = open ? '#4aa8ff' : 'rgba(255,240,220,.55)';
    if (open) { c.setLineDash([12 * sc + 4, 10 * sc + 4]); c.lineDashOffset = -now / 30; }
    c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, W - c.lineWidth, H - c.lineWidth);
    c.setLineDash([]);
  };

  root.SPDraw = { Arena, BCOL };
})(this);
