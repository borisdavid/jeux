/* Caboches ! — l'arbitre : l'appareil désigné pour le match (la TV si elle est ouverte, sinon le téléphone qui lance)
   fait tourner la simulation à 60 pas/s (robot compris), lit les commandes des deux joueurs (canaux i-ID) et publie
   le match 20 fois par seconde sur le canal « sim ». À la fin, il inscrit le résultat dans la salle. */
(function (root) {
  const CB = root.CB;
  const STEP = 1000 / CB.HZ, PUB = 3; // un message tous les 3 pas (20 par seconde)

  // o : { room, dev, getS, commit(fn), local: () => ({ id, inp }) | null, onMsg(msg) }
  function Arbiter(o) {
    this.o = o; this.cur = null; this.offs = [];
    this.timer = setInterval(() => this.run(), 8);
  }
  const A = Arbiter.prototype;
  A.stop = function () { this.offs.forEach(f => f()); this.offs = []; this.cur = null; };
  A.destroy = function () { this.stop(); clearInterval(this.timer); };
  A.begin = function (r) {
    this.stop();
    const c = this.cur = { id: r.id, r, sim: new CB.Sim({ seed: r.seed, ids: r.ids, bots: r.bots || {}, dur: r.time }), seq: 0, started: false, acc: 0, last: 0, pubT: -1e9, endAt: 0, done: false, inp: {}, pg: {} };
    r.ids.forEach(id => {
      if ((r.bots || {})[id]) return;
      this.offs.push(this.o.room.sub('i-' + id, v => {
        if (!v || v.r !== r.id) return;
        c.inp[id] = { m: v.m | 0, j: v.j | 0, k: v.k | 0 };
        if (v.c != null) c.pg[id] = v.c;
      }));
    });
  };
  // celui qui quitte la salle pendant le match perd par forfait
  A.roster = function (S) {
    const s = this.cur.sim;
    s.pl.forEach(q => { if (!q.bot && !q.gone && S.players && !S.players.some(p => p.id === q.id)) s.remove(q.id); });
  };
  A.inputs = function () {
    const c = this.cur, L = this.o.local && this.o.local();
    if (L && L.inp) return Object.assign({}, c.inp, { [L.id]: L.inp });
    return c.inp;
  };
  A.publish = function (ph) {
    const c = this.cur, s = c.sim;
    c.seq++;
    const L = this.o.local && this.o.local();
    const pg = Object.assign({}, c.pg); if (L && L.inp) pg[L.id] = performance.now() + 0.5; // pas de délai pour soi
    const msg = { r: c.id, k: c.seq, ph: ph || s.ph, t: s.t, left: s.left(), gold: s.gold ? 1 : 0, sc: s.sc.slice(),
      ids: s.pl.map(p => p.id), p: s.heads(), b: s.ballMsg(), ev: s.ev, pg, at: c.r.at };
    this.o.room.pub('sim', msg);
    this.o.onMsg && this.o.onMsg(msg);
  };
  A.run = function () {
    const S = this.o.getS(), r = S && S.round;
    if (!r || r.auth !== this.o.dev || (r.over && (!this.cur || this.cur.id === r.id))) { if (this.cur && (!r || r.id !== this.cur.id || r.over)) this.stop(); return; }
    if (!this.cur || this.cur.id !== r.id) this.begin(r);
    const c = this.cur, s = c.sim, pnow = performance.now();
    if (S.players && pnow - (c.rosterT || 0) > 500) { c.rosterT = pnow; this.roster(S); }
    if (!c.started) {
      if (root.Sync.now() >= r.at) { c.started = true; s.start(); c.last = pnow; c.acc = 0; this.publish(); }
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
        if (s.t % PUB === 0 || s.over) this.publish();
      }
      if (s.over) c.endAt = pnow;
      return;
    }
    // match fini : on laisse voir la fin 2 s, puis on inscrit le résultat
    if (pnow - c.pubT > 500) { c.pubT = pnow; this.publish(); }
    if (!c.done && pnow - c.endAt > 2000) {
      c.done = true;
      const res = { id: c.id, sc: s.sc.slice(), win: s.winner, why: (s.ev.find(e => e.k === 'end') || {}).why };
      this.o.commit((st, now) => CB.finishRound(st, res, now) ? undefined : false).then(ok => { if (!ok) setTimeout(() => { if (this.cur === c) c.done = false; }, 1500); });
    }
  };

  root.CBArbiter = Arbiter;
})(this);

/* Tâches partagées par la TV et les téléphones, appelées ~2 fois par seconde :
   - annuler le match si l'arbitre ne donne plus de nouvelles (5 s),
   - lancer le match suivant à l'heure prévue (l'hôte d'abord, les autres en relais).
   o : { S, dev, isHost, isTv, tvDev (TV vivante ou null), lastSim (heure locale du dernier message du match), commit } */
(function (root) {
  const CB = root.CB;
  let tried = 0;
  root.CBChores = function (o) {
    const S = o.S, r = S && S.round, t = root.Sync.now(), p = performance.now();
    if (!r || p - tried < 3000) return;
    if (!r.over && r.auth !== o.dev && t > r.at + 4000 && p - o.lastSim > 5000) {
      tried = p; o.commit((s, n) => CB.cancelRound(s, n, r.id) ? undefined : false); return;
    }
    const delay = o.isHost ? 0 : o.isTv ? 3000 : 2000 + Math.random() * 1000;
    if (r.over && S.next && t >= S.next + delay) {
      tried = p;
      o.commit((s, n) => { if (!s.round || !s.round.over || !s.next || s.round.n !== r.n) return false; if (CB.participants(s) < 2) { CB.toLobby(s); return; } CB.startRound(s, n, o.tvDev || o.dev); });
    }
  };
})(this);
