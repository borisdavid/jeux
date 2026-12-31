/* Missions secrètes — règles du jeu (fonctions pures sur l'état, testées par tests/missions.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).

   Le jeu dure toute la soirée, en fond. Chacun a trois missions : une facile, une moyenne, une corsée.
   Mission réussie : la cible (ou un témoin) confirme, on marque 1, 2 ou 3 points et une nouvelle mission arrive.
   On soupçonne quelqu'un : on écrit ce qu'on pense être sa mission, et l'accusé dit si c'est trouvé (tout est relu à la fin).
   Variante « liste » : on choisit sa mission dans une liste où les vraies sont mêlées à des leurres.
   Les leurres sont fixés quand la mission est distribuée : rouvrir la liste n'apprend donc rien. */
(function (root) {
  const MINP = 3, MAXP = 40, SLOTS = [1, 2, 3], DECOYS = 3;
  const P = { bust: 2, caught: -1, miss: -1 };       // démasquer, être démasqué, accuser à tort ; réussir = niveau
  const CLAIM_MS = 10 * 60000;                       // sans réponse du témoin, la mission est validée
  const CHGS = [0, 2, 5, 10, 15, 30];                // délai entre deux changements de mission (min), réglable
  const ACC_MS = 15 * 60000;                         // on n'accuse pas deux fois la même personne avant 15 min
  const KEEP = 250, MAXPERSO = 60, PERSOLEN = 140;
  const LEVELS = { 1: 'Facile', 2: 'Moyenne', 3: 'Corsée' };
  const DEF = { fete: true, culot: true, verif: true, liste: false, chg: 5, fin: '' };
  const FINS = ['', '23:00', '23:30', '00:00', '01:00', '02:00', '03:00', '04:00'];

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : (s.gone && s.gone[id]) || '?'; };
  const cfg = s => Object.assign({}, DEF, s.settings);
  const playing = s => !!(s.game && s.game.phase === 'play');
  function hash(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  const pickOne = (a, rnd) => a[Math.floor(rnd() * a.length)];

  /* ---------- Catalogue : clé courte (empreinte du texte) -> mission ---------- */
  let CAT = null;
  function catalog() {
    if (CAT) return CAT;
    CAT = {};
    const add = (x, lv, f) => { CAT[hash(x)] = { k: hash(x), x, lv, f }; };
    const M = root.MS_MISSIONS || {}, W = root.MS_MOTS || {};
    for (const f in M) for (const lv of SLOTS) (M[f][lv] || []).forEach(x => add(x, lv, f));
    for (const lv of SLOTS) (W[lv] || []).forEach(w => add('Fais dire le mot « ' + w + ' » à {cible}.', lv, 'mot'));
    return CAT;
  }
  const persoKey = i => 'p-' + i;
  function lookup(s, k) {
    if (String(k).startsWith('p-')) { const q = (s.perso || []).find(q => persoKey(q.i) === k); return q ? { k, x: q.x, lv: q.lv, f: 'perso', by: q.by } : null; }
    return catalog()[k] || null;
  }
  const targeted = d => d.x.includes('{cible}');
  // texte d'une mission { k, c } avec le prénom de la cible
  function fill(x, name) {
    const v = /^[aeiouyhàâäéèêëîïôöùûü]/i.test(name);
    return x.replace(/\b(de|que) \{cible\}/gi, (_, w) => v ? w.slice(0, -1) + '’' + name : w + ' ' + name).split('{cible}').join(name).replace(/« /g, '«\u00a0').replace(/ ([»!?:])/g, '\u00a0$1');
  }
  function text(s, m) { const d = lookup(s, m.k); return d ? fill(d.x, m.c ? nameOf(s, m.c) : 'quelqu’un') : 'Mission retirée'; }

  /* ---------- Distribution ---------- */
  function draw(s, p, lv, avoid, rnd) {
    const st = cfg(s), used = new Set(s.used || []);
    const ok = d => d.lv === lv && !avoid.has(d.k) && d.by !== p.id && (d.f === 'base' || d.f === 'mot' || d.f === 'perso' || st[d.f]);
    const all = Object.values(catalog()).concat((s.perso || []).map(q => lookup(s, persoKey(q.i)))).filter(ok);
    let free = all.filter(d => !used.has(d.k));
    if (!free.length) { const ks = new Set(all.map(d => d.k)); s.used = (s.used || []).filter(k => !ks.has(k)); free = all; }
    // les missions écrites par les joueurs passent souvent en premier, les « mots » environ une fois sur quatre
    const of = f => free.filter(d => d.f === f), r = rnd();
    const perso = of('perso'), mots = of('mot'), reste = free.filter(d => d.f !== 'mot' && d.f !== 'perso');
    if (perso.length && r < .4) return pickOne(perso, rnd);
    if (mots.length && (rnd() < .25 || !reste.length)) return pickOne(mots, rnd);
    return pickOne(reste.length ? reste : free, rnd);
  }
  // la cible : parmi les joueurs les moins visés en ce moment, si possible pas déjà visée par ce joueur
  function target(s, p, rnd) {
    const n = {}; s.players.forEach(q => { n[q.id] = 0; });
    s.players.forEach(q => (q.ms || []).forEach(m => { if (m && m.c in n) n[m.c]++; }));
    let c = s.players.filter(q => q.id !== p.id);
    const mine = new Set((p.ms || []).filter(Boolean).map(m => m.c).concat(p.last || []));
    const fresh = c.filter(q => !mine.has(q.id)); if (fresh.length) c = fresh;
    if (!c.length) return null;
    const lo = Math.min(...c.map(q => n[q.id]));
    return pickOne(c.filter(q => n[q.id] === lo), rnd).id;
  }
  const taken = p => new Set((p.ms || []).filter(Boolean).flatMap(m => [m.k].concat(m.d.map(d => d.k))));
  function decoy(s, p, lv, avoid, rnd) {
    const d = draw(s, p, lv, avoid, rnd), o = s.players.filter(q => q.id !== p.id);
    avoid.add(d.k);
    return targeted(d) ? { k: d.k, c: pickOne(o, rnd).id } : { k: d.k };
  }
  function deal(s, p, i, rnd) {
    p.ms = p.ms || [];
    const avoid = taken(p), old = p.ms[i], d = draw(s, p, SLOTS[i], avoid, rnd);
    if (old && old.c) p.last = [old.c];
    p.ms[i] = null;
    const m = { k: d.k };
    if (targeted(d)) m.c = target(s, p, rnd);
    avoid.add(d.k);
    s.used = (s.used || []).concat(d.k).slice(-600);
    m.d = []; for (let j = 0; j < DECOYS; j++) m.d.push(decoy(s, p, SLOTS[i], avoid, rnd));
    p.ms[i] = m;
  }
  const dealAll = (s, p, rnd) => { p.ms = []; SLOTS.forEach((_, i) => deal(s, p, i, rnd)); };
  // après un départ ou le retrait d'une mission perso : remplace ce qui n'a plus de sens
  function repair(s, rnd) {
    const bad = m => { const d = lookup(s, m.k); return !d || (targeted(d) && !player(s, m.c)); };
    s.players.forEach(p => (p.ms || []).forEach((m, i) => {
      if (bad(m)) return deal(s, p, i, rnd);
      m.d.forEach((x, j) => { if (bad(x)) m.d[j] = decoy(s, p, SLOTS[i], taken(p), rnd); });
    }));
  }

  /* ---------- Salle et joueurs ---------- */
  const blank = (id, name) => ({ id, name: clean(name), score: 0 });
  function reset(p) { p.score = 0; p.ok = 0; p.det = 0; p.gr = 0; p.par = 0; p.vic = 0; p.ms = []; p.last = []; p.swt = 0; p.acc = {}; }
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [blank(hostId, name)], settings: Object.assign({}, DEF), game: null, parties: 0, used: [], perso: [], gone: {} };
  }
  function join(s, id, name, now, rnd) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris : ajoute une initiale.');
    if (p) { p.name = n; return s; }
    if (s.players.length >= MAXP) throw uerr('La partie est complète (' + MAXP + ' joueurs).');
    const q = blank(id, n); s.players.push(q);
    if (s.gone) delete s.gone[id];
    if (s.game) { reset(q); if (playing(s)) dealAll(s, q, rnd || Math.random); }
    return s;
  }
  function removePlayer(s, id, now, rnd) {
    const p = player(s, id); if (!p) return s;
    s.gone = s.gone || {}; s.gone[id] = p.name;
    s.players = s.players.filter(q => q.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    if (!playing(s)) return s;
    // plus personne pour confirmer : on fait confiance
    const g = s.game;
    g.acc = accs(s).filter(c => c.a !== id && c.b !== id);
    g.claims.slice().forEach(c => { if (c.a === id) g.claims = g.claims.filter(x => x !== c); else if (c.b === id) settle(s, c, true, now, true); });
    if (s.players.length < 2) { s.game = null; return s; }
    repair(s, rnd || Math.random);
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s), b = v => v === true || v === 'true';
    for (const k in patch) {
      if (k === 'fete' || k === 'culot' || k === 'verif' || k === 'liste') st[k] = b(patch[k]);
      if (k === 'chg' && CHGS.includes(+patch[k])) st.chg = +patch[k];
      if (k === 'fin' && FINS.includes(patch[k])) st.fin = patch[k];
    }
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score || (b.ok || 0) - (a.ok || 0));

  /* ---------- Missions écrites par les joueurs ---------- */
  function addPerso(s, id, x, lv) {
    x = String(x || '').trim().replace(/\s+/g, ' ').slice(0, PERSOLEN);
    if (x.length < 6) throw uerr('Écris une mission un peu plus longue.');
    if (!SLOTS.includes(+lv)) throw uerr('Choisis un niveau.');
    s.perso = s.perso || [];
    if (s.perso.length >= MAXPERSO) throw uerr('Il y a déjà ' + MAXPERSO + ' missions maison.');
    if (s.perso.some(q => q.x.toLowerCase() === x.toLowerCase())) throw uerr('Cette mission existe déjà.');
    s.persoN = (s.persoN || 0) + 1;
    s.perso.push({ i: s.persoN, x, lv: +lv, by: id });
    return s;
  }
  function delPerso(s, id, i, rnd) {
    const q = (s.perso || []).find(q => q.i === +i); if (!q) return false;
    if (q.by !== id && s.hostId !== id) throw uerr('Ce n’est pas ta mission.');
    s.perso = s.perso.filter(z => z !== q);
    if (playing(s)) { s.game.claims = s.game.claims.filter(c => c.m.k !== persoKey(q.i)); repair(s, rnd || Math.random); }
    return s;
  }

  /* ---------- Partie ---------- */
  function start(s, now, end, rnd) {
    if (s.players.length < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs.');
    s.parties = (s.parties || 0) + 1;
    s.players.forEach(reset);
    s.gone = {};
    s.game = { n: s.parties, phase: 'play', at: now, end: end || null, claims: [], acc: [], hist: [], ev: 0 };
    s.players.forEach(p => dealAll(s, p, rnd || Math.random));
    return s;
  }
  function log(s, now, o) { const g = s.game; g.ev++; g.hist.push(Object.assign({ i: g.ev, t: now }, o)); if (g.hist.length > KEEP) g.hist.shift(); }
  const need = s => { if (!playing(s)) throw uerr('La partie est terminée.'); return s.game; };
  const accs = s => (s.game && s.game.acc) || [];          // accusations écrites en attente de réponse
  // on ne se débarrasse pas d'une mission pendant qu'on est accusé
  const free = (s, id) => { if (accs(s).some(c => c.b === id)) throw uerr('Réponds d’abord à l’accusation.'); };
  const slim = m => m.c ? { k: m.k, c: m.c } : { k: m.k };

  // « Mission réussie » : la cible confirme, ou un témoin pour les missions sans cible
  function claim(s, id, i, key, witness, now, rnd) {
    const g = need(s), p = player(s, id), m = p && p.ms[i];
    if (!m || m.k !== key) throw uerr('Cette mission vient de changer.');
    free(s, id);
    const b = m.c || witness, st = cfg(s);
    if (st.verif && (!b || b === id || !player(s, b))) throw uerr('Choisis un témoin.');
    const c = { i: ++g.ev, a: id, b: b && b !== id && player(s, b) ? b : null, m: slim(m), lv: SLOTS[i], at: now };
    if (st.verif) g.claims.push(c); else settle(s, c, true, now, true);
    deal(s, p, i, rnd || Math.random);
    return s;
  }
  function settle(s, c, yes, now, auto) {
    const g = s.game, a = player(s, c.a);
    g.claims = g.claims.filter(x => x.i !== c.i);
    if (!a) return;
    if (yes) { a.score += c.lv; a.ok++; const v = c.m.c && player(s, c.m.c); if (v) v.vic++; }
    log(s, now, { e: yes ? 'ok' : 'no', a: c.a, b: c.b, m: c.m, p: yes ? c.lv : 0, auto: auto ? 1 : 0 });
  }
  function answer(s, id, i, yes, now) {
    const g = need(s), c = g.claims.find(c => c.i === +i);
    if (!c) return false;
    if (c.b !== id) throw uerr('Ce n’est pas à toi de répondre.');
    settle(s, c, !!yes, now);
    return s;
  }

  /* ---------- Démasquer ---------- */
  const optId = m => m.k + '|' + (m.c || '');
  // les vraies missions de quelqu'un, mêlées aux leurres, toujours dans le même ordre
  function options(s, id) {
    const p = player(s, id); if (!p || !p.ms) return [];
    return p.ms.flatMap(m => [m].concat(m.d)).map(m => ({ o: optId(m), x: text(s, m), h: hash(id + optId(m)) }))
      .sort((a, b) => a.h < b.h ? -1 : 1);
  }
  const accuseAt = (p, b) => (p.acc && p.acc[b]) || 0;    // heure à partir de laquelle on peut l'accuser
  function accuse(s, a, b, o, now, rnd) {
    need(s);
    const A = player(s, a), B = player(s, b);
    if (!A || !B || a === b) throw uerr('Choisis quelqu’un d’autre.');
    if (now < accuseAt(A, b)) throw uerr('Tu viens de l’accuser, attends un peu.');
    if (!options(s, b).some(x => x.o === o)) throw uerr('Trop tard : ses missions viennent de changer.');
    A.acc = A.acc || {}; A.acc[b] = now + ACC_MS;
    verdict(s, A, B, B.ms.findIndex(m => optId(m) === o), now, rnd);
    return s;
  }
  // i = la mission trouvée (−1 : aucune) ; x = ce que l'accusateur avait écrit
  function verdict(s, A, B, i, now, rnd, x) {
    const w = x ? { x } : {};
    if (i < 0) {
      A.score += P.miss; A.par++;
      if (x) w.ms = B.ms.map(slim);                        // relu à la fin : on verra si l'accusé a été honnête
      log(s, now, Object.assign({ e: 'miss', a: A.id, b: B.id, p: P.miss }, w)); return;
    }
    A.score += P.bust; A.det++; B.score += P.caught; B.gr++;
    log(s, now, Object.assign({ e: 'bust', a: A.id, b: B.id, m: slim(B.ms[i]), p: P.bust }, w));
    deal(s, B, i, rnd || Math.random);
  }
  // accusation écrite : l'accusé répondra
  function guess(s, a, b, x, now) {
    const g = need(s), A = player(s, a);
    if (!A || !player(s, b) || a === b) throw uerr('Choisis quelqu’un d’autre.');
    x = String(x || '').trim().replace(/\s+/g, ' ').slice(0, PERSOLEN);
    if (x.length < 4) throw uerr('Écris ce que tu penses être sa mission.');
    if (accs(s).some(c => c.a === a && c.b === b)) throw uerr('Ta dernière accusation attend encore sa réponse.');
    if (now < accuseAt(A, b)) throw uerr('Tu viens de l’accuser, attends un peu.');
    A.acc = A.acc || {}; A.acc[b] = now + ACC_MS;
    g.acc = accs(s).concat({ i: ++g.ev, a, b, x, at: now });
    return s;
  }
  // key = clé de la mission trouvée, ou '' si l'accusateur s'est trompé
  function judge(s, id, i, key, now, rnd) {
    const g = need(s), c = accs(s).find(c => c.i === +i);
    if (!c) return false;
    if (c.b !== id) throw uerr('Ce n’est pas à toi de répondre.');
    const B = player(s, id), n = key ? B.ms.findIndex(m => m.k === key) : -1;
    if (key && n < 0) throw uerr('Cette mission vient de changer.');
    g.acc = accs(s).filter(x => x !== c);
    verdict(s, player(s, c.a), B, n, now, rnd, c.x);
    return s;
  }

  // changer une mission trop difficile
  const swapAt = (s, p) => p.swt ? p.swt + cfg(s).chg * 60000 : 0;   // heure à partir de laquelle on peut changer
  const every = s => { const n = cfg(s).chg; return n ? 'Un seul changement toutes les ' + n + ' minutes.' : ''; };
  function swap(s, id, i, key, now, rnd) {
    need(s);
    const p = player(s, id);
    if (!p || !p.ms[i] || p.ms[i].k !== key) return false;
    free(s, id);
    if (now < swapAt(s, p)) throw uerr(every(s));
    p.swt = now;
    deal(s, p, i, rnd || Math.random);
    return s;
  }
  // l'hôte tranche un litige
  function adjust(s, id, d) { const p = player(s, id); if (!p) return false; p.score += d > 0 ? 1 : -1; return s; }

  function setEnd(s, end) { need(s).end = end || null; return s; }
  // prochaine fois qu'il sera « HH:MM » à l'horloge de l'appareil
  function nextAt(hm, now) {
    if (!hm) return null;
    const d = new Date(now), [h, m] = hm.split(':').map(Number);
    d.setHours(h, m, 0, 0);
    if (d.getTime() <= now) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  function finish(s, now) {
    if (!playing(s)) return false;
    s.game.claims.slice().forEach(c => settle(s, c, true, now, true));
    s.game.acc = [];                                       // accusations sans réponse : sans effet
    s.game.phase = 'end'; s.game.endedAt = now;
    return s;
  }
  function toLobby(s) { s.game = null; s.players.forEach(p => { reset(p); }); return s; }

  // la partie doit-elle avancer d'elle-même à cette heure ?
  function due(s, now) {
    if (!s || !playing(s)) return false;
    const g = s.game;
    return (!!g.end && now >= g.end) || g.claims.some(c => now >= c.at + CLAIM_MS);
  }
  function tick(s, now) {
    if (!due(s, now)) return false;
    s.game.claims.slice().forEach(c => { if (now >= c.at + CLAIM_MS) settle(s, c, true, now, true); });
    if (s.game.end && now >= s.game.end) finish(s, now);
    return s;
  }

  /* ---------- Nouvelles, bilan ---------- */
  // ce qui est arrivé à un joueur par la main des autres, depuis l'évènement n° seen
  function news(s, id, seen) {
    if (!s.game) return [];
    return s.game.hist.filter(h => h.i > seen && ((h.a === id && (h.e === 'ok' || h.e === 'no' || h.x)) || (h.b === id && (h.e === 'bust' || h.e === 'miss'))));
  }
  function awards(s) {
    const out = [], top = (k, f, t, v) => {
      const mx = Math.max(0, ...s.players.map(p => p[f] || 0)); if (!mx) return;
      out.push({ k, t, who: s.players.filter(p => (p[f] || 0) === mx).map(p => p.id), v: v(mx) });
    };
    const pl = (n, w, e) => n + ' ' + w + (n > 1 ? 's' : '') + (e ? ' ' + e + (n > 1 ? 's' : '') : '');
    top('ok', 'ok', 'Agent de l’année', n => pl(n, 'mission', 'réussie'));
    top('det', 'det', 'Fin limier', n => pl(n, 'agent', 'démasqué'));
    top('gr', 'gr', 'Couverture grillée', n => 'démasqué·e ' + n + ' fois');
    top('vic', 'vic', 'Pigeon en chef', n => 'piégé·e ' + n + ' fois');
    top('par', 'par', 'Parano de la soirée', n => pl(n, 'fausse') + ' ' + (n > 1 ? 'accusations' : 'accusation'));
    return out;
  }

  // « Léa », « Léa et Tom », « Léa, Tom et Zoé »
  const listNames = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1];

  const MS = { listNames, MINP, MAXP, SLOTS, P, LEVELS, DEF, FINS, CLAIM_MS, CHGS, ACC_MS, MAXPERSO, PERSOLEN, catalog, lookup, fill, text, newRoom, join, rename: join, removePlayer, setSettings, cfg, ranking, player, nameOf, playing, addPerso, delPerso, start, claim, answer, options, optId, accs, guess, judge, accuse, accuseAt, swap, swapAt, every, adjust, setEnd, nextAt, finish, toLobby, due, tick, news, awards };
  if (typeof module !== 'undefined') module.exports = MS;
  root.MS = MS;
})(typeof window !== 'undefined' ? window : globalThis);
