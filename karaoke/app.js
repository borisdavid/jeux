/* Au Micro ! — interface téléphone : la playlist partagée du karaoké. L'état est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const K = window.Kar;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PFX = 'karaoke.' + (qs.get('id') ? qs.get('id') + '.' : ''); // ?id= : plusieurs joueurs dans un même navigateur (tests)
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PFX + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch (e) {} }
  };
  const rid = n => Array.from({ length: n }, () => ALPHA[Math.random() * ALPHA.length | 0]).join('');
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = rid(12); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null;
  const ui = { tab: 'q', sheet: null, form: null, arm: null };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const now = () => Sync.now();
  const myName = () => (S && S.people[myId] && S.people[myId].name) || store.get('name', '');
  const ctl = () => S && K.canControl(S, myId);
  const host = () => S && K.isHost(S, myId);
  const thumb = yt => `https://i.ytimg.com/vi/${yt}/mqdefault.jpg`;
  const ytUrl = yt => 'https://www.youtube.com/watch?v=' + yt;
  const searchUrl = (t, a) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(K.searchQuery(t, a));
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const clone = o => JSON.parse(JSON.stringify(o));
  // est-ce que je chante cette chanson (en principal ou « avec ») ?
  const names = so => (so.singer + ',' + (so.with || '')).split(/\s*(?:,|&|\+|\/|\bet\b)\s*/).map(K.norm).filter(Boolean);
  const sings = (so, name) => { const n = K.norm(name || myName()); return !!n && names(so).includes(n); };
  const mine = so => so.by === myId || sings(so);

  /* ---------- Mode points : le micro du téléphone note la voix (micro.js) ---------- */
  const Micro = window.Mic && Mic.Micro;
  const mic = { song: null, seq: 0, last: null };
  const scoring = () => !!mic.song;
  function wantScore() {
    const n = S && S.now, so = n && S.songs[n.id];
    return !!(so && K.scoresFor(S, so, myName()) && now() - n.at >= K.INTRO);
  }
  function micTick() {
    if (!Micro) return;
    const n = S && S.now;
    if (mic.song && (!n || n.id !== mic.song || (n.seq || 0) !== mic.seq || !S.settings.points)) {
      const sid = mic.song, r = Micro.stop(); mic.song = null; mic.last = null;
      const restarted = n && n.id === sid;
      if (r && !restarted && S && S.songs[sid]) {
        if (r.sec >= 5) commit(st => K.addScore(st, sid, myId, r) === false ? false : undefined).then(ok => ok && toast(`🎤 Ton score : ${fmt(r.pts)} pts · ${Mic.grade(r.pts)}`));
        else toast('Pas assez de chant capté pour une note.');
      }
      render();
    }
    if (!mic.song && Micro.ready && wantScore()) {
      mic.song = n.id; mic.seq = n.seq || 0;
      Micro.start((note, sc) => { mic.last = note; live(note, sc); });
      render();
    }
    if (mic.song && n) Micro.pause(!!n.paused);
  }
  setInterval(micTick, 250);
  const fmt = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  // mise à jour en direct sans tout redessiner
  function live(note, sc) {
    const el = id => document.getElementById(id);
    if (!el('mPts')) return;
    const r = sc.result();
    el('mNote').textContent = note ? note.name : '…';
    const nd = el('mNeedle'); nd.classList.toggle('on', !!note); if (note) nd.style.left = (50 + note.dev * 100) + '%';
    el('mPts').textContent = fmt(r.pts);
    el('mJ').style.width = r.j + '%'; el('mT').style.width = r.t + '%'; el('mP').style.width = r.p + '%';
  }
  function micPanel() {
    if (!S.settings.points || !Micro) return '';
    const n = S.now, so = n && S.songs[n.id];
    const mineNow = so && K.scoresFor(S, so, myName());
    if (!Micro.ready) {
      return `<div class="mic"><div class="kicker">Mode points</div><p style="margin:0 0 10px">${S.settings.all ? 'Tout le monde chante et est noté sur son téléphone.' : 'Les chanteurs sont notés au micro de leur téléphone.'} Active ton micro une fois pour la soirée.</p>
        <button class="btn-soft" data-act="mic">🎤 Activer le micro</button></div>`;
    }
    if (!mineNow) return '';
    if (!scoring()) return `<div class="mic"><div class="kicker">Mode points · micro prêt ✓</div><p class="mut" style="margin:0">La note commence quand la vidéo démarre. Tiens le téléphone près de ta bouche, comme un micro.</p></div>`;
    return `<div class="mic"><div class="kicker">Mode points · je t’écoute${n.paused ? ' (pause)' : ''}</div>
      <div class="live"><div class="note" id="mNote">…</div><div class="pts" id="mPts">0</div></div>
      <div class="tuner"><i id="mNeedle"></i></div>
      <div class="gauges"><div>Justesse<div class="g"><b id="mJ"></b></div></div><div>Tenue<div class="g"><b id="mT"></b></div></div><div>Présence<div class="g"><b id="mP"></b></div></div></div>
      <p class="hint" style="margin-bottom:0">Le trait blanc montre si ta note tombe pile (au centre) ou entre deux notes.</p></div>`;
  }
  async function enableMic() {
    try {
      await Micro.enable();
      try { if ('wakeLock' in navigator) await navigator.wakeLock.request('screen'); } catch (e) {}
      toast('Micro activé pour la soirée ✓'); render(); micTick();
    } catch (e) {
      toast(/denied|NotAllowed|Permission/i.test(String(e && (e.name || e.message))) ? 'Micro refusé : autorise-le dans les réglages du navigateur.' : (e.message || 'Micro indisponible.'));
    }
  }

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3000);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

  /* ---------- Soirées récentes (pour retrouver la sienne une semaine plus tard) ---------- */
  function remember() {
    if (!S) return;
    const list = store.get('recent', []).filter(r => r.code !== S.code);
    list.unshift({ code: S.code, name: S.name, t: Date.now() });
    store.set('recent', list.slice(0, 6));
  }
  function forget(c) { store.set('recent', store.get('recent', []).filter(r => r.code !== c)); }

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      if (S) toast('Cette soirée a été supprimée.'); else toast('Soirée introuvable : vérifie le code.');
      forget(code); leave(); return;
    }
    if (pendingCreate) {
      if (s.hostId !== myId) { const c = pendingCreate; pendingCreate = null; createRoom(c.name, c.people[myId].name); return; }
      pendingCreate = null;
    }
    const old = S; S = s;
    effects(old, S);
    remember();
    if (!S.people[myId] && store.get('name', '')) { commit(st => { K.setPerson(st, myId, store.get('name', ''), now()); }); }
    // on ne redessine pas sous les doigts de quelqu'un qui remplit le formulaire
    if (ui.sheet && ui.sheet.type === 'form') return;
    render();
  }

  // fn(copie, heure serveur) modifie la copie ; renvoyer false annule sans message
  function commit(fn) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = clone(cur);
      if (fn(next, now()) === false) throw { silent: true };
      next.v = cur.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (r.error && !r.error.silent) toast(r.error.user ? r.error.message : 'Erreur : ' + (r.error.message || r.error)); return false; }
      render(); return true;
    });
  }

  function createRoom(name, me) { const c = rid(5); enterRoom(c, K.newRoom(c, myId, me, name, Date.now())); }
  function enterRoom(c, create) {
    if (room) room.close();
    code = c; S = null; pendingCreate = create || null; connected = false; ui.sheet = null; ui.tab = 'q';
    store.set('room', c);
    if (location.hash !== '#' + c) history.replaceState(null, '', location.pathname + location.search + '#' + c);
    room = Sync.open(c, {
      onState, onConn: on => { connected = on; if (!(ui.sheet && ui.sheet.type === 'form')) render(); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    render();
  }
  function leave() {
    if (room) { room.close(); room = null; }
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && room) room.reconnect(); });

  function effects(a, b) {
    if (!a) return;
    const an = a.now && a.now.id, bn = b.now && b.now.id;
    if (bn && bn !== an && b.songs[bn] && sings(b.songs[bn])) { vib([200, 80, 200]); toast('🎤 C’est à toi ! Au micro !'); return; }
    const nx = b.queue[0], ax = a.queue[0];
    if (nx && b.songs[nx] && sings(b.songs[nx]) && (nx !== ax || bn !== an)) { vib(120); toast('Prépare-toi : tu passes juste après !'); }
  }

  /* ---------- Rendu ---------- */
  function render() {
    const fy = window.scrollY;
    let h;
    if (!code) h = home();
    else if (!S) h = `<div class="hero wrap"><p class="mut">Connexion à la soirée ${esc(code)}…</p></div>`;
    else if (!S.people[myId]) h = store.get('name', '') ? `<div class="hero wrap"><p class="mut">Connexion à la soirée ${esc(code)}…</p></div>` : askName();
    else h = main();
    $app.innerHTML = h + sheet();
    if (S && !ui.keepScroll) window.scrollTo(0, fy);
  }

  function home() {
    const recent = store.get('recent', []);
    const nm = esc(store.get('name', ''));
    return `<div class="wrap">
      <div class="hero"><img src="icon.svg" alt=""><h1>Au Micro !</h1>
      <p>La playlist partagée de votre soirée karaoké. Chacun ajoute ses chansons depuis son téléphone, la télé lance les vidéos.</p></div>
      ${recent.length ? `<div class="panel"><div class="kicker">Mes soirées</div><ul class="recent">${recent.map(r => `<li><button data-act="open" data-code="${esc(r.code)}"><span>${esc(r.name)}</span><span class="mut small">${esc(r.code)} ›</span></button></li>`).join('')}</ul></div>` : ''}
      <div class="panel">
        <div class="kicker">Rejoindre une soirée</div>
        <label for="jcode">Code de la soirée</label>
        <input id="jcode" autocomplete="off" autocapitalize="characters" maxlength="6" placeholder="Ex. K7QFA" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700">
        <label for="jname">Ton prénom</label>
        <input id="jname" maxlength="24" autocomplete="given-name" value="${nm}">
        <div style="margin-top:14px"><button class="btn-main" data-act="join">Rejoindre</button></div>
      </div>
      <div class="panel">
        <div class="kicker">Organiser une soirée</div>
        <label for="cevt">Nom de la soirée</label>
        <input id="cevt" maxlength="60" placeholder="Ex. Karaoké du 16 décembre">
        <label for="cname">Ton prénom</label>
        <input id="cname" maxlength="24" autocomplete="given-name" value="${nm}">
        <div style="margin-top:14px"><button class="btn-soft" data-act="create">Créer la soirée</button></div>
        <p class="hint">La soirée reste ouverte tant que vous voulez : envoyez le lien aux invités plusieurs jours avant pour qu’ils remplissent la playlist.</p>
      </div>
      <p class="mut small" style="text-align:center"><a href="../" style="color:inherit">← Tous les jeux</a></p>
    </div>`;
  }

  function askName() {
    return `<div class="wrap"><div class="hero"><img src="icon.svg" alt=""><h1>Au Micro !</h1><p>Tu rejoins <b>${esc(S.name)}</b></p></div>
      <div class="panel"><label for="nname">Ton prénom</label><input id="nname" maxlength="24" autocomplete="given-name">
      <p class="hint">C’est le nom qui s’affichera sur la télé quand ce sera ton tour.</p>
      <div style="margin-top:14px"><button class="btn-main" data-act="setname">C’est parti</button></div></div>
      <button class="btn-line" data-act="leave">Annuler</button></div>`;
  }

  function rankList() {
    const b = K.board(S);
    if (!b.length) return `<div class="empty">Pas encore de score.${S.settings.points ? ' Active ton micro et chante !' : ''}</div>`;
    return `<div class="kicker" style="margin-top:12px">Classement · meilleure note de chacun</div><ul class="rank">${b.map((r, i) => `<li><span class="pos">${i + 1}</span><span class="grow"><b>${esc(r.name)}</b>${r.id === myId ? ' <span class="mut small">(toi)</span>' : ''}<div class="mut small">${esc(S.songs[r.bestSong] ? S.songs[r.bestSong].title : '')} · ${r.n} chanson${r.n > 1 ? 's' : ''} notée${r.n > 1 ? 's' : ''}</div></span><span class="p">${fmt(r.best)}</span></li>`).join('')}</ul>`;
  }
  function songRow(so, i) {
    const who = `<b>${esc(so.singer)}</b>${so.with ? ' & ' + esc(so.with) : ''}`;
    return `<li class="${mine(so) ? 'mine' : ''}"><button data-act="song" data-id="${esc(so.id)}">
      <span class="n">${i == null ? '♪' : i + 1}</span>
      <span class="b"><div class="ti">${esc(so.title)}</div><div class="su">${so.artist ? esc(so.artist) + ' · ' : ''}${who}</div></span>
      ${so.st === 'done' && K.songScores(S, so.id).length ? `<span class="score-tag">🏆 ${fmt(K.songScores(S, so.id)[0].pts)}</span>` : so.yt ? '<span class="tag yt">▶ vidéo</span>' : '<span class="tag no">sans lien</span>'}
    </button></li>`;
  }

  function main() {
    const cur = S.now && S.songs[S.now.id];
    // ma prochaine chanson
    let banner = '';
    if (cur && sings(cur)) banner = '🎤 C’est à toi ! Au micro !';
    else {
      const i = S.queue.findIndex(id => sings(S.songs[id]));
      if (i === 0) banner = 'Prépare-toi : tu passes juste après !';
      else if (i > 0) banner = `Ton tour : dans ${plural(i + (cur ? 1 : 0), 'chanson')} (« ${esc(S.songs[S.queue[i]].title)} »)`;
    }
    const myCount = Object.values(S.songs).filter(mine).length;
    const doneList = (S.done || []).slice().reverse().map(id => S.songs[id]).filter(Boolean);
    const mineList = S.queue.map(id => S.songs[id]).filter(mine);
    let list;
    if (ui.tab === 'q') list = S.queue.length ? `<ul class="songs">${S.queue.map((id, i) => songRow(S.songs[id], i)).join('')}</ul>` : `<div class="empty">La file est vide. Ajoute la première chanson !</div>`;
    else if (ui.tab === 'me') list = mineList.length ? `<ul class="songs">${mineList.map(so => songRow(so, S.queue.indexOf(so.id))).join('')}</ul>` : `<div class="empty">Tu n’as aucune chanson en attente${myCount ? ' (les tiennes sont déjà passées)' : ''}.</div>`;
    else if (ui.tab === 'score') list = rankList();
    else list = doneList.length ? `<ul class="songs">${doneList.map(so => songRow(so, null)).join('')}</ul>` : `<div class="empty">Personne n’a encore chanté.</div>`;

    const remote = ctl() && (cur || S.queue.length) ? (cur
      ? `<div class="remote">
          <button data-act="next"><b>⏭</b>Suivante</button>
          <button data-act="pause"><b>${S.now.paused ? '▶' : '⏸'}</b>${S.now.paused ? 'Reprendre' : 'Pause'}</button>
          <button data-act="restart"><b>↺</b>Au début</button>
          <button data-act="postpone"><b>⤵</b>Reporter</button></div>`
      : `<div style="margin:0 0 14px"><button class="btn-soft" data-act="next">▶ Lancer la première chanson</button></div>`) : '';

    return `<div class="top">
        <button class="code" data-act="invite" aria-label="Inviter">${esc(S.code)}</button>
        <span class="dot ${connected ? 'on' : ''}" title="${connected ? 'Connecté' : 'Hors ligne'}"></span>
        <div class="evt">${esc(S.name)}</div>
        <button class="ico" data-act="menu" aria-label="Menu">⋯</button>
      </div>
      <div class="wrap">
        ${cur ? `<div class="stage ${sings(cur) ? 'mine' : ''}">${cur.yt ? `<img class="thumb" src="${thumb(cur.yt)}" alt="" onerror="this.remove()">` : ''}<div class="txt">
          <div class="kicker">${S.now.paused ? '⏸ En pause' : 'Au micro'}</div><div class="t">${esc(cur.title)}</div>
          <div class="s">${esc(K.singers(cur))}</div>${cur.artist ? `<div class="mut small">${esc(cur.artist)}</div>` : ''}</div></div>`
        : `<div class="panel" style="text-align:center"><div class="kicker">Écran</div><div class="mut">${S.queue.length ? 'La soirée n’a pas encore commencé.' : 'Rien pour l’instant.'} ${plural(S.queue.length, 'chanson')} dans la file.</div></div>`}
        ${banner ? `<div class="me-banner">${banner}</div>` : ''}
        ${micPanel()}
        ${remote}
        <button class="btn-main" data-act="add">＋ Ajouter une chanson</button>
        <div class="tabs" role="tablist">
          <button class="${ui.tab === 'q' ? 'on' : ''}" data-act="tab" data-tab="q">À venir (${S.queue.length})</button>
          <button class="${ui.tab === 'me' ? 'on' : ''}" data-act="tab" data-tab="me">À moi (${mineList.length})</button>
          <button class="${ui.tab === 'done' ? 'on' : ''}" data-act="tab" data-tab="done">Chantées (${doneList.length})</button>
          ${S.settings.points || Object.keys(S.scores || {}).length ? `<button class="${ui.tab === 'score' ? 'on' : ''}" data-act="tab" data-tab="score" aria-label="Classement">🏆</button>` : ''}
        </div>
        ${list}
      </div>`;
  }

  /* ---------- Feuilles ---------- */
  function sheet() {
    const sh = ui.sheet;
    if (!sh || !S) return '';
    let h = '';
    if (sh.type === 'form') h = formSheet();
    else if (sh.type === 'song') h = songSheet(S.songs[sh.id]);
    else if (sh.type === 'invite') h = inviteSheet();
    else if (sh.type === 'menu') h = menuSheet();
    if (!h) { ui.sheet = null; return ''; }
    return `<div class="sheet-bg" data-act="close"><div class="sheet" data-stop>${h}</div></div>`;
  }

  function formSheet() {
    const f = ui.form;
    const others = Object.entries(S.people).filter(([id]) => id !== myId).map(([, p]) => p.name);
    const withList = (f.with || '').split(/\s*,\s*/).filter(Boolean).map(K.norm);
    const yt = K.ytId(f.yt);
    const dup = K.duplicate(S, f.title, f.artist, f.id);
    return `<h2>${f.id ? 'Modifier la chanson' : 'Ajouter une chanson'}</h2>
      <label for="ft">Titre</label><input id="ft" data-f="title" maxlength="90" value="${esc(f.title)}" placeholder="Ex. Toxic">
      <div class="warn ${dup ? '' : 'hidden'}" id="fdup">${dup ? `Déjà dans la file : « ${esc(dup.title)} » par ${esc(K.singers(dup))}.` : ''}</div>
      <label for="fa">Artiste <span class="opt">(facultatif)</span></label><input id="fa" data-f="artist" maxlength="60" value="${esc(f.artist)}" placeholder="Ex. Britney Spears">
      <label for="fs">Qui chante</label><input id="fs" data-f="singer" maxlength="60" value="${esc(f.singer)}">
      <label for="fw">Avec qui <span class="opt">(facultatif)</span></label><input id="fw" data-f="with" maxlength="80" value="${esc(f.with)}" placeholder="Prénoms séparés par des virgules">
      ${others.length ? `<div class="chips">${others.map(n => `<button class="chip ${withList.includes(K.norm(n)) ? 'on' : ''}" data-act="with" data-name="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
      <label for="fy">Lien YouTube <span class="opt">(facultatif, il passera sur la télé)</span></label>
      <input id="fy" data-f="yt" inputmode="url" autocomplete="off" value="${esc(f.yt)}" placeholder="https://youtu.be/…">
      <div class="ytbox">
        <a class="btn btn-soft btn-small" id="fsearch" href="${searchUrl(f.title, f.artist)}" target="_blank" rel="noopener">🔎 Chercher sur YouTube</a>
        ${navigator.clipboard && navigator.clipboard.readText ? '<button class="btn-soft btn-small" data-act="paste">📋 Coller le lien</button>' : ''}
      </div>
      <div id="fprev">${preview(yt, f.yt)}</div>
      <p class="hint">Astuce : cherche « titre + karaoké », puis sur la vidéo « Partager › Copier le lien », et colle-le ici. Sans lien, la chanson est quand même dans la file et le lien peut être ajouté plus tard.</p>
      <div class="stack" style="margin-top:16px">
        <button class="btn-main" data-act="save">${f.id ? 'Enregistrer' : 'Ajouter à la file'}</button>
        <button class="btn-line" data-act="close">Annuler</button>
      </div>`;
  }
  function preview(yt, raw) {
    if (yt) return `<div class="preview"><img src="${thumb(yt)}" alt="" onerror="this.remove()"><span class="mut">Vidéo reconnue ✓${ui.form && ui.form.ytTitle ? '<br>' + esc(ui.form.ytTitle) : ''}</span></div>`;
    if (String(raw || '').trim()) return '<div class="warn">Ce lien n’est pas un lien YouTube reconnu.</div>';
    return '';
  }

  function songSheet(so) {
    if (!so) return '';
    const pos = S.queue.indexOf(so.id);
    const isNow = S.now && S.now.id === so.id;
    const by = S.people[so.by] ? S.people[so.by].name : '?';
    const edit = K.canEdit(S, myId, so);
    const inWith = so.with && so.with.split(/\s*,\s*/).some(x => K.norm(x) === K.norm(myName()));
    const isSinger = K.norm(so.singer) === K.norm(myName());
    const status = isNow ? 'Elle passe en ce moment' : pos >= 0 ? (pos === 0 ? 'C’est la prochaine' : `${pos + 1}ᵉ dans la file`) : 'Déjà chantée';
    return `${so.yt ? `<img src="${thumb(so.yt)}" alt="" onerror="this.remove()" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:14px">` : ''}
      <h2 style="margin-bottom:2px">${esc(so.title)}</h2>
      ${so.artist ? `<div class="mut">${esc(so.artist)}</div>` : ''}
      <p style="margin:10px 0 4px">🎤 <b>${esc(so.singer)}</b>${so.with ? ' avec ' + esc(so.with) : ''}</p>
      <p class="mut small" style="margin:0 0 14px">${status} · ajoutée par ${esc(by)}</p>
      ${K.songScores(S, so.id).length ? `<ul class="rank" style="margin-bottom:14px">${K.songScores(S, so.id).map((r, i) => `<li><span class="pos">${i + 1}</span><span class="grow"><b>${esc(r.name)}</b><div class="mut small">justesse ${r.j} % · tenue ${r.t} % · présence ${r.p} %</div></span><span class="p">${fmt(r.pts)}</span></li>`).join('')}</ul>` : ''}
      <div class="stack">
        ${!isSinger && pos >= 0 ? (inWith ? '<button class="btn-soft" data-act="unjoin">Je ne chante plus dessus</button>' : '<button class="btn-soft" data-act="joinsong">🙋 Je chante aussi</button>') : ''}
        ${so.yt ? `<a class="btn btn-line" href="${ytUrl(so.yt)}" target="_blank" rel="noopener">Voir la vidéo sur YouTube</a>` : (edit ? '<button class="btn-soft" data-act="edit">＋ Ajouter le lien YouTube</button>' : '')}
        ${ctl() && pos >= 0 ? `<div class="row"><button class="btn-soft btn-small" data-act="move" data-to="0">⤒ En tête</button><button class="btn-soft btn-small" data-act="move" data-to="${pos - 1}" ${pos === 0 ? 'disabled' : ''}>↑ Monter</button><button class="btn-soft btn-small" data-act="move" data-to="${pos + 1}" ${pos === S.queue.length - 1 ? 'disabled' : ''}>↓ Descendre</button></div>
          <button class="btn-soft" data-act="playnow">▶ Lancer maintenant sur la télé</button>` : ''}
        ${so.st === 'done' && edit ? '<button class="btn-soft" data-act="requeue">↻ La rechanter (remettre dans la file)</button>' : ''}
        ${edit ? '<button class="btn-line" data-act="edit">Modifier</button>' : ''}
        ${edit && !isNow ? `<button class="btn-danger ${ui.arm === 'del' ? 'armed' : ''}" data-act="del">${ui.arm === 'del' ? 'Confirmer : retirer la chanson' : 'Retirer de la playlist'}</button>` : ''}
        <button class="btn-line" data-act="close">Fermer</button>
      </div>`;
  }

  function joinUrl() { return location.origin + location.pathname.replace(/index\.html$/, '') + '#' + S.code; }
  function tvUrl() { return location.origin + location.pathname.replace(/index\.html$/, '') + 'tv.html#' + S.code; }
  function inviteSheet() {
    let qr = '';
    try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); qr = q.createDataURL(6, 2); } catch (e) {}
    return `<h2>Inviter à la soirée</h2>
      <p class="mut" style="margin:0">Envoie le lien aux invités (même plusieurs jours avant) ou fais scanner le QR code.</p>
      ${qr ? `<img class="qr" src="${qr}" alt="QR code de la soirée">` : ''}
      <div class="bigcode">${esc(S.code)}</div>
      <div class="stack"><button class="btn-main" data-act="share">Partager le lien</button>
      <button class="btn-line" data-act="close">Fermer</button></div>`;
  }

  function menuSheet() {
    const isH = host();
    const people = Object.entries(S.people);
    return `<h2>${esc(S.name)}</h2>
      <div class="stack">
        <button class="btn-soft" data-act="invite">Inviter (lien, QR code)</button>
        <a class="btn btn-soft" href="${esc(tvUrl())}" target="_blank" rel="noopener">📺 Ouvrir l’écran TV</a>
        <button class="btn-line" data-act="copytv">Copier le lien de l’écran TV</button>
      </div>
      <p class="hint">Sur la télé (navigateur de la TV, ordinateur branché en HDMI…), ouvre <b>${esc(tvUrl().replace(/^https?:\/\//, ''))}</b>.</p>
      <label for="mname">Mon prénom</label>
      <div class="row"><input id="mname" maxlength="24" value="${esc(myName())}" style="flex:2"><button class="btn-soft" data-act="rename" style="flex:1">OK</button></div>
      ${isH ? `<h2>Réglages (organisateur)</h2>
        <label for="mevt">Nom de la soirée</label>
        <div class="row"><input id="mevt" maxlength="60" value="${esc(S.name)}" style="flex:2"><button class="btn-soft" data-act="evtname" style="flex:1">OK</button></div>
        <div class="panel" style="padding:4px 14px">
          <div class="switch"><div class="grow">Tour par tour<small>Une nouvelle chanson passe après celles des gens qui ont moins chanté.</small></div><button class="tog ${S.settings.fair ? 'on' : ''}" data-act="fair" aria-pressed="${S.settings.fair}"></button></div>
          <div class="switch"><div class="grow">Mode points 🎤<small>Le téléphone écoute la voix et note la justesse et la tenue des notes.</small></div><button class="tog ${S.settings.points ? 'on' : ''}" data-act="points" aria-pressed="${!!S.settings.points}"></button></div>
          ${S.settings.points ? `<div class="switch"><div class="grow">Tout le monde chante<small>Chacun chante sur son téléphone à chaque chanson et a un score.</small></div><button class="tog ${S.settings.all ? 'on' : ''}" data-act="all" aria-pressed="${!!S.settings.all}"></button></div>` : ''}
          <div class="switch"><div class="grow">Tout le monde pilote<small>Chacun peut passer à la suivante, mettre en pause, réordonner et corriger les chansons des autres.</small></div><button class="tog ${S.settings.open ? 'on' : ''}" data-act="open" aria-pressed="${S.settings.open}"></button></div>
        </div>` : `<p class="hint">${S.settings.open ? 'Tout le monde peut piloter l’écran.' : 'Seul l’organisateur pilote l’écran.'} ${S.settings.fair ? 'Les chansons passent en tour par tour.' : 'Les chansons passent dans l’ordre d’ajout.'}</p>`}
      ${ctl() ? '<div style="margin-top:10px"><button class="btn-line" data-act="refair">Remettre la file en tour par tour</button></div>' : ''}
      <h2>Participants (${people.length})</h2>
      <ul class="recent">${people.map(([id, p]) => `<li><div class="row" style="justify-content:space-between;padding:8px 2px;border-bottom:1px solid var(--line)"><span>${esc(p.name)}${id === S.hostId ? ' <span class="tag">organisateur</span>' : ''}${id === myId ? ' <span class="mut small">(toi)</span>' : ''}</span>${isH && id !== myId ? `<button class="btn-line btn-small" style="flex:none;width:auto" data-act="sethost" data-id="${esc(id)}">Nommer organisateur</button>` : ''}</div></li>`).join('')}</ul>
      <div class="stack" style="margin-top:16px">
        <button class="btn-line" data-act="leave">Revenir à l’accueil</button>
        ${isH ? `<button class="btn-danger ${ui.arm === 'wipe' ? 'armed' : ''}" data-act="wipe">${ui.arm === 'wipe' ? 'Confirmer : supprimer la soirée et sa playlist' : 'Supprimer la soirée'}</button>` : ''}
        <button class="btn-line" data-act="close">Fermer</button>
      </div>`;
  }

  /* ---------- Formulaire ---------- */
  function openForm(so) {
    ui.form = so ? { id: so.id, title: so.title, artist: so.artist, singer: so.singer, with: so.with, yt: so.yt ? 'https://youtu.be/' + so.yt : '' }
      : { id: null, title: '', artist: '', singer: myName(), with: '', yt: '' };
    ui.sheet = { type: 'form' }; render();
    if (!so) setTimeout(() => { const el = document.getElementById('ft'); el && el.focus(); }, 50);
  }
  // titre et artiste déduits du titre de la vidéo (« Artiste - Titre (Karaoke Version) »)
  function guess(t) {
    t = String(t || '').replace(/[\[(【][^\])】]*(karaok|lyric|paroles|instrumental|version|official|clip|video|vidéo|audio|hd)[^\])】]*[\])】]/gi, '')
      .replace(/\|.*$/, '').replace(/\b(karaok[eé]|lyrics?|paroles|instrumental)\b/gi, '').replace(/\s{2,}/g, ' ').replace(/[\s\-–—:]+$/, '').trim();
    const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
    return m ? { artist: m[1].trim(), title: m[2].trim() } : { title: t };
  }
  let lastFetch = '';
  function fetchTitle(yt) {
    if (!yt || yt === lastFetch) return;
    lastFetch = yt;
    const u = encodeURIComponent(ytUrl(yt));
    const get = url => fetch(url).then(r => r.ok ? r.json() : Promise.reject()).then(j => j && j.title ? j : Promise.reject());
    get('https://www.youtube.com/oembed?format=json&url=' + u).catch(() => get('https://noembed.com/embed?url=' + u)).then(j => {
      const f = ui.form;
      if (!f || K.ytId(f.yt) !== yt) return;
      f.ytTitle = j.title;
      const g = guess(j.title);
      if (!f.title.trim()) { f.title = g.title; const el = document.getElementById('ft'); if (el) el.value = f.title; }
      if (!f.artist.trim() && g.artist) { f.artist = g.artist; const el = document.getElementById('fa'); if (el) el.value = f.artist; }
      refreshForm();
    }).catch(() => {});
  }
  function refreshForm() {
    const f = ui.form; if (!f) return;
    const yt = K.ytId(f.yt);
    const p = document.getElementById('fprev'); if (p) p.innerHTML = preview(yt, f.yt);
    const s = document.getElementById('fsearch'); if (s) s.href = searchUrl(f.title, f.artist);
    const d = document.getElementById('fdup');
    if (d) { const dup = K.duplicate(S, f.title, f.artist, f.id); d.classList.toggle('hidden', !dup); d.textContent = dup ? `Déjà dans la file : « ${dup.title} » par ${K.singers(dup)}.` : ''; }
    if (yt) fetchTitle(yt);
  }
  $app.addEventListener('input', e => {
    const k = e.target.dataset && e.target.dataset.f;
    if (!k || !ui.form) return;
    ui.form[k] = e.target.value;
    if (k === 'with') document.querySelectorAll('[data-act=with]').forEach(b => b.classList.toggle('on', ui.form.with.split(/\s*,\s*/).map(K.norm).includes(K.norm(b.dataset.name))));
    refreshForm();
  });
  async function save() {
    const f = ui.form;
    const fields = { title: f.title, artist: f.artist, singer: f.singer, with: f.with, yt: f.yt };
    store.set('lastSinger', f.singer);
    const ok = f.id ? await commit(s => { K.editSong(s, f.id, fields, myId); })
      : await commit((s, t) => { K.addSong(s, fields, myId, t, rid(8)); });
    if (!ok) return;
    const wasNew = !f.id;
    ui.sheet = null; ui.form = null; lastFetch = ''; render();
    if (wasNew) toast('Ajoutée à la file ✓');
  }

  /* ---------- Actions ---------- */
  function inputVal(id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; }
  $app.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.classList.contains('sheet-bg') && e.target.closest('[data-stop]')) return; // clic dans la feuille, hors bouton
    const act = b.dataset.act;
    if (act !== 'del' && act !== 'wipe') ui.arm = null;
    const sid = ui.sheet && ui.sheet.id;
    switch (act) {
      case 'open': enterRoom(b.dataset.code); break;
      case 'join': {
        const c = inputVal('jcode').toUpperCase().replace(/[^A-Z0-9]/g, ''), n = inputVal('jname');
        if (c.length < 4) return toast('Entre le code de la soirée.');
        if (!n) return toast('Entre ton prénom.');
        store.set('name', n); enterRoom(c); break;
      }
      case 'create': {
        const n = inputVal('cname');
        if (!n) return toast('Entre ton prénom.');
        store.set('name', n); createRoom(inputVal('cevt') || 'Soirée karaoké', n); ui.sheet = { type: 'invite' }; break;
      }
      case 'setname': {
        const n = inputVal('nname');
        if (!n) return toast('Entre ton prénom.');
        store.set('name', n); commit(s => { K.setPerson(s, myId, n, now()); }); break;
      }
      case 'leave': leave(); break;
      case 'close': ui.sheet = null; ui.form = null; lastFetch = ''; render(); break;
      case 'tab': ui.tab = b.dataset.tab; render(); break;
      case 'add': openForm(null); break;
      case 'song': ui.sheet = { type: 'song', id: b.dataset.id }; render(); break;
      case 'menu': ui.sheet = { type: 'menu' }; render(); break;
      case 'invite': ui.sheet = { type: 'invite' }; render(); break;
      case 'share': {
        const url = joinUrl(), text = `On prépare la playlist du karaoké « ${S.name} » ! Ajoute tes chansons ici (code ${S.code}) :`;
        if (navigator.share) navigator.share({ title: 'Au Micro !', text, url }).catch(() => {});
        else copy(text + ' ' + url, 'Lien copié ✓');
        break;
      }
      case 'copytv': copy(tvUrl(), 'Lien de l’écran TV copié ✓'); break;
      case 'with': {
        const f = ui.form, n = b.dataset.name;
        const l = (f.with || '').split(/\s*,\s*/).filter(Boolean);
        const i = l.findIndex(x => K.norm(x) === K.norm(n));
        if (i >= 0) l.splice(i, 1); else l.push(n);
        f.with = l.join(', ');
        document.getElementById('fw').value = f.with; b.classList.toggle('on', i < 0);
        break;
      }
      case 'paste': {
        try {
          const t = await navigator.clipboard.readText();
          if (!K.ytId(t)) return toast('Le presse-papiers ne contient pas de lien YouTube.');
          ui.form.yt = t.trim(); document.getElementById('fy').value = ui.form.yt; refreshForm();
        } catch (er) { toast('Colle le lien à la main dans le champ.'); }
        break;
      }
      case 'save': save(); break;
      case 'edit': openForm(S.songs[sid]); break;
      case 'joinsong': commit(s => { K.joinSong(s, sid, myName()); }).then(ok => ok && toast('Tu chantes aussi dessus ✓')); break;
      case 'unjoin': commit(s => { K.leaveSong(s, sid, myName()); }); break;
      case 'move': commit(s => { K.move(s, sid, +b.dataset.to, myId); }); break;
      case 'playnow': ui.sheet = null; commit((s, t) => { K.playNow(s, sid, t, myId); }); break;
      case 'requeue': commit(s => { K.requeue(s, sid, myId); }).then(ok => ok && toast('Remise dans la file ✓')); break;
      case 'del':
        if (ui.arm !== 'del') { ui.arm = 'del'; render(); return; }
        ui.arm = null; ui.sheet = null; commit(s => { K.removeSong(s, sid, myId); }); break;
      case 'next': commit((s, t) => { K.next(s, t, myId, s.now ? s.now.id : null); }); break;
      case 'pause': commit(s => { K.pause(s, !s.now.paused, myId); }); break;
      case 'restart': commit((s, t) => { K.restart(s, t, myId); }); break;
      case 'postpone': commit((s, t) => { K.postpone(s, t, myId); }); break;
      case 'rename': {
        const n = inputVal('mname'); if (!n) return toast('Entre ton prénom.');
        store.set('name', n); commit(s => { K.setPerson(s, myId, n, now()); }).then(ok => ok && toast('Prénom changé ✓')); break;
      }
      case 'evtname': { const n = inputVal('mevt'); commit(s => { K.setSettings(s, { name: n }, myId); }); break; }
      case 'mic': enableMic(); break;
      case 'points': commit(s => { K.setSettings(s, { points: !s.settings.points }, myId); }); break;
      case 'all': commit(s => { K.setSettings(s, { all: !s.settings.all }, myId); }); break;
      case 'fair': commit(s => { K.setSettings(s, { fair: !s.settings.fair }, myId); }); break;
      case 'open': commit(s => { K.setSettings(s, { open: !s.settings.open }, myId); }); break;
      case 'refair': commit(s => { K.reorderFair(s, myId); }).then(ok => ok && toast('File remise en tour par tour ✓')); break;
      case 'sethost': commit(s => { K.setHost(s, b.dataset.id, myId); }); break;
      case 'wipe':
        if (ui.arm !== 'wipe') { ui.arm = 'wipe'; render(); return; }
        ui.arm = null; { const c = code; forget(c); room.remove(); leave(); } break;
    }
  });
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target.id) return;
    const map = { jcode: 'join', jname: 'join', cname: 'create', cevt: 'create', nname: 'setname', mname: 'rename', mevt: 'evtname' };
    const a = map[e.target.id]; if (a) { const b = document.querySelector(`[data-act=${a}]`); b && b.click(); }
  });
  function copy(text, msg) {
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast(msg), () => toast(text));
    else toast(text);
  }

  /* ---------- Démarrage ---------- */
  const h = Sync.parseHash(location.hash);
  if (h) enterRoom(h.code);
  else if (store.get('room', null)) enterRoom(store.get('room', null));
  else render();
  window.addEventListener('hashchange', () => { const x = Sync.parseHash(location.hash); if (x && x.code !== code) enterRoom(x.code); });
}
