/* Gribouille ! — le dessin : rendu commun (téléphones, TV) et saisie au doigt ou à la souris (dessinateur).
   Tout le monde dessine sur une toile de 1000 × 750 points, agrandie ou réduite à l'écran : le rendu est le même partout.
   Un trait : { c: couleur, w: épaisseur, p: points codés } ; un remplissage : { f: 1, c, x, y }.
   Canaux (écrits par le seul dessinateur) :
   - « done » : { k: tour, n: révision, s: [traits terminés] } (la révision change à chaque « annuler » ou « tout effacer »)
   - « live » : { k, n, i: numéro du trait en cours, s: trait en cours ou null }, ~10 fois par seconde pendant qu'il dessine. */
(function (root) {
  const W = 1000, H = 750, BG = '#ffffff';
  const COLORS = ['#1d1d1f', '#7a7f87', '#ffffff', '#e63946', '#ff7a1a', '#ffd23f', '#3bb273', '#1b998b', '#2f80ed', '#1d3fa8', '#8e44ad', '#ff70a6', '#8d5a3b', '#f2c59b'];
  const SIZES = [4, 10, 22, 44];

  /* ---------- codage des points : entiers, le premier en absolu, puis les écarts ---------- */
  function enc(pts) {
    const out = [];
    for (let i = 0; i < pts.length; i += 2) {
      const x = Math.round(pts[i]), y = Math.round(pts[i + 1]);
      if (i === 0) out.push(x, y); else out.push(x - Math.round(pts[i - 2]), y - Math.round(pts[i - 1]));
    }
    return out.join(',');
  }
  function dec(str) {
    const a = String(str || '').split(',').filter(x => x !== '').map(Number), out = [];
    let x = 0, y = 0;
    for (let i = 0; i + 1 < a.length; i += 2) { if (i === 0) { x = a[0]; y = a[1]; } else { x += a[i]; y += a[i + 1]; } out.push(x, y); }
    return out;
  }

  /* ---------- rendu ---------- */
  function line(ctx, st, pts) {
    pts = pts || dec(st.p);
    if (!pts.length) return;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = st.c; ctx.lineWidth = st.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (pts.length <= 2) { ctx.beginPath(); ctx.arc(pts[0], pts[1], st.w / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore(); return; }
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    if (pts.length === 4) ctx.lineTo(pts[2], pts[3]);
    else {
      for (let i = 2; i < pts.length - 2; i += 2) { const mx = (pts[i] + pts[i + 2]) / 2, my = (pts[i + 1] + pts[i + 3]) / 2; ctx.quadraticCurveTo(pts[i], pts[i + 1], mx, my); }
      ctx.lineTo(pts[pts.length - 2], pts[pts.length - 1]);
    }
    ctx.stroke(); ctx.restore();
  }
  const hex = c => { const n = parseInt(String(c).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  // pot de peinture : remplit la zone de même couleur (avec tolérance), puis déborde d'un point pour couvrir le bord adouci
  function fill(ctx, st) {
    const x0 = Math.floor(st.x), y0 = Math.floor(st.y);
    if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return;
    const img = ctx.getImageData(0, 0, W, H), d = img.data, [r, g, b] = hex(st.c);
    const at = (x0 + y0 * W) * 4, tr = d[at], tg = d[at + 1], tb = d[at + 2];
    if (Math.abs(tr - r) + Math.abs(tg - g) + Math.abs(tb - b) < 8) return;
    const TOL = 90, seen = new Uint8Array(W * H), stack = [x0 + y0 * W];
    const same = i => { const k = i * 4; return Math.abs(d[k] - tr) + Math.abs(d[k + 1] - tg) + Math.abs(d[k + 2] - tb) <= TOL; };
    seen[x0 + y0 * W] = 1;
    while (stack.length) {
      const i = stack.pop(), x = i % W, y = (i - x) / W;
      const k = i * 4; d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255;
      const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
      for (const j of nb) {
        if (j < 0 || seen[j]) continue;
        seen[j] = 1;
        if (same(j)) stack.push(j); else seen[j] = 2; // bord
      }
    }
    for (let i = 0; i < W * H; i++) if (seen[i] === 2) { const k = i * 4; d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }
  const paint = (ctx, st) => { if (st.f) fill(ctx, st); else line(ctx, st); };
  function blank(ctx) { ctx.save(); ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H); ctx.restore(); }

  // une ardoise : deux toiles superposées (traits finis, trait en cours)
  function Board(base, top) {
    [base, top].forEach(c => { c.width = W; c.height = H; });
    const bx = base.getContext('2d', { willReadFrequently: true }), tx = top.getContext('2d');
    const b = { key: null, rev: -1, count: 0, strokes: [] };
    blank(bx);
    b.setKey = k => { if (k === b.key) return; b.key = k; b.rev = -1; b.count = 0; b.strokes = []; blank(bx); tx.clearRect(0, 0, W, H); };
    b.redraw = () => { blank(bx); b.strokes.forEach(st => paint(bx, st)); b.count = b.strokes.length; };
    b.done = m => {
      if (!m || m.k !== b.key) return;
      const s = Array.isArray(m.s) ? m.s : [];
      if (m.n !== b.rev || s.length < b.count) { b.rev = m.n; b.strokes = s.slice(); b.redraw(); }
      else { for (let i = b.count; i < s.length; i++) paint(bx, s[i]); b.strokes = s.slice(); b.count = s.length; }
      if (b.lastLive) b.live(b.lastLive);
    };
    b.live = m => {
      b.lastLive = m;
      tx.clearRect(0, 0, W, H);
      if (!m || m.k !== b.key || m.n !== b.rev || !m.s || m.i < b.count) return;
      line(tx, m.s);
    };
    // dessin local (dessinateur)
    b.push = st => { b.strokes.push(st); paint(bx, st); b.count = b.strokes.length; };
    b.drawLive = (st, pts) => { tx.clearRect(0, 0, W, H); if (st) line(tx, st, pts); };
    b.snapshot = () => base.toDataURL('image/png');
    return b;
  }

  // saisie du dessinateur : outils, annuler, tout effacer ; publie sur les canaux
  function Pad(board, top, opts) {
    const pad = { tool: 'pen', color: COLORS[0], size: SIZES[1], rev: 0, on: false };
    let cur = null, pid = null, liveT = 0, lastLive = 0;
    const pubDone = () => opts.pub('done', { k: board.key, n: pad.rev, s: board.strokes });
    const pubLive = () => { lastLive = Date.now(); opts.pub('live', { k: board.key, n: pad.rev, i: board.count, s: cur ? { c: cur.c, w: cur.w, p: enc(cur.pts) } : null }); };
    const liveSoon = () => { if (liveT) return; const wait = Math.max(0, 110 - (Date.now() - lastLive)); liveT = setTimeout(() => { liveT = 0; pubLive(); }, wait); };
    const pos = e => { const r = top.getBoundingClientRect(); return [Math.max(0, Math.min(W, (e.clientX - r.left) * W / r.width)), Math.max(0, Math.min(H, (e.clientY - r.top) * H / r.height))]; };
    // reprise d'un dessin déjà commencé (téléphone rechargé)
    pad.adopt = m => { if (m && m.k === board.key && Array.isArray(m.s)) { pad.rev = (m.n | 0) + 1; board.strokes = m.s.slice(); board.rev = pad.rev; board.redraw(); pubDone(); } };
    pad.start = key => { board.setKey(key); pad.rev = 0; board.rev = 0; cur = null; pubDone(); pubLive(); };
    top.addEventListener('pointerdown', e => {
      if (!pad.on || pid != null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      const [x, y] = pos(e);
      if (pad.tool === 'fill') { board.push({ f: 1, c: pad.color, x: Math.round(x), y: Math.round(y) }); pubDone(); opts.changed && opts.changed(); return; }
      pid = e.pointerId; try { top.setPointerCapture(pid); } catch (er) {}
      cur = { c: pad.tool === 'eraser' ? BG : pad.color, w: pad.tool === 'eraser' ? Math.max(pad.size, 22) : pad.size, pts: [x, y] };
      board.drawLive(cur, cur.pts); liveSoon();
    });
    top.addEventListener('pointermove', e => {
      if (e.pointerId !== pid || !cur) return;
      e.preventDefault();
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of (evs.length ? evs : [e])) {
        const [x, y] = pos(ev), n = cur.pts.length;
        if (Math.hypot(x - cur.pts[n - 2], y - cur.pts[n - 1]) >= 2.5) cur.pts.push(x, y);
      }
      board.drawLive(cur, cur.pts); liveSoon();
    });
    const end = e => {
      if (e.pointerId !== pid) return;
      pid = null;
      if (!cur) return;
      const st = { c: cur.c, w: cur.w, p: enc(cur.pts) };
      cur = null; board.drawLive(null); board.push(st);
      clearTimeout(liveT); liveT = 0;
      pubDone(); pubLive(); opts.changed && opts.changed();
    };
    top.addEventListener('pointerup', end);
    top.addEventListener('pointercancel', end);
    pad.undo = () => { if (!board.strokes.length) return; board.strokes.pop(); pad.rev++; board.rev = pad.rev; board.redraw(); pubDone(); pubLive(); };
    pad.clear = () => { if (!board.strokes.length) return; board.strokes = []; pad.rev++; board.rev = pad.rev; board.redraw(); pubDone(); pubLive(); };
    return pad;
  }

  root.Draw = { W, H, BG, COLORS, SIZES, enc, dec, Board, Pad, line, fill };
})(typeof window !== 'undefined' ? window : globalThis);
