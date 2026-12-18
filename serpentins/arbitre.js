/* Serpentins ! — le direct d'une manche, commun à la TV et aux téléphones.
   - Chaque téléphone fait avancer SON serpentin à 60 pas/s avec ce que le doigt tient à l'instant (pas d'attente réseau),
     et publie 20 fois par seconde sa tête et ses nouveaux bouts de trace sur le canal p-ID.
   - Tout le monde lit les canaux des autres : on dessine leurs serpentins, et on inscrit leurs traces dans sa grille de collision.
   - Un appareil, l'arbitre (la TV si elle est ouverte, sinon l'hôte), fait apparaître les bonus, distribue leurs effets
     (canal « arb ») et inscrit la fin de la manche dans la salle. */
(function (root) {
  const SP = root.SP;
  const STEP = 1000 / SP.HZ, PUB = 3;

  // o : { room: {pub, sub}, getS, me (id du joueur sur cet appareil ou null), dev, commit, dir: () => -1|0|1, arena, onEvent(e, r) }
  function Live(o) {
    this.o = o; this.cur = null; this.offs = [];
    this.timer = setInterval(() => this.run(), 8);
  }
  const L = Live.prototype;
  L.destroy = function () { this.stop(); clearInterval(this.timer); };
  L.stop = function () { this.offs.forEach(f => f()); this.offs = []; this.cur = null; };
  L.now = function () { return root.Sync.now(); };
  L.begin = function (r) {
    this.stop();
    const o = this.o, room = o.room, n = r.ids.length, me = o.me ? r.ids.indexOf(o.me) : -1, now = this.now();
    const c = this.cur = { id: r.id, r, n, me, msgs: new Array(n).fill(null), arb: null, lastArb: performance.now(), evSeen: 0, g: 0, needAt: {},
      q: [], racer: null, late: false, seq: 0, ring: [], acc: 0, last: 0, started: false, pubAt: 0, ref: null, refAt: 0, endAt: 0, done: false };
    o.arena && o.arena.setRound(r);
    if (me >= 0) {
      c.racer = new SP.Racer({ seed: r.seed, i: me, n, sp: r.sp });
      // revenu sur la page en pleine manche : on ne peut pas reprendre, on compte éliminé
      if (now > r.at + 1500) { c.late = true; c.racer.alive = false; c.racer.die = now; c.racer.by = 'parti'; }
    }
    if (r.auth === o.dev) c.ref = new SP.Ref({ seed: r.seed, n, bonus: r.bonus, at: r.at });
    r.ids.forEach((id, i) => {
      if (i !== me) this.offs.push(room.sub('p-' + id, m => this.onPlayer(c, i, m)));
      this.offs.push(room.sub('s-' + id, s => { if (this.cur !== c || !s || s.r !== r.id || i === me) return; o.arena && o.arena.snap(i, s); c.racer && c.racer.snap(i, s); }));
    });
    this.offs.push(room.sub('arb', m => this.onArb(c, m)));
    if (me >= 0) this.offs.push(room.sub('need', v => { if (this.cur === c && v && v.r === r.id && v.who === o.me && c.racer) room.pub('s-' + o.me, { r: r.id, k: c.seq, p: [c.racer.hist] }); }));
    if (c.late) this.publish('go');
  };
  L.onPlayer = function (c, i, m) {
    if (this.cur !== c || !m || m.r !== c.id) return;
    const old = c.msgs[i]; c.msgs[i] = m;
    let need = this.o.arena ? this.o.arena.feed(i, m) : false;
    // ma grille de collision reçoit les traces des autres au même rythme que l'écran les montre :
    // on ne meurt jamais sur un bout de trace pas encore affiché
    if (c.racer) (c.q[i] = c.q[i] || []).push(m);
    if (need) this.ask(c, i);
    if (m.dead && !(old && old.dead)) {
      // tête contre tête : l'autre m'a percuté de face, je tombe aussi (même si mon téléphone ne l'a pas encore vu)
      const R = c.racer;
      if (m.tt && m.by === c.me && R && R.alive && m.h && m.h[0] && Math.hypot(R.x - m.h[0][0] / 2, R.y - m.h[0][1] / 2) < 60) { R.kill(i, this.now(), true); this.publish('go'); }
      this.event(c, { k: 'ko', i, by: m.by, tt: m.tt });
    }
  };
  L.ask = function (c, i) {
    const t = performance.now();
    if (t - (c.needAt[i] || 0) < 1500) return;
    c.needAt[i] = t; this.o.room.pub('need', { r: c.id, who: c.r.ids[i], ts: this.now() });
  };
  L.onArb = function (c, m) {
    if (this.cur !== c || !m || m.r !== c.id) return;
    c.arb = m; c.lastArb = performance.now();
    if (this.o.arena) this.o.arena.arb = m;
    const R = c.racer;
    if (m.g > c.g) { c.g = m.g; if (R) R.sponge(); }
    (m.ev || []).forEach(e => {
      if (e.n <= c.evSeen) return;
      c.evSeen = e.n;
      const B = SP.BONUS[e.b];
      if (R && B) {
        if (B.who === 'others' && e.i !== c.me) R.fx[e.b] = Math.max(R.fx[e.b] || 0, e.until);
        if (B.who === 'self' && e.i === c.me) R.fx[e.b] = Math.max(R.fx[e.b] || 0, e.until);
      }
      if (e.until + 1500 > this.now()) this.event(c, e); // on ne rejoue pas les vieux événements
    });
  };
  L.event = function (c, e) { this.o.onEvent && this.o.onEvent(e, c.r); };
  L.publish = function (ph) {
    const c = this.cur, R = c.racer, now = this.now(), t = R.take();
    c.seq++; c.ring.push([c.seq, t.clr ? 1 : 0, t.p]); if (c.ring.length > 8) c.ring.shift();
    const m = { r: c.id, k: c.seq, ph, t: R.t, sp: R.base, h: [R.head(now)], c: c.ring, dead: R.alive ? 0 : R.die, by: R.by, tt: R.tete ? 1 : 0, cl: R.cl, ts: now };
    this.o.room.pub('p-' + this.o.me, m);
    const old = c.msgs[c.me]; c.msgs[c.me] = m;
    if (this.o.arena) this.o.arena.feed(c.me, m);
    if (m.dead && !(old && old.dead)) this.event(c, { k: 'ko', i: c.me, by: m.by, tt: m.tt });
    c.pubAt = performance.now();
  };
  L.run = function () {
    const S = this.o.getS(), r = S && S.round;
    if (!r || r.over) { if (this.cur) this.stop(); return; }
    if (!this.cur || this.cur.id !== r.id) this.begin(r);
    const c = this.cur, R = c.racer, now = this.now(), p = performance.now();
    if (R) c.q.forEach((q, i) => {
      const T = this.o.arena ? this.o.arena.T(i) : Infinity;
      while (q && q.length && (q[0].ts <= T || q.length > 30)) { if (R.ingest(i, q.shift())) this.ask(c, i); }
    });
    // mon serpentin
    if (R && !c.late) {
      if (!c.started) {
        if (now >= r.at) { c.started = true; R.start(); c.last = p; c.acc = 0; this.publish('go'); }
        else if (p - c.pubAt > 300) this.publish('cd');
      } else if (R.alive) {
        c.acc += p - c.last; c.last = p;
        let k = Math.floor(c.acc / STEP);
        if (k > 12) { k = 12; c.acc = 0; } else c.acc -= k * STEP;
        const arb = c.arb, env = { now, tips: this.o.arena ? this.o.arena.tips() : [], walls: !!(arb && arb.wl > now), bon: arb ? arb.b.map(([id, kk, x, y]) => ({ id, k: kk, x, y })) : [] };
        const d = this.o.dir();
        for (let s = 0; s < k && R.alive; s++) {
          const got = R.step(d, env);
          if (got) env.bon = env.bon.filter(b => b.id !== got.id);
          if (R.t % PUB === 0 || !R.alive) this.publish('go');
        }
      } else if (p - c.pubAt > 1000) this.publish('go'); // signe de vie, pour ne pas paraître parti
    } else if (R && c.late && p - c.pubAt > 1000) this.publish('go');
    // l'arbitre
    if (c.ref && p - c.refAt > 100) {
      c.refAt = p;
      const m = c.ref.update(now, c.msgs); m.r = c.id; m.ts = now;
      const key = JSON.stringify([m.b, m.wl, m.g, m.ev.length && m.ev[m.ev.length - 1].n]);
      if (key !== c.refKey || p - (c.refPub || 0) > 700) { c.refKey = key; c.refPub = p; this.o.room.pub('arb', m); this.onArb(c, m); }
      const st = SP.status(r, c.msgs, now);
      if (st.over && !c.endAt) c.endAt = p;
      if (c.endAt && !c.done && p - c.endAt > 1600) {
        c.done = true;
        const res = { id: c.id, rank: st.rank, pts: st.pts, life: c.msgs.map(m => m ? Math.round((m.t || 0) / SP.HZ) : 0) };
        this.o.commit((s, n) => SP.finishRound(s, res, n) ? undefined : false).then(ok => { if (!ok) setTimeout(() => { if (this.cur === c) c.done = false; }, 1500); });
      }
    }
  };
  L.status = function () { const c = this.cur; return c ? SP.status(c.r, c.msgs, this.now()) : null; };
  L.lastArb = function () { return this.cur ? this.cur.lastArb : performance.now(); };
  // mon serpentin, pour le dessiner exactement où il est (sans attendre le réseau)
  L.frac = function () { const c = this.cur; return c && c.started ? Math.min(1, Math.max(0, c.acc + performance.now() - c.last) / STEP) : 0; };
  L.local = function () { const c = this.cur; return c && c.racer && !c.late ? c.racer : null; };

  root.SPLive = Live;
})(this);

