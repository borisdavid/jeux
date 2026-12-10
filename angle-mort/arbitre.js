/* Angle Mort — l'arbitre : l'appareil désigné pour la partie (la TV si elle est ouverte, sinon le téléphone de l'hôte)
   fait tourner la simulation à 60 pas/s (robots compris), lit les commandes des joueurs (canaux i-ID) et publie
   le match 20 fois par seconde sur le canal « sim ». À la fin, il inscrit le résultat dans la salle. */
(function (root) {
  const AM = root.AM;
  const STEP = 1000 / AM.HZ, PUB = 3; // un message tous les 3 pas (20 par seconde)

  // o : { room, dev, getS, commit(fn), local: () => ({ id, inp }) | null, onMsg(msg) }
  function Arbiter(o) {
    this.o = o; this.cur = null; this.offs = [];
    this.timer = setInterval(() => this.run(), 8);
  }
  const A = Arbiter.prototype;
  A.stop = function () { this.offs.forEach(f => f()); this.offs = []; this.cur = null; };
  A.destroy = function () { this.stop(); clearInterval(this.timer); };
  A.listen = function (id) {
    const c = this.cur, r = c.r;
    if (c.subs[id]) return;
    c.subs[id] = true;
    this.offs.push(this.o.room.sub('i-' + id, v => {
      if (!v || v.r !== r.id) return;
      c.inp[id] = { mx: (v.mx | 0) / 100, my: (v.my | 0) / 100, a: v.a == null ? null : v.a / 100, f: !!v.f };
      if (v.c != null) c.pg[id] = v.c;
    }));
  };
  A.begin = function (r) {
    this.stop();
    const bots = {}; (r.bots || []).forEach(b => { bots[b.id] = 1; });
    const ids = r.ids.concat((r.bots || []).map(b => b.id));
    const c = this.cur = { id: r.id, r, sim: new AM.Sim({ seed: r.seed, map: r.map, ids, bots, dur: r.time * 60, frags: r.frags }), seq: 0, started: false, acc: 0, last: 0, pubT: -1e9, endAt: 0, done: false, inp: {}, pg: {}, subs: {} };
    r.ids.forEach(id => this.listen(id));
  };
  // les joueurs arrivés ou partis pendant la partie
  A.roster = function (S) {
    const c = this.cur, s = c.sim;
    S.players.forEach(p => { const q = s.pl.find(q => q.id === p.id); if (!q || q.gone) { s.add(p.id, false); this.listen(p.id); } });
    s.pl.forEach(q => { if (!q.bot && !q.gone && !S.players.some(p => p.id === q.id)) s.remove(q.id); });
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
    const msg = { r: c.id, k: c.seq, ph, t: s.t, left: Math.max(0, Math.ceil((s.dur - s.t) / AM.HZ)), map: s.m.key, ids: s.pl.map(p => p.id),
      p: s.heads(), b: s.shots(), it: s.itemState(), ev: s.ev, pg, at: c.r.at };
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
    // partie finie : on laisse voir la fin 3 s, puis on inscrit le résultat
    if (pnow - c.pubT > 500) { c.pubT = pnow; this.publish('end'); }
    if (!c.done && pnow - c.endAt > 3000) {
      c.done = true;
      const res = { id: c.id, ids: s.pl.map(p => p.id), rank: s.rank(), frags: s.pl.map(p => p.frags), deaths: s.pl.map(p => p.deaths) };
      this.o.commit((st, now) => AM.finishRound(st, res, now) ? undefined : false).then(ok => { if (!ok) setTimeout(() => { if (this.cur === c) c.done = false; }, 1500); });
    }
  };

  root.AMArbiter = Arbiter;
})(this);

/* Tâche partagée par la TV et les téléphones, appelée ~2 fois par seconde :
   annuler la partie si l'arbitre ne donne plus de nouvelles (6 s).
   o : { S, dev, lastSim (heure locale du dernier message de la partie), commit } */
(function (root) {
  const AM = root.AM;
  let tried = 0;
  root.AMChores = function (o) {
    const S = o.S, r = S && S.round, t = root.Sync.now(), p = performance.now();
    if (!r || p - tried < 3000) return;
    if (!r.over && r.auth !== o.dev && t > r.at + 4000 && p - o.lastSim > 6000) {
      tried = p; o.commit((s, n) => AM.cancelRound(s, n, r.id) ? undefined : false);
    }
  };
})(this);
