/* Dégringole ! — règles pures (sans affichage) : le plateau d'un joueur et la salle (joueurs, manches, classement).
   Utilisable dans le navigateur (window.DG) et dans node (module.exports) pour les tests. */
(function (root) {
  const W = 10, H = 20, HID = 3, ROWS = H + HID; // 3 lignes cachées au-dessus du plateau visible
  const MINP = 1, MAXP = 12;

  /* ---------- Les 9 pièces : 7 de quatre cubes, 2 petites de trois ---------- */
  // Chaque pièce : une matrice carrée (rotation autour de son centre). Les noms servent aux règles affichées.
  const PIECES = [
    null,
    { k: 'barre', m: ['....', 'XXXX', '....', '....'] },
    { k: 'carré', m: ['XX', 'XX'] },
    { k: 'té', m: ['.X.', 'XXX', '...'] },
    { k: 'zig', m: ['.XX', 'XX.', '...'] },
    { k: 'zag', m: ['XX.', '.XX', '...'] },
    { k: 'crosse', m: ['X..', 'XXX', '...'] },
    { k: 'canne', m: ['..X', 'XXX', '...'] },
    { k: 'bâtonnet', m: ['...', 'XXX', '...'] },
    { k: 'coin', m: ['X.', 'XX'] }
  ];
  const NP = PIECES.length - 1;
  const GARB = 10; // case de pénalité
  // formes précalculées : SHAPES[t][r] = [[x,y],…]
  const SHAPES = PIECES.map(p => {
    if (!p) return null;
    const n = p.m.length, out = [];
    let cells = [];
    p.m.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'X') cells.push([x, y]); }));
    for (let r = 0; r < 4; r++) { out.push(cells); cells = cells.map(([x, y]) => [n - 1 - y, x]); }
    return { n, rots: p.m.length === 2 && p.k === 'carré' ? [out[0], out[0], out[0], out[0]] : out };
  });

  // générateur pseudo-aléatoire reproductible (même suite de pièces pour tout le monde)
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const KICKS = [[0, 0], [-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [-2, 0], [2, 0], [0, 1]];
  const BASE = [0, 0, 1, 2, 4];           // lignes envoyées pour 1, 2, 3, 4 lignes d'un coup
  const COMBO = [0, 0, 1, 1, 2, 2, 3, 3, 4]; // bonus de série (lignes effacées à plusieurs poses de suite)
  const PTS = [0, 100, 300, 500, 800];
  const LOCK = 500, MAXRESET = 15, SOFT = 35;
  const gravity = lvl => Math.max(45, Math.round(900 * Math.pow(0.82, lvl - 1)));

  function Game(opts) {
    opts = opts || {};
    this.seed = opts.seed >>> 0 || 1;
    this.rand = rng(this.seed);
    this.grand = rng((opts.gseed >>> 0) || (this.seed ^ 0x9e3779b9));
    this.lvl0 = opts.level || 1;
    this.rush = !!opts.rush;
    this.np = opts.four ? 7 : NP; // option : seulement les 7 pièces de quatre cubes // en multijoueur, ça accélère aussi avec le temps
    this.grid = Array.from({ length: ROWS }, () => new Array(W).fill(0));
    this.queue = []; this.hold = 0; this.held = false;
    this.score = 0; this.lines = 0; this.combo = 0; this.sent = 0; this.level = this.lvl0;
    this.incoming = []; // paquets de lignes de pénalité en attente : [{ n, hole }]
    this.over = false; this.elapsed = 0; this.acc = 0; this.lockT = 0; this.resets = 0; this.soft = false;
    this.events = []; this.pieces = 0;
    this.fill(); this.spawn();
  }
  const P = Game.prototype;
  P.fill = function () {
    while (this.queue.length < 7) {
      const bag = []; for (let i = 1; i <= this.np; i++) bag.push(i);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      this.queue.push(...bag);
    }
  };
  P.cells = function (p) { p = p || this.cur; return SHAPES[p.t].rots[p.r].map(([x, y]) => [x + p.x, y + p.y]); };
  P.fits = function (p) {
    return this.cells(p).every(([x, y]) => x >= 0 && x < W && y < ROWS && (y < 0 || !this.grid[y][x]));
  };
  P.spawn = function (t) {
    if (!t) { t = this.queue.shift(); this.fill(); }
    const n = SHAPES[t].n;
    this.cur = { t, r: 0, x: Math.floor((W - n) / 2), y: HID - 1 - (n === 4 ? 1 : 0) };
    // la pièce apparaît juste au-dessus du plateau visible ; si elle ne rentre pas, c'est perdu
    if (!this.fits(this.cur)) { this.cur.y--; if (!this.fits(this.cur)) { this.die(); return false; } }
    this.acc = 0; this.lockT = 0; this.resets = 0;
    return true;
  };
  P.die = function () { if (!this.over) { this.over = true; this.events.push({ k: 'ko' }); } };
  P.grounded = function () { return !this.fits({ ...this.cur, y: this.cur.y + 1 }); };
  P.touched = function () { if (this.grounded() && this.resets < MAXRESET) { this.lockT = 0; this.resets++; } };
  P.move = function (dx) {
    if (this.over) return false;
    const p = { ...this.cur, x: this.cur.x + dx };
    if (!this.fits(p)) return false;
    this.cur = p; this.touched(); return true;
  };
  P.rotate = function (d) {
    if (this.over) return false;
    const r = (this.cur.r + (d < 0 ? 3 : d === 2 ? 2 : 1)) % 4;
    for (const [kx, ky] of KICKS) {
      const p = { ...this.cur, r, x: this.cur.x + kx, y: this.cur.y + ky };
      if (this.fits(p)) { this.cur = p; this.touched(); return true; }
    }
    return false;
  };
  P.down = function () {
    if (this.over) return false;
    const p = { ...this.cur, y: this.cur.y + 1 };
    if (!this.fits(p)) return false;
    this.cur = p; return true;
  };
  P.ghost = function () { let y = this.cur.y; while (this.fits({ ...this.cur, y: y + 1 })) y++; return y; };
  P.drop = function () {
    if (this.over) return;
    const y = this.ghost(); this.score += 2 * (y - this.cur.y); this.cur.y = y; this.lock();
  };
  P.swap = function () {
    if (this.over || this.held) return false;
    const t = this.cur.t;
    if (this.hold) { const h = this.hold; this.hold = t; this.spawn(h); }
    else { this.hold = t; this.spawn(); }
    this.held = true; return true;
  };
  P.update = function (dt) {
    if (this.over) return;
    this.elapsed += dt;
    this.level = Math.max(this.lvl0 + Math.floor(this.lines / 8), this.rush ? this.lvl0 + Math.floor(this.elapsed / 35000) : 0);
    const g = this.soft ? Math.min(SOFT, gravity(this.level)) : gravity(this.level);
    this.acc += dt;
    while (this.acc >= g) {
      this.acc -= g;
      if (this.down()) { if (this.soft) this.score += 1; } else { this.acc = 0; break; }
    }
    if (this.grounded()) { this.lockT += dt; if (this.lockT >= LOCK) this.lock(); } else this.lockT = 0;
  };
  P.lock = function () {
    const cells = this.cells();
    cells.forEach(([x, y]) => { if (y >= 0) this.grid[y][x] = this.cur.t; });
    this.pieces++; this.held = false;
    // posée entièrement au-dessus du plateau visible : perdu
    if (cells.every(([, y]) => y < HID)) { this.die(); return; }
    const full = [];
    for (let y = 0; y < ROWS; y++) if (this.grid[y].every(v => v)) full.push(y);
    let out = 0;
    if (full.length) {
      full.forEach(y => { this.grid.splice(y, 1); this.grid.unshift(new Array(W).fill(0)); });
      const n = full.length;
      this.combo++;
      this.lines += n;
      const clean = this.grid.every(r => r.every(v => !v));
      out = BASE[Math.min(n, 4)] + COMBO[Math.min(this.combo, COMBO.length - 1)] + (clean ? 4 : 0);
      this.score += (PTS[Math.min(n, 4)] + 50 * (this.combo - 1)) * this.level + (clean ? 1500 : 0);
      // les lignes envoyées annulent d'abord les pénalités en attente
      let cancel = 0;
      while (out > 0 && this.incoming.length) {
        const b = this.incoming[0], k = Math.min(b.n, out);
        b.n -= k; out -= k; cancel += k; if (!b.n) this.incoming.shift();
      }
      this.sent += out;
      this.events.push({ k: 'clear', n, out, cancel, combo: this.combo, clean, rows: full });
    } else {
      this.combo = 0;
      this.rise();
    }
    this.spawn();
  };
  // une pose sans ligne : les pénalités en attente montent (10 lignes au plus d'un coup)
  P.rise = function () {
    let left = 10, total = 0;
    while (left > 0 && this.incoming.length) {
      const b = this.incoming[0], k = Math.min(b.n, left);
      for (let i = 0; i < k; i++) {
        if (this.grid[0].some(v => v)) this.over = true;
        this.grid.shift();
        const row = new Array(W).fill(GARB); row[b.hole] = 0; this.grid.push(row);
      }
      b.n -= k; left -= k; total += k; if (!b.n) this.incoming.shift();
    }
    if (total) this.events.push({ k: 'rise', n: total });
    if (this.over) { this.over = false; this.die(); }
  };
  P.attack = function (n) {
    if (n <= 0 || this.over) return;
    this.incoming.push({ n, hole: Math.floor(this.grand() * W) });
    this.events.push({ k: 'incoming', n });
  };
  P.pending = function () { return this.incoming.reduce((a, b) => a + b.n, 0); };
  P.take = function () { const e = this.events; this.events = []; return e; };
  // le plateau visible (20 lignes) en texte : un caractère par case, « 0 » vide, « 1 »-« 9 » pièces, « x » pénalité
  P.boardStr = function (withPiece) {
    const g = this.grid.map(r => r.slice());
    if (withPiece && !this.over) this.cells().forEach(([x, y]) => { if (y >= 0) g[y][x] = this.cur.t; });
    return g.slice(HID).map(r => r.map(v => v === GARB ? 'x' : String(v)).join('')).join('');
  };
  // résumé publié pour les autres téléphones et la TV
  P.summary = function () {
    return { b: this.boardStr(true), sc: this.score, l: this.lines, lv: this.level, s: this.sent, inc: this.pending(), nx: this.queue[0] };
  };
  const decode = s => { const out = []; for (let y = 0; y < H; y++) { const r = []; for (let x = 0; x < W; x++) { const c = (s || '')[y * W + x]; r.push(c === 'x' ? GARB : +c || 0); } out.push(r); } return out; };

  /* ---------- La salle : joueurs, manches, classement ---------- */
  const DEF = { lvl: 1, four: false };
  const LVLS = [[1, 'Tranquille'], [4, 'Normal'], [7, 'Rapide']];
  function clean(name) { return String(name || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur'; }
  function err(m) { const e = new Error(m); e.user = true; return e; }
  function newRoom(code, hostId, name, now) {
    return { v: 1, ts: now, code, hostId, players: [{ id: hostId, name: clean(name), wins: 0, best: 0 }], settings: { ...DEF }, round: null, rounds: 0, hist: [] };
  }
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  function join(s, id, name) {
    if (player(s, id)) { player(s, id).name = clean(name); return; }
    if (s.players.length >= MAXP) throw err('La salle est pleine (' + MAXP + ' joueurs).');
    let n = clean(name), k = 2; while (s.players.some(p => p.name.toLowerCase() === n.toLowerCase())) n = clean(name).slice(0, 15) + ' ' + k++;
    s.players.push({ id, name: n, wins: 0, best: 0 });
  }
  function rename(s, id, name) { const p = player(s, id); if (p) p.name = clean(name); }
  function removePlayer(s, id) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.round && !s.round.over) s.round.ids = s.round.ids.filter(x => x !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    if (!s.players.length) return;
  }
  function setSettings(s, o) { s.settings = { ...DEF, ...s.settings }; if (o.lvl != null) s.settings.lvl = +o.lvl || 1; if (o.four != null) s.settings.four = o.four === true || o.four === 'true'; }
  function startRound(s, now) {
    if (s.round && !s.round.over) throw err('Une manche est déjà en cours.');
    if (s.players.length < MINP) throw err('Il faut au moins ' + MINP + ' joueur.');
    const n = (s.rounds || 0) + 1;
    s.rounds = n;
    s.round = { n, seed: (Math.floor(Math.random() * 2147483647) ^ (now & 0xffff)) >>> 0 || 7, at: now + 4000, ids: s.players.map(p => p.id), lvl: (s.settings || DEF).lvl || 1, four: !!(s.settings || DEF).four, over: false, rank: [] };
  }
  const STALE = 12000; // plus de nouvelles depuis 12 s : le téléphone a décroché, on le compte K.O.
  // lives : { id: résumé publié } ; renvoie les joueurs encore en jeu
  function alive(s, lives, now) {
    const r = s.round; if (!r) return [];
    return r.ids.filter(id => {
      const L = lives[id];
      if (!L || L.n !== r.n) return now < r.at + 8000;
      if (L.dead) return false;
      return now - (L.ts || 0) < STALE;
    });
  }
  // la manche est-elle finie ? (un seul survivant, ou plus personne en solo)
  function due(s, lives, now) {
    const r = s.round; if (!r || r.over || now < r.at) return false;
    const a = alive(s, lives, now);
    return r.ids.length >= 2 ? a.length <= 1 : a.length === 0;
  }
  function finish(s, lives, now) {
    if (!due(s, lives, now)) return false;
    const r = s.round, a = alive(s, lives, now);
    // classement : le survivant, puis les K.O. du plus tardif au plus précoce
    const koAt = id => { const L = lives[id]; return L && L.n === r.n ? (L.dead || L.ts || 0) : 0; };
    const out = r.ids.filter(id => !a.includes(id)).sort((x, y) => koAt(y) - koAt(x));
    r.rank = a.concat(out);
    r.over = true; r.end = now;
    r.stats = {};
    r.ids.forEach(id => { const L = lives[id]; if (L && L.n === r.n) r.stats[id] = { sc: L.sc || 0, l: L.l || 0, s: L.s || 0 }; });
    if (r.ids.length >= 2 && r.rank.length) { const w = player(s, r.rank[0]); if (w) w.wins = (w.wins || 0) + 1; }
    r.ids.forEach(id => { const p = player(s, id), st = r.stats[id]; if (p && st) p.best = Math.max(p.best || 0, st.sc); });
    return true;
  }
  function toLobby(s) { s.round = null; }
  function ranking(s) { return s.players.slice().sort((a, b) => (b.wins || 0) - (a.wins || 0) || (b.best || 0) - (a.best || 0)); }
  // pour qui partent mes lignes ? un adversaire encore en jeu au hasard, en évitant de viser toujours le même
  function target(s, lives, me, now, last, r) {
    const opp = alive(s, lives, now).filter(id => id !== me);
    if (!opp.length) return null;
    const pool = opp.length > 1 ? opp.filter(id => id !== last) : opp;
    return pool[Math.floor((r || Math.random)() * pool.length)];
  }
  const place = i => i === 0 ? '1er' : (i + 1) + 'e';

  const DG = { W, H, HID, MINP, MAXP, PIECES, SHAPES, GARB, BASE, COMBO, LVLS, DEF, gravity, rng, Game, decode,
    newRoom, player, nameOf, join, rename, removePlayer, setSettings, startRound, alive, due, finish, toLobby, ranking, target, place, STALE };
  if (typeof module !== 'undefined' && module.exports) module.exports = DG; else root.DG = DG;
})(this);
