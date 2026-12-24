/* Air Connu ! — interface téléphone. État synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const A = window.Air, C = window.Chansons, M = window.Musique;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PFX = 'airconnu.' + (qs.get('id') ? qs.get('id') + '.' : ''); // ?id= sépare aussi la mémoire (tests à plusieurs onglets)
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PFX + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, rp: '', busy: false, pq: '', pls: null, plBusy: false, yq: '', ytBusy: false, plOpen: false };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#ff8a9b', '#4be08a', '#ffd23f', '#7fd3ff', '#b9a2ff', '#ffb3d1', '#c2ef7a', '#ffc58a', '#8fe3ee', '#e0c3a0'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? A.nameOf(S, id) : '?');
  const pts = n => (n > 0 ? '+' : '') + n + ' pt' + (Math.abs(n) > 1 ? 's' : '');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const player = M.Player();

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3000);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (S) { toast('La partie a été fermée.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast('Partie introuvable : vérifie le code.'); leave(); return;
    }
    if (pendingCreate) {
      if (s.hostId !== myId) { const c = pendingCreate; pendingCreate = null; createRoom(c.players[0].name); return; }
      pendingCreate = null;
    }
    const old = S; S = s;
    effects(old, S);
    if (pendingName && !A.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => A.join(st, myId, n)).then(ok => { if (!ok) render(); });
      return;
    }
    pendingName = null;
    render();
  }

  function commit(fn) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = clone(cur);
      if (fn(next, now()) === false) throw SILENT;
      next.v = cur.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (r.error && !r.error.silent) toast(r.error.user ? r.error.message : 'Erreur : ' + (r.error.message || r.error)); return false; }
      render(); return true;
    });
  }

  function newCode() { return Array.from({ length: 4 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); }
  function createRoom(name) { const c = newCode(); enterRoom(c, null, A.newRoom(c, myId, name, Date.now())); }
  function enterRoom(c, asName, create) {
    if (room) room.close();
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false;
    store.set('room', c);
    if (location.hash !== '#' + c) history.replaceState(null, '', location.pathname + location.search + '#' + c);
    room = Sync.open(c, {
      onState, onConn: on => { connected = on; render(); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    render(); keepAwake();
  }
  function leave() {
    if (room) { room.close(); room = null; }
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null; player.stop();
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && code) { keepAwake(); if (room) room.reconnect(); } });

  function effects(a, b) {
    const ga = a && a.game, gb = b && b.game;
    if (!gb) return;
    if (!ga || ga.i !== gb.i || ga.n !== gb.n) { ui.rp = ''; }
    if (ga && ga.phase === 'play' && gb.phase === 'reveal' && ga.i === gb.i) { const g = gb.gain[myId]; vib(g > 0 ? [60, 40, 60] : 40); }
    if (gb.buzz && (!ga || !ga.buzz) && gb.buzz.id === myId) { vib(120); ui.rp = ''; }
    if (voice.on && (gb.phase !== 'play' || (gb.mode === 'buzzer' && (!gb.buzz || gb.buzz.id !== myId) && ga && ga.buzz && ga.buzz.id === myId))) stopListen();
  }

  /* ---------- Lecture du son (téléphone de l'hôte si choisi) ---------- */
  // le son sort de ce téléphone : l'hôte (« téléphone de l'hôte ») ou tout le monde (« tous les téléphones »)
  const soundHere = () => S && S.game && ((S.game.son === 'hote' && isHost()) || S.game.son === 'tous');
  const willSound = () => S && S.settings && ((S.settings.son === 'hote' && isHost()) || S.settings.son === 'tous');

  /* ---------- Recherche des extraits : l'hôte d'abord, les autres prennent le relais ---------- */
  const looking = {};
  function lookup(g, t) {
    if (g.phase !== 'load') return;
    const song = g.list[g.i]; if (!song) return;
    const k = g.n + ':' + g.i + ':' + song.k;
    const wait = isHost() ? 0 : 5000 + (myId.charCodeAt(0) % 5) * 700;
    if (t - g.since < wait || looking[k]) return;
    looking[k] = true;
    M.find(song).then(info => {
      const i = g.i;
      commit((s, n) => info ? A.setTrack(s, i, info, n) : A.dropTrack(s, i, n)).then(() => { setTimeout(() => { delete looking[k]; }, 4000); });
    });
  }
  function prefetch(g) {
    const nx = g.list[g.i + 1];
    if (nx && isHost()) M.find(nx);
  }

  /* ---------- Chrono ---------- */
  let stageKey = '', tickKey = '', tickAt = 0;
  function stage() {
    const g = S && S.game; if (!g) return '';
    return [g.n, g.i, g.phase, g.phase === 'play' && now() < g.t0 ? 'pre' : 'go', g.buzz ? g.buzz.id : '', (g.out || []).length, (g.tries || []).length, g.play ? 1 : 0].join('|');
  }
  setInterval(() => {
    if (!S || !S.game) { player.stop(); return; }
    const g = S.game, t = now();
    if (soundHere()) player.sync(g, t, A.posAt(g, t)); else player.stop();
    const k = stage(); if (k !== stageKey) { stageKey = k; render(); return; }
    document.querySelectorAll('[data-until]').forEach(el => {
      const until = +el.dataset.until, span = +el.dataset.span, left = Math.max(0, until - t);
      if (el.tagName === 'I') { el.style.width = (100 * left / span) + '%'; el.parentNode.classList.toggle('low', left < 5000); }
      else el.textContent = Math.ceil(left / 1000);
    });
    lookup(g, t);
    if (g.phase !== 'load') prefetch(g);
    if (A.due(S, isHost() ? t : t - 1500)) {
      const tk = k + '|' + (g.buzz ? g.buzz.until : g.end) + '|' + g.nextAt;
      if (tk !== tickKey || t - tickAt > 2500) { tickKey = tk; tickAt = t; commit((s, n) => A.tick(s, n)); }
    }
  }, 250);

  /* ---------- Écrans ---------- */
  function render() {
    stageKey = stage();
    const active = document.activeElement && document.activeElement.id;
    const sel = active && document.activeElement.selectionStart;
    // ce qui est déjà tapé dans la fenêtre ouverte survit aux mises à jour de la partie
    const keep = {}; if (ui.sheet) document.querySelectorAll('.sheet input[id]').forEach(el => { keep[el.id] = el.value; });
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!A.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game ? gameView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    for (const id in keep) { const el = document.getElementById(id); if (el && el.closest('.sheet')) el.value = keep[id]; }
    if (active) { const el = document.getElementById(active); if (el) { el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) {} } }
    // champ de réponse qui apparaît (buzz, début d'extrait) : on y met le curseur, pour taper directement au clavier
    const rp = document.getElementById('rp');
    if (rp && !ui.sheet && !voice.on && (!active || active === 'rp') && document.activeElement !== rp) { try { rp.focus({ preventScroll: true }); } catch (e) {} }
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
  }

  function topbar() {
    const me = S && S.game && A.player(S, myId);
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${me ? `<span class="pts">${me.score} pt${me.score > 1 ? 's' : ''}</span>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Air Connu !</h1><p>Le blind test de soirée : la musique sur la télé,<br>le buzzer dans ta poche.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la partie</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la partie</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle partie</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur partie (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle partie</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une partie</button></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <p class="mut small" style="text-align:center;margin-top:22px">${C.ids().length} chansons · ${C.CATS.length} catégories · ou ta playlist Deezer ou YouTube · 1 à 30 joueurs</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la partie</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${S.players.length} joueur${S.players.length > 1 ? 's' : ''} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function scoreList(opts) {
    opts = opts || {};
    const ps = A.ranking(S), g = S.game;
    return `<ul class="list">${ps.map((p, i) => `<li>${opts.rank ? `<span class="mut" style="width:20px;text-align:right">${i + 1}</span>` : ''}${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${opts.ok ? ` <span class="mut small">· ${p.ok || 0} chanson${(p.ok || 0) > 1 ? 's' : ''} trouvée${(p.ok || 0) > 1 ? 's' : ''}</span>` : ''}</span>
      ${opts.gain && g && g.gain && g.gain[p.id] ? `<span class="small" style="color:var(--ok);font-weight:700">${pts(g.gain[p.id])}</span>` : ''}
      ${opts.score !== false ? `<span class="pts">${p.score}</span>` : ''}
      ${opts.kick ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }

  function settingsBlock() {
    const st = Object.assign({}, A.DEF, S.settings);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    const cats = st.cats || [];
    const pl = st.src === 'pl' && st.pl;
    const plKind = pl ? (pl.yt ? 'yt' : 'dz') : null;
    const kind = ui.plOpen || plKind; // 'dz' = Deezer, 'yt' = YouTube
    let src = `<div class="panel"><div class="kicker">Les chansons</div>
      <div class="chips">${chip('src', 'base', kind || 'base', '🎵 Notre sélection')}${chip('src', 'pl', kind === 'dz' ? 'pl' : '', '🔎 Une playlist Deezer')}${chip('src', 'yt', kind === 'yt' ? 'yt' : '', '▶️ Une playlist YouTube')}</div>`;
    if (kind) {
      if (pl && plKind === kind) src += `<div class="plcur"><div class="grow"><b>${esc(pl.nom)}</b><div class="mut small">${pl.tr.length} morceaux · playlist ${pl.yt ? 'YouTube' : 'Deezer'}</div></div><button class="btn-small" data-a="plclear">Changer</button></div>`
        + (pl.yt ? '<p class="mut small" style="margin:10px 0 0">Titre et artiste sont lus dans le nom des vidéos (« Artiste - Titre ») : l’hôte peut corriger une réponse refusée à tort.</p>' : '');
      else if (kind === 'dz') src += `<p class="mut small" style="margin:10px 0 6px">Cherche une playlist (« années 80 », « rap français », « Disney »…) ou colle le lien d’une playlist Deezer publique.</p>
        <div class="row"><input id="pq" autocomplete="off" placeholder="ex. tubes 2000" value="${esc(ui.pq)}"><button class="btn-main" data-a="plsearch" style="flex:none;width:auto">${ui.plBusy ? '…' : 'Chercher'}</button></div>
        ${ui.pls ? (ui.pls.length ? `<ul class="list pls">${ui.pls.map((p, i) => `<li data-a="plpick" data-i="${i}" role="button" tabindex="0">${p.img ? `<img src="${esc(p.img)}" alt="">` : '<span class="av">♪</span>'}<span class="grow"><b>${esc(p.nom)}</b><span class="mut small"><br>${p.n} morceaux${p.par ? ' · ' + esc(p.par) : ''}</span></span></li>`).join('')}</ul>` : '<p class="mut small">Aucune playlist trouvée.</p>') : ''}`;
      else src += `<p class="mut small" style="margin:10px 0 6px">Colle le lien d’une playlist YouTube publique ou non répertoriée (YouTube › Partager › Copier le lien). 200 vidéos au plus. La musique sort de la vidéo, sans l’image.</p>
        <div class="row"><input id="yq" autocomplete="off" inputmode="url" placeholder="https://youtube.com/playlist?list=…" value="${esc(ui.yq)}"${ui.ytBusy ? ' disabled' : ''}><button class="btn-main" data-a="ytload" style="flex:none;width:auto"${ui.ytBusy ? ' disabled' : ''}>${ui.ytBusy ? '…' : 'Charger'}</button></div>
        ${ui.ytBusy ? '<p class="mut small" id="ytp" style="margin:8px 0 0">Lecture de la playlist…</p>' : ''}`;
    } else {
      src += `<label>Catégories</label><div class="chips"><button class="chip ${cats.length ? '' : 'on'}" data-a="cat" data-v="">Tout mélanger</button>${C.CATS.map(c => `<button class="chip ${cats.includes(c.k) ? 'on' : ''}" data-a="cat" data-v="${c.k}">${c.e} ${esc(c.nom)}</button>`).join('')}</div>
        <p class="small" style="margin:12px 0 0">${C.ids(cats).length} chansons</p>${C.CATS.filter(c => c.b && cats.includes(c.k)).map(c => `<p class="mut small" style="margin:6px 0 0">${c.e} ${esc(c.nom)} : il faut le ${c.lt.toLowerCase()} ET le ${c.la.toLowerCase()} dans la même réponse${c.k === 'dok' ? ' (ex. « Bardock STR » ou « Bardock PUI » ; types AGL/AGI, TEQ/TEC, INT, STR/PUI, PHY/END)' : ''}. La musique vient de YouTube.</p>`).join('')}`;
    }
    src += '</div>';
    return `<div class="panel"><div class="kicker">Mode de jeu</div>
      <div class="chips">${Object.keys(A.MODES).map(m => chip('mode', m, st.mode, A.MODES[m].nom)).join('')}</div>
      <p class="mut small" style="margin:8px 0 0">${A.MODES[st.mode].desc}</p>
      <label>Nombre de chansons</label><div class="chips">${[10, 15, 20, 30].map(n => chip('n', n, st.n, n)).join('')}</div>
      <label>Durée de l’extrait</label><div class="chips">${[10, 20, 30].map(n => chip('dur', n, st.dur, n + ' s')).join('')}</div>
      <label>Le son passe par</label><div class="chips">${chip('son', 'tv', st.son, '📺 L’écran TV')}${chip('son', 'hote', st.son, '📱 Le téléphone de ' + nm(S.hostId))}${chip('son', 'tous', st.son, '🎧 Tous les téléphones')}</div>
      <label>Enchaînement</label><div class="chips">${chip('auto', 1, st.auto ? 1 : 0, 'Automatique')}${chip('auto', 0, st.auto ? 1 : 0, 'L’hôte passe à la suite')}</div></div>
      ${src}`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0, st = Object.assign({}, A.DEF, S.settings);
    return `<div class="panel" style="text-align:center"><div class="kicker">Le salon</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.14em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Joueurs (${n})</h2>${scoreList({ score: ended, kick: true })}
      ${settingsBlock()}
      ${SR ? `<div class="panel"><div class="kicker">Ma réponse (réglage perso)</div><div class="chips"><button class="chip ${voice.pref ? '' : 'on'}" data-a="voicepref" data-v="0">⌨️ Je l’écris</button><button class="chip ${voice.pref ? 'on' : ''}" data-a="voicepref" data-v="1">🎤 Je la dis</button></div>
        <p class="mut small" style="margin:8px 0 0">${voice.pref ? 'En mode buzzer, le micro s’ouvre dès que tu buzzes : dis le titre et/ou l’artiste. En mode « tout le monde écrit », touche 🎤 pour parler.' : 'Le bouton 🎤 reste disponible à côté du champ de réponse.'}</p></div>` : ''}
      <button class="btn-main" data-a="start">${ended ? 'Lancer une nouvelle partie' : 'Lancer le blind test'}</button>
      <p class="mut small" style="text-align:center">${st.son === 'tv' ? 'Ouvre l’écran TV sur une télé ou un ordinateur relié à des enceintes, et touche « Activer le son ».' : st.son === 'tous' ? 'La musique sort de chaque téléphone (et de l’écran TV s’il est ouvert), en même temps. Pratique à distance ou avec des écouteurs. Chacun règle son volume.' : 'La musique sort du téléphone de ' + nm(S.hostId) + ' : monte le volume (ou branche une enceinte).'}</p>`;
  }

  const timer = (until, span) => `<div class="bar"><i data-until="${until}" data-span="${span}" style="width:${Math.max(0, 100 * (until - now()) / span)}%"></i></div>`;
  function header(g) {
    const song = A.current(S), cat = song && song.c && C.cat(song.c);
    return `<div class="kicker">Chanson ${Math.min(g.done + (g.phase === 'reveal' ? 0 : 1), g.total)}/${g.total}${cat ? ' · ' + cat.e + ' ' + esc(cat.nom) : ''}</div>`;
  }

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    let h = header(g);
    if (g.phase === 'load') h += `<div class="vinyl-wrap"><div class="vinyl"></div></div><p class="mut" style="text-align:center">On cherche l’extrait…</p>`;
    else if (g.phase === 'play') h += playView(g);
    else h += revealView(g);
    if (soundHere() && !player.ok) h += `<button class="btn-main" data-a="unlock" style="margin-top:12px">🔊 Toucher pour activer le son ici</button>`;
    if (soundHere()) h += volume();
    if (soundHere() && player.error) h += `<p class="small" style="color:var(--ko);text-align:center">Cet extrait ne veut pas se lire. Passe à la chanson suivante (menu ⋯).</p>`;
    return h;
  }

  // réglage du volume (seulement sur l'appareil qui joue la musique)
  function volume() {
    const v = Math.round(player.volume * 100);
    return `<div class="vol"><button class="ico" data-a="mute" aria-label="${player.el.muted ? 'Remettre' : 'Couper'} le son ici">${player.el.muted ? '🔇' : '🔉'}</button><input id="vol" type="range" min="0" max="100" step="5" value="${v}" aria-label="Volume de la musique"><button class="ico" data-a="vol" data-v="10" aria-label="Plus fort">🔊</button><span class="mut small" id="volv">${player.el.muted ? 'coupé' : v + ' %'}</span></div>
      <p class="mut small tch" style="margin:2px 0 0;text-align:center">Sur iPhone, utilise les boutons de volume du téléphone.</p>`;
  }

  function slots(g, mine) {
    const sl = (f, label) => {
      const by = mine ? (A.hasFound(g, myId, f) ? myId : null) : A.found(g, f);
      const song = A.current(S), val = fval(song, f);
      return `<div class="slot ${by ? 'on' : ''}"><span class="mut small">${label}</span><b>${by ? esc(val) : '?'}</b>${by && !mine ? `<span class="small">${nm(by)}</span>` : ''}</div>`;
    };
    const song = A.current(S);
    return `<div class="slots">${A.fields(song).map(f => sl(f, flab(song, f))).join('')}</div>`;
  }

  // libellés des deux réponses (Titre/Artiste, ou ceux de la catégorie : Personnage/Type…)
  function lab(song) { const c = song && song.c && C.cat(song.c); return { t: (c && c.lt) || 'Titre', a: (c && c.la) || 'Artiste', both: !!(song && song.b) }; }
  // libellé et valeur d'un champ : t, a, ou f0/f1… (artistes invités, « feat. »)
  function flab(song, f) { const L = lab(song), n = ((song && song.ft) || []).length; return f === 't' ? L.t : f === 'a' ? L.a : 'Invité' + (n > 1 ? ' ' + (+f.slice(1) + 1) : '') + ' (+1)'; }
  const fval = (song, f) => f === 't' ? song.t : f === 'a' ? song.a : (song.ft || [])[+f.slice(1)] || '';
  const tags = (x, song) => { const fs = A.fields(song).filter(f => x[f]); return fs.length ? fs.map(f => `<span class="tagok">${flab(song, f).replace(' (+1)', '').toLowerCase()} ✓</span>`).join('') : '<span style="color:var(--ko)">✗</span>'; };
  const artistLine = song => esc(song.a) + ((song.ft || []).length ? ' <span class="mut">ft.</span> ' + song.ft.map(esc).join(', ') : '');

  function myTries(g) {
    const ts = g.tries.filter(x => x.id === myId), song = A.current(S);
    return ts.length ? `<ul class="tries">${ts.slice().reverse().map(x => `<li><span class="grow">${esc(x.x)}</span>${tags(x, song)}</li>`).join('')}</ul>` : '';
  }

  function answerBox(ph) {
    const mic = SR ? `<button class="mic ${voice.on ? 'on' : ''}" data-a="mic" aria-label="${voice.on ? 'Arrêter le micro' : 'Répondre à la voix'}">🎤</button>` : '';
    return `<div class="row"><input id="rp" autocomplete="off" autocorrect="off" autocapitalize="sentences" maxlength="80" placeholder="${voice.on ? 'Parle, je t’écoute…' : ph}" value="${esc(ui.rp)}">${mic}</div>
      ${voice.on ? '<p class="small" style="margin:6px 0 0;color:var(--y);text-align:center">🎤 Dis le titre et/ou l’artiste : ça s’envoie tout seul.</p>' : ''}
      <div style="margin-top:10px"><button class="btn-main" data-a="rp">Valider</button></div>`;
  }

  /* ---------- Réponse à la voix (reconnaissance vocale du navigateur) ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const voice = { on: false, rec: null, pref: !!SR && store.get('voice', false) };
  function listen() {
    if (!SR || voice.on) return;
    let rec;
    try { rec = new SR(); } catch (e) { toast('Micro indisponible sur ce navigateur.'); return; }
    rec.lang = 'fr-FR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    let sent = false;
    rec.onresult = e => {
      let txt = '', fin = false;
      for (let i = 0; i < e.results.length; i++) { txt += e.results[i][0].transcript; if (e.results[i].isFinal) fin = true; }
      ui.rp = txt.trim().slice(0, 80);
      const el = document.getElementById('rp'); if (el) el.value = ui.rp;
      if (fin && ui.rp && !sent) { sent = true; try { rec.stop(); } catch (er) {} act('rp'); }
    };
    rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Autorise le micro pour répondre à la voix.'); else if (e.error === 'no-speech') toast('Je n’ai rien entendu.'); };
    rec.onend = () => { voice.on = false; voice.rec = null; render(); };
    try { rec.start(); voice.on = true; voice.rec = rec; vib(30); } catch (e) { voice.on = false; }
    render();
  }
  function stopListen() { if (voice.rec) { try { voice.rec.abort(); } catch (e) {} } voice.on = false; voice.rec = null; }

  function playView(g) {
    const t = now();
    if (t < g.t0 && g.pos === 0) return `<div class="count" data-until="${g.t0}" data-span="1">${Math.ceil((g.t0 - t) / 1000)}</div><p class="mut" style="text-align:center">Ouvrez grand les oreilles…</p>`;
    const spin = g.play ? 'spin' : '';
    const prog = g.play ? timer(g.end, g.dur * 1000) : `<div class="bar"><i style="width:${Math.max(0, 100 - 100 * g.pos / (g.dur * 1000))}%"></i></div>`;
    if (g.mode === 'buzzer') {
      let h = slots(g);
      if (g.buzz) {
        if (g.buzz.id === myId) return h + `<div class="banner pop"><div class="big">À toi !</div><p style="margin:6px 0 0">${(L => L.both ? L.t + ' ET ' + L.a.toLowerCase() + ' (les deux pour valider)' : L.t + ', ' + L.a.toLowerCase() + ', ou les deux')(lab(A.current(S)))}</p></div>${timer(g.buzz.until, A.ANS_MS)}${answerBox(lab(A.current(S)).both ? 'ex. ' + lab(A.current(S)).t.toLowerCase() + ' + ' + lab(A.current(S)).a.toLowerCase() : 'ex. Hey Jude des Beatles')}`;
        return h + `${timer(g.buzz.until, A.ANS_MS)}<div class="banner pop"><div class="mut small">Ça a buzzé !</div><div class="big">${nm(g.buzz.id)}</div><p class="mut" style="margin:6px 0 0">écrit sa réponse…</p></div>`;
      }
      const last = g.tries[g.tries.length - 1];
      if (last && t - last.at < 4000) h += `<p class="small" style="text-align:center;margin:0 0 6px">${nm(last.id)} : « ${esc(last.x || '…')} » ${last.t || last.a ? '<b style="color:var(--ok)">bien vu !</b>' : '<b style="color:var(--ko)">raté</b>'}</p>`;
      h += prog;
      const out = g.out.includes(myId);
      h += out ? `<div class="banner ko"><div class="big">Raté !</div><p style="margin:6px 0 0">Les autres peuvent encore buzzer.</p></div>`
        : `<button class="buzz ${spin}" data-a="buzz">BUZZ</button><p class="kbd mut small" style="text-align:center">ou appuie sur <kbd>Espace</kbd></p>`;
      if (g.out.length) h += `<p class="small mut" style="text-align:center">Plus le droit de buzzer : ${g.out.map(nm).join(', ')}</p>`;
      return h;
    }
    // tout le monde écrit
    const n = S.players.length, nDone = S.players.filter(p => A.complete(g, p.id)).length;
    let h = prog + slots(g, true);
    if (A.complete(g, myId)) h += `<div class="banner ok pop"><div class="big">Tout trouvé !</div><p style="margin:6px 0 0">Attends les autres…</p></div>`;
    else { const L = lab(A.current(S)); h += answerBox(L.both ? L.t + ' + ' + L.a.toLowerCase() + ' (les deux)… autant d’essais que tu veux' : L.t + ', ' + L.a.toLowerCase() + '… autant d’essais que tu veux'); }
    h += myTries(g);
    h += `<p class="mut small" style="text-align:center;margin-top:10px">${nDone}/${n} ont tout trouvé</p>`;
    return h;
  }

  function nextBar(g) {
    const last = g.done >= g.total;
    if (g.nextAt) return `<div class="row" style="margin-top:14px"><span class="mut small grow">${last ? 'Classement final' : 'Chanson suivante'} dans <b data-until="${g.nextAt}" data-span="1">${Math.ceil((g.nextAt - now()) / 1000)}</b> s</span><button class="btn-small" data-a="pause">Pause</button><button class="btn-small" data-a="next" style="background:var(--y);color:#241c00">Suivante</button></div>`;
    if (isHost()) return `<button class="btn-main" data-a="next" style="margin-top:14px">${last ? 'Voir le classement final' : 'Chanson suivante'}</button>`;
    return `<p class="mut small" style="text-align:center;margin-top:14px">${nm(S.hostId)} lance la chanson suivante.</p>`;
  }

  function revealView(g) {
    const song = A.current(S), gain = g.gain[myId] || 0;
    let h = `<div class="reveal pop">${g.img ? `<img src="${esc(g.img)}" alt="">` : '<div class="noimg">♪</div>'}<div><div class="rt">${esc(song.t)}</div><div class="ra">${artistLine(song)}${song.y ? ` <span class="mut">· ${song.y}</span>` : ''}</div></div></div>`;
    h += `<div class="banner ${gain > 0 ? 'ok' : ''}" style="padding:12px"><b>${gain > 0 ? 'Bien joué ! ' + pts(gain) : g.tries.some(x => x.id === myId) ? 'Pas de point cette fois' : 'Tu n’as rien tenté'}</b></div>`;
    if (g.tries.length) {
      const L = lab(song);
      h += `<div class="kicker" style="margin-top:12px">Les réponses</div><ul class="list tl">${g.tries.map((x, k) => `<li>${av(x.id, A.nameOf(S, x.id))}<span class="grow">${nm(x.id)} <span class="mut">· ${esc(x.x || '(rien)')}</span></span>
        ${isHost() ? A.fields(song).map(f => `<button class="btn-small tg ${x[f] ? 'on' : ''}" data-a="fix" data-k="${k}" data-f="${f}" data-v="${x[f] ? 0 : 1}">${esc(flab(song, f).replace(' (+1)', ''))} ${x[f] ? '✓' : '✗'}</button>`).join('')
          : tags(x, song)}</li>`).join('')}</ul>
        ${isHost() ? `<p class="mut small" style="margin:6px 0 0">Touche « ${L.t} » ou « ${L.a} » pour corriger une réponse mal jugée.</p>` : ''}`;
    }
    h += srcLine(g);
    if (isHost()) h += `<button class="btn-soft" data-a="amendask" style="width:100%;margin-top:10px">✏️ Corriger la réponse</button>`;
    h += nextBar(g);
    h += `<h2>Classement</h2>${scoreList({ rank: true, gain: true })}`;
    return h;
  }

  // l'extrait réellement joué (lien YouTube / Deezer / iTunes et son titre d'origine)
  function srcLine(g) {
    if (!g.src && !g.srcn) return '';
    const where = /youtu/.test(g.src || '') ? 'YouTube' : /deezer/.test(g.src || '') ? 'Deezer' : /apple/.test(g.src || '') ? 'iTunes' : '';
    const t = esc(g.srcn || 'Ouvrir l’extrait');
    return `<p class="mut small src" style="margin:10px 0 0">Extrait joué${where ? ' (' + where + ')' : ''} : ${g.src ? `<a href="${esc(g.src)}" target="_blank" rel="noopener">${t}</a>` : t}</p>`;
  }

  function endView() {
    const ps = A.ranking(S), me = ps.findIndex(p => p.id === myId), g = S.game;
    const pod = [1, 0, 2].map(i => ps[i] ? `<div class="p${i + 1}"><div style="font-size:26px">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(ps[i].name)}</b><span class="small">${ps[i].score} pts</span></div>` : '<div style="visibility:hidden"></div>').join('');
    return `<div class="kicker">Blind test terminé · ${g.total} chansons</div><h1 class="pop" style="font-size:40px;margin:4px 0 6px">${me === 0 ? 'Tu as gagné !' : esc(ps[0].name) + ' gagne !'}</h1>
      ${me > 0 ? `<p class="mut" style="margin:0">Tu finis ${me + 1}e sur ${ps.length}.</p>` : ''}
      <div class="pod">${pod}</div>
      ${scoreList({ rank: true, ok: true })}
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer (nouvelles chansons)</button><button class="btn-line" data-a="lobby">Changer les réglages</button></div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Un joueur crée la partie, les autres la rejoignent avec le code ou le QR code. Ouvrez l’<b>écran TV</b> (menu ⋯) sur une télé ou un ordinateur avec du son, et touchez « Activer le son » : c’est là que passent les extraits. Pas de télé ? Choisissez « Le son passe par le téléphone de l’hôte ».</p>
      <p><b>Mode buzzer.</b> Un extrait de ${A.DEF.dur} secondes passe. Le premier qui buzze coupe la musique et a ${A.ANS_MS / 1000} secondes pour écrire le titre, l’artiste, ou les deux. Titre juste : ${A.PTS.buzz} pt ; artiste juste : ${A.PTS.buzz} pt. Ce qui est trouvé s’affiche pour tout le monde, et la musique reprend pour trouver le reste. Une réponse sans rien de bon (ou pas de réponse) : tu ne peux plus buzzer sur cette chanson.</p>
      <p><b>Tout le monde écrit.</b> Pas de buzzer : chacun tape ses idées pendant l’extrait, autant d’essais qu’il veut. Pour le titre comme pour l’artiste, le 1er qui trouve marque ${A.PTS.ecrit[0]} pts, le 2e ${A.PTS.ecrit[1]}, les suivants ${A.PTS.ecrit[2]}.</p>
      <p><b>Artistes invités.</b> Quand une chanson a des invités (« feat. »), chacun trouvé rapporte 1 point de plus (au premier qui le trouve en mode buzzer, à chacun en mode écrit).</p>
      <p><b>Correction.</b> Les accents, majuscules, « le/la/the » et petites fautes sont pardonnés ; pour un chanteur, le nom de famille suffit (« Hallyday »). Pour les dessins animés et les films, l’« artiste » est le film. L’hôte peut corriger un jugement à la main après chaque chanson, et « Corriger la réponse » si le site s’est trompé de chanson (le lien et le titre de l’extrait joué sont affichés).</p>
      <p><b>Les chansons.</b> ${C.ids().length} tubes répartis en ${C.CATS.length} catégories, ou n’importe quelle playlist publique Deezer ou YouTube (dans les réglages). Les extraits viennent de Deezer (ou d’iTunes), ou des vidéos YouTube pour une playlist YouTube : il faut une connexion internet.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${S && A.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${S && S.game && S.game.phase === 'play' ? '<button class="btn-soft" data-a="skipask">Donner la réponse (passer)</button>' : ''}
      ${S && S.game && S.game.phase === 'reveal' && !S.game.nextAt ? '<button class="btn-soft" data-a="next">Chanson suivante</button>' : ''}
      ${S && S.game && S.game.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour au salon)</button>' : ''}
      ${S && A.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'amend') {
      const g = S && S.game, song = g && A.current(S);
      if (!song || g.phase !== 'reveal') return '<p class="mut">La réponse n’est plus affichée.</p><button class="btn-line" data-a="close" style="width:100%">Fermer</button>';
      const L = lab(song);
      return `<h2>Corriger la réponse</h2>
        <p class="mut small" style="margin:0 0 8px">Mets la bonne réponse : les essais de tout le monde sont rejugés et les points recalculés. La correction est gardée pour les prochaines parties de ce salon.</p>
        ${g.src || g.srcn ? `<div class="banner" style="padding:10px;text-align:left"><div class="small mut">Extrait joué</div>${g.srcn ? `<div style="word-break:break-word"><b>${esc(g.srcn)}</b></div>` : ''}${g.src ? `<a class="small" href="${esc(g.src)}" target="_blank" rel="noopener" style="word-break:break-all">${esc(g.src)}</a>` : ''}</div>` : ''}
        <label class="small mut">${esc(L.t)}</label><input id="am-t" maxlength="80" value="${esc(song.b && song.ta && song.ta.length ? song.ta[song.ta.length - 1] : song.t)}">
        <label class="small mut">${esc(L.a)}</label><input id="am-a" maxlength="60" value="${esc(song.a)}">
        ${song.b ? '' : `<label class="small mut">Artistes invités (séparés par des virgules, facultatif)</label><input id="am-f" maxlength="200" value="${esc((song.ft || []).join(', '))}">`}
        <div class="stack" style="margin-top:12px"><button class="btn-main" data-a="amend">Valider la correction</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    }
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(A.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Air Connu !', text: 'Rejoins le blind test ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('input', e => {
    if (e.target.id === 'rp') ui.rp = e.target.value; if (e.target.id === 'pq') ui.pq = e.target.value; if (e.target.id === 'yq') ui.yq = e.target.value;
    if (e.target.id === 'vol') { player.setVolume(e.target.value / 100); const t = document.getElementById('volv'); if (t) t.textContent = e.target.value + ' %'; }
  });
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rp: 'rp', rn: 'rename', pq: 'plsearch', yq: 'ytload' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
  });
  // au clavier : Espace ou Entrée pour buzzer ; une lettre tapée hors du champ y va quand même
  document.addEventListener('keydown', e => {
    if (e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('.sheet-bg')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const bz = $app.querySelector('[data-a="buzz"]');
    if (bz && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); act('buzz', bz); return; }
    if (e.target.tagName === 'BUTTON') return;
    const rp = document.getElementById('rp');
    if (rp && e.key.length === 1) rp.focus();
  });
  $app.addEventListener('pointerdown', e => {
    if (soundHere() || willSound()) player.unlock();
    const el = e.target.closest('[data-a="buzz"]');
    if (!el) return;
    e.preventDefault(); act('buzz', el);
  });
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    if (el.classList.contains('sheet-bg') && e.target !== el) return;
    if (el.dataset.a === 'buzz') { if (e.detail === 0) act('buzz', el); return; }
    act(el.dataset.a, el);
  });
  function act(a, el) {
    const val = id => (document.getElementById(id) || {}).value || '';
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => A.join(s, myId, n)); break; }
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la partie ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => A.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'amendask': if (S && S.game) commit(s => A.pause(s)); ui.sheet = { k: 'amend' }; render(); break;
      case 'amend': {
        const patch = { t: val('am-t').trim(), a: val('am-a').trim() };
        if (document.getElementById('am-f')) patch.ft = val('am-f');
        if (!patch.t || !patch.a) { toast('Il faut un titre et un artiste.'); break; }
        ui.sheet = null; commit((s, n) => A.amend(s, patch, n)).then(ok => { if (ok) toast('Réponse corrigée'); }); break;
      }
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => A.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); confirmThen('Retirer ' + A.nameOf(S, id) + ' ?', 'Ses points sont perdus.', () => commit(s => A.removePlayer(s, id)), 'Retirer'); break; }
      case 'mode': case 'n': case 'dur': case 'son': { const v = el.dataset.v; commit(s => A.setSettings(s, { [a]: v })); break; }
      case 'auto': { const v = el.dataset.v === '1'; commit(s => A.setSettings(s, { auto: v })); break; }
      case 'src': {
        const v = el.dataset.v, k = v === 'pl' ? 'dz' : v === 'yt' ? 'yt' : false, cur = S.settings && S.settings.pl;
        ui.plOpen = k;
        if (!k) commit(s => A.setSettings(s, { src: 'base' }));
        else if (cur && (cur.yt ? 'yt' : 'dz') === k) commit(s => A.setSettings(s, { src: 'pl' }));
        else if (cur) commit(s => A.setPlaylist(s, null));
        else render();
        break;
      }
      case 'plclear': { const pl = S.settings && S.settings.pl; ui.plOpen = pl && pl.yt ? 'yt' : 'dz'; ui.pls = null; commit(s => { s.settings.pl = null; }); break; }
      case 'ytload': {
        if (ui.ytBusy) return;
        const q = ui.yq.trim(); if (!q) return toast('Colle le lien de la playlist YouTube.');
        if (!M.ytId(q)) return toast('Ce lien ne contient pas de playlist (il faut « list=… » dedans).');
        ui.ytBusy = true; render();
        M.ytList(q, (i, n) => { const e = document.getElementById('ytp'); if (e) e.textContent = 'Lecture des titres… ' + (i + 1) + ' / ' + n; })
          .then(r => commit(s => A.setPlaylist(s, { id: r.id, nom: 'Playlist YouTube', yt: true, tr: r.tr })).then(ok => { if (ok) { ui.plOpen = false; ui.yq = ''; } }))
          .catch(e => toast(e && e.message === 'vide' ? 'Playlist introuvable : vérifie qu’elle est publique ou non répertoriée.' : 'YouTube ne répond pas. Réessaie.'))
          .then(() => { ui.ytBusy = false; render(); });
        break;
      }
      case 'plsearch': {
        const q = ui.pq.trim(); if (!q) return toast('Écris ce que tu cherches.');
        ui.plBusy = true; render();
        M.playlists(q).then(r => { ui.pls = r; }).catch(() => { toast('Deezer ne répond pas. Réessaie.'); }).then(() => { ui.plBusy = false; render(); });
        break;
      }
      case 'plpick': {
        const p = ui.pls && ui.pls[+el.dataset.i]; if (!p) return;
        toast('Chargement de « ' + p.nom + ' »…');
        M.playlist(p.id).then(tr => commit(s => A.setPlaylist(s, { id: p.id, nom: p.nom, tr }))).then(ok => { if (ok) { ui.pls = null; ui.plOpen = false; } render(); })
          .catch(() => toast('Impossible de charger cette playlist.'));
        break;
      }
      case 'cat': { const v = el.dataset.v; commit(s => { const c = ((s.settings && s.settings.cats) || []).slice(); if (!v) return A.setSettings(s, { cats: null }); const i = c.indexOf(v); if (i >= 0) c.splice(i, 1); else c.push(v); A.setSettings(s, { cats: c }); }); break; }
      case 'start': if (willSound()) player.unlock(); commit((s, n) => A.start(s, C, n)); break;
      case 'unlock': player.unlock(); render(); break;
      case 'mute': player.el.muted = !player.el.muted; render(); break;
      case 'vol': player.setVolume(player.volume + (+el.dataset.v) / 100); render(); break;
      case 'buzz': {
        const g = S && S.game;
        if (!g || g.phase !== 'play' || g.buzz || ui.busy || g.out.includes(myId)) return;
        if (voice.pref) listen(); // le micro doit démarrer pendant le geste (exigence des navigateurs)
        ui.busy = true; commit((s, n) => A.buzz(s, myId, n)).then(ok => { ui.busy = false; if (!ok) stopListen(); });
        break;
      }
      case 'mic': if (voice.on) stopListen(); else listen(); render(); break;
      case 'voicepref': voice.pref = el.dataset.v === '1'; store.set('voice', voice.pref); render(); break;
      case 'rp': {
        const t = ui.rp.trim(); const g = S.game;
        if (!t && g.mode !== 'buzzer') return toast('Écris une réponse.');
        if (ui.busy) return;
        ui.busy = true;
        commit((s, n) => A.guess(s, myId, t, n)).then(ok => {
          ui.busy = false;
          if (ok) { const gg = S.game, last = gg && gg.tries && gg.tries.filter(x => x.id === myId).pop(); ui.rp = ''; if (last && gg.mode === 'ecrit') { toast(last.t && last.a ? 'Titre et artiste !' : last.t ? 'Titre trouvé !' : last.a ? 'Artiste trouvé !' : 'Non…'); vib(last.t || last.a ? [50, 30, 50] : 150); } render(); }
        });
        break;
      }
      case 'fix': { const k = +el.dataset.k, f = el.dataset.f, v = el.dataset.v === '1'; commit(s => A.fix(s, k, f, v)); break; }
      case 'next': ui.sheet = null; commit((s, n) => A.next(s, n)); break;
      case 'pause': commit(s => A.pause(s)); break;
      case 'skipask': confirmThen('Donner la réponse ?', 'L’extrait s’arrête et la réponse s’affiche pour tout le monde.', () => commit((s, n) => A.skip(s, n)), 'Donner la réponse'); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour au salon, les scores sont perdus.', () => commit(s => A.toLobby(s)), 'Arrêter'); break;
      case 'lobby': commit(s => A.toLobby(s)); break;
    }
  }

  // démarrage : lien #CODE ou dernière partie
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__air = { get state() { return S; }, myId, player };
}
