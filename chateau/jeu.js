/* Meurtre au Château de Brume-Verre — règles (fonctions pures sur l'état, testées par tests/chateau.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction). Les heures sont celles du serveur.

   Déroulé : fiches → (soiree → conseil → vote → verdict) × actes → final → epilogue.
   - soiree : on circule, on vole, on fait chanter ; la meute élimine d'un clin d'œil ou d'un billet, dans la limite de son quota.
   - conseil : morts annoncées, deux indices dévoilés, débat. vote : un joueur part dans la tour, son camp est révélé.
   - final : accusation de l'Empoisonneur (seuls les vivants décident, les fantômes parient) + voix pour le meilleur rôle.
   Joueur : { id, dev (appareil), name, c (personnage), pref }. L'hôte (hostId = appareil) peut animer sans jouer. */
(function (root) {
  const H = root.CHATEAU;
  const MINP = 6, MAXP = H.PERSOS.length;
  const DEF = { acts: 4, wolves: 0, pace: 'soiree' };
  const PACE = {
    court: { n: 'Rapide', s: 10, c: 6 }, soiree: { n: 'Soirée', s: 20, c: 10 },
    long: { n: 'Tranquille', s: 35, c: 12 }, libre: { n: 'Sans chrono', s: 0, c: 0 }
  };
  const ACTS = [3, 4, 5];
  const WOLVES = [0, 1, 2, 3, 4, 5];
  const TRIES = 5;           // essais de code de vol par acte
  const BILLET = [60000, 150000]; // un billet mortel arrive avec un délai, pour ne pas trahir l'expéditeur
  const PTS = { camp: 3, obj: 3, alive: 1, vote: 1, poison: 2, wink: 1, role: 2 };

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Invité';
  const player = (s, id) => s.players.find(p => p.id === id);
  const byDev = (s, dev) => s.players.find(p => p.dev === dev);
  const perso = (s, id) => { const p = player(s, id); return p ? H.PERSOS[p.c] : null; };
  const nameOf = (s, id) => { const p = player(s, id); return p ? H.PERSOS[p.c].n + ' (' + p.name + ')' : '?'; };
  const cfg = s => Object.assign({}, DEF, s.settings);
  const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
  const shuffle = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const isWolf = (g, id) => !!(g.roles[id] && g.roles[id].w);
  const alive = s => s.players.filter(p => s.game.roles[p.id] && !s.game.dead[p.id]).map(p => p.id);
  const wolves = s => Object.keys(s.game.roles).filter(id => isWolf(s.game, id));
  const autoWolves = n => n <= 7 ? 1 : n <= 12 ? 2 : n <= 22 ? 3 : 4;
  const nbWolves = (s, n) => { const w = cfg(s).wolves; return w ? Math.min(w, Math.max(1, Math.floor((n - 1) / 3))) : autoWolves(n); };
  const need = g => Math.floor(g.nw / 2) + 1; // plus de la moitié de la meute : premier objectif des invités (le second : nommer l'Empoisonneur, un seul suffit)

  /* ---------- Salle, personnages ---------- */
  function newRoom(code, dev, name, now) {
    return { code, v: 1, ts: now || 0, hostId: dev, hostName: clean(name), people: { [dev]: { name: clean(name) } }, players: [], settings: Object.assign({}, DEF), game: null, parties: 0 };
  }
  const isMJ = (s, dev) => s.hostId === dev && !byDev(s, dev);
  function freePersos(s) { const used = new Set(s.players.map(p => p.c)); return H.PERSOS.map((_, i) => i).filter(i => !used.has(i)); }
  function join(s, dev, name, pref, now, rnd) {
    rnd = rnd || Math.random;
    const n = clean(name), p = byDev(s, dev);
    if (s.players.some(x => x.dev !== dev && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris. Si c’est toi, touche « Reprendre ma place ».');
    if (p) { p.name = n; return p; }
    if (s.players.length >= MAXP) throw uerr('Le château est complet (' + MAXP + ' invités).');
    const g = s.game;
    if (g && (g.phase === 'final' || g.phase === 'epilogue')) throw uerr('La soirée se termine : attends la prochaine partie.');
    const free = freePersos(s), liked = free.filter(i => H.PERSOS[i].g === pref);
    const q = { id: 'j' + Math.floor(rnd() * 1e9).toString(36) + s.players.length, dev, name: n, pref: pref || '', c: pick(liked.length ? liked : free, rnd) };
    s.players.push(q);
    if (g) lateJoin(s, q, rnd);
    return q;
  }
  function setPerso(s, id, c) {
    if (s.game) throw uerr('Les rôles sont déjà distribués.');
    if (!freePersos(s).includes(+c)) throw uerr('Ce personnage vient d’être pris.');
    player(s, id).c = +c;
  }
  // changement de téléphone ou de navigateur : on reprend sa place
  function reclaim(s, dev, id) {
    if (byDev(s, dev)) throw uerr('Tu as déjà un personnage.');
    const p = player(s, id); if (!p) throw uerr('Personnage introuvable.');
    if (s.hostId === p.dev) s.hostId = dev;
    p.dev = dev;
  }
  function takeHost(s, dev, name) {
    s.hostId = dev; const p = byDev(s, dev);
    s.hostName = p ? p.name : clean(name);
    s.people = { [dev]: { name: s.hostName } };
  }
  function removePlayer(s, id, now, rnd) {
    const g = s.game, p = player(s, id); if (!p) return s;
    if (!g) { s.players = s.players.filter(x => x.id !== id); return s; }
    if (g.phase === 'epilogue') return s;
    if (!g.dead[id]) {
      g.dead[id] = { act: g.act, how: 'depart', at: now || 0 };
      g.pend = g.pend.filter(x => x.v !== id && x.by !== id);
      delete g.votes[id];
      for (const k in g.votes) if (g.votes[k] === id) delete g.votes[k];
    } else g.dead[id].left = true;
    // ceux qui le visaient reçoivent une autre cible
    for (const k in g.roles) { const o = g.roles[k].obj; if (o && o.x === id && !o.done && k !== id) giveGoal(s, k, rnd || Math.random, o.k === 'perte' || o.k === 'protege' ? 'vol' : o.k); }
    if (g.phase !== 'final') checkEnd(s, now || 0);
    if (g.phase === 'vote' && voted(s)) closeVote(s, now || 0);
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    if (ACTS.includes(+patch.acts)) st.acts = +patch.acts;
    if (patch.wolves != null && WOLVES.includes(+patch.wolves)) st.wolves = +patch.wolves;
    if (PACE[patch.pace]) st.pace = patch.pace;
  }

  /* ---------- Distribution ---------- */
  function freshCode(g, rnd) {
    const used = new Set(Object.values(g.roles).map(r => r.code)); let c;
    do c = String(100 + Math.floor(rnd() * 900)); while (used.has(c));
    return c;
  }
  function giveGoal(s, id, rnd, kind) {
    const g = s.game, r = g.roles[id];
    const taken = {}; for (const k in g.roles) { const o = g.roles[k].obj; if (o && k !== id) taken[o.x] = (taken[o.x] || 0) + 1; }
    let c = s.players.map(p => p.id).filter(x => x !== id && g.roles[x] && !(g.dead[x] && (g.dead[x].left || g.dead[x].how === 'depart')));
    if (kind === 'perte' || kind === 'protege') c = c.filter(x => !g.dead[x]);
    if (!c.length) return;
    const low = Math.min(...c.map(x => taken[x] || 0));
    r.obj = { k: kind, x: pick(c.filter(x => (taken[x] || 0) === low), rnd) };
    if (kind === 'scene') r.obj.i = Math.floor(rnd() * H.SCENES.length);
  }
  function start(s, now, rnd) {
    rnd = rnd || Math.random;
    const n = s.players.length;
    if (n < MINP) throw uerr('Il faut au moins ' + MINP + ' invités.');
    const st = cfg(s), ids = shuffle(s.players.map(p => p.id), rnd), nw = nbWolves(s, n);
    const W = ids.slice(0, nw), I = ids.slice(nw);
    const g = s.game = {
      act: 0, acts: st.acts, pace: st.pace, phase: 'fiches', t0: now, nw, n0: n, roles: {}, poison: W[0], ready: {}, dead: {}, pend: [], bites: {},
      ind: [], votes: {}, hist: [], claims: [], log: [], den: [], fin: { acc: {}, rp: {} }, outcome: null, res: null, ann: null
    };
    s.parties = (s.parties || 0) + 1;
    // boissons, réparties également ; lieux des innocents par petits groupes
    const b0 = Math.floor(rnd() * 3); shuffle(ids, rnd).forEach((id, i) => { g.roles[id] = { w: false, bois: (b0 + i) % 3 }; });
    const nl = Math.max(2, Math.min(H.LIEUX.length, Math.round(I.length / 3.2))), L = shuffle(H.LIEUX.map((_, i) => i), rnd).slice(0, nl);
    shuffle(I, rnd).forEach((id, i) => { g.roles[id].lieu = L[i % nl]; });
    W.forEach(id => { const r = g.roles[id]; r.w = true; r.lieu = pick(L, rnd); r.cov = (r.bois + 1 + Math.floor(rnd() * 2)) % 3; });
    ids.forEach(id => { g.roles[id].code = freshCode(g, rnd); });
    // témoignages : d'abord ceux qui aident (la boisson de l'Empoisonneur, d'un autre loup), puis alibis confirmés, puis rien
    const wit = shuffle(I, rnd), seen = new Set();
    const drink = (id, x) => { g.roles[id].tem = { k: 'boit', x, b: g.roles[x].bois }; };
    drink(wit.shift(), g.poison);
    if (nw > 1 && wit.length > 4) drink(wit.shift(), W[1 + Math.floor(rnd() * (nw - 1))]);
    let vouch = Math.round(I.length * .45);
    for (const id of wit) {
      const r = g.roles[id];
      const mates = I.filter(x => x !== id && g.roles[x].lieu === r.lieu && !seen.has(x));
      if (vouch > 0 && mates.length) { const x = pick(mates, rnd); seen.add(x); vouch--; r.tem = { k: 'vu', x }; }
      else if (rnd() < .5) drink(id, pick(ids.filter(x => x !== id), rnd));
      else r.tem = { k: 'rien', i: Math.floor(rnd() * H.RIENS.length) };
    }
    // objectifs personnels
    const kinds = ['vol', 'chantage', 'scene', 'vol', 'chantage', 'scene', 'vol', 'chantage', 'protege', 'perte'];
    shuffle(I, rnd).forEach((id, i) => giveGoal(s, id, rnd, kinds[i % kinds.length]));
    W.forEach((id, i) => giveGoal(s, id, rnd, ['vol', 'chantage', 'scene'][i % 3]));
    return s;
  }
  function lateJoin(s, p, rnd) {
    const g = s.game;
    g.roles[p.id] = { w: false, bois: Math.floor(rnd() * 3), lieu: -1, tem: { k: 'retard' }, code: freshCode(g, rnd) };
    g.n0++;
    giveGoal(s, p.id, rnd, pick(['vol', 'chantage', 'scene'], rnd));
  }
  const setReady = (s, id) => { if (s.game && s.game.phase === 'fiches') s.game.ready[id] = 1; };

  /* ---------- La meute ---------- */
  function quota(s) { const g = s.game; return g.act <= 1 || alive(s).length < 12 ? 1 : 2; }
  const bitesLeft = s => { const g = s.game; return g.phase === 'soiree' ? Math.max(0, (g.quota || 1) - (g.bites[g.act] || 0)) : 0; };
  function bite(s, by, v, mode, now, rnd) {
    const g = s.game;
    if (g.phase !== 'soiree') throw uerr('La meute ne chasse que pendant la soirée.');
    if (!isWolf(g, by) || g.dead[by]) throw uerr('Tu ne peux pas faire ça.');
    if (!g.roles[v] || g.dead[v] || g.pend.some(x => x.v === v)) throw uerr('Cette personne est déjà condamnée.');
    if (isWolf(g, v)) throw uerr('On ne mange pas la meute.');
    if (!bitesLeft(s)) throw uerr('La meute a assez mangé pour cet acte.');
    g.bites[g.act] = (g.bites[g.act] || 0) + 1;
    const at = mode === 'clin' ? now : now + Math.round(BILLET[0] + (rnd || Math.random)() * (BILLET[1] - BILLET[0]));
    g.pend.push({ v, by, mode, at });
    deliver(s, now);
  }
  const due = (s, now) => !!(s && s.game && s.game.pend.some(x => x.at <= now));
  function deliver(s, now, all) {
    const g = s.game; let n = 0;
    g.pend = g.pend.filter(x => {
      if (!all && x.at > now) return true;
      if (!g.dead[x.v]) g.dead[x.v] = { act: g.act, how: 'loup', by: x.by, mode: x.mode, at: Math.min(x.at, now) };
      n++; return false;
    });
    return n > 0;
  }
  // la victime prévient qu'elle a lu ; elle confirme aussi si le clin d'œil a vraiment eu lieu
  function ackDeath(s, id, wink) { const d = s.game.dead[id]; if (d) { d.ack = 1; if (d.mode === 'clin' && wink != null) d.wink = !!wink; } }
  function howl(s, id, txt, now) {
    const g = s.game; txt = String(txt || '').trim().slice(0, 160);
    if (!txt || !isWolf(g, id) || g.dead[id]) return false;
    g.den.push({ p: id, x: txt, t: now }); g.den = g.den.slice(-12);
  }

  /* ---------- Objectifs personnels ---------- */
  function goalOpen(s, id, kind) {
    const g = s.game, o = g && g.roles[id] && g.roles[id].obj;
    if (!o || o.k !== kind || o.done) throw uerr('Cet objectif n’est plus en cours.');
    if (!['soiree', 'conseil', 'verdict'].includes(g.phase)) throw uerr('Attends la reprise de la soirée.');
    return o;
  }
  function steal(s, id, code, now) {
    const g = s.game, o = goalOpen(s, id, 'vol');
    if (o.ta !== g.act) { o.ta = g.act; o.tn = 0; }
    if (o.tn >= TRIES) throw uerr('Trop d’essais : reviens au prochain acte.');
    if (String(code).trim() !== g.roles[o.x].code) { o.tn++; return false; }
    o.done = g.act || 1; g.log.push({ act: g.act, k: 'vol', x: o.x, t: now }); return true;
  }
  // quatre secrets possibles, dont le vrai (ordre stable)
  function secretChoices(s, id) {
    const p = player(s, s.game.roles[id].obj.x), n = H.PERSOS.length, base = p.c, k = player(s, id).c + 1;
    const out = [base]; for (let i = 1; out.length < 4; i++) { const c = (base + i * (3 + k % 5) + k) % n; if (!out.includes(c)) out.push(c); else if (i > 60) { const f = H.PERSOS.findIndex((_, j) => !out.includes(j)); out.push(f); } }
    return out.sort((a, b) => ((a * 7 + k) % n) - ((b * 7 + k) % n));
  }
  function blackmail(s, id, c, now) {
    const g = s.game, o = goalOpen(s, id, 'chantage');
    if (o.ta === g.act) throw uerr('Une seule tentative par acte.');
    o.ta = g.act;
    if (+c !== player(s, o.x).c) return false;
    o.done = g.act || 1; g.log.push({ act: g.act, k: 'chantage', x: o.x, t: now }); return true;
  }
  function claim(s, id) {
    const g = s.game, o = goalOpen(s, id, 'scene');
    if (g.claims.some(c => c.from === id)) throw uerr('Ta demande est déjà partie.');
    g.claims.push({ from: id, to: o.x, i: o.i });
  }
  function answer(s, id, from, yes) {
    const g = s.game, c = g.claims.find(x => x.from === from && x.to === id); if (!c) return false;
    g.claims = g.claims.filter(x => x !== c);
    const o = g.roles[from].obj;
    if (yes && o.k === 'scene' && o.x === id) o.done = g.act || 1; else o.no = (o.no || 0) + 1;
  }
  function goalDone(s, id) {
    const g = s.game, o = g.roles[id].obj; if (!o) return false;
    if (o.k === 'protege') return !g.dead[o.x];
    if (o.k === 'perte') return !!g.dead[o.x] && g.dead[o.x].how !== 'depart';
    return !!o.done;
  }

  /* ---------- Indices : données ici, texte dans clue() ---------- */
  function makeClues(s, rnd) {
    const g = s.game, a = g.act, pp = perso(s, g.poison), r = g.roles[g.poison], out = [];
    if (a === 1) out.push({ k: 'aile', v: pp.a });
    else if (a === 2) out.push({ k: 'mains', v: pp.m });
    else if (a === 3) out.push({ k: 'bois', v: r.bois });
    else if (a === 4) out.push({ k: 'pieds', v: pp.b });
    else out.push({ k: 'liste', ids: shuffle([g.poison].concat(shuffle(Object.keys(g.roles).filter(x => x !== g.poison && !g.ind.some(c => c.k === 'sauf' && c.ids.includes(x))), rnd).slice(0, 2)), rnd) });
    const A = alive(s), W = A.filter(x => isWolf(g, x)), I = shuffle(A.filter(x => !isWolf(g, x)), rnd);
    if (W.length) {
      const list = n => ({ k: 'meute', ids: shuffle([pick(W, rnd)].concat(I.slice(0, n - 1)), rnd) });
      if (a === 1) out.push(list(Math.max(3, Math.round(A.length / 4))));
      else if (a === 2 || a === 5) out.push({ k: 'sauf', ids: I.slice(0, A.length >= 10 ? 2 : 1) });
      else if (a === 3) { const t = pick(['a', 'm', 'b'], rnd); out.push({ k: 'compte', t, n: W.filter(x => perso(s, x)[t]).length, tot: W.length }); }
      else out.push(list(3));
    }
    return out.map(c => Object.assign(c, { act: a }));
  }
  function et(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1]; }
  function clue(s, c) {
    const L = (c.ids || []).map(id => nameOf(s, id));
    switch (c.k) {
      case 'aile': return { t: 'La clé sous le pupitre', x: 'Une clé de chambre a glissé derrière le pupitre du commissaire-priseur. Sur l’étiquette, un numéro et une direction.', s: 'L’Empoisonneur loge dans l’aile ' + (c.v ? 'Ouest' : 'Est') + '.' };
      case 'mains': return { t: 'Le verre du mort', x: c.v ? 'Le verre a été essuyé au coton. Un fil blanc est resté accroché au pied : celui d’un gant.' : 'Une empreinte de pouce, nette, sur le pied du verre. Ce n’est pas celle de la victime.', s: c.v ? 'L’Empoisonneur porte des gants.' : 'L’Empoisonneur a les mains nues.' };
      case 'bois': return { t: 'La tache sur la nappe', x: 'Quelqu’un a posé son propre verre à côté de celui de la victime. Le rond humide n’a pas menti.', s: 'L’Empoisonneur buvait ' + H.BOISSONS[c.v] + '.' };
      case 'pieds': return { t: 'La trace dans le couloir', x: c.v ? 'Dans la poussière du passage de service, une semelle crantée, profonde, pressée.' : 'Dans la poussière du passage de service, une semelle lisse et étroite, presque élégante.', s: 'L’Empoisonneur porte des ' + (c.v ? 'bottes' : 'souliers') + '.' };
      case 'liste': return { t: 'La lettre à demi brûlée', x: 'Dans l’âtre, un message destiné à la victime : « Méfiez-vous de… » La suite est mangée par le feu, trois noms restent possibles.', s: 'L’Empoisonneur est l’une de ces trois personnes : ' + et(L) + '.' };
      case 'meute': return { t: 'Des poils sur un manteau', x: 'Au vestiaire, un pan de tissu couvert de poils gris. Plusieurs manteaux étaient pendus ensemble.', s: 'Au moins un loup-garou parmi : ' + et(L) + '.' };
      case 'sauf': return { t: 'Le test de l’argent', x: 'Le dessert a été servi avec les couverts en argent du comte. Certaines mains n’ont pas brûlé.', s: (L.length > 1 ? 'Ces personnes ne sont pas des loups-garous : ' : 'Cette personne n’est pas un loup-garou : ') + et(L) + '.' };
      case 'compte': { const w = { a: 'logent dans l’aile Ouest', m: 'portent des gants', b: 'portent des bottes' }[c.t], w1 = { a: 'loge dans l’aile Ouest', m: 'porte des gants', b: 'porte des bottes' }[c.t];
        return { t: 'Le récit du garde-chasse', x: 'Le garde-chasse a vu la meute traverser le parc sous la lune, avant de fuir. Il a eu le temps de compter.', s: 'Loups-garous encore en liberté : ' + c.tot + '. Parmi eux, ' + (c.n === 0 ? 'aucun ne ' + w1.replace(/des /, 'de ') : c.n + ' ' + (c.n > 1 ? w : w1)) + '.' }; }
    }
    return { t: '', x: '', s: '' };
  }

  /* ---------- Déroulé ---------- */
  function setPhase(g, phase, now) { g.phase = phase; g.t0 = now; }
  function span(g) { const p = PACE[g.pace] || PACE.soiree; return (g.phase === 'soiree' ? p.s : g.phase === 'conseil' ? p.c : 0) * 60000; }
  // from : phase vue par celui qui appuie, pour qu'un double appui n'avance pas de deux étapes
  function next(s, now, from, rnd) {
    rnd = rnd || Math.random;
    const g = s.game; if (!g || (from && g.phase + g.act !== from)) return false;
    switch (g.phase) {
      case 'fiches': case 'verdict':
        if (g.phase === 'verdict' && (g.outcome || g.act >= g.acts)) { setPhase(g, 'final', now); break; }
        g.act++; g.votes = {}; g.quota = quota(s); setPhase(g, 'soiree', now); break;
      case 'soiree':
        deliver(s, now, true);
        if (checkEnd(s, now)) break;
        g.ind = g.ind.concat(makeClues(s, rnd)); setPhase(g, 'conseil', now); break;
      case 'conseil': g.votes = {}; setPhase(g, 'vote', now); break;
      case 'vote': closeVote(s, now); break;
      case 'final': closeFinal(s, now); break;
      default: return false;
    }
  }
  // la partie bascule : toute la meute démasquée, ou les loups aussi nombreux que les invités
  function checkEnd(s, now) {
    const g = s.game; if (g.outcome || g.phase === 'fiches' && !Object.keys(g.dead).length) return !!g.outcome;
    const A = alive(s), w = A.filter(x => isWolf(g, x)).length;
    if (!w) g.outcome = { camp: 'invites', why: 'meute' };
    else if (w >= A.length - w) g.outcome = { camp: 'loups', why: 'nombre' };
    if (g.outcome && g.phase !== 'verdict') { g.pend = []; setPhase(g, 'final', now); }
    return !!g.outcome;
  }
  const voted = s => alive(s).every(id => s.game.votes[id] != null);
  function vote(s, id, x, now) {
    const g = s.game; if (g.phase !== 'vote' || g.dead[id] || !g.roles[id]) return false;
    if (x !== '-' && (x === id || !g.roles[x] || g.dead[x])) return false;
    if (g.votes[id] === x) return false;
    g.votes[id] = x;
    if (voted(s)) closeVote(s, now);
  }
  function tally(v) {
    const c = {}; for (const k in v) if (v[k] !== '-') c[v[k]] = (c[v[k]] || 0) + 1;
    const o = Object.keys(c).sort((a, b) => c[b] - c[a]), tie = o.length > 1 && c[o[0]] === c[o[1]];
    return { count: c, order: o, tie, top: o.length && !tie ? o[0] : null };
  }
  function closeVote(s, now) {
    const g = s.game, t = tally(g.votes);
    if (t.top) g.dead[t.top] = { act: g.act, how: 'vote', at: now, ack: 1 };
    g.hist.push({ act: g.act, count: t.count, votes: g.votes, out: t.top, tie: t.tie, wolf: t.top ? isWolf(g, t.top) : false });
    setPhase(g, 'verdict', now); checkEnd(s, now);
  }
  function finalVote(s, id, what, x) {
    const g = s.game; if (g.phase !== 'final' || !g.roles[id] || !g.roles[x] || (what !== 'acc' && what !== 'rp') || x === id) return false;
    g.fin[what][id] = x;
  }
  const finalReady = s => { const g = s.game; return Object.keys(g.roles).filter(id => !(g.dead[id] && (g.dead[id].how === 'depart' || g.dead[id].left))).every(id => g.fin.acc[id] && g.fin.rp[id]); };
  function closeFinal(s, now) {
    const g = s.game, A = alive(s), acc = {};
    A.forEach(id => { if (g.fin.acc[id]) acc[id] = g.fin.acc[id]; });
    const t = tally(acc), caught = g.hist.filter(h => h.wolf).length + Object.keys(g.dead).filter(id => g.dead[id].how === 'depart' && isWolf(g, id)).length;
    const a = caught >= need(g), b = t.top === g.poison;
    const out = g.outcome || (a || b ? { camp: 'invites', why: 'objectifs' } : { camp: 'loups', why: 'objectifs' });
    const role = tally(g.fin.rp).count, pts = {}, det = {};
    for (const id in g.roles) {
      const w = isWolf(g, id), d = det[id] = {};
      if ((out.camp === 'loups') === w) d.camp = PTS.camp;
      if (goalDone(s, id)) d.obj = PTS.obj;
      if (!g.dead[id]) d.alive = PTS.alive;
      const good = w ? 0 : g.hist.filter(h => h.votes[id] && isWolf(g, h.votes[id])).length; if (good) d.vote = good * PTS.vote;
      if (!w && g.fin.acc[id] === g.poison) d.poison = PTS.poison;
      const winks = Object.keys(g.dead).filter(v => g.dead[v].by === id && g.dead[v].wink).length; if (winks) d.wink = winks * PTS.wink;
      if (role[id]) d.role = role[id] * PTS.role;
      pts[id] = Object.values(d).reduce((x, y) => x + y, 0);
    }
    const order = Object.keys(pts).sort((x, y) => pts[y] - pts[x] || (role[y] || 0) - (role[x] || 0));
    const best = order.filter(id => pts[id] === pts[order[0]] && (role[id] || 0) === (role[order[0]] || 0));
    g.res = { camp: out.camp, why: out.why, a, b, caught, accused: t.top, tie: t.tie, count: t.count, role, pts, det, order, title: best };
    setPhase(g, 'epilogue', now);
  }
  function announce(s, txt, now) { s.game.ann = { x: String(txt || '').trim().slice(0, 240), t: now }; }
  function toLobby(s) { s.game = null; }

  root.Chateau = {
    MINP, MAXP, DEF, PACE, ACTS, WOLVES, TRIES, PTS, player, byDev, perso, nameOf, cfg, isWolf, alive, wolves, nbWolves, need, newRoom, isMJ, freePersos, join, setPerso, reclaim,
    takeHost, removePlayer, setSettings, start, setReady, bitesLeft, bite, due, deliver, ackDeath, howl, steal, secretChoices, blackmail, claim, answer, goalDone, clue, et, span, next,
    voted, vote, tally, finalVote, finalReady, announce, toLobby
  };
})(typeof window !== 'undefined' ? window : globalThis);
