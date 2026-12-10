/* Pétarade ! — règles pures : l'arène (bornes de pierre, cagettes à faire sauter, surprises cachées dedans),
   la simulation de la manche (tournée par un seul appareil, « l'arbitre »), les robots, et la salle
   (joueurs, réglages, manches, points). Utilisable dans le navigateur (window.PT) et sous Node (tests). */
(function (root) {
  const HZ = 60;                 // pas de simulation par seconde
  const MAXP = 8;                // joueurs + robots
  const FUSE = Math.round(2.4 * HZ);   // mèche d'un pétard
  const FLAME = Math.round(0.5 * HZ);  // durée des flammes
  const SPEED0 = 3.4, SPEED_UP = 0.55, MAXSP = 4; // cases par seconde, gain par paire de baskets, paires au plus
  const MAXB = 8, MAXR = 8;      // pétards et portée au plus
  const KICK = 9;                // vitesse d'un pétard poussé (cases/s)
  const SAFE = Math.round(1 * HZ);     // invulnérable après que la bulle a éclaté
  const GRACE = Math.round(0.7 * HZ);  // quand il reste un seul joueur, on attend un peu (double élimination = manche nulle)
  const SHRINK = Math.round(0.28 * HZ), SHRINK_FAST = Math.round(0.12 * HZ); // une borne tombe toutes les… (rapide quand il ne reste que des robots)
  const COLS = [['#ff5f7e', 'framboise'], ['#4cc9ff', 'azur'], ['#ffd23f', 'citron'], ['#7be36b', 'pomme'], ['#b78cff', 'lilas'], ['#ff9a3c', 'mandarine'], ['#3de0c0', 'menthe'], ['#ff8ad8', 'barbe à papa']];
  const DIRS = [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]]; // 0 immobile, 1 haut, 2 droite, 3 bas, 4 gauche

  // surprises cachées dans les cagettes
  const BONUS = [null,
    { k: 'flamme', name: 'Flamme', ico: '🔥', col: '#ff8a3c', txt: 'les pétards portent une case plus loin' },
    { k: 'petard', name: 'Pétard', ico: '🧨', col: '#ff5f7e', txt: 'un pétard de plus en même temps' },
    { k: 'baskets', name: 'Baskets', ico: '👟', col: '#4cc9ff', txt: 'on court plus vite' },
    { k: 'botte', name: 'Botte', ico: '🥾', col: '#c99a6a', txt: 'on pousse les pétards du pied, ils glissent jusqu’au premier obstacle' },
    { k: 'bulle', name: 'Bulle', ico: '🫧', col: '#9ee7ff', txt: 'protège d’une explosion (une seule fois)' }];
  const BW = [0, 34, 33, 15, 9, 9]; // tirage des surprises
  const CH = '.#x*abcde';           // codage de la grille publiée : sol, borne, cagette, cagette qui brûle, surprises 1 à 5

  function rng(seed) {
    let a = seed >>> 0 || 1;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ---------- L'arène ----------
     Un rectangle impair entouré de bornes, une borne fixe une case sur deux (colonnes et lignes paires),
     des cagettes partout ailleurs sauf autour des points de départ. 13 × 11 jusqu'à 4 participants, 17 × 13 au-delà. */
  function size(n) { return n <= 4 ? [13, 11] : [17, 13]; }
  function spawns(W, H) {
    const mx = (W - 1) / 2, my = (H - 1) / 2;
    return [[1, 1], [W - 2, H - 2], [W - 2, 1], [1, H - 2], [mx, 1], [mx, H - 2], [1, my], [W - 2, my]];
  }
  const pillar = (W, H, x, y) => x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1 || (x % 2 === 0 && y % 2 === 0);
  // o : { n (participants), seed, rich (beaucoup de surprises) } → { W, H, g (0 sol, 1 borne, 2 cagette), hid (surprise cachée), sp }
  function arena(o) {
    const [W, H] = size(o.n), r = rng((o.seed || 1) ^ 0x5bd1e995), g = new Uint8Array(W * H), hid = new Uint8Array(W * H);
    const sp = spawns(W, H).slice(0, Math.max(2, o.n));
    const clear = new Set();
    sp.forEach(([x, y]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) clear.add((y + dy) * W + x + dx); });
    const rate = o.rich ? 0.5 : 0.3, tot = BW.reduce((a, b) => a + b, 0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = y * W + x;
      if (pillar(W, H, x, y)) { g[c] = 1; continue; }
      if (clear.has(c) || r() > 0.74) continue;
      g[c] = 2;
      if (r() < rate) { let k = r() * tot, t = 1; while (k >= BW[t]) { k -= BW[t]; t++; } hid[c] = t; }
    }
    return { W, H, g, hid, sp };
  }
  // l'ordre dans lequel les bornes tombent quand l'arène se resserre : en spirale, du bord vers le centre
  function spiral(W, H) {
    const out = [];
    let x0 = 1, y0 = 1, x1 = W - 2, y1 = H - 2;
    while (x0 <= x1 && y0 <= y1) {
      for (let x = x0; x <= x1; x++) out.push(y0 * W + x);
      for (let y = y0 + 1; y <= y1; y++) out.push(y * W + x1);
      if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) out.push(y1 * W + x);
      if (x1 > x0) for (let y = y1 - 1; y > y0; y--) out.push(y * W + x0);
      x0++; y0++; x1--; y1--;
    }
    return out.filter(c => !pillar(W, H, c % W, (c - c % W) / W));
  }

  /* ---------- Se déplacer sur la grille ----------
     On avance dans les allées ; si on est un peu décalé, on se recentre d'abord sur l'allée (et on se glisse
     dans un passage voisin quand on arrive presque en face). blk(cx, cy) : case infranchissable. */
  function move1(a, b, s, v, blk) { // a : axe du mouvement, b : l'autre, s : sens (±1) ; blk(ca, cb)
    const ca = Math.floor(a), cb = Math.floor(b), off = b - (cb + 0.5);
    if (Math.abs(off) > 1e-3) {
      let tb = cb;
      if (blk(ca + s, cb)) { const nb = off > 0 ? cb + 1 : cb - 1; if (Math.abs(off) > 0.12 && !blk(ca + s, nb) && !blk(ca, nb)) tb = nb; }
      const goal = tb + 0.5, d = goal - b, st = Math.min(Math.abs(d), v);
      b += Math.sign(d) * st; v -= st;
      if (Math.abs(goal - b) > 1e-3 || v <= 0) return [a, b];
      b = goal;
    }
    let na = a + s * v;
    if (blk(ca + s, cb)) { const edge = ca + 0.5; na = s > 0 ? Math.min(na, Math.max(a, edge)) : Math.max(na, Math.min(a, edge)); }
    return [na, b];
  }
  function move(x, y, d, v, blk) {
    if (d === 2 || d === 4) return move1(x, y, d === 2 ? 1 : -1, v, blk);
    if (d === 1 || d === 3) { const [ny, nx] = move1(y, x, d === 3 ? 1 : -1, v, (a, b) => blk(b, a)); return [nx, ny]; }
    return [x, y];
  }
  const speedOf = lv => (SPEED0 + SPEED_UP * lv) / HZ;

  /* ---------- La simulation (chez l'arbitre seulement) ---------- */
  // o : { seed, ids, bots: { id: 1 }, dur (secondes avant le resserrement), rich }
  function Sim(o) {
    const ids = o.ids || [];
    this.r = rng(o.seed || 1);
    const A = arena({ n: ids.length, seed: o.seed, rich: o.rich });
    this.W = A.W; this.H = A.H; this.g = A.g; this.hid = A.hid; this.sp = A.sp;
    this.it = new Uint8Array(this.W * this.H);   // surprise posée au sol
    this.fl = new Uint8Array(this.W * this.H);   // flammes (pas restants)
    this.flo = new Int8Array(this.W * this.H).fill(-1);   // à qui sont ces flammes
    this.brk = new Uint8Array(this.W * this.H);  // cagettes en train de brûler (pas restants)
    this.bo = []; this.bid = 0;
    this.t = 0; this.over = false; this.started = false; this.ev = []; this.evn = 0;
    this.dur = Math.round((o.dur || 120) * HZ); this.spi = spiral(this.W, this.H); this.sk = 0; this.nextFall = 0; this.shrinking = false;
    this.endAt = 0; this.dead = []; this.winner = -1;
    this.pl = ids.map((id, i) => {
      const [x, y] = this.sp[i % this.sp.length];
      return { id, i, bot: !!(o.bots || {})[id], x: x + 0.5, y: y + 0.5, face: 3, walk: 0, alive: true, gone: false, nb: 1, rng: 2, sp: 0, kick: false, shield: false, safe: 0, act: 0, lastB: 0, kills: 0, died: 0, ai: { step: -1, plan: 0, want: -1 } };
    });
    this.multi = this.pl.length >= 2;
  }
  const S = Sim.prototype;
  S.event = function (e) { e.n = ++this.evn; this.ev.push(e); if (this.ev.length > 24) this.ev.shift(); };
  S.start = function () { this.started = true; };
  S.cell = function (x, y) { return Math.floor(y) * this.W + Math.floor(x); };
  S.bombAt = function (c) { for (const b of this.bo) if (b.c === c) return b; return null; };
  S.solid = function (cx, cy) {
    if (cx < 0 || cy < 0 || cx >= this.W || cy >= this.H) return true;
    const c = cy * this.W + cx; return this.g[c] !== 0 || !!this.bombAt(c);
  };
  S.remove = function (id) { const p = this.pl.find(p => p.id === id); if (p && p.alive) { p.gone = true; this.kill(p, -1); } else if (p) p.gone = true; };
  // inputs : { id: { d (direction 0-4), b (nombre d'appuis sur « pétard » depuis le début) } }
  S.step = function (inputs) {
    if (this.over) return;
    this.t++;
    const blk = (x, y) => this.solid(x, y);
    this.pl.forEach(p => {
      if (!p.alive) return;
      const inp = p.bot ? this.think(p) : (inputs && inputs[p.id]) || {};
      const d = inp.d | 0;
      const press = p.bot ? (inp.bomb ? p.lastB + 1 : p.lastB) : +inp.b || 0;
      if (press > p.lastB) { p.lastB = press; this.drop(p); }
      else if (press < p.lastB) p.lastB = press; // le téléphone a été rechargé
      if (d >= 1 && d <= 4) {
        p.face = d;
        const ox = p.x, oy = p.y;
        [p.x, p.y] = move(p.x, p.y, d, speedOf(p.sp), blk);
        p.walk = Math.abs(p.x - ox) + Math.abs(p.y - oy) > 1e-4 ? this.t : p.walk;
        if (p.kick) this.tryKick(p, d);
      }
      if (p.safe > 0) p.safe--;
    });
    this.bombs();
    for (let c = 0; c < this.fl.length; c++) if (this.fl[c] && !--this.fl[c]) this.flo[c] = -1;
    for (let c = 0; c < this.brk.length; c++) if (this.brk[c] && !--this.brk[c]) { this.g[c] = 0; this.it[c] = this.hid[c]; this.hid[c] = 0; }
    this.burn();
    this.pickups();
    this.shrink();
    this.check();
  };
  S.drop = function (p) {
    const c = this.cell(p.x, p.y);
    if (p.act >= p.nb || this.bombAt(c) || this.g[c] !== 0) return;
    p.act++;
    this.bo.push({ id: ++this.bid, o: p.i, c, t: FUSE, r: p.rng, m: 0, pr: 0 });
    this.event({ k: 'drop', i: p.i });
  };
  // avec la botte : on pousse le pétard devant soi s'il peut glisser
  S.tryKick = function (p, d) {
    const cx = Math.floor(p.x), cy = Math.floor(p.y), [dx, dy] = DIRS[d];
    if (Math.abs((dx ? p.x : p.y) - ((dx ? cx : cy) + 0.5)) > 0.06 || Math.abs((dx ? p.y : p.x) - ((dx ? cy : cx) + 0.5)) > 0.06) return;
    const b = this.bombAt((cy + dy) * this.W + cx + dx);
    if (!b || b.m) return;
    if (this.free(b.c, d)) { b.m = d; b.pr = 0; this.event({ k: 'kick', i: p.i }); }
  };
  // la case suivante dans la direction d est-elle libre pour un pétard qui glisse ?
  S.free = function (c, d) {
    const x = c % this.W + DIRS[d][0], y = (c - c % this.W) / this.W + DIRS[d][1];
    if (this.solid(x, y)) return false;
    return !this.pl.some(q => q.alive && Math.floor(q.x) === x && Math.floor(q.y) === y);
  };
  S.bombs = function () {
    for (const b of this.bo) {
      if (b.m) {
        b.pr += KICK / HZ;
        if (b.pr >= 1) {
          b.c += DIRS[b.m][1] * this.W + DIRS[b.m][0]; b.pr = 0;
          if (!this.free(b.c, b.m)) b.m = 0;
        }
      }
      b.t--;
    }
    let go = true;
    while (go) { go = false; for (const b of this.bo.slice()) if (b.t <= 0 && !b.done) { this.explode(b); go = true; } }
    this.bo = this.bo.filter(b => !b.done);
  };
  S.blast = function (c0, r, fn) { // fn(case, distance) ; renvoie false pour arrêter la flamme
    const W = this.W, x0 = c0 % W, y0 = (c0 - x0) / W;
    fn(c0, 0);
    for (let d = 1; d <= 4; d++) {
      for (let k = 1; k <= r; k++) {
        const x = x0 + DIRS[d][0] * k, y = y0 + DIRS[d][1] * k;
        if (x < 0 || y < 0 || x >= W || y >= this.H) break;
        if (fn(y * W + x, k) === false) break;
      }
    }
  };
  S.explode = function (b) {
    b.done = true;
    const p = this.pl[b.o]; if (p) p.act = Math.max(0, p.act - 1);
    const cells = [];
    this.blast(b.c, b.r, c => {
      const g = this.g[c];
      if (g === 1) return false;
      if (g === 2) { this.g[c] = 3; this.brk[c] = FLAME; return false; }
      if (g === 3) return false;
      cells.push(c);
      const o = this.bombAt(c); if (o && o !== b && !o.done) o.t = 0; // en chaîne
      if (this.it[c]) { this.it[c] = 0; return false; }
    });
    cells.forEach(c => { this.fl[c] = FLAME; this.flo[c] = b.o; });
    this.event({ k: 'boom', c: b.c, i: b.o });
  };
  S.burn = function () {
    this.pl.forEach(p => {
      if (!p.alive || p.safe > 0) return;
      const c = this.cell(p.x, p.y);
      if (!this.fl[c]) return;
      if (p.shield) { p.shield = false; p.safe = SAFE; this.event({ k: 'pop', i: p.i }); return; }
      this.kill(p, this.flo[c]);
    });
  };
  S.kill = function (p, by, how) {
    if (!p.alive) return;
    p.alive = false; p.died = this.t; this.dead.push(p.i);
    if (by >= 0 && by !== p.i && this.pl[by]) this.pl[by].kills++;
    this.event({ k: 'out', v: p.i, a: by == null ? -1 : by, h: how || '' });
  };
  S.pickups = function () {
    this.pl.forEach(p => {
      if (!p.alive) return;
      const c = this.cell(p.x, p.y), t = this.it[c];
      if (!t) return;
      this.it[c] = 0;
      if (t === 1) p.rng = Math.min(MAXR, p.rng + 1);
      else if (t === 2) p.nb = Math.min(MAXB, p.nb + 1);
      else if (t === 3) p.sp = Math.min(MAXSP, p.sp + 1);
      else if (t === 4) p.kick = true;
      else if (t === 5) p.shield = true;
      this.event({ k: 'pick', i: p.i, t });
    });
  };
  // le resserrement : passé la durée de la manche (ou dès qu'il ne reste que des robots), des bornes tombent en spirale
  S.shrink = function () {
    const humans = this.pl.some(p => !p.bot), humAlive = this.pl.some(p => !p.bot && p.alive);
    const fast = humans && !humAlive;
    if (!this.shrinking && (this.t >= this.dur || fast)) { this.shrinking = true; this.nextFall = this.t; this.event({ k: 'shrink' }); }
    if (!this.shrinking || this.t < this.nextFall || this.sk >= this.spi.length) return;
    this.nextFall = this.t + (fast ? SHRINK_FAST : SHRINK);
    const c = this.spi[this.sk++];
    this.g[c] = 1; this.it[c] = 0; this.hid[c] = 0; this.brk[c] = 0; this.fl[c] = 0;
    const b = this.bombAt(c); if (b) { b.done = true; const p = this.pl[b.o]; if (p) p.act = Math.max(0, p.act - 1); this.bo = this.bo.filter(x => x !== b); }
    this.pl.forEach(p => { if (p.alive && this.cell(p.x, p.y) === c) this.kill(p, -1, 'borne'); });
    this.event({ k: 'fall', c });
  };
  S.check = function () {
    const alive = this.pl.filter(p => p.alive);
    if (!this.multi) { if (!alive.length) this.finish(); return; }
    if (alive.length <= 1 && !this.endAt) this.endAt = this.t + GRACE;
    if (this.endAt && this.t >= this.endAt) this.finish();
  };
  S.finish = function () {
    if (this.over) return;
    this.over = true; this.bo = [];
    const alive = this.pl.filter(p => p.alive);
    this.winner = this.multi && alive.length === 1 ? alive[0].i : -1;
    this.event({ k: 'end', i: this.winner });
  };
  // classement : le gagnant, puis du dernier éliminé au premier
  S.rank = function () {
    const alive = this.pl.filter(p => p.alive).map(p => p.i);
    return alive.concat(this.dead.slice().reverse());
  };

  /* ---------- Les robots ---------- */
  // quand chaque case sera dans les flammes : début (Infinity : jamais) et fin, en pas ; pétards en chaîne compris
  S.danger = function (extra) {
    const n = this.W * this.H, ds = new Float64Array(n).fill(Infinity), de = new Float64Array(n).fill(-1);
    for (let c = 0; c < n; c++) if (this.fl[c]) { ds[c] = 0; de[c] = this.fl[c]; }
    const bombs = this.bo.map(b => ({ c: b.c, t: b.t, r: b.r }));
    if (extra) bombs.push(extra);
    // un pétard dans le souffle d'un autre saute en même temps que lui
    for (let pass = 0; pass < 3; pass++) bombs.forEach(b => this.blast(b.c, b.r, c => {
      if (this.g[c]) return false;
      bombs.forEach(o => { if (o !== b && o.c === c && o.t > b.t) o.t = b.t; });
      if (this.it[c]) return false;
    }));
    const mark = (c, a, b) => { if (a < ds[c]) ds[c] = a; if (b > de[c]) de[c] = b; };
    bombs.forEach(b => this.blast(b.c, b.r, c => { if (this.g[c]) return false; mark(c, b.t, b.t + FLAME); if (this.it[c]) return false; }));
    if (this.shrinking) for (let k = this.sk; k < Math.min(this.spi.length, this.sk + 10); k++) mark(this.spi[k], (k - this.sk) * SHRINK, 1e9);
    return { s: ds, e: de };
  };
  // parcours en largeur depuis la case du robot, sans traverser ce qui va exploser à son passage
  S.paths = function (p, D) {
    const W = this.W, n = W * this.H, from = this.cell(p.x, p.y), dist = new Int16Array(n).fill(-1), prev = new Int16Array(n).fill(-1), order = [from];
    const per = 1 / speedOf(p.sp); dist[from] = 0;
    for (let k = 0; k < order.length; k++) {
      const c = order[k], x = c % W, y = (c - x) / W;
      for (let d = 1; d <= 4; d++) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1], m = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= this.H || dist[m] >= 0 || this.g[m] !== 0 || this.bombAt(m)) continue;
        const at = (dist[c] + 1) * per;
        if (D.s[m] - 16 <= at && at <= D.e[m] + 8) continue; // on y serait pendant l'explosion
        dist[m] = dist[c] + 1; prev[m] = c; order.push(m);
      }
    }
    return { from, dist, prev, order, per };
  };
  const first = (P, c) => { while (P.prev[c] >= 0 && P.prev[c] !== P.from) c = P.prev[c]; return c; };
  // une case où l'on peut attendre sans risque, si on y arrive dans « at » pas
  const calm = (D, c, at) => D.s[c] === Infinity || (D.e[c] >= 0 && at > D.e[c] + 4 && D.s[c] < at);
  S.think = function (p) {
    const ai = p.ai, W = this.W;
    if ((this.t + p.i) % 3 === 0 || ai.step < 0 && (this.t + p.i) % 3 === 1) this.plan(p);
    let bomb = false;
    if (ai.bomb) { ai.bomb = false; bomb = true; }
    // aller vers la case choisie : d'abord se recentrer, puis avancer
    const c = this.cell(p.x, p.y), cx = c % W, cy = (c - cx) / W;
    let d = 0;
    const tgt = ai.step;
    if (tgt >= 0 && tgt !== c) {
      const tx = tgt % W, ty = (tgt - tx) / W;
      d = tx > cx ? 2 : tx < cx ? 4 : ty > cy ? 3 : 1;
    } else {
      const ox = p.x - (cx + 0.5), oy = p.y - (cy + 0.5);
      if (Math.abs(ox) > 0.08) d = ox > 0 ? 4 : 2; else if (Math.abs(oy) > 0.08) d = oy > 0 ? 1 : 3;
    }
    return { d, bomb };
  };
  S.plan = function (p) {
    const ai = p.ai, W = this.W, D = this.danger(), P = this.paths(p, D), here = P.from;
    ai.step = -1;
    // en danger : on file vers la case sûre la plus proche
    if (D.s[here] !== Infinity) {
      const to = P.order.find(c => calm(D, c, P.dist[c] * P.per));
      if (to != null && to !== here) ai.step = first(P, to);
      return;
    }
    const foes = this.pl.filter(q => q.alive && q !== p);
    // poser un pétard s'il touche une cagette ou un adversaire, et seulement si on a de quoi s'abriter
    if (p.act < p.nb && !this.bombAt(here)) {
      let crates = 0, foe = false;
      this.blast(here, p.rng, (c, k) => {
        if (this.g[c] === 1) return false;
        if (this.g[c] === 2) { crates++; return false; }
        if (this.g[c] === 3) return false;
        if (k > 0 && foes.some(q => this.cell(q.x, q.y) === c)) foe = true;
      });
      const near = foes.some(q => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < 1.2);
      if ((crates && this.r() < 0.5) || ((foe || near) && this.r() < 0.3)) {
        const D2 = this.danger({ c: here, t: FUSE, r: p.rng }), P2 = this.paths(p, D2);
        const out = P2.order.find(c => D2.s[c] === Infinity && P2.dist[c] * P2.per < FUSE - 40);
        if (out != null) { ai.bomb = true; ai.step = first(P2, out); return; }
      }
    }
    // sinon : une surprise proche, une cagette à faire sauter, ou on va chercher les autres (jamais vers un danger)
    let best = -1, bs = -Infinity;
    for (const c of P.order) {
      if (D.s[c] !== Infinity) continue;
      const dist = P.dist[c]; let sc = -dist;
      if (this.it[c]) sc += 9;
      let adj = 0;
      for (let d = 1; d <= 4; d++) { const m = c + DIRS[d][1] * W + DIRS[d][0]; if (this.g[m] === 2) adj++; }
      if (adj && p.act < p.nb) sc += 3 + adj;
      const fd = foes.reduce((m, q) => Math.min(m, Math.abs(Math.floor(q.x) - c % W) + Math.abs(Math.floor(q.y) - (c - c % W) / W)), 99);
      if (fd <= 2) sc += 2;
      if (this.shrinking) { const x = c % W, y = (c - x) / W; sc -= (Math.abs(x - W / 2) + Math.abs(y - this.H / 2)) * 0.6; }
      sc += ai.want === c ? 2 : this.r() * 1.5;
      if (sc > bs) { bs = sc; best = c; }
    }
    ai.want = best;
    if (best >= 0 && best !== here) ai.step = first(P, best);
  };

  /* ---------- Ce que l'arbitre publie ---------- */
  const F = { dead: 1, shield: 2, safe: 4, kick: 8, bot: 16, gone: 32, walk: 64 };
  S.grid = function () {
    let s = '';
    for (let c = 0; c < this.g.length; c++) s += this.g[c] ? CH[this.g[c]] : this.it[c] ? CH[3 + this.it[c]] : '.';
    return s;
  };
  // joueurs : [x*100, y*100, regard, état, pétards, portée, baskets, éliminations]
  S.heads = function () {
    return this.pl.map(p => [Math.round(p.x * 100), Math.round(p.y * 100), p.face,
      (p.alive ? 0 : F.dead) | (p.shield ? F.shield : 0) | (p.safe > 0 ? F.safe : 0) | (p.kick ? F.kick : 0) | (p.bot ? F.bot : 0) | (p.gone ? F.gone : 0) | (this.t - p.walk < 4 ? F.walk : 0),
      p.nb, p.rng, p.sp, p.kills]);
  };
  // pétards : [x*100, y*100, mèche restante (pas), propriétaire, portée]
  S.bombList = function () {
    const W = this.W;
    return this.bo.map(b => { const x = b.c % W, y = (b.c - x) / W, [dx, dy] = DIRS[b.m]; return [Math.round((x + 0.5 + dx * b.pr) * 100), Math.round((y + 0.5 + dy * b.pr) * 100), b.t, b.o, b.r]; });
  };
  S.flames = function () { const out = []; for (let c = 0; c < this.fl.length; c++) if (this.fl[c]) out.push(c); return out; };

  // pour le téléphone : les cases bloquées d'après le dernier message (grille + pétards), pour anticiper son déplacement
  function blocker(m) {
    const W = m.w, H = m.h, bc = new Set((m.b || []).map(b => Math.floor(b[1] / 100) * W + Math.floor(b[0] / 100)));
    return (x, y) => x < 0 || y < 0 || x >= W || y >= H || '#x*'.includes(m.g[y * W + x]) || bc.has(y * W + x);
  }

  /* ---------- La salle ---------- */
  const GOALS = { 3: '3 manches', 5: '5 manches', 7: '7 manches' };
  const TIMES = { 90: '1 min 30', 120: '2 min', 180: '3 min' };
  const DEF = { goal: 3, time: 120, rich: false, bots: 0 };
  const BOTNAMES = ['Pétoche', 'Mèche', 'Grisou', 'Clafoutis', 'Zinzin', 'Fusette', 'Boulon', 'Pruneau'];
  function clean(name) { return String(name || '').trim().replace(/\s+/g, ' ').slice(0, 16) || 'Joueur'; }
  function err(m) { const e = new Error(m); e.user = true; return e; }
  function newRoom(code, hostId, name, now) {
    return { v: 1, ts: now, code, hostId, players: [{ id: hostId, name: clean(name), col: 0, pts: 0, cups: 0 }], bots: [], settings: { ...DEF }, rounds: 0, round: null, next: 0, champ: null };
  }
  const player = (s, id) => s.players.find(p => p.id === id);
  const bot = (s, id) => (s.bots || []).find(b => b.id === id);
  const who = (s, id) => player(s, id) || bot(s, id);
  const nameOf = (s, id) => { const p = who(s, id); return p ? p.name : '?'; };
  const colOf = (s, id) => { const p = who(s, id); return COLS[p && COLS[p.col] ? p.col : 7][0]; };
  function join(s, id, name) {
    if (player(s, id)) { player(s, id).name = clean(name); return; }
    if (s.players.length >= MAXP) throw err('La salle est pleine (' + MAXP + ' joueurs).');
    let n = clean(name), k = 2; while (s.players.some(p => p.name.toLowerCase() === n.toLowerCase())) n = clean(name).slice(0, 13) + ' ' + k++;
    const used = s.players.map(p => p.col);
    s.players.push({ id, name: n, col: COLS.findIndex((c, i) => !used.includes(i)), pts: 0, cups: 0 });
    fitBots(s);
  }
  function rename(s, id, name) { const p = player(s, id); if (p) p.name = clean(name); }
  function setColor(s, id, col) {
    const p = player(s, id); col = +col; if (!p || !(col >= 0 && col < COLS.length)) return;
    const other = s.players.find(q => q.col === col && q !== p);
    if (other) other.col = p.col;
    p.col = col; fitBots(s);
  }
  function removePlayer(s, id) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    fitBots(s);
  }
  function setSettings(s, o) {
    s.settings = { ...DEF, ...s.settings };
    if (o.goal != null && GOALS[o.goal]) s.settings.goal = +o.goal;
    if (o.time != null && TIMES[o.time]) s.settings.time = +o.time;
    if (o.rich != null) s.settings.rich = o.rich === true || o.rich === 'true';
    if (o.bots != null) s.settings.bots = Math.max(0, Math.min(MAXP - 1, +o.bots | 0));
    fitBots(s);
  }
  // les robots de la salle : autant que réglé (8 participants au plus), sur des couleurs libres ; ils gardent leurs points
  function fitBots(s) {
    const st = { ...DEF, ...s.settings }, nb = Math.max(0, Math.min(st.bots | 0, MAXP - s.players.length));
    s.bots = (s.bots || []).slice(0, nb);
    while (s.bots.length < nb) { const k = s.bots.length; s.bots.push({ id: 'bot' + (k + 1), name: 'Robot ' + BOTNAMES[k % BOTNAMES.length], col: 0, pts: 0, cups: 0 }); }
    const used = s.players.map(p => p.col), free = COLS.map((c, i) => i).filter(i => !used.includes(i));
    s.bots.forEach((b, k) => { b.col = free.length ? free[k % free.length] : 7; });
  }
  function participants(s) { return s.players.length + Math.min(({ ...DEF, ...s.settings }).bots | 0, MAXP - s.players.length); }
  // auth : l'appareil qui fera tourner la manche (la TV si elle est là, sinon l'hôte)
  function startRound(s, now, auth) {
    if (s.round && !s.round.over) throw err('Une manche est déjà en cours.');
    if (s.champ) throw err('La partie est finie : lance une nouvelle partie.');
    if (!s.players.length) throw err('Il faut au moins un joueur.');
    fitBots(s);
    if (s.players.length + s.bots.length < 2) throw err('Ajoute au moins un robot pour jouer seul·e.');
    const st = { ...DEF, ...s.settings }, n = (s.rounds || 0) + 1;
    s.rounds = n; s.next = 0;
    s.round = { n, id: n + '-' + Math.floor(Math.random() * 1e6).toString(36), seed: (Math.floor(Math.random() * 2147483647) ^ (now & 0xffff)) >>> 0 || 7,
      at: now + 3500, auth, ids: s.players.map(p => p.id).concat(s.bots.map(b => b.id)), bots: s.bots.map(b => b.id), time: st.time, rich: !!st.rich, goal: st.goal, over: false };
  }
  // résultat publié par l'arbitre : { id, rank: [indices], win: indice ou -1, kills: [] }
  function finishRound(s, res, now) {
    const r = s.round;
    if (!r || r.over || r.id !== res.id) return false;
    r.over = true; r.end = now;
    r.rank = (res.rank || []).map(i => r.ids[i]).filter(Boolean);
    r.win = res.win >= 0 ? r.ids[res.win] || null : null;
    r.kills = {}; r.ids.forEach((id, i) => { r.kills[id] = (res.kills || [])[i] || 0; });
    const w = r.win && who(s, r.win);
    if (w) w.pts = (w.pts || 0) + 1;
    if (w && w.pts >= r.goal) { s.champ = { id: w.id, at: now }; w.cups = (w.cups || 0) + 1; }
    if (!s.champ) s.next = now + 6000;
    return true;
  }
  function cancelRound(s, now, id) {
    const r = s.round; if (!r || r.over || (id && r.id !== id)) return false;
    r.over = true; r.cancelled = true; r.end = now; r.rank = []; r.win = null; r.kills = {}; s.next = now + 4000;
    return true;
  }
  function newMatch(s) { s.players.forEach(p => { p.pts = 0; }); (s.bots || []).forEach(b => { b.pts = 0; }); s.round = null; s.champ = null; s.next = 0; }
  function toLobby(s) { s.round = null; s.next = 0; }
  function ranking(s) { return s.players.concat(s.bots || []).slice().sort((a, b) => (b.pts || 0) - (a.pts || 0) || (b.cups || 0) - (a.cups || 0)); }

  const PT = { HZ, MAXP, FUSE, FLAME, SPEED0, SPEED_UP, MAXSP, MAXB, MAXR, KICK, SAFE, GRACE, SHRINK, COLS, DIRS, BONUS, CH, F, GOALS, TIMES, DEF,
    rng, size, spawns, pillar, arena, spiral, move, speedOf, blocker, Sim,
    newRoom, player, bot, who, nameOf, colOf, join, rename, setColor, removePlayer, setSettings, fitBots, participants, startRound, finishRound, cancelRound, newMatch, toLobby, ranking };
  if (typeof module !== 'undefined' && module.exports) module.exports = PT; else root.PT = PT;
})(this);
