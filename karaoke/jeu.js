/* Au Micro ! : règles de la file d'attente du karaoké (fonctions pures, testées par tests/karaoke.test.js).
   État d'une soirée :
   { v, ts, code, name, created, hostId,
     people: { id: { name, t } },                     // qui a ouvert la soirée sur son téléphone
     songs:  { id: { id, title, artist, yt, singer, with, by, t, st, at } },  // st : q (en attente), now, done
     queue:  [id…],                                   // ordre de passage des chansons en attente
     now:    null | { id, at, paused, seq },          // chanson à l'écran ; at = heure (serveur) du lancement
     done:   [id…],                                   // déjà chantées, la plus récente à la fin
     settings: { fair: true, open: true, points: false, all: false },  // fair : tour par tour ; open : tout le monde pilote l'écran ;
                                                      // points : notation au micro ; all : tout le monde chante et est noté
     scores: { songId: { personId: { name, pts, j, t, p } } } }  // mode points (micro.js) */
(function (root) {
  const INTRO = 10000; // ms d'annonce « Au micro : … » avant la vidéo
  const MAX_SONGS = 400;

  function err(m) { const e = new Error(m); e.user = true; return e; }
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

  // identifiant de vidéo YouTube à partir d'un lien (watch, youtu.be, shorts, embed, live, music) ou de l'identifiant seul
  function ytId(url) {
    url = String(url || '').trim();
    if (/^[\w-]{11}$/.test(url)) return url;
    const m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/i);
    return m ? m[1] : '';
  }

  function newRoom(code, hostId, hostName, name, t) {
    const s = { v: 1, ts: t, code, name: clean(name, 60) || 'Soirée karaoké', created: t, hostId, people: {}, songs: {}, queue: [], now: null, done: [], settings: { fair: true, open: true } };
    setPerson(s, hostId, hostName, t);
    return s;
  }
  function setPerson(s, id, name, t) {
    name = clean(name, 24);
    if (!name) throw err('Choisis un prénom.');
    s.people[id] = { name, t: (s.people[id] && s.people[id].t) || t };
    return s;
  }
  const isHost = (s, id) => s.hostId === id;
  const canControl = (s, id) => isHost(s, id) || !!(s.settings && s.settings.open);
  const canEdit = (s, id, song) => !!song && (song.by === id || canControl(s, id));

  // chanteur principal : le premier prénom du champ « qui chante »
  const singerKey = song => norm(String(song.singer || '').split(/,|&|\bet\b|\+|\//)[0]) || '?';

  // nombre de chansons déjà chantées (ou en cours) par chanteur
  function sungCount(s) {
    const c = {};
    const add = id => { const so = s.songs[id]; if (so) { const k = singerKey(so); c[k] = (c[k] || 0) + 1; } };
    (s.done || []).forEach(add);
    if (s.now) add(s.now.id);
    return c;
  }
  // tour de passage de chaque chanson en attente (0 = premier passage de ce chanteur dans la soirée)
  function rounds(s) {
    const c = sungCount(s);
    return s.queue.map(id => { const k = singerKey(s.songs[id]); const r = c[k] || 0; c[k] = r + 1; return r; });
  }
  // position d'insertion en tour par tour : après la dernière chanson d'un tour inférieur ou égal
  function fairIndex(s, song) {
    const k = singerKey(song);
    const r = rounds(s);
    const mine = (sungCount(s)[k] || 0) + s.queue.filter(id => singerKey(s.songs[id]) === k).length;
    let at = 0;
    r.forEach((x, i) => { if (x <= mine) at = i + 1; });
    return at;
  }

  function fields(f, old) {
    const o = old || {};
    const out = {
      title: clean(f.title != null ? f.title : o.title, 90),
      artist: clean(f.artist != null ? f.artist : o.artist, 60),
      singer: clean(f.singer != null ? f.singer : o.singer, 60),
      with: clean(f.with != null ? f.with : o.with, 80),
      yt: f.yt != null ? ytId(f.yt) : (o.yt || '')
    };
    if (f.yt != null && clean(f.yt, 300) && !out.yt) throw err('Ce lien YouTube n’est pas reconnu.');
    if (!out.title) throw err('Indique le titre de la chanson.');
    if (!out.singer) throw err('Indique qui chante.');
    return out;
  }

  function addSong(s, f, by, t, id) {
    if (Object.keys(s.songs).length >= MAX_SONGS) throw err('La playlist est pleine.');
    if (s.songs[id]) throw err('Chanson déjà ajoutée.');
    const song = Object.assign({ id, by, t, st: 'q' }, fields(f));
    s.songs[id] = song;
    const at = s.settings.fair ? fairIndex(s, song) : s.queue.length;
    s.queue.splice(at, 0, id);
    return song;
  }
  function editSong(s, id, f, by) {
    const so = s.songs[id];
    if (!so) throw err('Chanson introuvable.');
    if (!canEdit(s, by, so)) throw err('Seul celui qui l’a ajoutée peut la modifier.');
    Object.assign(so, fields(f, so));
    return so;
  }
  function removeSong(s, id, by) {
    const so = s.songs[id];
    if (!so) throw err('Chanson introuvable.');
    if (!canEdit(s, by, so)) throw err('Seul celui qui l’a ajoutée peut la retirer.');
    if (s.now && s.now.id === id) throw err('Elle passe en ce moment : utilise « Suivante ».');
    delete s.songs[id];
    s.queue = s.queue.filter(x => x !== id);
    s.done = (s.done || []).filter(x => x !== id);
  }
  // « Je chante aussi » : on s'ajoute à la liste « avec »
  function joinSong(s, id, name) {
    const so = s.songs[id];
    if (!so) throw err('Chanson introuvable.');
    name = clean(name, 24);
    const all = [so.singer].concat(so.with ? so.with.split(/\s*,\s*/) : []).map(norm);
    if (all.includes(norm(name))) throw err('Tu es déjà dessus !');
    so.with = clean(so.with ? so.with + ', ' + name : name, 80);
  }
  function leaveSong(s, id, name) {
    const so = s.songs[id];
    if (!so || !so.with) return;
    so.with = so.with.split(/\s*,\s*/).filter(x => norm(x) !== norm(name)).join(', ');
  }

  function needControl(s, by) { if (!canControl(s, by)) throw err('Seul l’organisateur pilote l’écran.'); }
  function move(s, id, to, by) {
    needControl(s, by);
    const i = s.queue.indexOf(id);
    if (i < 0) throw err('Chanson introuvable.');
    to = Math.max(0, Math.min(s.queue.length - 1, to));
    s.queue.splice(i, 1); s.queue.splice(to, 0, id);
  }
  // remet toute la file en tour par tour, en gardant l'ordre de chaque chanteur
  function reorderFair(s, by) {
    needControl(s, by);
    const ids = s.queue.slice();
    s.queue = [];
    ids.forEach(id => s.queue.splice(fairIndex(s, s.songs[id]), 0, id));
  }

  function finishNow(s) {
    if (!s.now) return;
    const so = s.songs[s.now.id];
    if (so) { so.st = 'done'; so.at = s.now.at; s.done = (s.done || []).filter(x => x !== so.id).concat(so.id); }
    s.now = null;
  }
  function play(s, id, t) {
    const so = s.songs[id];
    if (!so) throw err('Chanson introuvable.');
    s.queue = s.queue.filter(x => x !== id);
    s.done = (s.done || []).filter(x => x !== id);
    so.st = 'now';
    s.now = { id, at: t, paused: false, seq: 0 };
  }
  // chanson suivante ; expect = id de la chanson qu'on croit à l'écran (évite un double saut si deux écrans finissent en même temps)
  function next(s, t, by, expect) {
    if (by !== 'tv') needControl(s, by);
    if (expect !== undefined && (s.now ? s.now.id : null) !== expect) return false;
    finishNow(s);
    if (s.queue.length) play(s, s.queue[0], t);
    return true;
  }
  function playNow(s, id, t, by) {
    needControl(s, by);
    if (s.now && s.now.id === id) return;
    if (s.now) { const cur = s.now.id; s.songs[cur].st = 'q'; s.queue.unshift(cur); s.now = null; }
    play(s, id, t);
  }
  // « Reporter » : la chanson à l'écran repasse après la suivante
  function postpone(s, t, by) {
    needControl(s, by);
    if (!s.now) return;
    const cur = s.now.id;
    s.songs[cur].st = 'q'; s.now = null;
    if (!s.queue.length) { play(s, cur, t); return; }
    const nx = s.queue[0];
    s.queue.splice(1, 0, cur);
    play(s, nx, t);
  }
  function stop(s, by) {
    needControl(s, by);
    if (!s.now) return;
    const cur = s.now.id; s.songs[cur].st = 'q'; s.queue.unshift(cur); s.now = null;
  }
  function pause(s, paused, by) { needControl(s, by); if (s.now) s.now.paused = !!paused; }
  function restart(s, t, by) { needControl(s, by); if (s.now) { s.now.at = t - INTRO; s.now.seq = (s.now.seq || 0) + 1; s.now.paused = false; } }
  function skipIntro(s, t, by) { needControl(s, by); if (s.now && t - s.now.at < INTRO) s.now.at = t - INTRO; }
  // remettre une chanson déjà chantée dans la file (bis !)
  function requeue(s, id, by) {
    const so = s.songs[id];
    if (!so || so.st !== 'done') throw err('Chanson introuvable.');
    if (!canEdit(s, by, so)) throw err('Seul celui qui l’a ajoutée peut la remettre.');
    s.done = s.done.filter(x => x !== id);
    so.st = 'q';
    s.queue.splice(s.settings.fair ? fairIndex(s, so) : s.queue.length, 0, id);
  }

  function setSettings(s, o, by) {
    if (!isHost(s, by)) throw err('Réservé à l’organisateur.');
    if (o.name != null) s.name = clean(o.name, 60) || s.name;
    if (o.fair != null) s.settings.fair = !!o.fair;
    if (o.open != null) s.settings.open = !!o.open;
    if (o.points != null) s.settings.points = !!o.points;
    if (o.all != null) s.settings.all = !!o.all;
  }

  /* ---------- Mode points ---------- */
  const pct = v => Math.max(0, Math.min(100, Math.round(+v || 0)));
  function addScore(s, songId, pid, r) {
    const so = s.songs[songId];
    if (!so || !s.people[pid]) throw err('Chanson introuvable.');
    if (!r || !(r.sec >= 5)) return false; // moins de 5 s de chant : pas de note
    s.scores = s.scores || {};
    const row = s.scores[songId] = s.scores[songId] || {};
    const pts = Math.max(0, Math.min(10000, Math.round(+r.pts || 0)));
    if (row[pid] && row[pid].pts >= pts) return false; // on garde la meilleure note (micro relancé, deux téléphones…)
    row[pid] = { name: s.people[pid].name, pts, j: pct(r.j), t: pct(r.t), p: pct(r.p) };
    return true;
  }
  // notes d'une chanson, de la meilleure à la moins bonne
  const songScores = (s, songId) => Object.entries((s.scores || {})[songId] || {}).map(([id, r]) => Object.assign({ id }, r)).sort((a, b) => b.pts - a.pts);
  // classement de la soirée : meilleure note de chacun (puis total, nombre de chansons notées)
  function board(s) {
    const by = {};
    for (const sid in s.scores || {}) {
      if (!s.songs[sid]) continue;
      for (const pid in s.scores[sid]) {
        const r = s.scores[sid][pid];
        const b = by[pid] = by[pid] || { id: pid, name: (s.people[pid] || r).name, best: 0, total: 0, n: 0, bestSong: null };
        b.total += r.pts; b.n++;
        if (r.pts > b.best) { b.best = r.pts; b.bestSong = sid; }
      }
    }
    return Object.values(by).sort((a, b) => b.best - a.best || b.total - a.total);
  }
  // ce téléphone doit-il noter la chanson en cours ? (chanteurs de la chanson, ou tout le monde)
  function scoresFor(s, so, name) {
    if (!s.settings.points || !so) return false;
    if (s.settings.all) return true;
    const n = norm(name);
    return !!n && (so.singer + ',' + (so.with || '')).split(/\s*(?:,|&|\+|\/|\bet\b)\s*/).map(norm).includes(n);
  }
  function setHost(s, id, by) {
    if (!isHost(s, by)) throw err('Réservé à l’organisateur.');
    if (!s.people[id]) throw err('Personne introuvable.');
    s.hostId = id;
  }

  // place d'une chanson dans la file (0 = la prochaine) et nombre de chansons avant elle
  const position = (s, id) => s.queue.indexOf(id);
  // doublon : même titre (et même artiste s'il est indiqué) déjà en attente ou en cours
  function duplicate(s, title, artist, except) {
    const tk = norm(title), ak = norm(artist);
    if (!tk) return null;
    return Object.values(s.songs).find(so => so.id !== except && so.st !== 'done' && norm(so.title) === tk && (!ak || !so.artist || norm(so.artist) === ak)) || null;
  }
  // recherche YouTube conseillée pour trouver une version karaoké
  const searchQuery = (title, artist) => [title, artist, 'karaoké'].filter(Boolean).join(' ');
  const label = so => so.title + (so.artist ? ' · ' + so.artist : '');
  const singers = so => so.singer + (so.with ? ' & ' + so.with : '');

  const K = { INTRO, norm, ytId, newRoom, setPerson, isHost, canControl, canEdit, singerKey, rounds, fairIndex, addSong, editSong, removeSong, joinSong, leaveSong, move, reorderFair, next, playNow, postpone, stop, pause, restart, skipIntro, requeue, setSettings, setHost, addScore, songScores, board, scoresFor, position, duplicate, searchQuery, label, singers };
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
  root.Kar = K;
})(typeof window !== 'undefined' ? window : globalThis);
