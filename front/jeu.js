/* Sur le Front ! — règles du jeu, sans interface (utilisées par le téléphone, en mode un seul téléphone comme en multi).
   État : { v, ts, code, hostId, solo, players:[{id,name,team}], teams:[{name}], settings, game, parties }
   game : { board:[thème], nt (2 à 4 équipes), res:{thème:[par équipe]}, pts:[par équipe], gi:[par équipe], chooser, phase, cur, step, order:[équipes],
            team, guesser, gage, gages:{thème:[x,x]}, used:{thème:[i]}, words:[{w, r}], start, end, last }
   phase : pick (l'équipe en retard choisit l'épreuve) → ready (présentation, contrainte) → play (chrono) → review (on corrige)
           → ready (l'équipe suivante, même épreuve) → … → end */
(function (root) {
  const F = root.FRONT || (typeof require !== 'undefined' ? require('./mots.js') : null);
  const T = F.THEMES, KEYS = Object.keys(T);
  const TIMES = [45, 60, 90], NS = [4, 6, 9, 12];
  const DEF = { t: 60, n: 9, gages: true, libre: false, nt: 2, meneur: false };
  const COUNT = 3000;     // compte à rebours avant le chrono
  const MAXP = 30;
  const TEAMS = ['Les Soleils', 'Les Lunes', 'Les Étoiles', 'Les Comètes'];
  const MAXT = TEAMS.length;
  const zeros = n => Array.from({ length: n }, () => 0);
  // nombre d'équipes (2 à 4) ; celui de la partie en cours si elle existe
  const ntOf = s => (s.game && s.game.nt) || Math.min(MAXT, Math.max(2, +((s.settings || {}).nt) || 2));
  const teamIdx = s => Array.from({ length: ntOf(s) }, (_, i) => i);

  const pick = (a, rnd) => a[Math.floor((rnd || Math.random)() * a.length)];
  function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((rnd || Math.random)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const tidyName = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 18);

  function newRoom(code, hostId, name, now, solo) {
    const s = { v: 1, ts: now, code, hostId, solo: !!solo, players: [], teams: TEAMS.map(n => ({ name: n })), settings: Object.assign({}, DEF), game: null, parties: 0 };
    if (!solo) join(s, hostId, name);
    return s;
  }
  const player = (s, id) => s.players.find(p => p.id === id) || null;
  const nameOf = (s, id) => (player(s, id) || {}).name || '?';
  const teamOf = (s, id) => { const p = player(s, id); return p ? p.team : -1; };
  const members = (s, t) => s.players.filter(p => p.team === t);
  const smaller = s => teamIdx(s).reduce((b, t) => members(s, t).length < members(s, b).length ? t : b, 0);
  function fixTeams(s) {
    while (s.teams.length < MAXT) s.teams.push({ name: TEAMS[s.teams.length] });
    const nt = ntOf(s);
    s.players.forEach(p => { if (!(p.team >= 0 && p.team < nt)) { p.team = -1; } });
    s.players.forEach(p => { if (p.team === -1) p.team = smaller(s); });
  }

  function join(s, id, name, team) {
    name = tidyName(name);
    if (!name) throw { user: true, message: 'Entre ton prénom.' };
    const p = player(s, id);
    if (p) { p.name = name; return; }
    if (s.players.length >= MAXP) throw { user: true, message: 'La partie est complète.' };
    fixTeams(s);
    s.players.push({ id, name, team: Number.isInteger(team) && team >= 0 && team < ntOf(s) ? team : smaller(s) });
  }
  function rename(s, id, name) { const p = player(s, id); name = tidyName(name); if (p && name) p.name = name; }
  function setTeam(s, id, t) { const p = player(s, id); t = +t; if (p && t >= 0 && t < ntOf(s)) p.team = t; }
  // équipe suivante (bouton ⇄)
  function nextTeam(s, id) { const p = player(s, id); if (p) p.team = (p.team + 1) % ntOf(s); }
  function teamName(s, t, name) { fixTeams(s); name = tidyName(name); if (name && s.teams[t]) s.teams[t].name = name; }
  function shuffleTeams(s, rnd) {
    const ps = shuffle(s.players, rnd), nt = ntOf(s);
    ps.forEach((p, i) => { p.team = i % nt; });
    s.players.forEach(p => { p.team = ps.find(q => q.id === p.id).team; });
  }
  function removePlayer(s, id, now) {
    const g = s.game, was = player(s, id);
    s.players = s.players.filter(p => p.id !== id);
    if (s.hostId === id && s.players.length) s.hostId = s.players[0].id;
    if (g && was && g.guesser === id && (g.phase === 'ready' || g.phase === 'play')) {
      // on choisit un autre devineur dans l'équipe
      if (g.libre) g.guesser = s.players.length ? s.players[g.turn % s.players.length].id : null;
      else g.guesser = guesserFor(s, g.team);
    }
  }
  function setSettings(s, o) {
    const st = s.settings;
    if (o.t != null && TIMES.includes(+o.t)) st.t = +o.t;
    if (o.n != null && (NS.includes(+o.n) || +o.n === 0)) st.n = +o.n;   // 0 : épreuves choisies à la carte (st.sel)
    if (o.sel != null && T[o.sel]) {
      const sel = (st.sel || []).filter(k => T[k]);
      st.sel = sel.includes(o.sel) ? sel.filter(k => k !== o.sel) : sel.concat([o.sel]);
    }
    const yes = v => v === true || v === 'true' || v === 1 || v === '1';
    if (o.gages != null) st.gages = yes(o.gages);
    if (o.libre != null) st.libre = yes(o.libre);
    // meneur : un seul joueur voit le mot et le fait deviner aux autres (au lieu du mot « sur le front »)
    if (o.meneur != null) st.meneur = yes(o.meneur);
    if (o.nt != null && +o.nt >= 2 && +o.nt <= MAXT) { st.nt = +o.nt; if (!s.game) fixTeams(s); }
  }

  // en multi, chaque équipe doit avoir au moins 2 joueurs ; en solo, il suffit des deux équipes
  const libre = s => !!(s.settings && s.settings.libre);
  function canStart(s) {
    if (s.solo) return true;
    if (libre(s)) return s.players.length >= 2;
    return teamIdx(s).every(t => members(s, t).length >= 2);
  }
  function guesserFor(s, t) {
    const ms = libre(s) ? s.players : members(s, t);
    if (!ms.length) return null;
    return ms[(s.game.gi[t] || 0) % ms.length].id;
  }

  function start(s, now, rnd) {
    const prevN = s.game ? s.game.n || 0 : 0;
    if (!canStart(s)) throw { user: true, message: libre(s) ? 'Il faut au moins 2 joueurs.' : 'Il faut au moins 2 joueurs dans chaque équipe.' };
    const st = Object.assign({}, DEF, s.settings);
    const sel = (st.sel || []).filter(k => T[k]);
    if (!st.libre && st.n === 0 && sel.length < 2) throw { user: true, message: 'Choisis au moins 2 épreuves.' };
    const board = st.n === 0 ? sel.slice() : shuffle(KEYS, rnd).slice(0, st.n);
    s.game = null; fixTeams(s);
    const nt = st.libre ? 1 : ntOf(s);
    // ordre d'affichage stable : celui de la liste des épreuves
    board.sort((a, b) => KEYS.indexOf(a) - KEYS.indexOf(b));
    s.game = { board, nt, res: {}, pts: zeros(nt), gi: zeros(nt), chooser: Math.floor((rnd || Math.random)() * nt), phase: 'pick', cur: null, step: 0, order: teamIdx({ game: { nt } }),
      team: null, guesser: null, gage: null, gages: {}, used: {}, words: [], start: 0, end: 0, last: null, n: prevN + 1, meneur: !!st.meneur };
    // sans équipes : pas de plateau, on choisit l'épreuve (ou le hasard) à chaque tour, chacun devine à son tour
    if (st.libre) { const g = s.game; g.libre = true; g.board = KEYS.slice(); g.ps = {}; g.turn = 0; g.total = 0; freeTurn(s, rnd); }
  }
  function freeTurn(s) {
    const g = s.game;
    if (g.cur) g.prev = g.cur;
    g.cur = null; g.gage = null;
    g.team = 0; g.step = 0;
    g.guesser = s.players.length ? s.players[g.turn % s.players.length].id : null;
    g.words = []; g.start = g.end = 0;
    g.phase = 'pick';
  }
  function freeChoose(s, theme, rnd) {
    const g = s.game, st = Object.assign({}, DEF, s.settings);
    if (!T[theme]) return false;
    g.cur = theme;
    g.gage = st.gages ? drawGage(theme, rnd) : null;
    g.phase = 'ready';
  }
  // sans équipes : revenir au choix de l'épreuve pour ce tour
  function reroll(s) { const g = s.game; if (!g || !g.libre || g.phase !== 'ready') return false; freeTurn(s); }
  // sans équipes : on arrête quand on veut
  function finish(s) { const g = s.game; if (!g || !g.libre || g.phase === 'play' || g.phase === 'end') return false; g.phase = 'end'; s.parties = (s.parties || 0) + 1; }
  // classement des joueurs (sans équipes) : mots trouvés en devinant
  const ranking = s => s.players.map(p => ({ id: p.id, name: p.name, score: (s.game && s.game.ps && s.game.ps[p.id]) || 0 })).sort((a, b) => b.score - a.score);

  function drawGage(theme, rnd) {
    const ok = F.GAGES.filter(g => g.k === 'c' || T[theme].voix);
    return pick(ok, rnd).x;
  }
  // l'équipe qui choisit joue l'épreuve en premier
  function choose(s, team, theme, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'pick') return false;
    if (g.libre) return freeChoose(s, theme, rnd);
    if (team !== g.chooser && team !== -1) throw { user: true, message: 'C’est à une autre équipe de choisir.' };
    if (!g.board.includes(theme) || g.res[theme]) return false;
    const st = Object.assign({}, DEF, s.settings);
    // l'équipe qui choisit joue en premier, puis les autres dans l'ordre
    g.cur = theme; g.step = 0; g.order = Array.from({ length: g.nt }, (_, i) => (g.chooser + i) % g.nt);
    g.gages[theme] = Array.from({ length: g.nt }, () => st.gages ? drawGage(theme, rnd) : null);
    g.res[theme] = null;
    toReady(s);
  }
  function chooseRandom(s, team, rnd) {
    const g = s.game; if (!g || g.phase !== 'pick') return false;
    if (g.libre) return freeChoose(s, pick(KEYS.filter(k => k !== g.prev), rnd), rnd);
    return choose(s, team, pick(left(g), rnd), rnd);
  }
  const left = g => g.board.filter(k => !g.res[k]);

  function toReady(s) {
    const g = s.game;
    g.team = g.order[g.step];
    g.guesser = s.solo ? soloGuesser(s, g.team) : guesserFor(s, g.team);
    g.gage = g.gages[g.cur] ? g.gages[g.cur][g.team] : null;
    g.words = []; g.start = g.end = 0;
    g.phase = 'ready';
  }
  function soloGuesser(s, t) {
    const ms = libre(s) ? s.players : members(s, t);
    return ms.length ? ms[(s.game.gi[t] || 0) % ms.length].id : null;
  }

  function nextWord(s, rnd) {
    const g = s.game, list = T[g.cur].mots;
    let used = g.used[g.cur] || [];
    if (used.length >= list.length) used = [];
    const free = []; for (let i = 0; i < list.length; i++) if (!used.includes(i)) free.push(i);
    const i = pick(free, rnd);
    used.push(i); g.used[g.cur] = used;
    g.words.push({ w: list[i], r: null });
  }
  // c'est parti : compte à rebours puis chrono
  function go(s, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'ready') return false;
    const st = Object.assign({}, DEF, s.settings);
    g.start = now + COUNT; g.end = g.start + st.t * 1000;
    g.words = []; nextWord(s, rnd);
    g.phase = 'play';
  }
  const current = g => g && g.words.length && g.words[g.words.length - 1].r === null ? g.words.length - 1 : -1;

  // r : 'ok' (trouvé), 'pass' (passé), 'foul' (faute signalée par l'équipe adverse) ; i = index du mot vu à l'écran
  function mark(s, i, r, now, rnd) {
    const g = s.game;
    if (!g || g.phase !== 'play' || now < g.start || now >= g.end + 400) return false;
    if (current(g) !== i) return false;
    g.words[i].r = r; g.words[i].t = now - g.start;
    g.last = { i, r, t: now };
    nextWord(s, rnd);
  }
  // corriger après coup (récap) : trouvé ↔ raté
  function toggle(s, i) {
    const g = s.game;
    if (!g || g.phase !== 'review' || !g.words[i]) return false;
    g.words[i].r = g.words[i].r === 'ok' ? 'pass' : 'ok';
  }
  const found = g => g.words.filter(w => w.r === 'ok').length;

  function due(s, now) { const g = s && s.game; return !!(g && g.phase === 'play' && now >= g.end); }
  // fin du chrono : le mot à l'écran ne compte pas
  function tick(s, now) {
    const g = s.game;
    if (!due(s, now)) return false;
    const c = current(g); if (c >= 0) g.words.splice(c, 1);
    g.phase = 'review';
    return true;
  }
  // on valide le récap : points, puis l'autre équipe ou l'épreuve suivante
  function validate(s) {
    const g = s.game;
    if (!g || g.phase !== 'review') return false;
    const n = found(g);
    if (g.libre) {
      if (g.guesser) g.ps[g.guesser] = (g.ps[g.guesser] || 0) + n;
      g.total += n;
      g.done = (g.done || []).concat([{ th: g.cur, n, who: g.guesser }]);
      g.turn++; freeTurn(s);
      return;
    }
    const r = g.res[g.cur] || Array.from({ length: g.nt }, () => null);
    r[g.team] = n; g.res[g.cur] = r;
    g.pts[g.team] += n;
    g.gi[g.team] = (g.gi[g.team] || 0) + 1;
    g.done = (g.done || []).concat([{ th: g.cur, team: g.team, n, who: g.guesser }]);
    if (g.step < g.nt - 1) { g.step++; toReady(s); return; }
    // épreuve terminée
    g.team = null; g.guesser = null; g.gage = null; g.words = [];
    if (!left(g).length) { g.phase = 'end'; s.parties = (s.parties || 0) + 1; return; }
    // l'équipe en retard choisit ; à égalité, la première après celle qui a choisi la dernière fois
    const min = Math.min(...g.pts);
    for (let i = 1; i <= g.nt; i++) { const t = (g.chooser + i) % g.nt; if (g.pts[t] === min) { g.chooser = t; break; } }
    g.cur = null; g.phase = 'pick';
  }
  // passer son tour avant de jouer (ex. : le devineur est parti)
  function nextGuesser(s) {
    const g = s.game; if (!g || g.phase !== 'ready') return false;
    if (g.libre) { g.turn++; g.guesser = s.players.length ? s.players[g.turn % s.players.length].id : null; return; }
    g.gi[g.team] = (g.gi[g.team] || 0) + 1;
    g.guesser = s.solo ? soloGuesser(s, g.team) : guesserFor(s, g.team);
  }
  function stop(s, now) { const g = s.game; if (!g || g.phase !== 'play') return false; g.end = Math.max(g.start, Math.min(g.end, now)); }
  function toLobby(s) { s.game = null; }

  // épreuve gagnée par chaque équipe et vainqueur (points d'abord, puis épreuves gagnées)
  // l'index du seul maximum, -1 si égalité en tête
  const best = a => { const m = Math.max(...a); return a.filter(x => x === m).length === 1 ? a.indexOf(m) : -1; };
  const done = r => !!r && r.every(x => x != null);
  function wins(g) {
    const w = zeros(g.nt || 2);
    Object.keys(g.res).forEach(k => { const r = g.res[k]; if (done(r)) { const b = best(r); if (b >= 0) w[b]++; } });
    return w;
  }
  // l'équipe gagnante : le plus de points, puis le plus d'épreuves gagnées parmi les ex æquo ; -1 si égalité parfaite
  function winner(g) {
    const b = best(g.pts); if (b >= 0) return b;
    const m = Math.max(...g.pts), w = wins(g);
    const tied = g.pts.map((p, i) => p === m ? i : -1).filter(i => i >= 0);
    const bw = best(tied.map(i => w[i]));
    return bw >= 0 ? tied[bw] : -1;
  }
  // classement des équipes (fin de partie)
  const teamRanking = g => Array.from({ length: g.nt }, (_, i) => i).sort((a, b) => g.pts[b] - g.pts[a] || wins(g)[b] - wins(g)[a]);

  const api = { THEMES: T, KEYS, GAGES: F.GAGES, TIMES, NS, DEF, COUNT, MAXP, TEAMS, MAXT, ntOf, nextTeam, fixTeams, teamRanking, done,
    newRoom, join, libre, reroll, finish, ranking, rename, setTeam, teamName, shuffleTeams, removePlayer, setSettings, canStart, start, choose, chooseRandom, left,
    go, current, mark, toggle, found, due, tick, validate, nextGuesser, stop, toLobby, wins, winner, player, nameOf, teamOf, members,
    allWords: () => KEYS.reduce((a, k) => a.concat(T[k].mots), []) };
  root.Front = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
