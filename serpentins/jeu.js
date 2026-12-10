/* Serpentins ! — règles pures : la simulation de l'arène (tournée par un seul appareil, « l'arbitre »),
   la reconstruction des traces chez ceux qui regardent, et la salle (joueurs, manches, points).
   Utilisable dans le navigateur (window.SP) et sous Node (tests). */
(function (root) {
  const W = 720, H = 1080;          // arène verticale, en unités
  const HZ = 60;                    // pas de simulation par seconde
  const CELL = 2, GW = W / CELL, GH = H / CELL;
  const MINP = 1, MAXP = 8;
  const WIDTH = 6.5;                // épaisseur normale d'une trace
  const EMIT = 3;                   // un point de trace tous les 3 pas
  // couleurs des joueurs, attribuées à l'arrivée
  const COLS = [['#ff4f8b', 'framboise'], ['#ffd23f', 'citron'], ['#33e1cf', 'menthe'], ['#9b7bff', 'violette'], ['#7be05a', 'pomme'], ['#ff8a3d', 'mandarine'], ['#4aa8ff', 'myrtille'], ['#f5efe4', 'vanille']];
  const SPEEDS = { 1: [70, 'Tranquille'], 2: [88, 'Normal'], 3: [110, 'Rapide'] };
  const GOALS = { 3: 'Courte', 5: 'Normale', 8: 'Longue' };
  // bonus : qui en profite, durée (s)
  const BONUS = {
    turbo: { who: 'self', s: 5, ico: '⚡', name: 'Turbo', txt: 'plus rapide' },
    fantome: { who: 'self', s: 5, ico: '👻', name: 'Fantôme', txt: 'traverse les traces' },
    pagaille: { who: 'others', s: 5, ico: '🔀', name: 'Pagaille', txt: 'gauche et droite inversées chez les autres' },
    gros: { who: 'others', s: 6, ico: '🖍️', name: 'Gros feutre', txt: 'traces épaisses chez les autres' },
    gomme: { who: 'all', s: 0, ico: '🧽', name: 'Coup d’éponge', txt: 'toutes les traces effacées' },
    murs: { who: 'all', s: 7, ico: '🌀', name: 'Bords ouverts', txt: 'on passe d’un bord à l’autre' }
  };
  const BKEYS = Object.keys(BONUS);
  const BR = 26; // rayon d'un bonus

  function rng(seed) {
    let a = seed >>> 0 || 1;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const turnRate = sp => 3.0 * Math.sqrt(sp / 100); // rad/s

  /* ---------- La simulation (chez l'arbitre seulement) ---------- */
  function Sim(o) {
    this.r = rng(o.seed || 1);
    this.base = o.sp || 100;
    this.bonusOn = !!o.bonus;
    this.n = o.n;
    this.t = 0; this.over = false; this.ev = []; this.evn = 0; this.clr = false;
    this.grid = new Uint8Array(GW * GH); this.stamp = new Int32Array(GW * GH);
    this.bon = []; this.bid = 0; this.nextBonus = this.rand(3, 6) * HZ; this.walls = 0;
    this.pts = new Array(o.n).fill(0); this.order = []; // ordre des éliminations
    this.pl = [];
    for (let i = 0; i < o.n; i++) {
      let x, y, tries = 0;
      do { x = this.rand(0.17, 0.83) * W; y = this.rand(0.17, 0.83) * H; tries++; }
      while (tries < 200 && this.pl.some(p => Math.hypot(p.x - x, p.y - y) < 130));
      // on part plutôt vers le centre
      const a = Math.atan2(H / 2 - y, W / 2 - x) + this.rand(-1.1, 1.1);
      this.pl.push({ i, x, y, a, alive: true, gap: 0, nextGap: Math.round(this.rand(1.2, 3) * HZ), fx: { turbo: 0, fantome: 0, pagaille: 0, gros: 0 }, pen: false, w: WIDTH, buf: [], hist: [], life: 0, die: null });
    }
  }
  const S = Sim.prototype;
  S.rand = function (a, b) { return a + (b - a) * this.r(); };
  S.speed = function (p) { return this.base * (p.fx.turbo ? 1.55 : 1); };
  S.width = function (p) { return p.fx.gros ? WIDTH * 2.6 : WIDTH; };
  S.emit = function (p, w) { p.buf.push(Math.round(p.x * 2), Math.round(p.y * 2), w); };
  S.event = function (e) { e.n = ++this.evn; this.ev.push(e); if (this.ev.length > 12) this.ev.shift(); };
  // trace : le trait doit-il être posé en ce moment ?
  S.drawing = function (p) { return p.alive && !p.gap && !p.fx.fantome; };
  S.start = function () { this.pl.forEach(p => { p.pen = true; this.emit(p, 0); }); };
  // inputs[i] : -1 gauche, 0 tout droit, 1 droite
  S.step = function (inputs) {
    if (this.over) return;
    this.t++;
    if (this.walls > 0) this.walls--;
    const alive = this.pl.filter(p => p.alive);
    // 1. on avance
    alive.forEach(p => {
      for (const k in p.fx) if (p.fx[k] > 0) p.fx[k]--;
      let d = inputs[p.i] || 0; if (p.fx.pagaille) d = -d;
      const sp = this.speed(p);
      p.a += d * turnRate(sp) / HZ;
      const ox = p.x, oy = p.y;
      p.x += Math.cos(p.a) * sp / HZ; p.y += Math.sin(p.a) * sp / HZ;
      p.life++;
      if (this.walls > 0 && (p.x < 0 || p.x >= W || p.y < 0 || p.y >= H)) {
        // bords ouverts : on ressort de l'autre côté (le trait s'arrête au bord)
        if (p.pen) { const nx = p.x, ny = p.y; p.x = ox; p.y = oy; this.emit(p, p.w); p.x = nx; p.y = ny; }
        p.x = (p.x + W) % W; p.y = (p.y + H) % H;
        if (p.pen) this.emit(p, 0);
        p.warp = true;
      } else p.warp = false;
    });
    // 2. collisions (tout le monde a bougé : deux têtes qui se percutent tombent ensemble)
    const dead = [];
    alive.forEach(p => {
      const hw = this.width(p) / 2, sp = this.speed(p);
      if (this.walls <= 0 && (p.x < hw || p.y < hw || p.x > W - hw || p.y > H - hw)) { dead.push([p, 'mur']); return; }
      if (p.fx.fantome) return;
      const grace = Math.ceil((hw * 2 + 5) / (sp / HZ)) + 2;
      const ca = Math.cos(p.a), sa = Math.sin(p.a), ahead = hw + 1.3;
      for (const side of [0, -0.7, 0.7]) {
        const x = p.x + ca * ahead - sa * hw * side, y = p.y + sa * ahead + ca * hw * side;
        const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
        if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) continue;
        const c = cy * GW + cx, o = this.grid[c];
        if (!o) continue;
        if (o === p.i + 1 && this.t - this.stamp[c] < grace) continue;
        dead.push([p, o === p.i + 1 ? 'soi' : o - 1]); return;
      }
    });
    // 3. les traces
    alive.forEach(p => {
      if (dead.some(d => d[0] === p)) return;
      // trous dans la trace, de temps en temps
      if (p.gap > 0) p.gap--;
      else if (--p.nextGap <= 0) {
        p.gap = Math.max(8, Math.round(34 / (this.speed(p) / HZ)));
        p.nextGap = Math.round(this.rand(1.4, 3.6) * HZ);
        if (p.pen) { this.emit(p, p.w); p.pen = false; }
      }
      const should = this.drawing(p);
      if (!should && p.pen) { this.emit(p, p.w); p.pen = false; }
      if (should && !p.pen) { p.pen = true; p.w = this.width(p); this.emit(p, 0); }
      if (!should) return;
      const w = this.width(p);
      if (w !== p.w) { this.emit(p, p.w); p.w = w; }
      else if (p.life % EMIT === 0 && !p.warp) this.emit(p, p.w);
      this.mark(p.x, p.y, w / 2, p.i + 1);
    });
    // 4. les bonus
    if (this.bonusOn) {
      if (--this.nextBonus <= 0) {
        this.nextBonus = Math.round(this.rand(3, 7) * HZ);
        if (this.bon.length < 3) {
          const x = this.rand(70, W - 70), y = this.rand(70, H - 70);
          if (!this.pl.some(p => p.alive && Math.hypot(p.x - x, p.y - y) < 90)) this.bon.push({ id: ++this.bid, k: BKEYS[Math.floor(this.r() * BKEYS.length)], x: Math.round(x), y: Math.round(y) });
        }
      }
      alive.forEach(p => {
        if (dead.some(d => d[0] === p)) return;
        const b = this.bon.find(b => Math.hypot(b.x - p.x, b.y - p.y) < BR + this.width(p) / 2 + 2);
        if (b) { this.bon = this.bon.filter(x => x !== b); this.apply(p, b.k); }
      });
    }
    // 5. les éliminations : +1 point pour chaque survivant
    if (dead.length) {
      const still = this.pl.filter(p => p.alive && !dead.some(d => d[0] === p));
      dead.forEach(([p, by]) => {
        p.alive = false; p.die = this.t;
        if (p.pen) { this.emit(p, p.w); p.pen = false; }
        this.order.push(p.i);
        this.event({ k: 'ko', i: p.i, by });
      });
      still.forEach(p => { this.pts[p.i] += dead.length; });
      const left = this.pl.filter(p => p.alive).length;
      if (this.n >= 2 ? left <= 1 : left === 0) { this.over = true; this.event({ k: 'end', i: left ? this.pl.find(p => p.alive).i : -1 }); }
    }
  };
  S.apply = function (p, k) {
    const B = BONUS[k], ticks = Math.round(B.s * HZ);
    if (k === 'gomme') {
      this.grid.fill(0); this.clr = true;
      this.pl.forEach(q => { q.buf = []; q.hist = []; if (q.pen) this.emit(q, 0); });
    } else if (k === 'murs') this.walls = ticks;
    else if (B.who === 'self') p.fx[k] = ticks;
    else this.pl.forEach(q => { if (q !== p && q.alive) q.fx[k] = ticks; });
    this.event({ k: 'bonus', i: p.i, b: k });
  };
  S.mark = function (x, y, r, v) {
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(GH - 1, Math.floor((y + r) / CELL));
    const rr = (r + 0.6) * (r + 0.6);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const dx = (cx + 0.5) * CELL - x, dy = (cy + 0.5) * CELL - y;
      if (dx * dx + dy * dy <= rr) { const c = cy * GW + cx; this.grid[c] = v; this.stamp[c] = this.t; }
    }
  };
  // les points de trace produits depuis le dernier appel ; clr : l'éponge est passée avant
  S.take = function () {
    const out = { clr: this.clr, p: this.pl.map(p => { const b = p.buf; p.buf = []; for (let j = 0; j < b.length; j++) p.hist.push(b[j]); return b; }) };
    this.clr = false;
    return out;
  };
  // têtes : [x*2, y*2, angle*100, état, direction]
  const F = { dead: 1, pen: 2, turbo: 4, fantome: 8, pagaille: 16, gros: 32 };
  S.heads = function (inputs) {
    return this.pl.map(p => [Math.round(p.x * 2), Math.round(p.y * 2), Math.round(p.a * 100),
      (p.alive ? 0 : F.dead) | (p.pen ? F.pen : 0) | (p.fx.turbo ? F.turbo : 0) | (p.fx.fantome ? F.fantome : 0) | (p.fx.pagaille ? F.pagaille : 0) | (p.fx.gros ? F.gros : 0),
      p.alive ? ((inputs && inputs[p.i]) || 0) * (p.fx.pagaille ? -1 : 1) : 0]);
  };
  // classement de la manche : survivant(s), puis du dernier éliminé au premier
  S.rank = function () {
    const alive = this.pl.filter(p => p.alive).map(p => p.i);
    return alive.concat(this.order.slice().reverse());
  };

  /* ---------- Chez ceux qui regardent : les traces reçues par morceaux ---------- */
  // Le message de l'arbitre contient les derniers morceaux [numéro, éponge, [points par joueur]].
  // On applique ceux qui suivent le dernier reçu ; s'il en manque, on demande la copie complète (need = true).
  function Trails(n) { this.reset(null, n); }
  Trails.prototype.reset = function (r, n) { this.r = r; this.k = 0; this.n = n || 0; this.p = Array.from({ length: this.n }, () => []); this.need = false; this.ver = 0; this.fresh = []; };
  // renvoie la liste des nouveaux segments à dessiner, ou 'all' s'il faut tout redessiner
  Trails.prototype.feed = function (msg) {
    if (!msg) return null;
    if (msg.r !== this.r) this.reset(msg.r, msg.h ? msg.h.length : 0);
    let redraw = false; const add = [];
    for (const [k, clr, pts] of msg.c || []) {
      if (k <= this.k) continue;
      if (k !== this.k + 1) { this.need = true; break; }
      if (clr) { this.p = Array.from({ length: this.n }, () => []); redraw = true; add.length = 0; }
      pts.forEach((arr, i) => { if (!this.p[i]) this.p[i] = []; if (arr.length) { add.push([i, this.p[i].length]); for (let j = 0; j < arr.length; j++) this.p[i].push(arr[j]); } });
      this.k = k; this.need = false;
    }
    if (redraw) { this.ver++; return 'all'; }
    return add; // [joueur, indice du premier nouveau nombre]
  };
  Trails.prototype.snap = function (s) {
    if (!s || s.r !== this.r || s.k <= this.k && !this.need) return false;
    if (s.k < this.k) return false;
    this.p = s.p.map(a => a.slice()); this.k = s.k; this.need = false; this.ver++;
    return true;
  };

  /* ---------- La salle ---------- */
  const DEF = { sp: 2, goal: 5, bonus: true };
  function clean(name) { return String(name || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur'; }
  function err(m) { const e = new Error(m); e.user = true; return e; }
  function newRoom(code, hostId, name, now) {
    return { v: 1, ts: now, code, hostId, players: [{ id: hostId, name: clean(name), col: 0, pts: 0, cups: 0 }], settings: { ...DEF }, rounds: 0, round: null, next: 0, champ: null };
  }
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  const colOf = (s, id) => { const p = player(s, id); return COLS[p ? p.col : 7][0]; };
  function join(s, id, name) {
    if (player(s, id)) { player(s, id).name = clean(name); return; }
    if (s.players.length >= MAXP) throw err('La salle est pleine (' + MAXP + ' joueurs).');
    let n = clean(name), k = 2; while (s.players.some(p => p.name.toLowerCase() === n.toLowerCase())) n = clean(name).slice(0, 15) + ' ' + k++;
    const used = s.players.map(p => p.col);
    const col = COLS.findIndex((c, i) => !used.includes(i));
    s.players.push({ id, name: n, col, pts: 0, cups: 0 });
  }
  function rename(s, id, name) { const p = player(s, id); if (p) p.name = clean(name); }
  function setColor(s, id, col) {
    const p = player(s, id); col = +col; if (!p || !(col >= 0 && col < COLS.length)) return;
    const other = s.players.find(q => q.col === col && q !== p);
    if (other) other.col = p.col; // on échange
    p.col = col;
  }
  function removePlayer(s, id) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
  }
  function setSettings(s, o) {
    s.settings = { ...DEF, ...s.settings };
    if (o.sp != null && SPEEDS[o.sp]) s.settings.sp = +o.sp;
    if (o.goal != null && GOALS[o.goal]) s.settings.goal = +o.goal;
    if (o.bonus != null) s.settings.bonus = o.bonus === true || o.bonus === 'true';
  }
  const target = (s, n) => (s.settings || DEF).goal * Math.max(1, (n || s.players.length) - 1);
  // auth : l'appareil qui fera tourner la manche (la TV si elle est là, sinon l'hôte)
  function startRound(s, now, auth) {
    if (s.round && !s.round.over) throw err('Une manche est déjà en cours.');
    if (s.champ) throw err('La partie est finie : lance une nouvelle partie.');
    if (s.players.length < MINP) throw err('Il faut au moins un joueur.');
    const st = { ...DEF, ...s.settings }, n = (s.rounds || 0) + 1;
    s.rounds = n; s.next = 0;
    s.round = { n, id: n + '-' + Math.floor(Math.random() * 1e6).toString(36), seed: (Math.floor(Math.random() * 2147483647) ^ (now & 0xffff)) >>> 0 || 7,
      at: now + 3500, auth, ids: s.players.map(p => p.id), sp: SPEEDS[st.sp][0], bonus: !!st.bonus, goal: target(s), over: false };
  }
  // résultat publié par l'arbitre : { id, rank: [indices], pts: [points gagnés], life: [secondes] }
  function finishRound(s, res, now) {
    const r = s.round;
    if (!r || r.over || r.id !== res.id) return false;
    r.over = true; r.end = now;
    r.rank = res.rank.map(i => r.ids[i]).filter(Boolean);
    r.gain = {}; r.life = {};
    r.ids.forEach((id, i) => { r.gain[id] = res.pts[i] || 0; r.life[id] = (res.life || [])[i] || 0; const p = player(s, id); if (p) p.pts = (p.pts || 0) + (res.pts[i] || 0); });
    const multi = r.ids.length >= 2;
    if (multi) {
      const best = s.players.slice().sort((a, b) => b.pts - a.pts);
      // il faut atteindre l'objectif avec au moins 2 points d'avance
      if (best[0] && best[0].pts >= r.goal && (!best[1] || best[0].pts - best[1].pts >= 2)) { s.champ = { id: best[0].id, at: now }; best[0].cups = (best[0].cups || 0) + 1; }
    }
    if (!s.champ) s.next = now + (multi ? 6000 : 4000);
    return true;
  }
  function cancelRound(s, now, id) {
    const r = s.round; if (!r || r.over || (id && r.id !== id)) return false;
    r.over = true; r.cancelled = true; r.end = now; r.rank = []; r.gain = {}; r.life = {}; s.next = now + 4000;
    return true;
  }
  function newMatch(s) { s.players.forEach(p => { p.pts = 0; }); s.round = null; s.champ = null; s.next = 0; }
  function toLobby(s) { s.round = null; s.next = 0; }
  function ranking(s) { return s.players.slice().sort((a, b) => (b.pts || 0) - (a.pts || 0) || (b.cups || 0) - (a.cups || 0)); }

  const SP = { W, H, HZ, CELL, MINP, MAXP, WIDTH, COLS, SPEEDS, GOALS, BONUS, BKEYS, BR, F, rng, turnRate, Sim, Trails,
    DEF, newRoom, player, nameOf, colOf, join, rename, setColor, removePlayer, setSettings, target, startRound, finishRound, cancelRound, newMatch, toLobby, ranking };
  if (typeof module !== 'undefined' && module.exports) module.exports = SP; else root.SP = SP;
})(this);
