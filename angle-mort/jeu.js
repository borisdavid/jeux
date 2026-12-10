/* Angle Mort — règles pures : les cartes, les armes, la simulation du match à mort (tournée par un seul appareil,
   « l'arbitre »), la vision (cône devant soi, les murs cachent), les robots, et la salle (joueurs, réglages, victoires).
   Utilisable dans le navigateur (window.AM) et sous Node (tests). */
(function (root) {
  const T = 50;                 // côté d'une case de carte, en unités
  const HZ = 60;                // pas de simulation par seconde
  const PR = 16;                // rayon d'un joueur
  const SPEED = 215;            // vitesse de marche (unités/s)
  const HP = 100;
  const RESPAWN = 3;            // secondes avant de revenir
  const SHIELD = 1.6;           // secondes d'invulnérabilité au retour (perdue dès qu'on tire)
  const PROX = 64;              // on voit tout autour de soi dans ce rayon (on « sent » qui est collé à soi)
  const MAXP = 8;               // joueurs + robots
  const COLS = [['#ff5d5d', 'tomate'], ['#4fc3ff', 'azur'], ['#ffd34d', 'moutarde'], ['#7ee06a', 'kiwi'], ['#c48bff', 'lilas'], ['#ff9a3c', 'orange'], ['#3de0c0', 'menthe'], ['#ff7ec8', 'rose']];

  // armes : dégâts, temps entre deux tirs (s), vitesse des balles (unités/s), portée (unités), dispersion (rad), plombs,
  // munitions (0 = illimité), explosion (rayon), vision : demi-angle du cône (rad) et portée
  const WEAPONS = [
    { k: 'pistolet', name: 'Pistolet', ico: '🔫', col: '#ffe08a', dmg: 22, cd: 0.34, spd: 1050, range: 620, spread: 0.05, n: 1, ammo: 0, va: 0.82, vr: 470 },
    { k: 'mitra', name: 'Mitraillette', ico: '⚡', col: '#ff9f43', dmg: 11, cd: 0.085, spd: 1100, range: 540, spread: 0.16, n: 1, ammo: 70, va: 0.82, vr: 470 },
    { k: 'pompe', name: 'Fusil à pompe', ico: '💥', col: '#ff5d73', dmg: 14, cd: 0.85, spd: 950, range: 290, spread: 0.42, n: 7, ammo: 8, va: 0.9, vr: 430 },
    { k: 'precision', name: 'Fusil de précision', ico: '🎯', col: '#57d1ff', dmg: 95, cd: 1.15, spd: 2400, range: 1300, spread: 0, n: 1, ammo: 6, va: 0.5, vr: 760 },
    { k: 'bazooka', name: 'Bazooka', ico: '🚀', col: '#b98cff', dmg: 105, cd: 1.1, spd: 560, range: 900, spread: 0.02, n: 1, ammo: 4, boom: 92, va: 0.82, vr: 470 }
  ];
  const SOIN = 9; // objet « trousse de soin »
  const ITEM = { soin: { name: 'Trousse de soin', ico: '➕', col: '#7ee06a', heal: 50, back: 20 } };
  const WEAPON_BACK = 14; // secondes avant qu'une arme ramassée réapparaisse

  /* ---------- Les cartes ----------
     Chaque carte fait 32 × 20 cases (1 600 × 1 000 unités). On dessine le quart en haut à gauche (16 × 10),
     il est reproduit en miroir dans les trois autres coins. « # » mur, « . » sol, « S » point d'apparition.
     Les objets sont placés à part (colonne, ligne, arme ou soin), sur la carte entière. */
  const MAPS = {
    entrepot: {
      name: 'L’Entrepôt', txt: 'des piles de caisses, idéal pour les embuscades',
      q: ['################',
          '#S..............',
          '#...............',
          '#..##....###....',
          '#..##......#....',
          '#...........##..',
          '#......#........',
          '#..###.#....S...',
          '#.........#.....',
          '#S........#.....'],
      items: [[15, 9, 4], [16, 10, 4], [8, 2, 2], [23, 17, 2], [23, 2, 1], [8, 17, 1], [2, 9, 3], [29, 10, 3], [15, 4, SOIN], [16, 15, SOIN]]
    },
    bureaux: {
      name: 'Les Bureaux', txt: 'des pièces, des portes, des couloirs',
      q: ['################',
          '#S.....#........',
          '#......#........',
          '#......#...S....',
          '###.####........',
          '#..........####.',
          '#......#...#....',
          '#..S...#...#....',
          '#......#........',
          '###.####........'],
      items: [[3, 2, 2], [28, 17, 2], [14, 7, 1], [17, 12, 1], [14, 12, 4], [17, 7, 4], [28, 2, 3], [3, 17, 3], [9, 9, SOIN], [22, 10, SOIN]]
    },
    piliers: {
      name: 'La Cour aux piliers', txt: 'grande cour dégagée, gare aux tireurs de loin',
      q: ['################',
          '#S..............',
          '#...............',
          '#..##...##...##.',
          '#..##...##...##.',
          '#...............',
          '#...........S...',
          '#..##...##......',
          '#..##...##......',
          '#...............'],
      items: [[15, 9, 3], [16, 10, 3], [6, 5, 1], [25, 14, 1], [25, 5, 2], [6, 14, 2], [11, 9, 4], [20, 10, 4], [1, 10, SOIN], [30, 9, SOIN]]
    },
    ruelles: {
      name: 'Les Ruelles', txt: 'un dédale de passages étroits',
      q: ['################',
          '#S..#...........',
          '#...#.######.##.',
          '#...#...........',
          '#.###.#.####.#..',
          '#.....#......#..',
          '#####.#.S..#.#..',
          '#.....#....#....',
          '#.S.###.####..#.',
          '#.............#.'],
      items: [[15, 1, 3], [16, 18, 3], [9, 5, 2], [22, 14, 2], [2, 9, 1], [29, 10, 1], [15, 7, 4], [16, 12, 4], [5, 1, SOIN], [26, 18, SOIN]]
    }
  };
  const MKEYS = Object.keys(MAPS);
  const built = {};
  function map(key) {
    if (built[key]) return built[key];
    const M = MAPS[key] || MAPS.entrepot, q = M.q, w = 32, h = 20, g = new Uint8Array(w * h), spawns = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const qx = x < 16 ? x : 31 - x, qy = y < 10 ? y : 19 - y, c = q[qy][qx];
      g[y * w + x] = c === '#' ? 1 : 0;
      if (c === 'S') spawns.push([(x + 0.5) * T, (y + 0.5) * T]);
    }
    const items = M.items.filter(([x, y]) => !g[y * w + x]).map(([x, y, t], i) => ({ i, x: (x + 0.5) * T, y: (y + 0.5) * T, t }));
    return (built[key] = { key: MAPS[key] ? key : 'entrepot', name: M.name, w, h, W: w * T, H: h * T, g, spawns, items });
  }
  const solid = (m, cx, cy) => cx < 0 || cy < 0 || cx >= m.w || cy >= m.h || m.g[cy * m.w + cx] === 1;
  const wallAt = (m, x, y) => solid(m, Math.floor(x / T), Math.floor(y / T));

  // un rayon depuis (x, y) dans la direction a : distance jusqu'au premier mur (au plus max)
  function cast(m, x, y, a, max) {
    let cx = Math.floor(x / T), cy = Math.floor(y / T);
    if (solid(m, cx, cy)) return 0;
    const dx = Math.cos(a), dy = Math.sin(a), sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tdx = dx ? Math.abs(T / dx) : Infinity, tdy = dy ? Math.abs(T / dy) : Infinity;
    let tx = dx ? (sx > 0 ? (cx + 1) * T - x : x - cx * T) / Math.abs(dx) : Infinity;
    let ty = dy ? (sy > 0 ? (cy + 1) * T - y : y - cy * T) / Math.abs(dy) : Infinity;
    for (;;) {
      let t;
      if (tx < ty) { t = tx; tx += tdx; cx += sx; } else { t = ty; ty += tdy; cy += sy; }
      if (t >= max) return max;
      if (solid(m, cx, cy)) return t;
    }
  }
  function los(m, x1, y1, x2, y2) { const d = Math.hypot(x2 - x1, y2 - y1); return d < 1 || cast(m, x1, y1, Math.atan2(y2 - y1, x2 - x1), d) >= d - 0.5; }
  const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  // le cône de vision d'un joueur qui tient l'arme w
  const cone = w => { const W = WEAPONS[w] || WEAPONS[0]; return { va: W.va, vr: W.vr }; };
  // (x2, y2) est-il visible depuis (x, y) en regardant vers a ? (cône, ou tout près, et pas de mur entre les deux)
  function sees(m, x, y, a, w, x2, y2) {
    const d = Math.hypot(x2 - x, y2 - y), c = cone(w);
    if (d > c.vr + PR) return false;
    if (d > PROX + PR && Math.abs(angDiff(a, Math.atan2(y2 - y, x2 - x))) > c.va + Math.atan2(PR, d)) return false;
    return los(m, x, y, x2, y2);
  }
  // le contour de ce qu'on voit : un éventail de rayons dans le cône, et un petit cercle tout autour
  function visPoly(m, x, y, a, w, step) {
    const c = cone(w), out = [], st = step || 0.022;
    const n = Math.max(8, Math.ceil(c.va * 2 / st));
    for (let k = 0; k <= n; k++) { const b = a - c.va + c.va * 2 * k / n, d = cast(m, x, y, b, c.vr); out.push(x + Math.cos(b) * d, y + Math.sin(b) * d); }
    const back = Math.PI * 2 - c.va * 2, nb = Math.max(6, Math.ceil(back / 0.2));
    for (let k = 1; k < nb; k++) { const b = a + c.va + back * k / nb, d = cast(m, x, y, b, PROX); out.push(x + Math.cos(b) * d, y + Math.sin(b) * d); }
    return out;
  }
  // déplacer un disque de rayon r en glissant le long des murs
  function slide(m, x, y, dx, dy, r) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (r * 0.5)));
    for (let i = 0; i < n; i++) { x += dx / n; y += dy / n; [x, y] = push(m, x, y, r); [x, y] = push(m, x, y, r); }
    return [x, y];
  }
  function push(m, x, y, r) {
    const c0 = Math.floor((x - r) / T), c1 = Math.floor((x + r) / T), r0 = Math.floor((y - r) / T), r1 = Math.floor((y + r) / T);
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      if (!solid(m, cx, cy)) continue;
      const qx = Math.max(cx * T, Math.min(x, cx * T + T)), qy = Math.max(cy * T, Math.min(y, cy * T + T));
      const ex = x - qx, ey = y - qy, d2 = ex * ex + ey * ey;
      if (d2 >= r * r) continue;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); x += ex / d * (r - d); y += ey / d * (r - d); }
      else { // le centre est dans le mur : on sort par le côté le plus proche
        const l = x - cx * T, rr = cx * T + T - x, u = y - cy * T, dd = cy * T + T - y, mn = Math.min(l, rr, u, dd);
        if (mn === l) x = cx * T - r; else if (mn === rr) x = cx * T + T + r; else if (mn === u) y = cy * T - r; else y = cy * T + T + r;
      }
    }
    return [x, y];
  }

  function rng(seed) {
    let a = seed >>> 0 || 1;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // chemins pour les robots : distance (en cases) jusqu'à une case cible, recalculée à la demande
  function field(m, goal) {
    m.fields = m.fields || {};
    if (m.fields[goal]) return m.fields[goal];
    const d = new Int16Array(m.w * m.h).fill(-1), q = [goal]; d[goal] = 0;
    for (let k = 0; k < q.length; k++) {
      const c = q[k], cx = c % m.w, cy = (c - cx) / m.w;
      for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
        if (solid(m, nx, ny)) continue; const n = ny * m.w + nx; if (d[n] >= 0) continue; d[n] = d[c] + 1; q.push(n);
      }
    }
    return (m.fields[goal] = d);
  }
  const cellOf = (m, x, y) => Math.floor(y / T) * m.w + Math.floor(x / T);

  /* ---------- La simulation (chez l'arbitre seulement) ---------- */
  // o : { seed, map, ids: [identifiants], bots: { id: niveau }, dur: secondes, frags: objectif }
  function Sim(o) {
    this.m = map(o.map); this.r = rng(o.seed || 1);
    this.t = 0; this.over = false; this.ev = []; this.evn = 0; this.started = false;
    this.dur = Math.round((o.dur || 300) * HZ); this.goal = o.frags || 0;
    this.pl = []; this.bu = []; this.bid = 0;
    this.items = this.m.items.map(it => ({ i: it.i, x: it.x, y: it.y, t: it.t, back: 0 }));
    // départ : chacun sur un point d'apparition différent, tiré au sort
    const sp = this.order = this.m.spawns.slice(); for (let i = sp.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [sp[i], sp[j]] = [sp[j], sp[i]]; }
    (o.ids || []).forEach(id => this.add(id, (o.bots || {})[id]));
  }
  const S = Sim.prototype;
  S.rand = function (a, b) { return a + (b - a) * this.r(); };
  S.event = function (e) { e.n = ++this.evn; this.ev.push(e); if (this.ev.length > 16) this.ev.shift(); };
  S.add = function (id, bot) {
    if (this.pl.some(p => p.id === id)) { const p = this.pl.find(p => p.id === id); if (p.gone) { p.gone = false; if (this.started) this.spawn(p); } return p; }
    const p = { id, i: this.pl.length, bot: !!bot, x: 0, y: 0, a: 0, hp: HP, w: 0, ammo: 0, cd: 0, dead: true, resp: 0, shield: 0, frags: 0, deaths: 0, hs: 0, ha: 0, fire: -99, gone: false, ai: { tgt: -1, seen: -999, react: 0, sd: 1, flip: 0, err: 0, goal: -1, goalT: 0, look: null, lookT: 0, lastHs: 0, stuck: 0, lx: 0, ly: 0 } };
    this.pl.push(p);
    if (this.started) this.spawn(p);
    else { const s = this.order[p.i % this.order.length]; p.x = s[0]; p.y = s[1]; p.a = Math.atan2(this.m.H / 2 - p.y, this.m.W / 2 - p.x); p.dead = false; }
    return p;
  };
  S.remove = function (id) { const p = this.pl.find(p => p.id === id); if (p) { p.gone = true; p.dead = true; } };
  S.start = function () {
    this.started = true;
    this.pl.forEach(p => { if (!p.gone) this.spawn(p, this.order[p.i % this.order.length]); });
  };
  // on réapparaît le plus loin possible des autres
  S.spawn = function (p, at) {
    if (!at) {
      let best = null, bd = -1;
      this.m.spawns.forEach(s => {
        let d = 1e9; this.pl.forEach(q => { if (q !== p && !q.dead && !q.gone) d = Math.min(d, Math.hypot(q.x - s[0], q.y - s[1])); });
        d += this.r() * 120; if (d > bd) { bd = d; best = s; }
      });
      at = best;
    }
    p.x = at[0]; p.y = at[1]; p.a = Math.atan2(this.m.H / 2 - p.y, this.m.W / 2 - p.x);
    p.hp = HP; p.w = 0; p.ammo = 0; p.cd = 0; p.dead = false; p.resp = 0; p.shield = Math.round(SHIELD * HZ);
    p.ai.tgt = -1; p.ai.goal = -1;
  };
  // inputs : { id: { mx, my (−1…1), a (rad), f (tire) } }
  S.step = function (inputs) {
    if (this.over) return;
    this.t++;
    const m = this.m;
    this.pl.forEach(p => {
      if (p.gone) return;
      if (p.dead) { if (--p.resp <= 0) { this.spawn(p); this.event({ k: 'back', i: p.i }); } return; }
      const inp = p.bot ? this.think(p) : (inputs && inputs[p.id]) || {};
      let mx = +inp.mx || 0, my = +inp.my || 0; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      if (mx || my) [p.x, p.y] = slide(m, p.x, p.y, mx * SPEED / HZ, my * SPEED / HZ, PR);
      if (inp.a != null && isFinite(inp.a)) p.a = +inp.a;
      if (p.shield > 0) p.shield--;
      if (p.cd > 0) p.cd--;
      if (inp.f && p.cd <= 0) this.shoot(p);
    });
    this.bullets();
    this.pickups();
    if (this.t >= this.dur) this.finish();
  };
  S.shoot = function (p) {
    const W = WEAPONS[p.w];
    p.cd = Math.round(W.cd * HZ); p.shield = 0; p.fire = this.t;
    for (let k = 0; k < W.n; k++) {
      const a = p.a + (W.n > 1 ? W.spread * (k / (W.n - 1) - 0.5) + this.rand(-0.03, 0.03) : this.rand(-W.spread, W.spread) / 2);
      const mx = p.x + Math.cos(p.a) * (PR + 2), my = p.y + Math.sin(p.a) * (PR + 2);
      // si le canon est dans le mur, la balle part du centre (elle touchera le mur tout de suite)
      const ok = los(this.m, p.x, p.y, mx, my);
      this.bu.push({ id: ++this.bid, o: p.i, w: p.w, x: ok ? mx : p.x, y: ok ? my : p.y, a, v: W.spd / HZ, life: Math.ceil(W.range / (W.spd / HZ)), dmg: W.dmg });
    }
    if (W.ammo && --p.ammo <= 0) { p.w = 0; p.ammo = 0; this.event({ k: 'empty', i: p.i }); }
  };
  S.bullets = function () {
    const m = this.m, keep = [];
    for (const b of this.bu) {
      let hit = false;
      const n = Math.ceil(b.v / 9), dx = Math.cos(b.a) * b.v / n, dy = Math.sin(b.a) * b.v / n;
      for (let k = 0; k < n && !hit; k++) {
        b.x += dx; b.y += dy;
        if (wallAt(m, b.x, b.y)) { hit = true; if (WEAPONS[b.w].boom) this.boom(b, b.x - dx, b.y - dy); break; }
        for (const q of this.pl) {
          if (q.dead || q.gone || q.i === b.o) continue;
          if ((q.x - b.x) ** 2 + (q.y - b.y) ** 2 <= (PR + 2) ** 2) {
            hit = true;
            if (WEAPONS[b.w].boom) this.boom(b, b.x, b.y);
            else this.hurt(q, b.dmg, this.pl[b.o], b.w, b.x - Math.cos(b.a) * 40, b.y - Math.sin(b.a) * 40);
            break;
          }
        }
      }
      if (!hit && --b.life > 0) keep.push(b);
      else if (!hit && WEAPONS[b.w].boom) this.boom(b, b.x, b.y);
    }
    this.bu = keep;
  };
  // explosion du bazooka : dégâts dégressifs, pas à travers les murs, moitié pour le tireur lui-même
  S.boom = function (b, x, y) {
    const W = WEAPONS[b.w], R = W.boom, by = this.pl[b.o];
    this.event({ k: 'boom', x: Math.round(x), y: Math.round(y) });
    this.pl.forEach(q => {
      if (q.dead || q.gone) return;
      const d = Math.hypot(q.x - x, q.y - y);
      if (d > R + PR || !los(this.m, x, y, q.x, q.y)) return;
      let dmg = W.dmg * (1 - 0.6 * Math.max(0, d - PR) / R);
      if (q === by) dmg *= 0.5;
      this.hurt(q, Math.round(dmg), by, b.w, x, y);
    });
  };
  S.hurt = function (q, dmg, by, w, fx, fy) {
    if (q.dead || q.shield > 0 || dmg <= 0) return;
    q.hp -= dmg; q.hs++; q.ha = Math.atan2(fy - q.y, fx - q.x);
    if (by && by !== q) by.hit = this.t; // le tireur voit qu'il a touché
    if (q.hp > 0) return;
    q.hp = 0; q.dead = true; q.resp = Math.round(RESPAWN * HZ); q.deaths++;
    if (by && by !== q) by.frags++; else q.frags--;
    this.event({ k: 'kill', a: by ? by.i : -1, v: q.i, w });
    if (this.goal && by && by !== q && by.frags >= this.goal) this.finish();
  };
  S.pickups = function () {
    for (const it of this.items) {
      if (it.back > this.t) continue;
      const p = this.pl.find(p => !p.dead && !p.gone && (p.x - it.x) ** 2 + (p.y - it.y) ** 2 < (PR + 16) ** 2 && (it.t !== SOIN || p.hp < HP));
      if (!p) continue;
      if (it.t === SOIN) { p.hp = Math.min(HP, p.hp + ITEM.soin.heal); it.back = this.t + ITEM.soin.back * HZ; }
      else { p.w = it.t; p.ammo = WEAPONS[it.t].ammo; p.cd = Math.min(p.cd, 6); it.back = this.t + WEAPON_BACK * HZ; }
      this.event({ k: 'pick', i: p.i, t: it.t });
    }
  };
  S.finish = function () {
    if (this.over) return;
    this.over = true; this.bu = [];
    const r = this.rank();
    this.event({ k: 'end', i: r.length ? r[0] : -1 });
  };
  // classement : frags, puis le moins de morts
  S.rank = function () {
    return this.pl.filter(p => !p.gone || p.frags || p.deaths).sort((a, b) => b.frags - a.frags || a.deaths - b.deaths || a.i - b.i).map(p => p.i);
  };

  /* ---------- Les robots ---------- */
  S.think = function (p) {
    const m = this.m, ai = p.ai, W = WEAPONS[p.w];
    // perception, 10 fois par seconde
    if ((this.t + p.i) % 6 === 0) {
      let best = null, bd = 1e9;
      this.pl.forEach(q => {
        if (q === p || q.dead || q.gone) return;
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bd && sees(m, p.x, p.y, p.a, p.w, q.x, q.y)) { bd = d; best = q; }
      });
      if (best) {
        if (ai.tgt !== best.i) { ai.tgt = best.i; ai.react = this.t + Math.round(this.rand(0.28, 0.55) * HZ); }
        ai.seen = this.t; ai.lx = best.x; ai.ly = best.y;
      } else if (this.t - ai.seen > 1.2 * HZ) ai.tgt = -1;
      if (p.hs !== ai.lastHs) { ai.lastHs = p.hs; if (ai.tgt < 0) { ai.look = p.ha; ai.lookT = this.t + HZ; } }
      if (this.t % 24 === p.i % 24) ai.err = this.rand(-0.11, 0.11);
    }
    const tq = ai.tgt >= 0 ? this.pl[ai.tgt] : null;
    let mx = 0, my = 0, aim = p.a, fire = false;
    const toward = (gx, gy) => { // direction vers une case via le champ de distance
      const goal = cellOf(m, gx, gy), d = field(m, goal), c = cellOf(m, p.x, p.y);
      let tx = gx, ty = gy;
      if (c !== goal && d[c] > 0) {
        const cx = c % m.w, cy = (c - cx) / m.w; let bn = -1, bv = d[c];
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) { if (solid(m, nx, ny)) continue; const v = d[ny * m.w + nx]; if (v >= 0 && v < bv) { bv = v; bn = ny * m.w + nx; } }
        if (bn >= 0) { tx = (bn % m.w + 0.5) * T; ty = (Math.floor(bn / m.w) + 0.5) * T; }
      }
      const l = Math.hypot(tx - p.x, ty - p.y) || 1; return [(tx - p.x) / l, (ty - p.y) / l];
    };
    if (tq && !tq.dead && !tq.gone && this.t - ai.seen < 1.2 * HZ) {
      const visible = this.t - ai.seen < 8, d = Math.hypot(ai.lx - p.x, ai.ly - p.y);
      const want = Math.atan2(ai.ly - p.y, ai.lx - p.x) + (visible ? ai.err : 0);
      const da = angDiff(p.a, want), turn = 7 / HZ;
      aim = p.a + Math.max(-turn, Math.min(turn, da));
      fire = visible && this.t >= ai.react && Math.abs(da) < 0.22 && d < W.range * 0.95;
      const ideal = Math.min(W.range * 0.55, 330);
      if (!visible || d > ideal) [mx, my] = toward(ai.lx, ai.ly);
      else {
        if (this.t >= ai.flip) { ai.sd = this.r() < 0.5 ? -1 : 1; ai.flip = this.t + Math.round(this.rand(0.6, 1.6) * HZ); }
        const ux = (ai.lx - p.x) / (d || 1), uy = (ai.ly - p.y) / (d || 1);
        const back = d < ideal * 0.45 ? -0.7 : 0.15;
        mx = -uy * ai.sd + ux * back; my = ux * ai.sd + uy * back;
      }
    } else {
      // pas d'ennemi en vue : on va chercher un objet utile, ou on explore
      if (ai.goal < 0 || this.t > ai.goalT || cellOf(m, p.x, p.y) === ai.goal) {
        const avail = this.items.filter(it => it.back <= this.t && (it.t === SOIN ? p.hp < 70 : p.w === 0 || it.t === p.w && p.ammo < WEAPONS[p.w].ammo / 2));
        let gx, gy;
        if (avail.length && this.r() < 0.75) {
          const it = avail.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; gx = it.x; gy = it.y;
        } else if (this.t - ai.seen < 6 * HZ && this.r() < 0.6) { gx = ai.lx; gy = ai.ly; }
        else {
          let c; do { c = Math.floor(this.r() * m.w * m.h); } while (m.g[c]);
          gx = (c % m.w + 0.5) * T; gy = (Math.floor(c / m.w) + 0.5) * T;
        }
        ai.goal = cellOf(m, gx, gy); ai.gx = gx; ai.gy = gy; ai.goalT = this.t + 9 * HZ;
      }
      [mx, my] = toward(ai.gx, ai.gy);
      let want = Math.atan2(my, mx);
      if (ai.look != null && this.t < ai.lookT) want = ai.look;
      aim = p.a + Math.max(-5 / HZ, Math.min(5 / HZ, angDiff(p.a, want)));
    }
    // coincé contre un mur : on change de côté
    const ox = p.x, oy = p.y;
    if (ai.px != null && Math.hypot(ox - ai.px, oy - ai.py) < 0.3 && (mx || my)) { if (++ai.stuck > 20) { ai.sd = -ai.sd; ai.goal = -1; ai.stuck = 0; } } else ai.stuck = 0;
    ai.px = ox; ai.py = oy;
    return { mx: mx * 0.92, my: my * 0.92, a: aim, f: fire };
  };

  /* ---------- Ce que l'arbitre publie ---------- */
  // joueurs : [x*2, y*2, angle*100, pv, arme, munitions, état, retour (dixièmes de s), touches reçues, direction du dernier coup*100, frags, morts]
  const F = { dead: 1, shield: 2, fire: 4, gone: 8, bot: 16, hit: 32 };
  S.heads = function () {
    return this.pl.map(p => [Math.round(p.x * 2), Math.round(p.y * 2), Math.round(p.a * 100), Math.max(0, p.hp), p.w, p.ammo,
      (p.dead ? F.dead : 0) | (p.shield > 0 ? F.shield : 0) | (this.t - p.fire < 5 ? F.fire : 0) | (p.gone ? F.gone : 0) | (p.bot ? F.bot : 0) | (this.t - (p.hit || -99) < 9 ? F.hit : 0),
      p.dead ? Math.ceil(p.resp / HZ * 10) : 0, p.hs, Math.round(p.ha * 100), p.frags, p.deaths]);
  };
  // balles : [x*2, y*2, angle*100, arme, pas restants]
  S.shots = function () { return this.bu.map(b => [Math.round(b.x * 2), Math.round(b.y * 2), Math.round(b.a * 100), b.w, b.life]); };
  S.itemState = function () { return this.items.map(it => it.back <= this.t ? 1 : 0).join(''); };

  /* ---------- La salle ---------- */
  const TIMES = { 3: '3 min', 5: '5 min', 8: '8 min' };
  const FRAGS = { 10: '10', 20: '20', 0: 'sans limite' };
  const BOTNAMES = ['Boulon', 'Pixel', 'Écrou', 'Ressort', 'Clapet', 'Piston', 'Rivet', 'Turbine'];
  const DEF = { map: 'hasard', time: 5, frags: 20, bots: 0 };
  function clean(name) { return String(name || '').trim().replace(/\s+/g, ' ').slice(0, 16) || 'Joueur'; }
  function err(msg) { const e = new Error(msg); e.user = true; return e; }
  function newRoom(code, hostId, name, now) {
    return { v: 1, ts: now, code, hostId, players: [{ id: hostId, name: clean(name), col: 0, wins: 0 }], settings: { ...DEF }, rounds: 0, round: null, lastMap: null };
  }
  const player = (s, id) => s.players.find(p => p.id === id);
  const bot = (s, id) => s.round && (s.round.bots || []).find(b => b.id === id);
  const nameOf = (s, id) => { const p = player(s, id) || bot(s, id); return p ? p.name : '?'; };
  const colOf = (s, id) => { const p = player(s, id) || bot(s, id); return COLS[p ? p.col : 7][0]; };
  function join(s, id, name) {
    if (player(s, id)) { player(s, id).name = clean(name); return; }
    if (s.players.length >= MAXP) throw err('La salle est pleine (' + MAXP + ' joueurs).');
    let n = clean(name), k = 2; while (s.players.some(p => p.name.toLowerCase() === n.toLowerCase())) n = clean(name).slice(0, 13) + ' ' + k++;
    const used = s.players.map(p => p.col);
    s.players.push({ id, name: n, col: COLS.findIndex((c, i) => !used.includes(i)), wins: 0 });
  }
  function rename(s, id, name) { const p = player(s, id); if (p) p.name = clean(name); }
  function setColor(s, id, col) {
    const p = player(s, id); col = +col; if (!p || !(col >= 0 && col < COLS.length)) return;
    const other = s.players.find(q => q.col === col && q !== p);
    if (other) other.col = p.col;
    p.col = col;
  }
  function removePlayer(s, id) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
  }
  function setSettings(s, o) {
    s.settings = { ...DEF, ...s.settings };
    if (o.map != null && (o.map === 'hasard' || MAPS[o.map])) s.settings.map = o.map;
    if (o.time != null && TIMES[o.time]) s.settings.time = +o.time;
    if (o.frags != null && FRAGS[o.frags]) s.settings.frags = +o.frags;
    if (o.bots != null) s.settings.bots = Math.max(0, Math.min(MAXP - 1, +o.bots | 0));
  }
  // les robots ajoutés pour la partie (jamais plus de 8 en tout)
  function makeBots(n, usedCols) {
    const out = [], free = COLS.map((c, i) => i).filter(i => !usedCols.includes(i));
    for (let k = 0; k < n; k++) out.push({ id: 'bot' + (k + 1), name: 'Robot ' + BOTNAMES[k % BOTNAMES.length], col: free.length ? free[k % free.length] : 7 });
    return out;
  }
  function pickMap(want, last, r) {
    if (MAPS[want]) return want;
    const opts = MKEYS.filter(k => k !== last);
    return opts[Math.floor((r == null ? Math.random() : r) * opts.length)];
  }
  // auth : l'appareil qui fait tourner le match (la TV si elle est là, sinon l'hôte)
  function startRound(s, now, auth) {
    if (s.round && !s.round.over) throw err('Une partie est déjà en cours.');
    if (!s.players.length) throw err('Il faut au moins un joueur.');
    const st = { ...DEF, ...s.settings }, n = (s.rounds || 0) + 1;
    const nb = Math.max(0, Math.min(MAXP - s.players.length, st.bots | 0));
    if (s.players.length + nb < 2) throw err('Ajoute au moins un robot pour jouer seul·e.');
    const mp = pickMap(st.map, s.lastMap);
    s.rounds = n; s.lastMap = mp;
    s.round = { n, id: n + '-' + Math.floor(Math.random() * 1e6).toString(36), seed: (Math.floor(Math.random() * 2147483647) ^ (now & 0xffff)) >>> 0 || 7,
      at: now + 4000, auth, map: mp, time: st.time, frags: st.frags, ids: s.players.map(p => p.id), bots: makeBots(nb, s.players.map(p => p.col)), over: false };
  }
  // résultat publié par l'arbitre : { id, ids: [identifiants dans l'ordre de la simulation], rank: [indices], frags: [], deaths: [] }
  function finishRound(s, res, now) {
    const r = s.round;
    if (!r || r.over || r.id !== res.id) return false;
    r.over = true; r.end = now;
    const ids = res.ids || r.ids;
    r.rank = (res.rank || []).map(i => ids[i]).filter(Boolean);
    r.frags = {}; r.deaths = {};
    ids.forEach((id, i) => { r.frags[id] = (res.frags || [])[i] || 0; r.deaths[id] = (res.deaths || [])[i] || 0; });
    const w = player(s, r.rank[0]);
    if (w && r.rank.length > 1 && r.frags[r.rank[0]] > (r.frags[r.rank[1]] || 0)) w.wins = (w.wins || 0) + 1;
    return true;
  }
  function cancelRound(s, now, id) {
    const r = s.round; if (!r || r.over || (id && r.id !== id)) return false;
    r.over = true; r.cancelled = true; r.end = now; r.rank = []; r.frags = {}; r.deaths = {};
    return true;
  }
  function toLobby(s) { s.round = null; }

  const AM = { T, HZ, PR, SPEED, HP, RESPAWN, SHIELD, PROX, MAXP, COLS, WEAPONS, SOIN, ITEM, WEAPON_BACK, MAPS, MKEYS, TIMES, FRAGS, DEF, F,
    map, solid, wallAt, cast, los, sees, visPoly, slide, angDiff, cone, rng, Sim,
    newRoom, player, bot, nameOf, colOf, join, rename, setColor, removePlayer, setSettings, makeBots, pickMap, startRound, finishRound, cancelRound, toLobby };
  if (typeof module !== 'undefined' && module.exports) module.exports = AM; else root.AM = AM;
})(this);
