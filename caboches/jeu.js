/* Caboches ! — règles pures : le terrain vu de côté (deux buts avec leur toit), la simulation d'un match
   en 1 contre 1 (tournée par un seul appareil, « l'arbitre »), le robot, et la salle (joueurs, file d'attente
   « le gagnant reste », réglages, victoires). Utilisable dans le navigateur (window.CB) et sous Node (tests). */
(function (root) {
  const HZ = 60, DT = 1 / HZ;
  const MAXP = 8;                       // joueurs dans la salle (robot compris) ; 2 sur le terrain
  // le terrain (unités : à peu près des mètres ; y vers le haut, le sol à y = 0)
  const W = 16, CEIL = 9;               // largeur, plafond
  const GD = 1.3, GH = 3, BT = 0.2;     // profondeur du but, hauteur de la cage, épaisseur du toit
  const R = 0.8, HY = 1.15;             // rayon de la tête, hauteur du centre de la tête au sol
  const FR = 0.26;                      // rayon de la chaussure
  const RB = 0.38;                      // rayon du ballon
  const SPEED = 6.2, JUMP = 12, G = 30, GB = 19; // course, saut, pesanteur (joueurs, ballon)
  const KT = 16, KHIT = 10;             // durée d'une frappe (pas) ; la jambe monte pendant les KHIT premiers
  const KS = 16, SUPER = 25;            // vitesse d'une frappe, d'une super frappe
  const MAXV = 26;                      // vitesse du ballon au plus
  const STUN = Math.round(1.2 * HZ);    // sonné par une super frappe
  const PAUSE = Math.round(2.2 * HZ);   // après un but
  const GOLD = 60;                      // but en or : 60 s au plus, sinon match nul
  const SPAWN = 3.6;                    // distance au bord du point de départ
  const COLS = [['#ff5d5d', 'tomate'], ['#3fa7ff', 'bleuet'], ['#ffc83d', 'moutarde'], ['#4fd18b', 'gazon'], ['#a77bff', 'violette'], ['#ff8f3a', 'abricot'], ['#2fd3d6', 'lagon'], ['#ff7ac8', 'fraise']];
  const LEVELS = [null, { name: 'facile', react: 14, spd: 0.68, err: 1.3, jump: 0.35, kick: 0.25 }, { name: 'moyen', react: 7, spd: 0.86, err: 0.6, jump: 0.7, kick: 0.55 }, { name: 'costaud', react: 3, spd: 1, err: 0.15, jump: 0.95, kick: 0.9 }];

  function rng(seed) {
    let a = seed >>> 0 || 1;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------- Un joueur : course, saut, limites (le même code sert à l'anticipation sur le téléphone) ---------- */
  // le pied : pivot devant le bas de la tête, la jambe balaye de l'arrière vers l'avant puis revient
  function footPos(p) {
    let th = 0.3;
    if (p.kick > 0) { const s = 1 - p.kick / KT, k = KHIT / KT; th = s < k ? -0.4 + 2.3 * (s / k) : 1.9 - 1.6 * ((s - k) / (1 - k)); }
    const px = p.x + p.face * 0.35, py = p.y - 0.5;
    return [px + p.face * 0.5 * Math.sin(th), py - 0.5 * Math.cos(th)];
  }
  // les limites : bords, plafond, et la barre (toit) des buts qu'on ne traverse pas
  function bound(p) {
    if (p.y <= HY) { p.y = HY; if (p.vy < 0) p.vy = 0; p.ground = true; }
    p.x = clamp(p.x, 0.75, W - 0.75);
    const col = GD + R * 0.7;
    const inL = p.x < col, inR = p.x > W - col;
    if (inL || inR) {
      if (p.y - R * 0.3 > GH + BT) p.x = inL ? col : W - col;      // au-dessus du toit : on ne passe pas par-dessus
      else if (p.y + R > GH) { p.y = GH - R; if (p.vy > 0) p.vy = 0; } // dessous : on se cogne au toit
    }
    if (p.y > CEIL - R) { p.y = CEIL - R; if (p.vy > 0) p.vy = 0; }
  }
  // un pas de déplacement : m (-1, 0, 1), jump (vrai : sauter si on peut)
  function movePlayer(p, m, jump, spd) {
    if (p.stun > 0) m = 0, jump = false;
    p.vx = m * SPEED * (spd || 1);
    if (jump && p.ground) { p.vy = JUMP; p.ground = false; }
    p.vy -= G * DT;
    p.x += p.vx * DT; p.y += p.vy * DT;
    p.ground = false;
    bound(p);
  }

  /* ---------- La simulation (chez l'arbitre seulement) ---------- */
  // o : { seed, ids: [gauche, droite], bots: { id: niveau 1-3 }, dur (secondes) }
  function Sim(o) {
    const ids = (o.ids || []).slice(0, 2);
    this.r = rng(o.seed || 1);
    this.t = 0; this.tp = 0; this.over = false; this.ev = []; this.evn = 0;
    this.dur = Math.round((o.dur || 90) * HZ); this.gold = false; this.ph = 'go'; this.pause = 0; this.sc = [0, 0];
    this.winner = -1; this.lastScorer = -1;
    this.pl = ids.map((id, i) => ({ id, i, side: i, face: i ? -1 : 1, bot: (o.bots || {})[id] | 0, x: 0, y: HY, vx: 0, vy: 0, ground: true,
      kick: 0, kHit: false, lastK: 0, lastJ: 0, gauge: 0, stun: 0, touchT: -99, goals: 0, ai: { tx: 0, at: -1, j: false, k: false } }));
    this.ball = { x: W / 2, y: 4.6, vx: 0, vy: 0, sb: 0, last: -1 };
    this.kickoff(1);
  }
  const S = Sim.prototype;
  S.event = function (e) { e.n = ++this.evn; this.ev.push(e); if (this.ev.length > 24) this.ev.shift(); };
  S.start = function () { this.started = true; };
  // remise en jeu : chacun chez soi, le ballon tombe du milieu (légèrement vers celui qui vient d'encaisser)
  S.kickoff = function (toward) {
    this.pl.forEach(p => { p.x = p.side ? W - SPAWN : SPAWN; p.y = HY; p.vx = p.vy = 0; p.ground = true; p.kick = 0; p.stun = 0; });
    const b = this.ball; b.x = W / 2; b.y = 4.6; b.vy = 0; b.vx = (toward || 0) * (0.6 + this.r() * 0.6); b.sb = 0; b.last = -1;
  };
  S.remove = function (id) {
    const p = this.pl.find(q => q.id === id); if (!p || p.gone) return;
    p.gone = true;
    if (!this.over) { this.winner = 1 - p.i; this.finish('forfait'); }
  };
  // inputs : { id: { m (-1, 0, 1), j (nombre d'appuis sur « saut »), k (nombre d'appuis sur « tir ») } }
  S.step = function (inputs) {
    if (this.over) return;
    this.t++;
    const play = this.ph === 'go';
    this.pl.forEach(p => {
      const inp = p.bot ? this.think(p) : (inputs && inputs[p.id]) || {};
      let jump = false, kick = false;
      if (p.bot) { jump = !!inp.j; kick = !!inp.k; }
      else {
        const j = +inp.j || 0, k = +inp.k || 0;
        if (j > p.lastJ) jump = true; if (j !== p.lastJ) p.lastJ = j; // (le téléphone a pu être rechargé)
        if (k > p.lastK) kick = true; if (k !== p.lastK) p.lastK = k;
      }
      if (!play) { jump = kick = false; }
      if (p.stun > 0) p.stun--;
      if (kick && p.kick === 0 && p.stun === 0) { p.kick = KT; p.kHit = false; this.event({ k: 'swing', i: p.i }); }
      else if (p.kick > 0) p.kick--;
      movePlayer(p, play ? clamp(Math.round(+inp.m || 0), -1, 1) : 0, jump, p.bot ? LEVELS[p.bot].spd : 1);
      if (play && p.gauge < 100) p.gauge = Math.min(100, p.gauge + 1.6 * DT);
    });
    this.players();
    this.moveBall();
    if (play) {
      this.tp++;
      if (this.tp >= this.dur && !this.gold) {
        if (this.sc[0] !== this.sc[1]) { this.winner = this.sc[0] > this.sc[1] ? 0 : 1; this.finish('temps'); }
        else { this.gold = true; this.event({ k: 'gold' }); }
      } else if (this.gold && this.tp >= this.dur + GOLD * HZ) { this.winner = -1; this.finish('temps'); }
    } else if (this.ph === 'goal' && --this.pause <= 0) {
      if (this.gold) { this.winner = this.lastScorer; this.finish('or'); }
      else { this.ph = 'go'; this.kickoff(this.lastScorer === 0 ? 1 : -1); this.event({ k: 'ko' }); }
    }
  };
  // les deux joueurs se poussent (on peut même atterrir sur la tête de l'autre)
  S.players = function () {
    const [a, b] = this.pl; if (!a || !b) return;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= 2 * R || d < 1e-6) return;
    const nx = dx / d, ny = dy / d, push = (2 * R - d) / 2;
    a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
    const top = ny > 0.5 ? b : ny < -0.5 ? a : null;
    if (top && top.vy <= 0) { top.vy = 0; top.ground = true; }
    bound(a); bound(b);
  };
  // le ballon : pesanteur, rebonds (sol, murs, plafond, toits des buts), têtes, pieds, frappes, buts
  S.moveBall = function () {
    const b = this.ball;
    const n = 3; // sous-pas pour ne pas traverser une tête à pleine vitesse
    for (let s = 0; s < n; s++) {
      b.vy -= GB * (b.sb > 0 ? 0.15 : 1) * DT / n;
      b.x += b.vx * DT / n; b.y += b.vy * DT / n;
      this.walls(b);
      this.pl.forEach(p => this.touch(p, b));
    }
    if (b.sb > 0) b.sb--;
    b.vx *= 0.9985;
    if (this.ph === 'go') {
      if (b.x < GD - RB && b.y < GH) this.goal(1);
      else if (b.x > W - GD + RB && b.y < GH) this.goal(0);
    }
  };
  S.walls = function (b) {
    if (b.y < RB) { b.y = RB; if (b.vy < 0) { b.vy = -b.vy * 0.62; if (b.vy < 1.2) b.vy = 0; } b.vx *= 0.985; }
    if (b.y > CEIL - RB) { b.y = CEIL - RB; if (b.vy > 0) b.vy = -b.vy * 0.7; }
    if (b.x < RB) { b.x = RB; if (b.vx < 0) b.vx = -b.vx * 0.6; }
    if (b.x > W - RB) { b.x = W - RB; if (b.vx > 0) b.vx = -b.vx * 0.6; }
    // les toits des buts
    [[0, GD], [W - GD, W]].forEach(([x0, x1], k) => {
      const qx = clamp(b.x, x0, x1), qy = clamp(b.y, GH, GH + BT), dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy);
      if (d >= RB) return;
      const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : 1;
      b.x = qx + nx * RB; b.y = qy + ny * RB;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.65 * vn * nx; b.vy -= 1.65 * vn * ny; if (vn < -4 && this.ph === 'go') this.event({ k: 'bar', s: k }); }
      // posé sur le toit : il roule vers le terrain
      if (ny > 0.9 && Math.abs(b.vx) < 1.5) b.vx += (k ? -1 : 1) * 0.15;
    });
  };
  // contact avec un joueur : la tête, la chaussure, et la frappe si la jambe monte
  S.touch = function (p, b) {
    if (p.gone) return;
    const [fx, fy] = footPos(p);
    // la frappe
    if (p.kick > KT - KHIT && !p.kHit && Math.hypot(b.x - fx, b.y - fy) < RB + FR + 0.22) {
      p.kHit = true;
      const s = (KT - p.kick) / KHIT, sup = p.gauge >= 100;
      let ang = 0.28 + 0.6 * s; if (b.y > fy + 0.35) ang += 0.3;
      const sp = sup ? SUPER : KS;
      if (sup) { ang = 0.1; p.gauge = 0; b.sb = 40; this.event({ k: 'super', i: p.i }); }
      else this.event({ k: 'kick', i: p.i });
      b.vx = p.face * Math.cos(ang) * sp + p.vx * 0.3; b.vy = Math.sin(ang) * sp + Math.max(0, p.vy) * 0.3;
      b.x = fx + p.face * (RB + FR) * 0.9; b.y = Math.max(RB, fy + 0.1);
      if (!sup) this.charge(p);
      b.last = p.i;
      return;
    }
    [[p.x, p.y, R, 0.55], [fx, fy, FR, 0.4]].forEach(([cx, cy, cr, e], k) => {
      const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
      if (d >= cr + RB) return;
      const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : 1;
      b.x = cx + nx * (cr + RB); b.y = cy + ny * (cr + RB);
      if (b.y < RB) { b.y = RB; }
      const rvx = b.vx - p.vx, rvy = b.vy - p.vy, vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        // la super frappe sonne celui qui la prend en pleine tête
        if (b.sb > 0 && b.last >= 0 && b.last !== p.i && k === 0) { p.stun = STUN; b.sb = 0; this.event({ k: 'stun', i: p.i }); }
        b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
        // une tête vers le haut donne un peu d'élan en plus
        if (k === 0 && p.vy > 1 && ny > 0.3) b.vy += 2.5;
        if (this.t - p.touchT > 10) { this.charge(p); this.event({ k: k ? 'foot' : 'head', i: p.i }); }
        p.touchT = this.t; b.last = p.i;
      }
    });
    const v = Math.hypot(b.vx, b.vy); if (v > MAXV) { b.vx *= MAXV / v; b.vy *= MAXV / v; }
  };
  S.charge = function (p) { if (p.gauge < 100) p.gauge = Math.min(100, p.gauge + 9); };
  // side : le côté qui marque (0 gauche, 1 droite)
  S.goal = function (side) {
    this.sc[side]++; this.ph = 'goal'; this.pause = PAUSE; this.lastScorer = side;
    const p = this.pl[side]; if (p) p.goals++;
    this.event({ k: 'goal', s: side, sc: this.sc.slice() });
  };
  S.finish = function (why) {
    if (this.over) return;
    this.over = true; this.ph = 'end';
    this.event({ k: 'end', i: this.winner, why });
  };

  /* ---------- Le robot ---------- */
  S.think = function (p) {
    const L = LEVELS[p.bot] || LEVELS[2], ai = p.ai, b = this.ball, f = p.face, own = f > 0 ? 0 : W;
    const out = { m: 0, j: false, k: false };
    if (this.ph !== 'go') return out;
    if (this.t >= ai.at) {
      ai.at = this.t + L.react;
      const bx = clamp(b.x + b.vx * 0.3, 0.6, W - 0.6);
      const behind = (bx - p.x) * f < -0.3;            // le ballon est entre moi et mon but
      const far = (bx - own) * f > W * 0.62 && b.vx * f > -3;
      let tx;
      if (behind) tx = bx - f * 1.5;                   // je repasse derrière lui
      else if (far) tx = own + f * (W * 0.38);          // il est loin chez l'autre : je garde ma moitié
      else tx = bx - f * (R + RB + 0.15);               // je vais au ballon, côté mon but
      tx += (this.r() - 0.5) * L.err;
      ai.tx = clamp(tx, 0.9, W - 0.9);
      const dx = b.x - p.x, dxf = dx * f;
      // sauter : ballon haut et proche (ou qui file au-dessus de moi vers mon but)
      ai.j = p.ground && Math.abs(dx) < 1.9 && b.y > 2.1 && b.y < 4.8 && b.vy < 4 && this.r() < L.jump;
      if (!ai.j && p.ground && b.vx * f < -4 && b.y > 2 && b.y < 4 && Math.abs(dx) < 3 && this.r() < L.jump * 0.6) ai.j = true;
      // frapper : ballon bas juste devant moi
      ai.k = dxf > 0.2 && dxf < 1.9 && b.y < 1.9 && this.r() < L.kick + (p.gauge >= 100 ? 0.2 : 0);
    }
    const d = ai.tx - p.x;
    out.m = Math.abs(d) > 0.18 ? Math.sign(d) : 0;
    if (ai.j) { out.j = true; ai.j = false; }
    if (ai.k && p.kick === 0) { out.k = true; ai.k = false; }
    return out;
  };

  /* ---------- Ce que l'arbitre publie ---------- */
  const F = { ground: 1, stun: 2, full: 4, bot: 8, gone: 16 };
  S.left = function () { return this.gold ? Math.max(0, Math.ceil((this.dur + GOLD * HZ - this.tp) / HZ)) : Math.max(0, Math.ceil((this.dur - this.tp) / HZ)); };
  // joueurs : [x*100, y*100, état, frappe (pas restants), jauge, vy*10]
  S.heads = function () {
    return this.pl.map(p => [Math.round(p.x * 100), Math.round(p.y * 100),
      (p.ground ? F.ground : 0) | (p.stun > 0 ? F.stun : 0) | (p.gauge >= 100 ? F.full : 0) | (p.bot ? F.bot : 0) | (p.gone ? F.gone : 0),
      p.kick, Math.floor(p.gauge), Math.round(p.vy * 10)]);
  };
  // ballon : [x*100, y*100, super frappe en cours, vx*10, vy*10]
  S.ballMsg = function () { const b = this.ball; return [Math.round(b.x * 100), Math.round(b.y * 100), b.sb > 0 ? 1 : 0, Math.round(b.vx * 10), Math.round(b.vy * 10)]; };

  /* ---------- La salle ---------- */
  const TIMES = { 60: '1 min', 90: '1 min 30', 120: '2 min', 180: '3 min' };
  const DEF = { time: 90, bot: 0 };
  const BOTNAMES = { 1: 'Robot Bidule', 2: 'Robot Ciboulot', 3: 'Robot Cador' };
  function clean(name) { return String(name || '').trim().replace(/\s+/g, ' ').slice(0, 16) || 'Joueur'; }
  function err(m) { const e = new Error(m); e.user = true; return e; }
  function newRoom(code, hostId, name, now) {
    return { v: 1, ts: now, code, hostId, players: [{ id: hostId, name: clean(name), col: 0, pts: 0, gf: 0, mp: 0 }], bots: [], queue: [hostId], settings: { ...DEF }, rounds: 0, round: null, next: 0 };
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
    s.players.push({ id, name: n, col: COLS.findIndex((c, i) => !used.includes(i)), pts: 0, gf: 0, mp: 0 });
    fit(s);
  }
  function rename(s, id, name) { const p = player(s, id); if (p) p.name = clean(name); }
  function setColor(s, id, col) {
    const p = player(s, id); col = +col; if (!p || !(col >= 0 && col < COLS.length)) return;
    const other = s.players.find(q => q.col === col && q !== p);
    if (other) other.col = p.col;
    p.col = col; fit(s);
  }
  function removePlayer(s, id) {
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    fit(s);
  }
  function setSettings(s, o) {
    s.settings = { ...DEF, ...s.settings };
    if (o.time != null && TIMES[o.time]) s.settings.time = +o.time;
    if (o.bot != null) s.settings.bot = clamp(+o.bot | 0, 0, 3);
    fit(s);
  }
  // le robot (un seul, s'il est demandé) et la file d'attente : chacun son tour, le gagnant reste
  function fit(s) {
    const st = { ...DEF, ...s.settings };
    if (st.bot && s.players.length < MAXP) {
      const old = (s.bots || [])[0];
      s.bots = [{ id: 'bot', name: BOTNAMES[st.bot], lvl: st.bot, col: 0, pts: old ? old.pts : 0, gf: old ? old.gf : 0, mp: old ? old.mp : 0 }];
    } else s.bots = [];
    const used = s.players.map(p => p.col), free = COLS.map((c, i) => i).filter(i => !used.includes(i));
    s.bots.forEach(b => { b.col = free.length ? free[0] : 7; });
    const all = s.players.map(p => p.id).concat(s.bots.map(b => b.id));
    s.queue = (s.queue || []).filter(id => all.includes(id));
    all.forEach(id => { if (!s.queue.includes(id)) s.queue.push(id); });
  }
  const participants = s => s.players.length + ((({ ...DEF, ...s.settings }).bot && s.players.length < MAXP) ? 1 : 0);
  // les deux prochains sur le terrain
  function nextPair(s) { fit(s); return s.queue.slice(0, 2); }
  // auth : l'appareil qui fera tourner le match (la TV si elle est là, sinon l'hôte)
  function startRound(s, now, auth) {
    if (s.round && !s.round.over) throw err('Un match est déjà en cours.');
    if (!s.players.length) throw err('Il faut au moins un joueur.');
    const pair = nextPair(s);
    if (pair.length < 2) throw err('Il faut un adversaire : attends un ami ou ajoute le robot.');
    const st = { ...DEF, ...s.settings }, n = (s.rounds || 0) + 1;
    s.rounds = n; s.next = 0;
    // on change de côté d'un match à l'autre
    const ids = n % 2 ? pair : [pair[1], pair[0]], bots = {};
    ids.forEach(id => { const b = bot(s, id); if (b) bots[id] = b.lvl || 2; });
    s.round = { n, id: n + '-' + Math.floor(Math.random() * 1e6).toString(36), seed: (Math.floor(Math.random() * 2147483647) ^ (now & 0xffff)) >>> 0 || 7,
      at: now + 3500, auth, ids, bots, time: st.time, over: false };
  }
  // résultat publié par l'arbitre : { id, sc: [g, d], win: 0, 1 ou -1, why }
  function finishRound(s, res, now) {
    const r = s.round;
    if (!r || r.over || r.id !== res.id) return false;
    r.over = true; r.end = now; r.sc = (res.sc || [0, 0]).slice(0, 2); r.why = res.why || '';
    r.win = res.win === 0 || res.win === 1 ? r.ids[res.win] : null;
    r.ids.forEach((id, i) => { const p = who(s, id); if (p) { p.mp = (p.mp || 0) + 1; p.gf = (p.gf || 0) + (r.sc[i] || 0); } });
    const w = r.win && who(s, r.win);
    if (w) w.pts = (w.pts || 0) + 1;
    // le gagnant reste, le perdant passe en fin de file (match nul : les deux)
    fit(s);
    if (s.queue.length > 2) {
      const out = (r.win ? r.ids.filter(id => id !== r.win) : r.ids.slice()).sort((a, b) => s.queue.indexOf(a) - s.queue.indexOf(b));
      s.queue = s.queue.filter(id => !out.includes(id));
      if (r.win && s.queue[0] !== r.win) s.queue = [r.win].concat(s.queue.filter(id => id !== r.win));
      s.queue = s.queue.concat(out.filter(id => who(s, id)));
    }
    s.next = now + 8000;
    return true;
  }
  function cancelRound(s, now, id) {
    const r = s.round; if (!r || r.over || (id && r.id !== id)) return false;
    r.over = true; r.cancelled = true; r.end = now; r.sc = [0, 0]; r.win = null; s.next = now + 5000;
    return true;
  }
  function newMatch(s) { s.players.concat(s.bots || []).forEach(p => { p.pts = 0; p.gf = 0; p.mp = 0; }); s.round = null; s.next = 0; }
  function toLobby(s) { s.round = null; s.next = 0; }
  function ranking(s) { return s.players.concat(s.bots || []).slice().sort((a, b) => (b.pts || 0) - (a.pts || 0) || (b.gf || 0) - (a.gf || 0)); }

  const CB = { HZ, DT, MAXP, W, CEIL, GD, GH, BT, R, HY, FR, RB, SPEED, JUMP, G, GB, KT, KHIT, KS, SUPER, STUN, PAUSE, GOLD, SPAWN, COLS, LEVELS, F, TIMES, DEF,
    rng, footPos, bound, movePlayer, Sim,
    newRoom, player, bot, who, nameOf, colOf, join, rename, setColor, removePlayer, setSettings, fit, participants, nextPair, startRound, finishRound, cancelRound, newMatch, toLobby, ranking };
  if (typeof module !== 'undefined' && module.exports) module.exports = CB; else root.CB = CB;
})(this);
