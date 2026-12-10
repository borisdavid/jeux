/* Gauche ou Droite ? — règles du jeu (fonctions pures sur l'état, testées par tests/gauche-droite.test.js).
   Chaque fonction modifie l'état reçu (une copie, faite par l'appelant dans une transaction).
   Les heures (now, voteEnd…) sont celles du serveur Firebase, communes à tous les appareils.

   Une manche : un thème du quotidien (« La raclette », « Les chaussettes dans les sandales »…).
   Chacun vote en secret : c'est de gauche, ou c'est de droite ? Puis on dévoile la proportion, et on se chamaille.
   +1 point si l'on a voté comme la majorité. En fin de partie : qui est le plus à gauche, le plus à droite, le plus centriste… */
(function (root) {
  const MINP = 2, MAXP = 30;
  const DEF = { fam: 'tout', t: 30, n: 15, anon: false, pts: true, pick: 4 };
  const PICKS = [0, 4, 2];               // un joueur choisit le thème : jamais, 1 manche sur 4, 1 sur 2
  const PICK_MS = 45000;                 // temps pour choisir
  const TS = [0, 15, 30, 45, 60];        // temps de vote (0 = sans limite)
  const NS = [10, 15, 20, 30];           // nombre de manches
  const P = { maj: 1 };
  const CLIVE = .5;

  const uerr = m => { const e = new Error(m); e.user = true; return e; };
  const clean = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Joueur';
  const player = (s, id) => s.players.find(p => p.id === id);
  const nameOf = (s, id) => { const p = player(s, id); return p ? p.name : '?'; };
  const cfg = s => Object.assign({}, DEF, s.settings);
  const norm = w => String(w || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const FAM = () => root.GD_FAMILLES || { tout: ['Tout mélangé', '🎲'] };

  /* ---------- Thèmes ---------- */
  function pool(fam) {
    const T = root.GD_THEMES || {};
    const fs = fam === 'tout' || !T[fam] ? Object.keys(T) : [fam];
    return fs.flatMap(f => T[f].map(x => ({ x, f })));
  }
  function pickTheme(s, fam, avoid, rnd) {
    const all = pool(fam);
    if (!all.length) throw uerr('Aucun thème disponible.');
    const used = new Set(s.used || []);
    let free = all.filter(t => !used.has(norm(t.x)) && t.x !== avoid);
    if (!free.length) { // tout est passé : on recommence la liste
      s.used = (s.used || []).filter(k => !all.some(t => norm(t.x) === k));
      free = all.filter(t => t.x !== avoid);
    }
    // en « Tout mélangé », un thème sur deux vient de « Ça clive ! », pour que ça débatte
    if (fam === 'tout' && rnd() < CLIVE) { const c = free.filter(t => t.f === 'clivant'); if (c.length) free = c; }
    const t = free[Math.floor(rnd() * free.length)];
    s.used = (s.used || []).concat(norm(t.x)).slice(-1500);
    return t;
  }

  /* ---------- Salle et joueurs ---------- */
  function newRoom(code, hostId, name, now) {
    return { code, v: 1, ts: now || 0, hostId, players: [{ id: hostId, name: clean(name), score: 0 }], settings: Object.assign({}, DEF), game: null, parties: 0, used: [] };
  }
  function join(s, id, name) {
    const p = player(s, id), n = clean(name);
    if (s.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) throw uerr('Ce prénom est déjà pris.');
    if (p) { p.name = n; return s; }
    if (s.players.length >= MAXP) throw uerr('La partie est complète (' + MAXP + ' joueurs).');
    s.players.push({ id, name: n, score: 0 });
    return s;
  }
  function removePlayer(s, id, now) {
    const g0 = s.game;
    if (g0 && g0.phase === 'pick' && g0.picker === id) pickRandom(s, now || 0);
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    const g = s.game;
    if (!g || g.phase === 'end') return s;
    if (s.players.length < MINP) { s.game = null; return s; }
    if (g.phase === 'vote') { delete g.votes[id]; advance(s, now || 0); }
    return s;
  }
  function setSettings(s, patch) {
    const st = s.settings = cfg(s);
    for (const k in patch) {
      const v = patch[k];
      if (k === 'fam' && FAM()[v]) st.fam = v;
      if (k === 't' && TS.includes(+v)) st.t = +v;
      if (k === 'n' && NS.includes(+v)) st.n = +v;
      if (k === 'anon') st.anon = v === true || v === 'true' || v === '1';
      if (k === 'pick' && PICKS.includes(+v)) st.pick = +v;
      if (k === 'pts') st.pts = v === true || v === 'true' || v === '1';
    }
    return s;
  }
  const ranking = s => s.players.slice().sort((a, b) => b.score - a.score);

  /* ---------- Partie ---------- */
  function start(s, now, rnd) {
    if (s.players.length < MINP) throw uerr('Il faut au moins ' + MINP + ' joueurs.');
    const st = cfg(s);
    s.players.forEach(p => { p.score = 0; p.g = 0; p.d = 0; p.maj = 0; p.min = 0; p.pk = 0; });
    s.parties = (s.parties || 0) + 1;
    s.game = { n: s.parties, i: -1, total: st.n, fam: st.fam, t: st.t, anon: st.anon, hist: [], pts: st.pts !== false, pick: st.pick };
    newRound(s, now, rnd);
    return s;
  }
  function newRound(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game;
    g.i++;
    g.votes = {}; g.res = null; g.picker = null; g.sugg = null;
    // de temps en temps (jamais à la première manche), un joueur choisit le thème : celui qui l'a fait le moins souvent
    if (g.pick && g.i > 0 && (g.i + 1) % g.pick === 0) {
      const lo = Math.min(...s.players.map(p => p.pk || 0)), c = s.players.filter(p => (p.pk || 0) === lo);
      const pl = c[Math.floor(rnd() * c.length)];
      pl.pk = (pl.pk || 0) + 1;
      g.phase = 'pick'; g.picker = pl.id; g.pickEnd = now + PICK_MS;
      g.sugg = suggestions(s, g.fam, 3, rnd);
      g.theme = { x: '', f: 'joueur', by: pl.id };
      g.voteEnd = null;
      return;
    }
    g.phase = 'vote';
    g.theme = pickTheme(s, g.fam, g.theme && g.theme.x, rnd);
    g.voteEnd = g.t ? now + g.t * 1000 : null;
  }
  // quelques idées pour celui qui choisit (sans les marquer comme utilisées)
  function suggestions(s, fam, k, rnd) {
    const used = new Set(s.used || []), all = pool(fam).filter(t => !used.has(norm(t.x)));
    const out = [];
    while (out.length < k && all.length) out.push(all.splice(Math.floor(rnd() * all.length), 1)[0].x);
    return out;
  }
  // le joueur désigné (ou l'hôte) propose son thème
  function choose(s, id, text, now) {
    const g = s.game;
    if (!g || g.phase !== 'pick') throw uerr('Le thème est déjà choisi.');
    if (id !== g.picker && id !== s.hostId) throw uerr('Ce n’est pas à toi de choisir.');
    const x = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (x.length < 2) throw uerr('Écris un thème.');
    const sug = pool('tout').find(t => t.x === x);
    if (sug) s.used = (s.used || []).concat(norm(x)).slice(-1500);
    g.theme = { x, f: 'joueur', by: g.picker };
    g.phase = 'vote'; g.voteEnd = g.t ? now + g.t * 1000 : null;
    return s;
  }
  // le temps de choisir est écoulé (ou l'hôte passe) : thème tiré au sort
  function pickRandom(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'pick') throw uerr('Le thème est déjà choisi.');
    g.theme = pickTheme(s, g.fam, null, rnd || Math.random);
    g.phase = 'vote'; g.voteEnd = g.t ? now + g.t * 1000 : null;
    return s;
  }
  // l'hôte n'aime pas le thème : un autre (les votes sont effacés, le chrono repart)
  function skipTheme(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'vote') throw uerr('Trop tard pour changer de thème.');
    g.theme = pickTheme(s, g.fam, g.theme.x, rnd || Math.random);
    g.votes = {}; g.voteEnd = g.t ? now + g.t * 1000 : null;
    return s;
  }
  // l'hôte écrit son propre thème
  function customTheme(s, text, now) {
    const g = s.game;
    if (!g || g.phase !== 'vote') throw uerr('Trop tard pour changer de thème.');
    const x = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (x.length < 2) throw uerr('Écris un thème.');
    g.theme = { x, f: 'perso' };
    g.votes = {}; g.voteEnd = g.t ? now + g.t * 1000 : null;
    return s;
  }
  function vote(s, id, side, now) {
    const g = s.game;
    if (!g || g.phase !== 'vote') throw uerr('Le vote est terminé.');
    if (!player(s, id)) throw uerr('Tu ne joues pas.');
    if (side !== 'g' && side !== 'd') throw uerr('Gauche ou droite ?');
    g.votes[id] = side;
    advance(s, now);
    return s;
  }
  function unvote(s, id) { const g = s.game; if (g && g.phase === 'vote') delete g.votes[id]; return s; }
  function advance(s, now) {
    const g = s.game;
    if (g.phase === 'vote' && s.players.length && s.players.every(p => g.votes[p.id])) reveal(s, now);
    return s;
  }

  /* ---------- Verdicts ---------- */
  // le verdict dépend de la part de « gauche » ; plusieurs phrases possibles, tirées au sort au dépouillement
  const VERDICTS = [
    // [part de gauche minimale (incluse), titre, phrases]
    [1, 'Unanimement de gauche', ['Pas une seule voix à droite. Même pas par erreur.', 'Le grand soir est arrivé.', 'Plébiscite. On peut chanter.', 'Même les indécis ont levé le poing.']],
    [.7, 'De gauche', ['Une majorité écrasante. La droite boude dans son coin.', 'Le peuple a tranché, camarades.', 'Ça sent la manif du samedi.', 'Clairement du côté du cœur.']],
    [.55, 'Plutôt de gauche', ['Penche à gauche, mais avec un petit compte épargne.', 'Gauche, oui, mais gauche modérée.', 'Une courte majorité, il va falloir négocier.', 'Le cœur à gauche, le portefeuille ailleurs.']],
    [.45 + 1e-9, 'Ni de gauche ni de droite', ['Bien au contraire.', 'Le centre absolu. Débat obligatoire !', 'Une assemblée coupée en deux : personne ne lâche rien.', 'En même temps… c’est compliqué.']],
    [.3, 'Plutôt de droite', ['Penche à droite, mais fait du covoiturage.', 'Droite, oui, mais droite décontractée.', 'Une courte majorité, ça sent le compromis.', 'Une droite qui met des baskets le week-end.']],
    [.0001, 'De droite', ['Une majorité confortable. La gauche demande un recomptage.', 'Le conseil d’administration a validé.', 'Ça sent le gilet sans manches.', 'Rangé, propre, bien installé à droite.']],
    [0, 'Unanimement de droite', ['Pas une seule voix à gauche. Même pas une erreur de bouton.', 'Plébiscite. On sort le champagne.', 'Tout le monde est d’accord, c’est suspect.', 'Même les rebelles ont voté à droite.']]
  ];
  function verdictOf(pct) { return VERDICTS.find(v => pct >= v[0]); }

  function reveal(s, now, rnd) {
    rnd = rnd || Math.random;
    const g = s.game;
    if (!g || g.phase !== 'vote') throw uerr('Ce n’est pas le moment.');
    const ids = s.players.map(p => p.id).filter(id => g.votes[id]);
    const ng = ids.filter(id => g.votes[id] === 'g').length, nd = ids.length - ng;
    const res = { g: ng, d: nd, pts: {}, maj: null };
    if (ids.length) {
      const pct = ng / ids.length;
      const V = verdictOf(pct);
      res.pct = Math.round(pct * 100);
      res.title = V[1]; res.line = V[2][Math.floor(rnd() * V[2].length)];
      res.maj = ng > nd ? 'g' : nd > ng ? 'd' : null;
    } else { res.pct = null; res.title = 'Abstention générale'; res.line = 'Personne n’a voté. Le thème était trop clivant ?'; }
    for (const p of s.players) {
      const v = g.votes[p.id]; if (!v) continue;
      p[v] = (p[v] || 0) + 1;
      if (res.maj && ids.length > 1) {
        if (v === res.maj) { p.maj = (p.maj || 0) + 1; if (g.pts !== false) { p.score += P.maj; res.pts[p.id] = P.maj; } }
        else p.min = (p.min || 0) + 1;
      }
    }
    g.hist.push({ x: g.theme.x, g: ng, d: nd });
    g.res = res; g.phase = 'reveal'; g.revealAt = now;
    return s;
  }
  function next(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'reveal') return false;
    if (g.i + 1 >= g.total) { g.phase = 'end'; return s; }
    newRound(s, now, rnd);
    return s;
  }
  // l'hôte arrête plus tôt : on va directement au bilan
  function finish(s) { const g = s.game; if (g && g.phase === 'reveal') g.phase = 'end'; return s; }
  function toLobby(s) { s.game = null; return s; }

  // la partie doit-elle avancer d'elle-même à cette heure ?
  function due(s, now) {
    const g = s && s.game;
    if (g && g.phase === 'pick') return now >= g.pickEnd;
    return !!g && g.phase === 'vote' && !!g.voteEnd && now >= g.voteEnd;
  }
  function tick(s, now) { if (!due(s, now)) return false; if (s.game.phase === 'pick') pickRandom(s, now); else reveal(s, now); return true; }

  /* ---------- Bilan de fin de partie ---------- */
  // part de gauche d'un joueur (null s'il n'a jamais voté)
  const lean = p => (p.g || 0) + (p.d || 0) ? (p.g || 0) / ((p.g || 0) + (p.d || 0)) : null;
  function leanLabel(x) {
    if (x == null) return 'Abstentionniste';
    if (x >= .85) return 'Révolutionnaire';
    if (x >= .65) return 'Bien à gauche';
    if (x > .55) return 'Centre gauche';
    if (x >= .45) return 'Centriste convaincu·e';
    if (x > .35) return 'Centre droit';
    if (x > .15) return 'Bien à droite';
    return 'Ultra conservateur·rice';
  }
  // les titres de fin : le plus à gauche, le plus à droite, le plus centriste, l'électron libre (le plus souvent minoritaire)
  function awards(s) {
    const ps = s.players.filter(p => lean(p) != null);
    if (ps.length < 2) return [];
    const best = (f, cmp) => { const v = ps.map(f); const top = cmp(...v); const who = ps.filter((p, i) => v[i] === top); return { who: who.map(p => p.id), v: top }; };
    const out = [];
    const L = best(lean, Math.max), R = best(lean, Math.min), C = best(p => -Math.abs(lean(p) - .5), Math.max);
    if (L.v > R.v) {
      out.push({ k: 'gauche', t: 'Le cœur le plus à gauche', who: L.who, v: Math.round(L.v * 100) + ' % à gauche' });
      out.push({ k: 'droite', t: 'Le plus à droite de la bande', who: R.who, v: Math.round((1 - R.v) * 100) + ' % à droite' });
    }
    if (C.who.length < ps.length) out.push({ k: 'centre', t: 'Le grand centriste', who: C.who, v: C.v === 0 ? 'pile au centre, 50/50' : Math.round(lean(player(s, C.who[0])) * 100) + ' % à gauche, le plus proche du centre' });
    const M = best(p => p.min || 0, Math.max);
    if (M.v > 0) out.push({ k: 'libre', t: 'L’électron libre', who: M.who, v: M.v + ' fois seul·e contre la majorité' });
    return out;
  }
  // le thème le plus clivant et le plus consensuel de la partie
  function highlights(g) {
    const h = (g.hist || []).filter(x => x.g + x.d > 1);
    if (!h.length) return null;
    const gap = x => Math.abs(x.g - x.d) / (x.g + x.d);
    const split = h.slice().sort((a, b) => gap(a) - gap(b))[0], cons = h.slice().sort((a, b) => gap(b) - gap(a))[0];
    return { split, cons };
  }
  /* ---------- Hémicycle ---------- */
  // n sièges en demi-cercle (rayon extérieur 1, centre en 0,0, y vers le haut), rangés de la gauche vers la droite
  function seats(n) {
    if (n <= 0) return { pts: [], size: .1 };
    const rows = n <= 9 ? 1 : n <= 22 ? 2 : 3;
    const radii = rows === 1 ? [1] : Array.from({ length: rows }, (_, k) => .5 + .5 * k / (rows - 1));
    const tot = radii.reduce((a, r) => a + r, 0);
    const cnt = radii.map(r => Math.max(1, Math.round(n * r / tot)));
    cnt[rows - 1] += n - cnt.reduce((a, c) => a + c, 0);
    const pts = [];
    radii.forEach((r, k) => { for (let i = 0; i < cnt[k]; i++) { const t = Math.PI * (1 - (i + .5) / cnt[k]); pts.push({ x: r * Math.cos(t), y: r * Math.sin(t), t }); } });
    pts.sort((a, b) => b.t - a.t);
    const gap = rows > 1 ? .5 / (rows - 1) : 1;
    const size = Math.min(.16, ...radii.map((r, k) => .42 * Math.PI * r / cnt[k]), .42 * gap);
    return { pts, size };
  }

  // dessin SVG de l'hémicycle : items = [{ c: couleur, t: texte (initiale), on: siège occupé }] dans l'ordre des sièges
  function svgHemi(items) {
    const H = seats(items.length), R = 100, sz = H.size * R;
    const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const dots = H.pts.map((p, i) => { const it = items[i], x = (p.x * R).toFixed(1), y = (-p.y * R).toFixed(1);
      return `<g class="seat${it.on ? ' on' : ''}" style="--i:${i}"><circle cx="${x}" cy="${y}" r="${sz.toFixed(1)}" fill="${it.c}"/>${it.t ? `<text x="${x}" y="${y}" dy=".35em" text-anchor="middle" font-size="${(sz * 1.05).toFixed(1)}">${esc(it.t)}</text>` : ''}</g>`; }).join('');
    const m = sz + 4;
    return `<svg class="hemi" viewBox="${-R - m} ${-R - m} ${2 * (R + m)} ${R + 2 * m}" role="img" aria-label="Hémicycle">${dots}</svg>`;
  }

  // sièges de la manche : pendant le vote, chacun à sa place (allumé s'il a voté) ; au dépouillement, la gauche à gauche, la droite à droite
  function hemiItems(s, col) {
    const g = s.game, ini = p => p.name.slice(0, 1).toUpperCase();
    if (g.phase === 'vote') return s.players.map(p => ({ c: g.votes[p.id] ? col.on : col.off, t: ini(p), on: !!g.votes[p.id] }));
    const by = v => s.players.filter(p => g.votes[p.id] === v);
    const none = s.players.filter(p => !g.votes[p.id]);
    const anon = g.anon;
    return [].concat(by('g').map(p => ({ c: col.g, t: anon ? '' : ini(p), on: true })), none.map(p => ({ c: col.off, t: anon ? '' : ini(p) })), by('d').map(p => ({ c: col.d, t: anon ? '' : ini(p), on: true })));
  }

  const famName = f => f === 'perso' ? ['Thème de l’hôte', '✍️'] : f === 'joueur' ? ['Thème d’un joueur', '🎤'] : FAM()[f] || ['', ''];

  const GD = { DEF, TS, NS, PICKS, PICK_MS, choose, pickRandom, P, MINP, MAXP, VERDICTS, newRoom, join, rename: join, removePlayer, setSettings, ranking, player, nameOf, start, skipTheme, customTheme, vote, unvote, reveal, next, finish, toLobby, due, tick, pool, norm, verdictOf, lean, leanLabel, seats, svgHemi, hemiItems, awards, highlights, famName, FAM };
  if (typeof module !== 'undefined') module.exports = GD;
  root.GD = GD;
})(typeof window !== 'undefined' ? window : globalThis);
