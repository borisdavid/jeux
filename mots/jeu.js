/* Qui est l’espion ? : règles du jeu (fonctions pures sur l'état de la partie).
   Rôles : Initié (mot de la majorité), Sosie (mot proche, ne sait pas qu'il est Sosie), Fantôme (aucun mot, bluffe).
   Les fonctions modifient l'objet reçu (une copie fournie par l'appli) et lèvent { user: true, message } si l'action est refusée. */
(function (root) {
  const MotsLib = typeof module !== 'undefined' && module.exports ? require('./mots.js') : root.Mots;

  const ROLES = {
    init: { nom: 'Initié', pl: 'Initiés', art: 'un Initié' },
    sosie: { nom: 'Sosie', pl: 'Sosies', art: 'un Sosie' },
    fantome: { nom: 'Fantôme', pl: 'Fantômes', art: 'le Fantôme' }
  };
  const POINTS = { init: 2, sosie: 5, fantome: 6, devine: 8 };

  function err(message) { const e = new Error(message); e.user = true; return e; }
  const player = (s, id) => s.players.find(p => p.id === id) || null;
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };

  /* Petit brouillage des secrets (mots et rôles) pour qu'ils ne se lisent pas d'un coup d'œil dans la base. */
  function b64(bytes) { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); }
  function unb64(t) { const s = atob(t); return Uint8Array.from(s, c => c.charCodeAt(0)); }
  function enc(obj, k) {
    const d = new TextEncoder().encode(JSON.stringify(obj)), kb = new TextEncoder().encode('fs:' + k);
    return b64(d.map((b, i) => b ^ kb[i % kb.length]));
  }
  function dec(t, k) {
    try { const d = unb64(t), kb = new TextEncoder().encode('fs:' + k); return JSON.parse(new TextDecoder().decode(d.map((b, i) => b ^ kb[i % kb.length]))); }
    catch (e) { return null; }
  }
  // clé de brouillage : numéro de manche (+ nombre de changements de mot)
  const kk = r => r.n + (r.rew ? '.' + r.rew : '');
  function secret(s, id) { return s.round && s.round.sec && s.round.sec[id] ? dec(s.round.sec[id], id + kk(s.round)) : null; }
  function words(s) { return s.round ? dec(s.round.words, 'mots' + kk(s.round) + s.code) : null; }

  function newRoom(code, hostId, name, now) {
    return { v: 1, code, hostId, created: now || Date.now(), players: [{ id: hostId, name: clean(name), score: 0 }], settings: { sosies: null, fantome: null, cats: null, tours: 1 }, used: [], round: null, manches: 0 };
  }
  function clean(n) { n = String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18); if (!n) throw err('Choisis un prénom.'); return n; }

  function join(s, id, name) {
    if (player(s, id)) return s;
    name = clean(name);
    if (s.players.some(p => p.name.toLowerCase() === name.toLowerCase())) throw err('Ce prénom est déjà pris à cette table.');
    if (s.players.length >= 20) throw err('La partie est complète (20 joueurs).');
    s.players.push({ id, name, score: 0 });
    return s;
  }

  function rename(s, id, name) {
    const p = player(s, id); if (!p) return s; name = clean(name);
    if (s.players.some(q => q.id !== id && q.name.toLowerCase() === name.toLowerCase())) throw err('Ce prénom est déjà pris.');
    p.name = name; return s;
  }

  // Combien de Sosies et de Fantôme pour n joueurs
  function auto(n) {
    if (n <= 4) return { sosies: 1, fantome: 0 };
    if (n <= 6) return { sosies: 1, fantome: 1 };
    if (n <= 9) return { sosies: 2, fantome: 1 };
    return { sosies: 3, fantome: 1 };
  }
  function compo(s, n) {
    n = n == null ? s.players.length : n;
    const a = auto(n), st = s.settings || {};
    let so = st.sosies == null ? a.sosies : st.sosies;
    let fa = st.fantome == null ? a.fantome : (st.fantome ? 1 : 0);
    const max = Math.max(1, Math.floor((n - 1) / 2));
    while (so + fa > max && so > 0 && so >= fa) so--;
    while (so + fa > max && fa > 0) fa--;
    if (so + fa === 0) so = 1;
    return { n, sosies: so, fantome: fa, init: n - so - fa };
  }

  function setSettings(s, patch) {
    if (s.round && s.round.phase !== 'end') throw err('Attends la fin de la manche pour changer les réglages.');
    s.settings = Object.assign({}, s.settings, patch);
    return s;
  }

  function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- Paires de mots et corrections partagées ----------
     fix = { edit: { 'Catégorie§motA|motB': null (supprimée) | { a, b, cat? } }, add: [{ id, cat, a, b }] } */
  const keyOf = (a, b, cat) => cat + '§' + a + '|' + b;
  // empreinte d'une paire (les paires déjà jouées sont mémorisées sans dévoiler les mots)
  const hashKey = k => { let h = 5381; for (const c of k) h = (h * 33 + c.codePointAt(0)) >>> 0; return h.toString(36); };
  function pairs(fix, cats) {
    fix = fix || {};
    const edit = fix.edit || {}, out = [];
    for (const p of MotsLib.LISTE) {
      const k = keyOf(p.a, p.b, p.cat);
      if (k in edit && edit[k] === null) continue;
      const e = edit[k];
      out.push({ key: k, cat: (e && e.cat) || p.cat, a: e ? e.a : p.a, b: e ? e.b : p.b, edited: !!e, orig: p });
    }
    for (const x of fix.add || []) out.push({ key: 'x:' + x.id, cat: x.cat, a: x.a, b: x.b, added: true });
    return cats ? out.filter(p => cats.includes(p.cat)) : out;
  }
  function checkPair(a, b) {
    a = String(a || '').trim().replace(/\s+/g, ' ').slice(0, 40); b = String(b || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!a || !b) throw err('Remplis les deux mots.');
    if (norm(a) === norm(b)) throw err('Les deux mots doivent être différents.');
    return { a, b };
  }
  // modifications de la liste partagée (fix est modifié et renvoyé)
  function fixEdit(fix, key, a, b) {
    fix = fix || {}; fix.edit = fix.edit || {}; fix.add = fix.add || [];
    const w = checkPair(a, b);
    if (key.startsWith('x:')) { const x = fix.add.find(y => 'x:' + y.id === key); if (!x) throw err('Paire introuvable.'); x.a = w.a; x.b = w.b; return fix; }
    const o = MotsLib.LISTE.find(p => keyOf(p.a, p.b, p.cat) === key);
    if (o && o.a === w.a && o.b === w.b) delete fix.edit[key]; else fix.edit[key] = w;
    return fix;
  }
  function fixDelete(fix, key) {
    fix = fix || {}; fix.edit = fix.edit || {}; fix.add = fix.add || [];
    if (key.startsWith('x:')) fix.add = fix.add.filter(y => 'x:' + y.id !== key); else fix.edit[key] = null;
    return fix;
  }
  function fixRestore(fix, key) { if (fix && fix.edit) delete fix.edit[key]; return fix; }
  function fixAdd(fix, cat, a, b, id) {
    fix = fix || {}; fix.edit = fix.edit || {}; fix.add = fix.add || [];
    const w = checkPair(a, b);
    if (!cat) throw err('Choisis une catégorie.');
    fix.add.push({ id: id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cat: String(cat).slice(0, 40), a: w.a, b: w.b });
    return fix;
  }

  // paire de mots pas encore jouée dans cette partie (corrections partagées appliquées)
  function choosePair(s, rnd, fix) {
    const cats = s.settings.cats && s.settings.cats.length ? s.settings.cats : null;
    let pool = pairs(fix, cats);
    if (!pool.length) pool = pairs(fix, null);
    if (!pool.length) throw err('Aucune paire de mots disponible.');
    const used = new Set(s.used || []);
    let free = pool.filter(p => !used.has(hashKey(p.key)));
    if (!free.length) { const keys = new Set(pool.map(p => hashKey(p.key))); s.used = (s.used || []).filter(k => !keys.has(k)); free = pool; }
    const pair = free[Math.floor(rnd() * free.length)];
    s.used = (s.used || []).concat(hashKey(pair.key));
    const flip = rnd() < 0.5;
    return { init: flip ? pair.b : pair.a, sosie: flip ? pair.a : pair.b, cat: pair.cat, key: pair.key };
  }

  function startRound(s, rnd, fix) {
    rnd = rnd || Math.random;
    const ids = s.players.map(p => p.id);
    if (ids.length < 3) throw err('Il faut au moins 3 joueurs.');
    const c = compo(s);
    const w = choosePair(s, rnd, fix);

    const mix = shuffle(ids.slice(), rnd);
    const roles = {};
    mix.forEach((id, i) => { roles[id] = i < c.sosies ? 'sosie' : i < c.sosies + c.fantome ? 'fantome' : 'init'; });
    const n = (s.manches || 0) + 1;
    s.manches = n;
    const sec = {};
    ids.forEach(id => { sec[id] = enc({ r: roles[id], w: roles[id] === 'init' ? w.init : roles[id] === 'sosie' ? w.sosie : null }, id + n); });
    // ordre de parole : le Fantôme ne commence jamais
    let order = shuffle(ids.slice(), rnd);
    while (roles[order[0]] === 'fantome') order.push(order.shift());
    s.round = {
      n, phase: 'reveal', compo: c, cat: w.cat,
      words: enc(w, 'mots' + n + s.code), sec,
      alive: ids.slice(), order, turn: 0, pass: 1, tours: tours(s), lap: 1, clues: {}, history: [],
      seen: {}, votes: {}, candidates: null, out: [], last: null, guess: null, winner: null, gains: null
    };
    return s;
  }

  /* ---------- Changer de mot (mêmes rôles) ----------
     Un joueur propose, chacun répond oui/non sur son téléphone ; majorité des joueurs en jeu → nouvelle paire. */
  function reword(s, rnd, fix, keep) {
    const r = R(s);
    if (r.phase === 'end') throw err('La manche est terminée.');
    rnd = rnd || Math.random;
    const w = choosePair(s, rnd, fix);
    const roles = {};
    for (const id in r.sec) roles[id] = (secret(s, id) || {}).r;
    r.rew = (r.rew || 0) + 1;
    for (const id in r.sec) r.sec[id] = enc({ r: roles[id], w: roles[id] === 'init' ? w.init : roles[id] === 'sosie' ? w.sosie : null }, id + kk(r));
    r.words = enc(w, 'mots' + kk(r) + s.code); r.cat = w.cat;
    r.phase = 'reveal'; r.seen = {}; r.turn = 0; r.pass = 1; r.clues = {}; if (!keep) r.history = []; r.votes = {}; r.candidates = null; r.tie = null; r.last = null; r.skip = null;
    return s;
  }
  function skipPropose(s, id, rnd, fix) {
    const r = R(s);
    if (!['reveal', 'clues', 'vote', 'result'].includes(r.phase)) throw err('Pas maintenant.');
    if (!r.alive.includes(id)) throw err('Tu es éliminé·e.');
    if (!r.skip) r.skip = { by: id, yes: {}, no: {} };
    return skipVote(s, id, true, rnd, fix);
  }
  function skipVote(s, id, yes, rnd, fix) {
    const r = R(s);
    if (!r.skip) throw err('Aucun vote en cours.');
    if (!r.alive.includes(id)) throw err('Tu es éliminé·e.');
    delete r.skip.yes[id]; delete r.skip.no[id];
    (yes ? r.skip.yes : r.skip.no)[id] = true;
    const n = r.alive.length, y = Object.keys(r.skip.yes).filter(x => r.alive.includes(x)).length, no = Object.keys(r.skip.no).filter(x => r.alive.includes(x)).length;
    if (y > n / 2) return reword(s, rnd, fix);
    if (no >= n / 2) r.skip = null;
    return s;
  }

  const R = s => { if (!s.round) throw err('Aucune manche en cours.'); return s.round; };
  const inRound = (s, id) => !!(s.round && s.round.sec && s.round.sec[id]);
  const alive = (s, id) => !!(s.round && s.round.alive.includes(id));

  function seen(s, id) {
    const r = R(s); if (r.phase !== 'reveal' || !inRound(s, id)) return s;
    r.seen[id] = true;
    if (r.alive.every(x => r.seen[x])) r.phase = 'clues';
    return s;
  }
  function startClues(s) { const r = R(s); if (r.phase === 'reveal') r.phase = 'clues'; return s; }

  // le joueur dont c'est le tour donne son indice (ou quelqu'un passe son tour)
  function clue(s, id, text, force) {
    const r = R(s);
    if (r.phase !== 'clues') throw err('Ce n’est pas le moment des indices.');
    const cur = r.order[r.turn];
    if (!force && cur !== id) throw err('Ce n’est pas ton tour de parler.');
    text = String(text || '').trim().slice(0, 40);
    // plusieurs tours d'indices avant le vote : les indices s'ajoutent les uns aux autres
    r.clues[cur] = r.pass > 1 && r.clues[cur] != null ? [r.clues[cur], text].filter(Boolean).join(' · ') : text;
    r.turn++;
    if (r.turn >= r.order.length) {
      if ((r.pass || 1) < (r.tours || 1)) { r.pass = (r.pass || 1) + 1; r.turn = 0; }
      else toVote(s);
    }
    return s;
  }

  function tours(s) { const t = +((s.settings || {}).tours || 1); return Math.min(3, Math.max(1, t)); }

  function toVote(s) {
    const r = R(s);
    if (r.phase !== 'clues') throw err('Le vote n’est pas encore ouvert.');
    r.history.push({ lap: r.lap, clues: r.order.map(id => [id, r.clues[id] || '']) });
    r.phase = 'vote'; r.votes = {}; r.candidates = null;
    return s;
  }

  function vote(s, voter, target) {
    const r = R(s);
    if (r.phase !== 'vote') throw err('Le vote est terminé.');
    if (!alive(s, voter)) throw err('Tu es éliminé·e : tu ne votes plus.');
    if (voter === target) throw err('Tu ne peux pas voter contre toi.');
    const pool = r.candidates || r.alive;
    if (!pool.includes(target)) throw err('Ce joueur ne peut pas être visé.');
    r.votes[voter] = target;
    if (r.alive.every(id => r.votes[id])) resolve(s);
    return s;
  }

  function closeVote(s) {
    const r = R(s);
    if (r.phase !== 'vote') return s;
    if (!Object.keys(r.votes).length) throw err('Personne n’a encore voté.');
    resolve(s); return s;
  }

  function tally(r) {
    const t = {};
    for (const v in r.votes) if (r.alive.includes(v)) t[r.votes[v]] = (t[r.votes[v]] || 0) + 1;
    return t;
  }

  function resolve(s) {
    const r = s.round, t = tally(r);
    const max = Math.max(...Object.values(t));
    const top = Object.keys(t).filter(id => t[id] === max);
    const votes = Object.assign({}, r.votes);
    // historique des votes (affiché sur l'écran TV)
    r.voteLog = (r.voteLog || []).concat({ lap: r.lap, votes, revote: !!r.candidates, out: top.length > 1 ? null : top[0], tie: top.length > 1 });
    if (top.length > 1) {
      if (!r.candidates) { // égalité : on revote entre les ex æquo
        r.candidates = top; r.votes = {}; r.tie = { votes, tally: t };
        return;
      }
      r.last = { id: null, votes, tally: t, lap: r.lap };
      r.candidates = null; r.tie = null;
      r.phase = 'result';
      return;
    }
    eliminate(s, top[0], { votes, tally: t });
  }

  function eliminate(s, id, info) {
    const r = s.round, sc = secret(s, id) || {};
    r.alive = r.alive.filter(x => x !== id);
    r.out.push({ id, role: sc.r, lap: r.lap });
    r.last = Object.assign({ id, role: sc.r, lap: r.lap }, info || {});
    r.candidates = null; r.tie = null; r.votes = {};
    if (sc.r === 'fantome' && !(info && info.left)) { r.phase = 'guess'; return; }
    checkEnd(s);
  }

  // mode un seul téléphone : la table désigne directement l'éliminé (null = personne)
  function pick(s, id) {
    const r = R(s);
    if (r.phase !== 'vote') throw err('Ce n’est pas le moment du vote.');
    r.voteLog = (r.voteLog || []).concat({ lap: r.lap, votes: {}, hand: true, out: id || null, tie: !id });
    if (!id) { r.last = { id: null, votes: {}, tally: {}, lap: r.lap }; r.candidates = null; r.votes = {}; r.phase = 'result'; return s; }
    if (!r.alive.includes(id)) throw err('Ce joueur est déjà éliminé.');
    eliminate(s, id, { votes: {}, tally: {} });
    return s;
  }

  function norm(t) {
    let x = String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').trim();
    for (let y = ''; y !== x;) { y = x; x = x.replace(/^(le|la|les|l|un|une|des|du|de)\s+/, ''); }
    return x.replace(/[^a-z0-9]+/g, '').replace(/[sx]+$/, '');
  }

  function guess(s, id, text, skip) {
    const r = R(s);
    if (r.phase !== 'guess') throw err('Pas de devinette en cours.');
    if (!skip && (!r.last || r.last.id !== id)) throw err('Seul le Fantôme peut deviner.');
    const w = words(s);
    const ok = !skip && !!String(text || '').trim() && norm(text) === norm(w.init);
    r.guess = { ok, id: r.last.id, skip: !!skip }; // la proposition elle-même reste secrète
    if (ok) return finish(s, 'fantome');
    checkEnd(s);
    return s;
  }

  function roleOf(s, id) { const x = secret(s, id); return x ? x.r : null; }

  function checkEnd(s) {
    const r = s.round;
    const imp = r.alive.filter(id => roleOf(s, id) !== 'init').length;
    const ini = r.alive.length - imp;
    if (imp === 0) return finish(s, 'init');
    if (ini <= 1) return finish(s, 'imp');
    r.phase = 'result';
    return s;
  }

  function finish(s, winner) {
    const r = s.round, gains = {};
    for (const id in r.sec) {
      const role = roleOf(s, id);
      let g = 0;
      if (winner === 'init' && role === 'init') g = POINTS.init;
      if (winner === 'imp' && role === 'sosie') g = POINTS.sosie;
      if (winner === 'imp' && role === 'fantome') g = POINTS.fantome;
      if (winner === 'fantome' && role === 'fantome') g = POINTS.devine;
      if (g) { gains[id] = g; const p = player(s, id); if (p) p.score += g; }
    }
    // tout est révélé à la fin
    const reveal = {};
    for (const id in r.sec) reveal[id] = secret(s, id);
    r.reveal = reveal; r.wordsOpen = words(s);
    r.phase = 'end'; r.winner = winner; r.gains = gains;
    return s;
  }

  function nextLap(s, rnd, fix) {
    const r = R(s);
    if (r.phase !== 'result') throw err('Termine d’abord le vote.');
    // nouveau tour d'indices : on part du joueur suivant le premier orateur précédent
    const first = r.order[0], all = s.players.map(p => p.id);
    let start = all.indexOf(first);
    const order = [];
    for (let i = 1; i <= all.length; i++) { const id = all[(start + i) % all.length]; if (r.alive.includes(id)) order.push(id); }
    r.order = order.length ? order : r.alive.slice();
    // le Fantôme ne commence jamais un tour d'indices
    const isF = id => (secret(s, id) || {}).r === 'fantome';
    if (r.order.some(id => !isF(id))) while (isF(r.order[0])) r.order.push(r.order.shift());
    r.turn = 0; r.pass = 1; r.lap++; r.clues = {}; r.votes = {}; r.candidates = null; r.last = null; r.guess = null;
    r.phase = 'clues';
    // réglage « nouveau mot à chaque vote » : nouvelle paire, chacun garde son rôle
    if (s.settings && s.settings.newword) { const order = r.order, lap = r.lap; reword(s, rnd, fix, true); r.order = order; r.lap = lap; r.guess = null; }
    return s;
  }

  // retire un joueur (parti de la table)
  function removePlayer(s, id) {
    if (s.round && s.round.phase !== 'end' && alive(s, id)) {
      const r = s.round;
      r.order = r.order.filter((x, i) => { if (x === id && i < r.turn) r.turn--; return x !== id; });
      delete r.votes[id];
      for (const v in r.votes) if (r.votes[v] === id) delete r.votes[v];
      if (r.candidates) r.candidates = r.candidates.filter(x => x !== id);
      if (r.phase === 'guess' && r.last && r.last.id === id) { r.guess = { ok: false, id, skip: true }; }
      if (r.phase === 'clues' || r.phase === 'reveal' || r.phase === 'vote' || r.phase === 'result') {
        const ph = r.phase, last = r.last;
        eliminate(s, id, { left: true });
        if (r.phase === 'result' || r.phase === 'guess') {
          // on reprend là où on en était si la manche continue
          if (ph !== 'result') { r.phase = ph; r.last = last; }
          if (ph === 'clues' && r.turn >= r.order.length) toVote(s);
          if (ph === 'reveal' && r.alive.every(x => r.seen[x])) r.phase = 'clues';
          if (ph === 'vote' && r.alive.length && r.alive.every(x => r.votes[x])) resolve(s);
        }
      } else if (r.phase === 'guess') checkEnd(s);
    }
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players[0]) s.hostId = s.players[0].id;
    return s;
  }

  function toLobby(s) { s.round = null; return s; }
  function resetScores(s) { s.players.forEach(p => { p.score = 0; }); return s; }

  const api = { reword, skipPropose, skipVote, pick, pairs, keyOf, checkPair, fixEdit, fixDelete, fixRestore, fixAdd, tours, ROLES, POINTS, err, player, nameOf, newRoom, join, rename, auto, compo, setSettings, startRound, seen, startClues, clue, toVote, vote, closeVote, tally, guess, nextLap, removePlayer, toLobby, resetScores, secret, words, norm, inRound, alive, dec, enc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Jeu = api;
})(this);
