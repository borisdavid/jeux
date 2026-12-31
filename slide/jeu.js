/* À qui la slide ? : règles, sans affichage ni réseau (testé par tests/slide.test.js).
   État : { v, code, key, nom, hosts, guests:[{id,name}], players:[{id (appareil), name, g (invité)}],
            slides:[{ id, who (invité | 'x' slide factice | null), c:[5 × {t, img}], off }], settings, game }
   game : { order, r, step 0-2, phase 'step'|'reveal'|'board'|'end', end, votes[r][step][invité] = invité | 'x' }
   Les scores sont toujours recalculés depuis les votes : revenir en arrière ne casse rien. */
(function (root) {
  const PTS = [3, 2, 1], STEPS = [[0, 1], [2, 3], [4]], FAKE = 'x', SECS = [0, 20, 30, 45, 60, 90];
  const LABELS = ['Exo préféré à la salle', 'Red flag vestimentaire', 'Objet', 'Plat préféré', 'Photo d’enfance'];
  const fail = m => { throw { user: true, message: m }; };
  const cut = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const norm = s => cut(s, 60).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const uid = () => Math.random().toString(36).slice(2, 10);

  const newRoom = (code, key, id, name, t) => ({ v: 1, ts: t, code, key, nom: 'À qui la slide ?', hosts: [id], guests: [], players: [{ id, name: cut(name, 18) || 'Animateur', g: null }], slides: [], settings: { secs: 30, mix: 1, labels: LABELS.slice() }, game: null });
  const isHost = (s, id) => s.hosts.includes(id);
  const player = (s, id) => s.players.find(p => p.id === id) || null;
  const guest = (s, g) => s.guests.find(x => x.id === g) || null;
  const byName = (s, n) => s.guests.find(x => norm(x.name) === norm(n)) || null;
  const label = (s, i) => cut((s.settings.labels || [])[i], 40) || LABELS[i];
  const whoName = (s, w) => w === FAKE ? 'Personne' : (guest(s, w) || { name: '?' }).name;
  const taken = (s, g) => s.players.find(p => p.g === g) || null;

  function addHost(s, id, key, name) {
    if (key !== s.key) fail('Ce lien d’animateur n’est plus valable.');
    if (isHost(s, id)) return false;
    s.hosts.push(id); if (!player(s, id)) s.players.push({ id, name: cut(name, 18) || 'Animateur', g: null });
  }
  function addGuest(s, name) {
    name = cut(name, 18); if (!norm(name)) fail('Écris un prénom.');
    const old = byName(s, name); if (old) return old;
    if (s.guests.length >= 60) fail('60 invités au maximum.');
    const g = { id: 'g' + uid(), name }; s.guests.push(g); return g;
  }
  // l'appareil id joue pour l'invité g ; il peut reprendre la place d'un autre téléphone (changement d'appareil)
  function sit(s, id, g) {
    const x = guest(s, g); if (!x) fail('Cet invité n’est plus dans la liste.');
    s.players = s.players.filter(p => p.id === id || p.g !== g || isHost(s, p.id));
    s.players.forEach(p => { if (p.g === g && p.id !== id) p.g = null; });
    const me = player(s, id); if (me) { me.g = g; me.name = x.name; } else s.players.push({ id, name: x.name, g });
  }
  function sitNew(s, id, name) {
    const old = byName(s, name);
    if (old && taken(s, old.id) && taken(s, old.id).id !== id) fail('« ' + old.name + ' » est déjà dans la partie. Ajoute une initiale.');
    sit(s, id, addGuest(s, name).id);
  }
  function stand(s, id) { if (isHost(s, id)) { const p = player(s, id); if (p) p.g = null; } else s.players = s.players.filter(p => p.id !== id); }
  function renameGuest(s, g, name) {
    const x = guest(s, g), n = cut(name, 18), o = byName(s, n); if (!x) return false; if (!norm(n)) fail('Écris un prénom.');
    if (o && o !== x) fail('Ce prénom est déjà pris.');
    x.name = n; s.players.forEach(p => { if (p.g === g) p.name = n; });
  }
  function delGuest(s, g) {
    if (s.game) fail('Pas pendant la partie.');
    s.guests = s.guests.filter(x => x.id !== g); s.slides.forEach(x => { if (x.who === g) x.who = null; });
    s.players = s.players.filter(p => p.g !== g || isHost(s, p.id)); s.players.forEach(p => { if (p.g === g) p.g = null; });
  }

  /* ---------- Slides ---------- */
  const slide = (s, id) => s.slides.find(x => x.id === id) || null;
  const blank = () => ({ id: 's' + uid(), who: null, c: LABELS.map(() => ({ t: '', img: null })) });
  const cleanClues = c => LABELS.map((_, i) => { const x = (c || [])[i] || {}; return { t: cut(x.t, 160), img: /^[a-z0-9]{4,20}$/.test(x.img || '') ? x.img : null }; });
  // o : { id, c, off, fake, name } tel que saisi dans l'éditeur
  function saveSlide(s, o) {
    if (s.game) fail('Termine la partie avant de changer les slides.');
    const old = slide(s, o.id);
    const n = { id: o.id, who: o.fake ? FAKE : norm(o.name) ? addGuest(s, o.name).id : null, c: cleanClues(o.c) };
    if (n.who && n.who !== FAKE && s.slides.some(x => x.who === n.who && x.id !== n.id)) fail(whoName(s, n.who) + ' a déjà une slide.');
    if (old && old.off) n.off = 1;
    if (old) s.slides[s.slides.indexOf(old)] = n; else { if (s.slides.length >= 80) fail('80 slides au maximum.'); s.slides.push(n); }
  }
  function delSlide(s, id) { if (s.game) fail('Pas pendant la partie.'); s.slides = s.slides.filter(x => x.id !== id); }
  function moveSlide(s, id, d) { const i = s.slides.findIndex(x => x.id === id), j = i + d; if (s.game || i < 0 || j < 0 || j >= s.slides.length) return false; s.slides.splice(j, 0, s.slides.splice(i, 1)[0]); }
  function missing(s, x) {
    const m = []; if (!x.who) m.push('le prénom');
    x.c.forEach((c, i) => { if (!c.t && !c.img) m.push('« ' + label(s, i) + ' »'); }); return m;
  }
  // jouable dès qu'on sait à qui elle est et qu'il y a au moins un indice par étape
  const playable = s => s.slides.filter(x => !x.off && x.who && STEPS.every(l => l.some(i => x.c[i].t || x.c[i].img)));

  /* ---------- Partie ---------- */
  const deadline = (s, t) => s.settings.secs ? t + s.settings.secs * 1000 : 0;
  function start(s, t, rand) {
    const l = playable(s).map(x => x.id); if (!l.length) fail('Il faut au moins une slide complète.');
    if (s.settings.mix) for (let i = l.length - 1; i > 0; i--) { const j = Math.floor((rand || Math.random)() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    s.game = { order: l, r: 0, step: 0, phase: 'step', end: deadline(s, t), votes: l.map(() => [{}, {}, {}]) };
  }
  const cur = s => s.game && slide(s, s.game.order[s.game.r]);
  const stage = s => { const g = s.game; return g ? g.r + '.' + g.phase + '.' + g.step : ''; };
  function next(s, t) {
    const g = s.game; if (!g || g.phase === 'end') return false;
    if (g.phase === 'step') { if (g.step < 2) { g.step++; g.end = deadline(s, t); } else g.phase = 'reveal'; }
    else if (g.phase === 'reveal') g.phase = 'board';
    else if (g.r + 1 < g.order.length) { g.r++; g.step = 0; g.phase = 'step'; g.end = deadline(s, t); }
    else g.phase = 'end';
  }
  const canBack = s => !!s.game && !(s.game.phase === 'step' && !s.game.step && !s.game.r);
  function back(s, t) {
    const g = s.game; if (!canBack(s)) return false;
    if (g.phase === 'end') g.phase = 'board';
    else if (g.phase === 'board') g.phase = 'reveal';
    else if (g.phase === 'reveal') { g.phase = 'step'; g.end = deadline(s, t); }
    else if (g.step) { g.step--; g.end = deadline(s, t); }
    else { g.r--; g.step = 2; g.phase = 'board'; }
  }
  function moreTime(s, t, sec) { const g = s.game; if (!g || g.phase !== 'step' || !g.end) return false; g.end = Math.max(t, g.end) + sec * 1000; }
  const open = (s, t) => { const g = s.game; return !!g && g.phase === 'step' && (!g.end || t < g.end); };
  // étape où g a trouvé la slide r (-1 sinon). Pendant le vote, l'étape en cours reste secrète.
  function foundAt(s, r, g) {
    const G = s.game, x = slide(s, G.order[r]); if (!x || x.who === g || r > G.r) return -1;
    const lim = r === G.r && G.phase === 'step' ? G.step : 3;
    for (let k = 0; k < lim; k++) if (G.votes[r][k][g] === x.who) return k;
    return -1;
  }
  const gain = (s, r, g) => { const k = foundAt(s, r, g); return k < 0 ? 0 : PTS[k]; };
  // le classement ne bouge qu'à la révélation
  function score(s, g) { const G = s.game; let n = 0; if (G) for (let r = 0; r <= G.r; r++) if (r < G.r || G.phase !== 'step') n += gain(s, r, g); return n; }
  // déjà passés : révélés aux slides précédentes, on ne peut plus voter pour eux
  const past = s => s.game.order.slice(0, s.game.r).map(id => (slide(s, id) || {}).who).filter(w => w && w !== FAKE);
  const tried = (s, g) => { const G = s.game; return G.votes[G.r].slice(0, G.step).map(v => v[g]).filter(Boolean); };
  function vote(s, id, stg, w, t) {
    const p = player(s, id), G = s.game; if (!p || !p.g || !G) fail('Choisis d’abord qui tu es.');
    if (stage(s) !== stg || !open(s, t)) fail('Trop tard, le vote est fermé.');
    if (w !== FAKE && !guest(s, w)) return false;
    if (foundAt(s, G.r, p.g) >= 0) return false;
    if (w === p.g && cur(s).who !== p.g) fail('Ce n’est pas ta slide, tu le sais bien !');
    if (past(s).includes(w)) fail('Sa slide est déjà passée.');
    if (tried(s, p.g).includes(w) && cur(s).who !== p.g) fail('Déjà tenté, ce n’est pas ça.');
    G.votes[G.r][G.step][p.g] = w;
  }
  const seated = s => s.players.filter(p => p.g && guest(s, p.g)).map(p => p.g);
  // qui peut encore voter à cette étape ; le propriétaire compte aussi, pour ne pas le trahir
  function progress(s) { const G = s.game, l = seated(s).filter(g => foundAt(s, G.r, g) < 0), v = G.votes[G.r][G.step]; return { n: l.filter(g => v[g]).length, of: l.length, found: seated(s).length - l.length }; }
  // pour la révélation : prénoms par étape, et la fausse piste la plus votée
  function report(s) {
    const G = s.game, x = cur(s), by = [[], [], []], wrong = {};
    s.guests.forEach(g => { const k = foundAt(s, G.r, g.id); if (k >= 0) by[k].push(g.name); });
    G.votes[G.r].forEach(v => Object.keys(v).forEach(g => { if (g !== x.who && v[g] !== x.who) (wrong[v[g]] = wrong[v[g]] || new Set()).add(g); }));
    const top = Object.keys(wrong).sort((a, b) => wrong[b].size - wrong[a].size)[0];
    return { by, lure: top && wrong[top].size > 1 ? { who: top, n: wrong[top].size } : null };
  }
  // tous ceux qui jouent ou ont voté, du premier au dernier, ex æquo au même rang
  function ranking(s) {
    const G = s.game, ids = new Set(seated(s)); if (G) G.votes.forEach(r => r.forEach(v => Object.keys(v).forEach(g => ids.add(g))));
    const l = [...ids].filter(g => guest(s, g)).map(g => ({ g, name: guest(s, g).name, n: score(s, g), plus: G && (G.phase === 'reveal' || G.phase === 'board') ? gain(s, G.r, g) : 0 }));
    l.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'fr'));
    l.forEach((x, i) => { x.rk = i && l[i - 1].n === x.n ? l[i - 1].rk : i + 1; }); return l;
  }
  function stop(s) { s.game = null; }

  /* ---------- Fichier de sauvegarde ---------- */
  const toFile = (s, photos) => ({ app: 'slide', v: 1, nom: s.nom, labels: LABELS.map((_, i) => label(s, i)), invites: s.guests.map(g => g.name),
    slides: s.slides.map(x => ({ who: x.who === FAKE ? null : x.who ? whoName(s, x.who) : '', fake: x.who === FAKE, off: !!x.off, c: x.c.map(c => ({ t: c.t, img: c.img && photos[c.img] || null })) })) });
  const PIC = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  // renvoie { slides prêtes pour saveSlide, photos: { id: data }, invites, labels }
  function fromFile(o) {
    if (!o || o.app !== 'slide' || !Array.isArray(o.slides)) fail('Ce fichier ne vient pas de « À qui la slide ? ».');
    const photos = {};
    const slides = o.slides.slice(0, 80).map(x => ({ id: 's' + uid(), fake: !!x.fake, name: cut(x.who, 18), off: !!x.off, c: LABELS.map((_, i) => { const c = (x.c || [])[i] || {}; let img = null; if (PIC.test(c.img || '')) { img = uid(); photos[img] = c.img; } return { t: cut(c.t, 160), img }; }) }));
    return { slides, photos, invites: (Array.isArray(o.invites) ? o.invites : []).map(n => cut(n, 18)).filter(Boolean).slice(0, 60), labels: Array.isArray(o.labels) ? LABELS.map((d, i) => cut(o.labels[i], 40) || d) : null };
  }
  const refs = s => s.slides.flatMap(x => x.c.map(c => c.img)).filter(Boolean);

  const api = { PTS, STEPS, FAKE, SECS, LABELS, PIC, cut, norm, uid, newRoom, isHost, player, guest, byName, label, whoName, taken, addHost, addGuest, sit, sitNew, stand, renameGuest, delGuest, slide, blank, saveSlide, delSlide, moveSlide, missing, playable, start, cur, stage, next, canBack, back, moreTime, open, foundAt, gain, score, past, tried, vote, seated, progress, report, ranking, stop, toFile, fromFile, refs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Slide = api;
})(typeof window !== 'undefined' ? window : this);
