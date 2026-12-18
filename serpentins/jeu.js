/* Serpentins ! — règles pures : le serpentin de chaque joueur (simulé sur SON téléphone), l'arbitre (bonus, fin de manche),
   la reconstruction des traces reçues, et la salle (joueurs, manches, points).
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

  /* ---------- Le moteur : chaque téléphone fait avancer SON serpentin (aucune attente réseau pour ses virages) ---------- */
  // positions de départ, identiques chez tout le monde (même graine)
  function starts(seed, n) {
    const r = rng(seed), out = [];
    const rand = (a, b) => a + (b - a) * r();
    for (let i = 0; i < n; i++) {
      let x, y, tries = 0;
      do { x = rand(0.17, 0.83) * W; y = rand(0.15, 0.85) * H; tries++; }
      while (tries < 200 && out.some(p => Math.hypot(p.x - x, p.y - y) < 130));
      out.push({ x, y, a: Math.atan2(H / 2 - y, W / 2 - x) + rand(-1.1, 1.1) });
    }
    return out;
  }
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const u = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
    return Math.hypot(px - ax - u * dx, py - ay - u * dy);
  }
  const F = { dead: 1, pen: 2, turbo: 4, fantome: 8, pagaille: 16, gros: 32 };

  // o : { seed, i, n, sp } ; la grille contient ma trace et celles des autres au fur et à mesure qu'elles arrivent
  function Racer(o) {
    const st = starts(o.seed, o.n)[o.i];
    this.r = rng(((o.seed ^ Math.imul(o.i + 1, 0x9E3779B1)) >>> 0) || 1);
    this.i = o.i; this.n = o.n; this.base = o.sp || 100; this.t = 0;
    this.grid = new Uint8Array(GW * GH); this.stamp = new Int32Array(GW * GH);
    this.x = st.x; this.y = st.y; this.a = st.a;
    this.alive = true; this.gap = 0; this.nextGap = Math.round(this.rand(1.2, 3) * HZ);
    this.fx = { turbo: 0, fantome: 0, pagaille: 0, gros: 0 }; // jusqu'à quelle heure (ms, horloge serveur)
    this.pen = false; this.w = WIDTH; this.buf = []; this.hist = []; this.clr = false;
    this.die = 0; this.by = null; this.tete = false; this.cl = []; this.d = 0;
    this.tr = []; this.last = []; // traces des autres, telles que reçues
  }
  const R = Racer.prototype;
  R.rand = function (a, b) { return a + (b - a) * this.r(); };
  R.on = function (k, now) { return this.fx[k] > now; };
  R.speed = function (now) { return this.base * (this.on('turbo', now) ? 1.55 : 1); };
  R.width = function (now) { return this.on('gros', now) ? WIDTH * 2.6 : WIDTH; };
  R.emit = function (w) { this.buf.push(Math.round(this.x * 2), Math.round(this.y * 2), w); };
  R.start = function () { this.pen = true; this.emit(0); };
  // un pas de 1/60 s ; env : { now, walls, bon: [{id,k,x,y}] } ; renvoie un bonus touché (à réclamer) ou null
  R.step = function (d, env) {
    if (!this.alive) return null;
    const now = env.now;
    this.t++; this.d = d;
    if (this.on('pagaille', now)) d = -d;
    const sp = this.speed(now), w = this.width(now), hw = w / 2;
    this.a += d * turnRate(sp) / HZ;
    const ox = this.x, oy = this.y;
    this.x += Math.cos(this.a) * sp / HZ; this.y += Math.sin(this.a) * sp / HZ;
    let warp = false;
    if (env.walls && (this.x < 0 || this.x >= W || this.y < 0 || this.y >= H)) {
      if (this.pen) { const nx = this.x, ny = this.y; this.x = ox; this.y = oy; this.emit(this.w); this.x = nx; this.y = ny; }
      this.x = (this.x + W) % W; this.y = (this.y + H) % H;
      if (this.pen) this.emit(0);
      warp = true;
    }
    // collisions
    let by = null;
    if (!env.walls && (this.x < hw || this.y < hw || this.x > W - hw || this.y > H - hw)) by = 'mur';
    else if (!this.on('fantome', now)) {
      const grace = Math.ceil((hw * 2 + 5) / (sp / HZ)) + 2;
      const ca = Math.cos(this.a), sa = Math.sin(this.a), ahead = hw + 1.3;
      for (const side of [0, -0.7, 0.7]) {
        const x = this.x + ca * ahead - sa * hw * side, y = this.y + sa * ahead + ca * hw * side;
        const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
        if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) continue;
        const c = cy * GW + cx, o = this.grid[c];
        if (!o) continue;
        if (o === this.i + 1 && this.t - this.stamp[c] < grace) continue;
        by = o === this.i + 1 ? 'soi' : o - 1; break;
      }
      // les têtes des autres et le petit bout de trace entre leur dernier point reçu et leur tête,
      // tels qu'ils sont affichés à l'écran (env.tips) : sinon deux têtes se traversaient
      if (by === null) for (const tp of env.tips || []) {
        if (tp.ghost) continue;
        // tête contre tête : contre sa tête affichée, ou là où elle est vraiment (le réseau la montre en retard)
        const hx = tp.rx == null ? tp.x : tp.rx, hy = tp.ry == null ? tp.y : tp.ry;
        if (Math.hypot(tp.x - this.x, tp.y - this.y) < hw + tp.hw + 1 || Math.hypot(hx - this.x, hy - this.y) < hw + tp.hw + 1) { by = tp.i; this.tete = true; break; }
        if (!tp.pen || tp.lx == null) continue;
        for (const side of [0, -0.7, 0.7]) {
          const x = this.x + ca * ahead - sa * hw * side, y = this.y + sa * ahead + ca * hw * side;
          if (segDist(x, y, tp.lx, tp.ly, tp.x, tp.y) < tp.hw + 0.3) { by = tp.i; break; }
        }
        if (by !== null) break;
      }
    }
    if (by !== null) {
      this.alive = false; this.die = now; this.by = by;
      if (this.pen) { this.emit(this.w); this.pen = false; }
      return null;
    }
    // trous dans la trace
    if (this.gap > 0) this.gap--;
    else if (--this.nextGap <= 0) {
      this.gap = Math.max(8, Math.round(34 / (sp / HZ)));
      this.nextGap = Math.round(this.rand(1.4, 3.6) * HZ);
    }
    const should = !this.gap && !this.on('fantome', now);
    if (!should && this.pen) { this.emit(this.w); this.pen = false; }
    if (should && !this.pen) { this.pen = true; this.w = w; this.emit(0); }
    if (should) {
      if (w !== this.w) { this.emit(this.w); this.w = w; }
      else if (this.t % EMIT === 0 && !warp) this.emit(this.w);
      this.mark(this.x, this.y, w / 2, this.i + 1, this.t);
    }
    // bonus touché ?
    for (const b of env.bon || []) {
      if (this.cl.includes(b.id) || Math.hypot(b.x - this.x, b.y - this.y) >= BR + hw + 2) continue;
      this.cl.push(b.id);
      const B = BONUS[b.k];
      if (B && B.who === 'self') this.fx[b.k] = now + B.s * 1000; // effet immédiat, sans attendre l'arbitre
      return b;
    }
    return null;
  };
  // éliminé de l'extérieur (tête contre tête vue par l'autre téléphone)
  R.kill = function (by, now, tete) {
    if (!this.alive) return;
    this.alive = false; this.die = now; this.by = by; this.tete = !!tete;
    if (this.pen) { this.emit(this.w); this.pen = false; }
  };
  R.mark = function (x, y, r, v, t) {
    const x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(GW - 1, Math.floor((x + r) / CELL));
    const y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(GH - 1, Math.floor((y + r) / CELL));
    const rr = (r + 0.6) * (r + 0.6);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const dx = (cx + 0.5) * CELL - x, dy = (cy + 0.5) * CELL - y;
      if (dx * dx + dy * dy <= rr) { const c = cy * GW + cx; this.grid[c] = v; this.stamp[c] = t; }
    }
  };
  // la trace d'un autre joueur j, à partir de l'indice « from » de ses points
  R.paint = function (j, from) {
    const arr = (this.tr[j] && this.tr[j].p[0]) || [];
    let l = from === 0 ? null : this.last[j];
    for (let k = from; k + 2 < arr.length; k += 3) {
      const x = arr[k] / 2, y = arr[k + 1] / 2, w = arr[k + 2];
      if (w && l) {
        const dist = Math.hypot(x - l[0], y - l[1]), steps = Math.max(1, Math.ceil(dist / 1.5));
        for (let s = 1; s <= steps; s++) this.mark(l[0] + (x - l[0]) * s / steps, l[1] + (y - l[1]) * s / steps, w / 2, j + 1, 0);
      }
      l = [x, y];
    }
    this.last[j] = l;
  };
  R.wipe = function (v) { for (let c = 0; c < this.grid.length; c++) if (this.grid[c] === v) this.grid[c] = 0; };
  // message reçu du joueur j ; renvoie true s'il faut demander sa copie complète
  R.ingest = function (j, msg) {
    if (j === this.i || !msg) return false;
    const T = this.tr[j] = this.tr[j] || new Trails();
    const res = T.feed(msg);
    if (res === 'all') { this.wipe(j + 1); this.paint(j, 0); }
    else if (res && res.length) this.paint(j, res[0][1]);
    return T.need;
  };
  R.snap = function (j, s) { const T = this.tr[j]; if (j !== this.i && T && T.snap(s)) { this.wipe(j + 1); this.paint(j, 0); } };
  // coup d'éponge : on efface tout ce qu'on connaît ; chacun repart avec une trace neuve
  R.sponge = function () {
    this.grid.fill(0); this.last = [];
    this.buf = []; this.hist = []; this.clr = true;
    if (this.pen) this.emit(0);
  };
  R.take = function () {
    const b = this.buf; this.buf = [];
    for (let j = 0; j < b.length; j++) this.hist.push(b[j]);
    const out = { clr: this.clr, p: [b] }; this.clr = false;
    return out;
  };
  R.head = function (now) {
    return [Math.round(this.x * 2), Math.round(this.y * 2), Math.round(this.a * 100),
      (this.alive ? 0 : F.dead) | (this.pen ? F.pen : 0) | (this.on('turbo', now) ? F.turbo : 0) | (this.on('fantome', now) ? F.fantome : 0) | (this.on('pagaille', now) ? F.pagaille : 0) | (this.on('gros', now) ? F.gros : 0),
      this.alive ? this.d * (this.on('pagaille', now) ? -1 : 1) : 0];
  };

  /* ---------- L'arbitre : bonus, effets sur les autres, fin de manche ---------- */
  function Ref(o) { // { seed, n, bonus, at }
    this.r = rng((o.seed ^ 0x5bd1e995) >>> 0 || 3); this.n = o.n; this.bonusOn = !!o.bonus; this.at = o.at;
    this.bon = []; this.bid = 0; this.nextAt = o.at + this.rand(3, 6) * 1000; this.ev = []; this.evn = 0; this.wl = 0; this.g = 0;
  }
  Ref.prototype.rand = function (a, b) { return a + (b - a) * this.r(); };
  // msgs[i] : dernier message du joueur i (ou null)
  Ref.prototype.update = function (now, msgs) {
    msgs.forEach((m, i) => {
      if (!m || !m.cl) return;
      m.cl.forEach(id => {
        const b = this.bon.find(x => x.id === id); if (!b) return;
        this.bon = this.bon.filter(x => x !== b);
        const B = BONUS[b.k];
        if (b.k === 'gomme') this.g++;
        if (b.k === 'murs') this.wl = now + B.s * 1000;
        this.ev.push({ n: ++this.evn, k: 'bonus', i, b: b.k, until: now + B.s * 1000 }); if (this.ev.length > 12) this.ev.shift();
      });
    });
    if (this.bonusOn && now >= this.nextAt) {
      this.nextAt = now + this.rand(3, 7) * 1000;
      if (this.bon.length < 3) {
        const x = Math.round(this.rand(70, W - 70)), y = Math.round(this.rand(70, H - 70));
        const near = msgs.some(m => m && m.h && m.h[0] && Math.hypot(m.h[0][0] / 2 - x, m.h[0][1] / 2 - y) < 110);
        if (!near) this.bon.push({ id: ++this.bid, k: BKEYS[Math.floor(this.r() * BKEYS.length)], x, y });
      }
    }
    return { b: this.bon.map(b => [b.id, b.k, b.x, b.y]), wl: this.wl, g: this.g, ev: this.ev };
  };

  // où en est la manche ? (vu par n'importe qui, d'après les messages des joueurs)
  // un téléphone muet depuis 5 s compte comme éliminé
  const STALE = 5000;
  function status(r, msgs, now) {
    const n = r.ids.length, die = [];
    for (let i = 0; i < n; i++) {
      const m = msgs[i];
      if (m && m.r === r.id) die[i] = m.dead ? m.dead : now - m.ts > STALE && now > r.at + 1000 ? m.ts : null;
      else die[i] = now > r.at + STALE ? r.at : null;
    }
    const pts = die.map(d => die.filter(x => x != null && (d == null || x < d)).length);
    const left = die.filter(d => d == null).length;
    const over = now > r.at && (n >= 2 ? left <= 1 : left === 0);
    const rank = die.map((d, i) => i).sort((a, b) => (die[b] == null ? Infinity : die[b]) - (die[a] == null ? Infinity : die[a]));
    return { die, pts, left, over, rank };
  }

  /* ---------- Chez ceux qui regardent : les traces reçues par morceaux ---------- */
  // Le message d'un joueur contient ses derniers morceaux de trace [numéro, éponge, [points]].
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

  const SP = { W, H, HZ, CELL, MINP, MAXP, WIDTH, COLS, SPEEDS, GOALS, BONUS, BKEYS, BR, F, rng, turnRate, starts, Racer, Ref, status, STALE, Trails,
    DEF, newRoom, player, nameOf, colOf, join, rename, setColor, removePlayer, setSettings, target, startRound, finishRound, cancelRound, newMatch, toLobby, ranking };
  if (typeof module !== 'undefined' && module.exports) module.exports = SP; else root.SP = SP;
})(this);
