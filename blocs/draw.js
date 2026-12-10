/* Dégringole ! — dessin des plateaux sur <canvas> (téléphones et TV). */
(function (root) {
  const DG = root.DG;
  // une couleur par pièce : menthe, citron, violette, pomme, fraise, myrtille, abricot, barbe à papa, vanille ; 10 = pénalité
  const COL = [null, '#45d6c4', '#ffd166', '#b984ff', '#7bd389', '#ff6b7a', '#5aa9ff', '#ff9f43', '#ff8fc7', '#ece4d0', '#4a4560'];
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))));
    return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
  };
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  // un cube « bonbon » : arrondi, reflet en haut, ombre en bas
  function cube(c, x, y, s, v, alpha) {
    const col = COL[v] || '#888';
    c.globalAlpha = alpha == null ? 1 : alpha;
    if (s < 7) { c.fillStyle = col; c.fillRect(x, y, s - (s > 3 ? 1 : 0), s - (s > 3 ? 1 : 0)); c.globalAlpha = 1; return; }
    const g = Math.max(1, s * 0.06), r = s * 0.24, w = s - 2 * g;
    c.fillStyle = shade(col, -0.32); rr(c, x + g, y + g, w, w, r); c.fill();
    c.fillStyle = col; rr(c, x + g, y + g, w, w - s * 0.1, r); c.fill();
    if (v === DG.GARB) {
      c.fillStyle = 'rgba(255,255,255,.07)'; rr(c, x + g + s * .18, y + g + s * .18, w - s * .36, w - s * .46, r * .5); c.fill();
    } else {
      c.fillStyle = 'rgba(255,255,255,.38)'; rr(c, x + s * 0.2, y + s * 0.16, s * 0.34, s * 0.14, s * 0.07); c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(x + s * 0.68, y + s * 0.23, s * 0.055, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
  }
  function ghostCube(c, x, y, s, v) {
    const g = Math.max(1, s * 0.08), r = s * 0.24;
    c.strokeStyle = COL[v]; c.globalAlpha = 0.55; c.lineWidth = Math.max(1, s * 0.08);
    rr(c, x + g, y + g, s - 2 * g, s - 2 * g, r); c.stroke(); c.globalAlpha = 1;
  }
  // grid : tableau 20×10 de numéros ; o : { cur: [[x,y]…] et t, ghost: y décalage, dim, flash: [lignes] }
  function board(c, ox, oy, s, grid, o) {
    o = o || {};
    const W = DG.W, H = DG.H;
    c.fillStyle = '#0d0b17'; rr(c, ox - 2, oy - 2, W * s + 4, H * s + 4, Math.max(3, s * 0.35)); c.fill();
    if (s >= 8) {
      c.fillStyle = 'rgba(255,255,255,.035)';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x + y) % 2) c.fillRect(ox + x * s, oy + y * s, s, s);
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = grid[y][x]; if (v) cube(c, ox + x * s, oy + y * s, s, v, o.dim ? 0.35 : 1); }
    if (o.cur && !o.dim) {
      if (o.ghost) o.cur.forEach(([x, y]) => { if (y + o.ghost >= 0) ghostCube(c, ox + x * s, oy + (y + o.ghost) * s, s, o.t); });
      o.cur.forEach(([x, y]) => { if (y >= 0) cube(c, ox + x * s, oy + y * s, s, o.t); });
    }
    if (o.flash) { c.fillStyle = 'rgba(255,255,255,' + o.flash.a + ')'; o.flash.rows.forEach(y => { if (y >= 0) c.fillRect(ox, oy + y * s, W * s, s); }); }
  }
  // une pièce seule (réserve, suivantes), centrée dans une boîte
  function piece(c, cx, cy, s, t, alpha) {
    if (!t) return;
    const cells = DG.SHAPES[t].rots[0];
    const xs = cells.map(p => p[0]), ys = cells.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
    cells.forEach(([x, y]) => cube(c, cx - w * s / 2 + (x - Math.min(...xs)) * s, cy - h * s / 2 + (y - Math.min(...ys)) * s, s, t, alpha));
  }
  // prépare un canvas net sur les écrans haute densité
  function fit(cv, w, h) {
    const d = Math.min(3, root.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); return c;
  }
  root.DGDraw = { COL, cube, board, piece, fit, rr };
})(this);
