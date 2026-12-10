/* Serpentins ! — l'arbitre : l'appareil désigné pour la manche (la TV si elle est ouverte, sinon le téléphone de l'hôte)
   fait tourner la simulation à 60 pas/s, lit les gauche/droite des joueurs (canaux i-ID) et publie l'arène
   20 fois par seconde sur le canal « sim ». À la fin, il inscrit le résultat dans la salle. */
(function (root) {
  const SP = root.SP;
  const STEP = 1000 / SP.HZ, PUB = 3; // un message tous les 3 pas (20 par seconde)

  // o : { room, dev, getS, commit(fn), local: () => ({ id, d }) | null, onMsg(msg) }
  function Arbiter(o) {
    this.o = o; this.cur = null; this.offs = [];
    this.timer = setInterval(() => this.run(), 8);
  }
  const A = Arbiter.prototype;
  A.stop = function () {
    this.offs.forEach(f => f()); this.offs = []; this.cur = null;
  };
  A.destroy = function () { this.stop(); clearInterval(this.timer); };
  A.begin = function (r) {
    this.stop();
    const room = this.o.room;
    const c = this.cur = { id: r.id, r, sim: new SP.Sim({ seed: r.seed, n: r.ids.length, sp: r.sp, bonus: r.bonus }), seq: 0, ring: [], started: false, acc: 0, last: 0, pubT: -1e9, endAt: 0, done: false, inp: {}, snapAt: 0, wantSnap: false };
    r.ids.forEach(id => this.offs.push(room.sub('i-' + id, v => { if (v && v.r === r.id) c.inp[id] = Math.max(-1, Math.min(1, v.d | 0)); })));
    this.offs.push(room.sub('need', v => { if (v && v.r === r.id) c.wantSnap = true; }));
  };
  A.inputs = function () {
    const c = this.cur, L = this.o.local && this.o.local();
    return c.r.ids.map(id => (L && L.id === id) ? L.d : (c.inp[id] || 0));
  };
  A.publish = function (ph) {
    const c = this.cur, s = c.sim, t = s.take();
    c.seq++; c.ring.push([c.seq, t.clr ? 1 : 0, t.p]); if (c.ring.length > 8) c.ring.shift();
    const msg = { r: c.id, k: c.seq, ph, t: s.t, sp: s.base, h: s.heads(this.inputs()), c: c.ring, b: s.bon.map(b => [b.id, b.k, b.x, b.y]), wl: s.walls, pts: s.pts, ev: s.ev, at: c.r.at };
    this.o.room.pub('sim', msg);
    this.o.onMsg && this.o.onMsg(msg);
    if (c.wantSnap && performance.now() - c.snapAt > 700) {
      c.wantSnap = false; c.snapAt = performance.now();
      this.o.room.pub('snap', { r: c.id, k: c.seq, p: s.pl.map(p => p.hist) });
    }
  };
  A.run = function () {
    const S = this.o.getS(), r = S && S.round;
    if (!r || r.auth !== this.o.dev || (r.over && (!this.cur || this.cur.id === r.id))) { if (this.cur && (!r || r.id !== this.cur.id || r.over)) this.stop(); return; }
    if (!this.cur || this.cur.id !== r.id) this.begin(r);
    const c = this.cur, s = c.sim, pnow = performance.now();
    if (!c.started) {
      if (root.Sync.now() >= r.at) { c.started = true; s.start(); c.last = pnow; c.acc = 0; this.publish('go'); }
      else if (pnow - c.pubT > 250) { c.pubT = pnow; this.publish('cd'); }
      return;
    }
    if (!s.over) {
      c.acc += pnow - c.last; c.last = pnow;
      let n = Math.floor(c.acc / STEP);
      if (n > 12) { n = 12; c.acc = 0; } else c.acc -= n * STEP; // gros retard (onglet en pause) : on ne rattrape pas tout
      const inp = this.inputs();
      for (let k = 0; k < n && !s.over; k++) {
        s.step(inp);
        if (s.t % PUB === 0 || s.over) this.publish(s.over ? 'end' : 'go');
      }
      if (s.over) c.endAt = pnow;
      return;
    }
    // manche finie : on laisse voir la fin 1,6 s, puis on inscrit le résultat
    if (pnow - c.pubT > 500) { c.pubT = pnow; this.publish('end'); }
    if (!c.done && pnow - c.endAt > 1600) {
      c.done = true;
      const res = { id: c.id, rank: s.rank(), pts: s.pts.slice(), life: s.pl.map(p => Math.round(p.life / SP.HZ)) };
      this.o.commit((st, now) => SP.finishRound(st, res, now) ? undefined : false).then(ok => { if (!ok) setTimeout(() => { if (this.cur === c) c.done = false; }, 1500); });
    }
  };

  root.SPArbiter = Arbiter;
})(this);

/* Tâches partagées par la TV et les téléphones, appelées ~2 fois par seconde :
   - annuler la manche si l'arbitre ne donne plus de nouvelles (5 s),
   - lancer la manche suivante à l'heure prévue (l'hôte d'abord, les autres en relais).
   o : { S, dev, isHost, isTv, tvDev (TV vivante ou null), lastSim (heure locale du dernier message de la manche), commit } */
(function (root) {
  const SP = root.SP;
  let tried = 0;
  root.SPChores = function (o) {
    const S = o.S, r = S && S.round, t = root.Sync.now(), p = performance.now();
    if (!r || p - tried < 3000) return;
    if (!r.over && r.auth !== o.dev && t > r.at + 4000 && p - o.lastSim > 5000) {
      tried = p; o.commit((s, n) => SP.cancelRound(s, n, r.id) ? undefined : false); return;
    }
    const delay = o.isHost ? 0 : o.isTv ? 3000 : 2000 + Math.random() * 1000;
    if (r.over && !S.champ && S.next && t >= S.next + delay) {
      tried = p;
      o.commit((s, n) => { if (!s.round || !s.round.over || s.champ || !s.next || s.round.n !== r.n) return false; SP.startRound(s, n, o.tvDev || o.dev); });
    }
  };
})(this);
