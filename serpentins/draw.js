/* Serpentins ! — dessin de l'arène sur <canvas> (TV et téléphones).
   Les traces sont peintes au fur et à mesure sur un calque à part.
   - Mon serpentin (sur mon téléphone) est dessiné exactement là où il est, sans attendre le réseau.
   - Ceux des autres sont rejoués avec un petit retard réglé sur la latence mesurée (~0,1 à 0,4 s),
     en interpolant entre deux messages : le mouvement reste fluide, sans saccade ni retour en arrière. */
(function (root) {
  const SP = root.SP;
  const BCOL = { self: '#7be05a', others: '#ff4f8b', all: '#4aa8ff' };
  const now = () => root.Sync.now();

  function Arena(cv) {
    this.cv = cv; this.ctx = cv.getContext('2d');
    this.off = document.createElement('canvas'); this.octx = this.off.getContext('2d');
    this.P = []; this.arb = null; this.r = null; this.at = 0; this.st = []; this.cols = []; this.sc = 1; this.w = 0; this.h = 0; this.dpr = 1;
    this.me = -1; // indice de mon serpentin (téléphone)
  }
  const A = Arena.prototype;
  A.size = function (w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(40, Math.floor(w)); h = Math.max(60, Math.floor(h));
    if (w === this.w && h === this.h && dpr === this.dpr) return;
    this.w = w; this.h = h; this.dpr = dpr;
    this.cv.width = this.off.width = Math.round(w * dpr); this.cv.height = this.off.height = Math.round(h * dpr);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.sc = (w * dpr) / SP.W;
    this.repaint();
  };
  A.lw = function (w) { return Math.max(2 * this.dpr, w * this.sc); };
  A.setRound = function (r) {
    if (r && this.r === r.id) return;
    this.r = r ? r.id : null; this.at = r ? r.at : 0; this.arb = null;
    const n = r ? r.ids.length : 0;
    this.st = r ? SP.starts(r.seed, n) : []; this.sp = r ? r.sp : 88;
    this.P = Array.from({ length: n }, () => ({ tr: new SP.Trails(), q: [], done: 0, last: null, smp: [], tr8: [] }));
    this.repaint();
  };
  A.reset = function () { this.setRound(null); };
  A.setCols = function (cols) { if (cols.join() !== this.cols.join()) { this.cols = cols.slice(); this.repaint(); } };
  A.repaint = function () {
    this.octx.clearRect(0, 0, this.off.width, this.off.height);
    this.P.forEach((P, i) => { P.last = null; P.lu = null; const to = P.done; P.done = 0; this.paint(i, to); });
  };
  // peint la trace du joueur i jusqu'à l'indice « to »
  A.paint = function (i, to) {
    const P = this.P[i], arr = P.tr.p[0] || [];
    const c = this.octx, sc = this.sc / 2;
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = this.cols[i] || '#fff';
    to = Math.min(to, arr.length);
    let l = P.last;
    for (let j = P.done; j + 2 < to; j += 3) {
      const x = arr[j] * sc, y = arr[j + 1] * sc, w = arr[j + 2];
      if (w && l) { c.lineWidth = this.lw(w); c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(x, y); c.stroke(); }
      l = [x, y]; P.lu = [arr[j] / 2, arr[j + 1] / 2];
    }
    P.last = l; P.done = Math.max(P.done, to - (to % 3));
  };
  // un message du joueur i ; renvoie true s'il faut demander sa copie complète
  A.feed = function (i, m) {
    const P = this.P[i]; if (!P || !m || m.r !== this.r) return false;
    if (P.smp.length && m.k <= P.smp[P.smp.length - 1].k) return P.tr.need;
    const res = P.tr.feed(m), pn = performance.now();
    // délai de transport vu d'ici (horloge locale − heure d'envoi) : on garde les 4 dernières secondes
    P.tr8.push([pn, pn - m.ts]); while (P.tr8.length > 2 && pn - P.tr8[0][0] > 4000) P.tr8.shift();
    P.smp.push({ k: m.k, ts: m.ts, h: m.h[0], ph: m.ph }); if (P.smp.length > 16) P.smp.shift();
    const len = (P.tr.p[0] || []).length;
    if (res === 'all') { P.q = []; P.done = len; this.repaint(); }
    else if (res && res.length) { if (i === this.me) this.paint(i, len); else P.q.push({ ts: m.ts, to: len }); }
    return P.tr.need;
  };
  A.snap = function (i, s) { const P = this.P[i]; if (P && P.tr.snap(s)) { P.q = []; P.done = (P.tr.p[0] || []).length; this.repaint(); } };
  // coup d'éponge : chacun repart d'une trace vide (les traces arrivent ensuite marquées « éponge »)
  A.sponge = function () {};
  // l'instant (horloge de l'envoyeur) auquel on rejoue le joueur i : le plus rapide des transports récents, plus une marge
  // pour la gigue. Ne dépend pas des horloges des appareils (seulement des écarts mesurés).
  A.T = function (i) {
    const P = this.P[i]; if (!P) return 0;
    if (i === this.me || !P.tr8.length) return now();
    let lo = Infinity, hi = -Infinity; P.tr8.forEach(([, d]) => { if (d < lo) lo = d; if (d > hi) hi = d; });
    const buf = Math.min(220, 45 + (hi - lo) * 0.6);
    return performance.now() - lo - buf;
  };
  // où est VRAIMENT la tête du joueur i maintenant (son dernier message, prolongé du temps de transport) : sert aux face-à-face
  A.real = function (i) {
    const P = this.P[i], s = P && P.smp[P.smp.length - 1]; if (!s || !P.tr8.length) return null;
    let lo = Infinity; P.tr8.forEach(([, d]) => { if (d < lo) lo = d; });
    const h = s.h, f = h[3], dt = Math.max(0, Math.min(0.5, (performance.now() - lo - s.ts) / 1000));
    let x = h[0] / 2, y = h[1] / 2, a = h[2] / 100;
    if (!(f & SP.F.dead) && s.ph === 'go' && dt) {
      const sp = this.speed() * (f & SP.F.turbo ? 1.55 : 1), da = (h[4] || 0) * SP.turnRate(sp) * dt;
      x += Math.cos(a + da / 2) * sp * dt; y += Math.sin(a + da / 2) * sp * dt;
    }
    return { x, y };
  };
  // position affichée du joueur i à l'instant t (heure serveur)
  A.head = function (i, t, local) {
    if (i === this.me && local) {
      // entre deux pas de simulation : on avance d'une fraction de pas pour un mouvement bien fluide
      const h = local.head(t), fr = local.alive && local.pen !== undefined && this.frac ? this.frac() : 0, sp = local.speed(t) / SP.HZ * fr;
      return { x: local.x + Math.cos(local.a) * sp, y: local.y + Math.sin(local.a) * sp, a: local.a, f: h[3] };
    }
    const P = this.P[i], s = P.smp;
    if (!s.length) { const st = this.st[i]; return st ? { x: st.x, y: st.y, a: st.a, f: 0 } : null; }
    const T = this.T(i);
    let k = s.length - 1;
    while (k > 0 && s[k].ts > T) k--;
    const a = s[k], b = s[k + 1];
    const hx = h => ({ x: h[0] / 2, y: h[1] / 2, a: h[2] / 100, f: h[3], d: h[4] });
    const A0 = hx(a.h);
    if (b && b.ts > a.ts && T >= a.ts) {
      const B0 = hx(b.h), u = Math.min(1, (T - a.ts) / (b.ts - a.ts));
      if (Math.hypot(B0.x - A0.x, B0.y - A0.y) > 80) return u < 0.5 ? A0 : B0; // passage d'un bord à l'autre
      return { x: A0.x + (B0.x - A0.x) * u, y: A0.y + (B0.y - A0.y) * u, a: A0.a + (B0.a - A0.a) * u, f: u < 0.5 ? A0.f : B0.f };
    }
    // plus récent que le dernier message : on prolonge un peu
    if (!b && T > a.ts && a.ph === 'go' && !(A0.f & SP.F.dead)) {
      const dt = Math.min(0.15, (T - a.ts) / 1000), sp = this.speed(i) * (A0.f & SP.F.turbo ? 1.55 : 1), da = (A0.d || 0) * SP.turnRate(sp) * dt;
      const nx = A0.x + Math.cos(A0.a + da / 2) * sp * dt, ny = A0.y + Math.sin(A0.a + da / 2) * sp * dt;
      if (nx > 0 && ny > 0 && nx < SP.W && ny < SP.H) return { x: nx, y: ny, a: A0.a + da, f: A0.f };
    }
    return A0;
  };
  // pour ma grille de collision : têtes des autres et bout de trace jusqu'à la tête, tels qu'affichés (en unités)
  A.tips = function () {
    const out = [];
    this.P.forEach((P, i) => {
      if (i === this.me || !P.smp.length) return;
      const h = this.head(i, now()); if (!h || (h.f & SP.F.dead)) return;
      const lu = P.lu, near = lu && Math.hypot(lu[0] - h.x, lu[1] - h.y) < 40;
      const rl = this.real(i);
      out.push({ i, x: h.x, y: h.y, rx: rl ? rl.x : h.x, ry: rl ? rl.y : h.y, hw: (h.f & SP.F.gros ? SP.WIDTH * 2.6 : SP.WIDTH) / 2, pen: !!(h.f & SP.F.pen) && near, lx: near ? lu[0] : null, ly: near ? lu[1] : null, ghost: !!(h.f & SP.F.fantome) });
    });
    return out;
  };
  A.speed = function () { return this.sp || 88; };
  A.frame = function (rnow, o) {
    o = o || {};
    const c = this.ctx, W = this.cv.width, H = this.cv.height, sc = this.sc, d = this.dpr, t = now();
    // les bouts de trace des autres, au rythme de leur tête
    this.P.forEach((P, i) => {
      const T = this.T(i);
      while (P.q.length && P.q[0].ts <= T) this.paint(i, P.q.shift().to);
    });
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#0d0f22'; c.fillRect(0, 0, W, H);
    if (W > 200) {
      c.fillStyle = 'rgba(255,255,255,.05)';
      const st = 45 * sc;
      for (let x = st; x < W; x += st) for (let y = st; y < H; y += st) c.fillRect(x - d, y - d, 2 * d, 2 * d);
    }
    c.drawImage(this.off, 0, 0);
    const live = this.r && o.r === this.r, arb = this.arb;
    if (live) {
      if (arb && arb.r === this.r) (arb.b || []).forEach(([id, k, x, y]) => {
        const B = SP.BONUS[k]; if (!B) return;
        const r = SP.BR * sc, pulse = 1 + 0.08 * Math.sin(rnow / 180 + id);
        c.beginPath(); c.arc(x * sc, y * sc, r * pulse, 0, Math.PI * 2);
        c.fillStyle = 'rgba(13,15,34,.85)'; c.fill(); c.lineWidth = Math.max(1.5, 3 * sc); c.strokeStyle = BCOL[B.who]; c.stroke();
        c.font = `${Math.max(10, r * 1.15)}px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(B.ico, x * sc, y * sc + r * 0.06);
      });
      const cd = t < this.at;
      this.P.forEach((P, i) => {
        const h = this.head(i, t, o.local); if (!h) return;
        const col = this.cols[i] || '#fff', x = h.x * sc, y = h.y * sc, f = h.f || 0, gros = f & SP.F.gros, dead = f & SP.F.dead;
        // le bout de trace entre le dernier point peint et la tête
        if ((f & SP.F.pen) && !dead && P.last && !cd) {
          const [lx, ly] = P.last;
          if (Math.hypot(lx - x, ly - y) < 70 * sc) { c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = this.lw(gros ? SP.WIDTH * 2.6 : SP.WIDTH); c.beginPath(); c.moveTo(lx, ly); c.lineTo(x, y); c.stroke(); }
        }
        const r = Math.max(3.5 * d, (gros ? 12 : 7.5) * sc);
        if (dead) {
          c.strokeStyle = col; c.lineWidth = Math.max(1.5, 2.5 * sc); c.globalAlpha = 0.85;
          const k = r * 1.4; c.beginPath(); c.moveTo(x - k, y - k); c.lineTo(x + k, y + k); c.moveTo(x + k, y - k); c.lineTo(x - k, y + k); c.stroke(); c.globalAlpha = 1;
          return;
        }
        if (f & SP.F.fantome) c.globalAlpha = 0.45 + 0.25 * Math.sin(rnow / 90);
        c.shadowColor = col; c.shadowBlur = 12 * d;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill();
        c.shadowBlur = 0;
        c.beginPath(); c.arc(x + Math.cos(h.a) * r * 0.3, y + Math.sin(h.a) * r * 0.3, r * 0.45, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
        c.globalAlpha = 1;
        if (f & SP.F.pagaille) { c.font = `${Math.max(10, 18 * sc)}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🔀', x, y - r - 10 * sc); }
        // avant le départ : une flèche montre la direction de chacun
        if (cd) {
          const L = 40 * sc + r * 2, ex = x + Math.cos(h.a) * L, ey = y + Math.sin(h.a) * L, hk = 12 * sc + 3 * d;
          c.strokeStyle = col; c.lineWidth = Math.max(1.5 * d, 3 * sc); c.lineCap = 'round';
          c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey);
          c.moveTo(ex, ey); c.lineTo(ex - Math.cos(h.a - 0.5) * hk, ey - Math.sin(h.a - 0.5) * hk);
          c.moveTo(ex, ey); c.lineTo(ex - Math.cos(h.a + 0.5) * hk, ey - Math.sin(h.a + 0.5) * hk);
          c.stroke();
          if (o.names && o.names[i]) {
            c.font = `700 ${Math.max(11, 24 * sc)}px "DM Sans",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col;
            c.fillText(o.names[i], x, y + (Math.sin(h.a) > 0.3 ? -1 : 1) * (r + 28 * sc));
          }
        }
        // sur le téléphone : un anneau autour de sa propre tête
        if (i === this.me && o.ring) {
          c.strokeStyle = '#fff'; c.lineWidth = 1.5 * d; c.globalAlpha = 0.5 + 0.4 * Math.sin(rnow / 160);
          c.beginPath(); c.arc(x, y, r + 5 * d, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
        }
      });
    }
    // le bord : plein, ou en pointillés quand on peut passer de l'autre côté
    const open = live && arb && arb.r === this.r && arb.wl > t;
    c.lineWidth = Math.max(2, 4 * sc); c.strokeStyle = open ? '#4aa8ff' : 'rgba(255,240,220,.55)';
    if (open) { c.setLineDash([12 * sc + 4, 10 * sc + 4]); c.lineDashOffset = -rnow / 30; }
    c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, W - c.lineWidth, H - c.lineWidth);
    c.setLineDash([]);
  };

  root.SPDraw = { Arena, BCOL };
})(this);