/* Tâches partagées par la TV et les téléphones, appelées ~2 fois par seconde :
   - annuler la manche si l'arbitre ne donne plus de nouvelles (6 s),
   - lancer la manche suivante à l'heure prévue (l'hôte d'abord, les autres en relais).
   o : { S, dev, isHost, isTv, tvDev (TV vivante ou null), lastArb (heure locale du dernier message de l'arbitre), commit } */
(function (root) {
  const SP = root.SP;
  let tried = 0;
  root.SPChores = function (o) {
    const S = o.S, r = S && S.round, t = root.Sync.now(), p = performance.now();
    if (!r || p - tried < 3000) return;
    if (!r.over && r.auth !== o.dev && t > r.at + 5000 && p - o.lastArb > 6000) {
      tried = p; o.commit((s, n) => SP.cancelRound(s, n, r.id) ? undefined : false); return;
    }
    const delay = o.isHost ? 0 : o.isTv ? 3000 : 2000 + Math.random() * 1000;
    if (r.over && !S.champ && S.next && t >= S.next + delay) {
      tried = p;
      o.commit((s, n) => { if (!s.round || !s.round.over || s.champ || !s.next || s.round.n !== r.n) return false; SP.startRound(s, n, o.tvDev || o.dev); });
    }
  };
})(this);
