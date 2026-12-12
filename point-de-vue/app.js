/* Point de Vue — interface téléphone (et ordinateur). L'état de la chasse est synchronisé par sync.js (Firebase, sinon MQTT) ;
   les images passent à part sur les canaux « p-ID » (photos à retrouver) et « s-ID » (photos reprises). */
{
  const C = window.PDV;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const rid = n => Array.from({ length: n }, () => ALPHA[Math.random() * ALPHA.length | 0]).join('');
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pdv.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('pdv.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = rid(12); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null, dirty = false;
  const ui = { sheet: null };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const clone = o => JSON.parse(JSON.stringify(o));
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const myTeam = () => S ? C.teamOf(S, myId) : null;
  const pnum = pid => S.photos.findIndex(p => p.id === pid) + 1;
  const mapUrl = (lat, lng) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
  const tname = tid => { const t = S && C.team(S, tid); return t ? (t.e ? t.e + ' ' : '') + esc(t.name) : '?'; };
  const tcol = tid => { const t = S && C.team(S, tid); return t ? t.c : '#888'; };
  function clock(ms) {
    ms = Math.max(0, ms); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
  }
  const ago = t => { const m = Math.round((now() - t) / 60000); return m < 1 ? 'à l’instant' : 'il y a ' + m + ' min'; };

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2800);
  }
  function flash(cls) { const f = document.getElementById('flash'); if (!f) return; f.className = 'flash'; void f.offsetWidth; f.className = 'flash ' + cls; }

  /* ---------- Images : compression et canaux ---------- */
  const imgs = {}, subs = {};
  function want(ch) {
    if (!room || subs[ch]) return;
    subs[ch] = room.sub(ch, o => { imgs[ch] = o ? (o.d || o.u || null) : null; paint(ch); });
  }
  function paint(ch) {
    document.querySelectorAll(`img[data-ch="${ch}"]`).forEach(im => { if (imgs[ch]) { if (im.src !== imgs[ch]) im.src = imgs[ch]; im.classList.add('in'); } });
  }
  function fillImgs() {
    document.querySelectorAll('img[data-ch]').forEach(im => { const ch = im.dataset.ch; if (imgs[ch]) { im.src = imgs[ch]; im.classList.add('in'); } else want(ch); });
  }
  function dropImgs() { Object.keys(subs).forEach(k => { try { subs[k](); } catch (e) {} delete subs[k]; }); }
  function loadImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(url), 1000); };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image illisible')); };
      im.src = url;
    });
  }
  // grand côté 1080 px, JPEG ; on baisse la qualité jusqu'à ~260 Ko
  async function compress(file) {
    const im = await loadImage(file);
    const k = Math.min(1, 1080 / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(im, 0, 0, w, h);
    let q = .74, d = cv.toDataURL('image/jpeg', q);
    while (d.length > 350000 && q > .35) { q -= .1; d = cv.toDataURL('image/jpeg', q); }
    return { d, w, h };
  }
  // un seul champ fichier, hors de l'écran redessiné (sinon il disparaît pendant que l'appareil photo est ouvert)
  const fileIn = document.createElement('input'); fileIn.type = 'file'; fileIn.accept = 'image/*'; fileIn.className = 'hidden';
  document.body.appendChild(fileIn);
  let fileCb = null;
  fileIn.addEventListener('change', () => { const fs = Array.from(fileIn.files || []); fileIn.value = ''; const f = fileCb; fileCb = null; if (f && fs.length) f(fs); });
  function pick(cam, multi, cb) {
    if (cam) fileIn.setAttribute('capture', 'environment'); else fileIn.removeAttribute('capture');
    fileIn.multiple = !!multi; fileCb = cb; fileIn.click();
  }

  /* ---------- GPS ---------- */
  let pos = null, watchId = null, geoErr = '';
  function getPos(ms) {
    return new Promise(res => {
      if (!navigator.geolocation) return res(null);
      if (pos && now() - pos.t < 15000 && pos.acc < 60) return res(pos);
      let doneP = false; const fin = v => { if (!doneP) { doneP = true; res(v); } };
      setTimeout(() => fin(pos), ms || 9000);
      navigator.geolocation.getCurrentPosition(p => { setPos(p); fin(pos); }, () => fin(pos), { enableHighAccuracy: true, timeout: ms || 9000, maximumAge: 10000 });
    });
  }
  function setPos(p) { pos = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy || 0), t: now() }; geoErr = ''; }
  function watch(on) {
    if (!navigator.geolocation) return;
    if (on && watchId == null) {
      watchId = navigator.geolocation.watchPosition(p => { setPos(p); store.set('geo', true); upd(); },
        e => { geoErr = e && e.code === 1 ? 'Accès à la position refusé (réglages du navigateur).' : 'Position introuvable pour l’instant.'; upd(); },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    } else if (!on && watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  }
  const radarWanted = () => !!(S && S.game && S.game.phase === 'play' && myTeam() && C.cfg(S).radar !== 'non' && C.visible(S, myTeam()).some(pid => { const p = C.photo(S, pid); return p && p.lat != null && C.status(S, myTeam(), pid) !== 'ok'; }));

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (S) { toast('La chasse a été fermée.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast('Chasse introuvable : vérifie le code.'); leave(); return;
    }
    if (pendingCreate) {
      if (s.hostId !== myId) { const c = pendingCreate; pendingCreate = null; createRoom(c.players[0].name); return; }
      pendingCreate = null;
    }
    const old = S; S = s;
    effects(old, S);
    if (pendingName && !C.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit((st, t) => C.join(st, myId, n, t)).then(ok => { if (!ok) render(); });
      return;
    }
    pendingName = null;
    if (radarWanted() && store.get('geo', false)) watch(true); else if (!radarWanted()) watch(false);
    if (typing()) { dirty = true; upd(); return; }
    render();
  }
  const typing = () => { const a = document.activeElement; return !!(a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && a.type !== 'file'))); };
  document.addEventListener('focusout', () => setTimeout(() => { if (dirty && !typing()) { dirty = false; render(); } }, 60));

  // fn(copie, heure serveur) modifie la copie ; renvoyer false annule sans message.
  function commit(fn) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = clone(cur);
      if (fn(next, now()) === false) throw SILENT;
      next.v = cur.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (r.error && !r.error.silent) toast(r.error.user ? r.error.message : 'Erreur : ' + (r.error.message || r.error)); return false; }
      return true;
    });
  }

  function createRoom(name) { const c = rid(4); enterRoom(c, null, C.newRoom(c, myId, name, Date.now())); }
  function enterRoom(c, asName, create) {
    if (room) { dropImgs(); room.close(); }
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false;
    store.set('room', c);
    if (location.hash !== '#' + c) history.replaceState(null, '', location.pathname + location.search + '#' + c);
    room = Sync.open(c, {
      onState, onConn: on => { connected = on; const d = document.querySelector('.top .dot'); if (d) d.classList.toggle('on', on); else render(); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    render(); keepAwake();
  }
  function leave() {
    if (room) { dropImgs(); room.close(); room = null; }
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null; watch(false);
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && code) { keepAwake(); if (room) room.reconnect(); } });

  function effects(a, b) {
    const ga = a && a.game, gb = b && b.game;
    if (!gb || !ga || ga.n !== gb.n) { if (gb && (!ga || ga.n !== gb.n) && a) { vib([80, 50, 80]); toast('C’est parti ! Bonne chasse.'); } return; }
    const tid = C.teamOf(b, myId);
    (gb.log || []).filter(e => e.i > (ga.li || 0)).forEach(e => {
      if (e.k === 'ok' && e.tm === tid) { vib([40, 30, 120]); flash('ok'); toast('Validée ! Photo n° ' + (b.photos.findIndex(p => p.id === e.p) + 1) + ' trouvée' + (e.by === 'gps' ? ' (GPS)' : '') + '.'); }
      if (e.k === 'no' && e.tm === tid) { vib([200]); flash('no'); const sb = gb.subs.find(x => x.i === e.s); toast('Refusée' + (sb && sb.why ? ' : ' + sb.why : '') + '. Réessaie !'); }
      if (e.k === 'done' && e.tm !== tid) toast('🏁 ' + (C.team(b, e.tm) || { name: '?' }).name + ' a tout trouvé !');
      if (e.k === 'sub' && e.tm !== tid && C.canValidate(b, myId, gb.subs.find(x => x.i === e.s))) { vib([30, 30, 30]); toast('📩 Une photo à valider'); }
    });
    if (ga.phase === 'play' && gb.phase === 'end') { vib([100, 60, 100, 60, 200]); }
  }

  /* ---------- Rendu ---------- */
  function render() {
    dirty = false;
    const inGame = !!(S && S.game && C.player(S, myId));
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la chasse ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else if (inGame && S.game.phase === 'play') $app.innerHTML = topbar(`<span class="chrono" id="clk"></span>`) + `<div class="wrap">${isHost() && !myTeam() ? dashboard() : playView()}</div>`;
    else if (inGame) $app.innerHTML = topbar() + `<div class="wrap">${endView()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${lobby()}</div>`;
    if (ui.sheet) { const sh = sheet(); if (sh) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet ${ui.sheet.k === 'view' ? 'view' : ''}">${sh}</div></div>`); else ui.sheet = null; }
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    fillImgs(); upd();
  }

  function topbar(extra) {
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la chasse"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>${extra || ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Point <em>de Vue</em></h1><p>La chasse aux photos en vrai : retrouve l’endroit<br>où chaque photo a été prise… et reprends-la.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la chasse</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la chasse</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle chasse</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur chasse (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle chasse</div><p class="opt-d">Tu l’organises : tu choisis la zone et tu ajoutes les photos à retrouver, puis tu invites les autres.</p><button class="btn-main" data-a="create">Organiser une chasse</button></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <p class="mut small" style="text-align:center;margin-top:22px">En extérieur · en équipes ou chacun pour soi · jusqu’à ${C.MAXPH} photos</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la chasse</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'personne')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  /* ---------- Le salon ---------- */
  const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="set" data-k="${a}" data-v="${v}">${label}</button>`;
  function zoneBlock(edit) {
    const z = S.zone || {};
    if (!edit) return z.txt || z.lat != null ? `<div class="panel zone"><div class="kicker">La zone de jeu</div>${z.txt ? `<p class="zt">${esc(z.txt)}</p>` : ''}${z.lat != null ? `<a class="btn-soft btn-small lnk" href="${mapUrl(z.lat, z.lng)}" target="_blank" rel="noopener">🗺️ Voir la zone sur la carte</a>` : ''}</div>` : '';
    return `<h2>La zone de jeu</h2><div class="panel">
      <textarea id="zt" maxlength="160" rows="2" placeholder="ex. Le Vieux Lyon, entre la Saône et la cathédrale" data-blur="zone">${esc(z.txt || '')}</textarea>
      <div class="row" style="margin-top:10px">${z.lat != null ? `<a class="btn-soft btn-small lnk" href="${mapUrl(z.lat, z.lng)}" target="_blank" rel="noopener">🗺️ Centre noté : voir</a><button class="btn-small btn-line" data-a="zoneclr" style="width:auto">Retirer</button>` : `<button class="btn-soft btn-small" data-a="zonepos">📍 Ma position comme centre</button>`}</div>
      <p class="mut small" style="margin:8px 0 0">Les joueurs voient ce texte (et la carte si tu notes un centre) dès qu’ils arrivent.</p></div>`;
  }
  function photosBlock() {
    const ps = S.photos;
    return `<h2>Les photos à retrouver (${ps.length})</h2><div class="panel">
      ${ps.length ? `<ul class="plist ${S.hostPlays ? 'blur' : ''}">${ps.map((p, i) => `<li><button class="th" data-a="editph" data-p="${p.id}" aria-label="Modifier la photo ${i + 1}"><img data-ch="p-${p.id}" alt=""><b>${i + 1}</b></button>
        <button class="pinfo" data-a="editph" data-p="${p.id}"><span>${p.hint ? '💡 ' + esc(p.hint) : '<span class="mut">Pas d’indice</span>'}</span><span class="small ${p.lat != null ? 'okc' : 'mut'}">${p.src === 'pmx' ? '🎲 Vue de rue · ' : ''}${p.lat != null ? '📍 Position notée' : 'Sans position GPS'}</span></button>
        <span class="updn"><button data-a="mv" data-p="${p.id}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Monter">↑</button><button data-a="mv" data-p="${p.id}" data-d="1" ${i < ps.length - 1 ? '' : 'disabled'} aria-label="Descendre">↓</button></span></li>`).join('')}</ul>`
        : '<p class="mut" style="margin:0 0 12px">Ajoute les photos que les joueurs devront retrouver. Elles restent cachées jusqu’au départ.</p>'}
      ${S.hostPlays && ps.length ? '<p class="mut small" style="margin:8px 0 0">Tu joues aussi : les photos sont floutées pour ne pas te gâcher la surprise.</p>' : ''}
      <button class="btn-main pmxb" data-a="pmxask" style="margin-top:12px">🎲 Photos de rue au hasard dans la zone</button>
      <p class="mut small" style="margin:6px 0 0;text-align:center">Gratuit, sans bouger : des vues de rue Panoramax (l’équivalent libre de Street View), position GPS comprise.</p>
      <div class="row" style="margin-top:12px"><button class="btn-soft" data-a="addcam">📸 Prendre une photo</button><button class="btn-soft" data-a="addgal">🖼️ Depuis la galerie</button></div>
      <details class="tip"><summary>Astuce : prendre les photos, ou utiliser une capture Street View</summary>
        <p><b>Sur place</b> : « Prendre une photo » note aussi ta position GPS (pour l’aide chaud / froid et la validation automatique).</p>
        <p><b>Avec Street View</b> (sans bouger de chez toi) : dans Google Maps, ouvre Street View à l’endroit choisi, fais une capture d’écran, recadre-la pour cacher le nom de la rue, puis « Depuis la galerie ». Pour la position : appui long sur la carte, copie les coordonnées et colle-les dans la photo (touche la photo).</p></details></div>`;
  }
  function settingsBlock() {
    const st = C.cfg(S), n = S.photos.length;
    return `<h2>Règles de la chasse</h2><div class="panel">
      <label style="margin-top:0">Format</label><div class="chips">${Object.keys(C.FORMATS).map(k => chip('format', k, st.format, C.FORMATS[k])).join('')}</div>
      <p class="mut small" style="margin:6px 0 0">${C.FORMAT_D[st.format]}${st.format === 'une' && n > 1 ? ' (la photo n° 1 de la liste)' : ''}</p>
      ${st.format === 'chaine' ? `<label>Ordre des photos</label><div class="chips">${Object.keys(C.ORDRES).map(k => chip('ordre', k, st.ordre, C.ORDRES[k])).join('')}</div>
        <p class="mut small" style="margin:6px 0 0">${st.ordre === 'decale' ? 'Même lot pour tout le monde, mais chaque équipe commence à un endroit différent : personne ne suit personne.' : st.ordre === 'hasard' ? 'Chaque équipe reçoit le lot mélangé à sa façon.' : 'Tout le monde dans l’ordre de la liste : une vraie course.'}</p>` : ''}
      <label>Durée</label><div class="chips">${C.DURS.map(d => chip('dur', d, st.dur, d ? (d >= 60 ? (d / 60 + ' h').replace('1.5 h', '1 h 30') : d + ' min') : 'Sans limite')).join('')}</div>
      <label>Joueurs</label><div class="chips">${chip('equipes', 'equipes', st.equipes, 'En équipes')}${chip('equipes', 'solo', st.equipes, 'Chacun pour soi')}</div>
      ${st.equipes === 'equipes' ? `<label>Nombre d’équipes</label><div class="chips">${C.NTS.map(k => chip('nt', k, st.nt, k)).join('')}</div>` : ''}
      <label>Qui valide les photos reprises ?</label><div class="chips">${Object.keys(C.VALIDS).map(k => chip('valid', k, st.valid, C.VALIDS[k])).join('')}</div>
      <button class="tgl ${st.auto ? 'on' : ''}" data-a="set" data-k="auto" data-v="${!st.auto}" style="margin-top:12px"><i></i><span>Validée toute seule si le GPS dit qu’on est sur place (à moins de ${C.AUTO_M} m)</span></button>
      <label>Aide GPS pour les joueurs</label><div class="chips">${Object.keys(C.RADARS).map(k => chip('radar', k, st.radar, C.RADARS[k])).join('')}</div>
      <label>Indice demandé</label><div class="chips">${C.PENS.map(k => chip('pen', k, st.pen, k ? '−' + k + ' pts' : 'Gratuit')).join('')}</div>
      <p class="mut small" style="margin:10px 0 0">Le GPS ne sert que pour les photos dont la position est notée.</p></div>`;
  }
  function teamsBlock(host) {
    const st = C.cfg(S), ts = C.teams(S), me = myTeam();
    const hostRow = host ? `<button class="tgl ${S.hostPlays ? 'on' : ''}" data-a="hostplays" style="margin-bottom:12px"><i></i><span>Je joue aussi <span class="mut small">(sinon tu arbitres : tu connais les lieux !)</span></span></button>` : '';
    const watchers = S.players.filter(p => !C.plays(S, p.id));
    if (st.equipes === 'solo') return `<h2>Joueurs (${ts.length})</h2>${hostRow}<div class="panel"><ul class="list">${ts.map(t => `<li><span class="sw" style="background:${t.c}"></span><span class="grow">${esc(t.name)}${t.id === myId ? ' <span class="mut small">(toi)</span>' : ''}</span>${host && t.id !== myId ? `<button class="btn-small ico x" data-a="kick" data-id="${t.id}" aria-label="Retirer">×</button>` : ''}</li>`).join('') || '<li class="mut">Personne pour l’instant : partage le lien !</li>'}</ul>
      ${watchers.length ? `<p class="mut small" style="margin:8px 0 0">Arbitre : ${watchers.map(p => esc(p.name)).join(', ')}</p>` : ''}</div>`;
    return `<h2>Équipes</h2>${hostRow}<div class="teams">${ts.map(t => `<div class="team ${me === t.id ? 'mine' : ''}" style="--tc:${t.c}"><div class="tn">${t.e} ${esc(t.name)} <span class="mut small">${t.members.length}</span></div>
        <div class="mem">${t.members.map(id => `<span class="pp" ${host ? `data-a="cycle" data-id="${id}"` : ''}>${esc(C.nameOf(S, id))}${id === myId ? ' (toi)' : ''}</span>`).join('') || '<span class="mut small">personne</span>'}</div>
        ${C.plays(S, myId) && me !== t.id ? `<button class="btn-small btn-line" data-a="team" data-t="${t.id}">Rejoindre</button>` : ''}</div>`).join('')}</div>
      ${host ? `<div class="row" style="margin-top:10px"><button class="btn-soft btn-small" data-a="shuffle">🔀 Mélanger les équipes</button></div><p class="mut small">Touche un prénom pour le changer d’équipe.</p>` : ''}
      ${watchers.length ? `<p class="mut small">Arbitre : ${watchers.map(p => esc(p.name)).join(', ')}</p>` : ''}`;
  }
  function shareBlock() {
    return `<div class="panel" style="text-align:center"><div class="kicker">La chasse</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les joueurs scannent le QR code ou ouvrent le lien.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <button class="btn-soft" data-a="share">Partager le lien</button></div>`;
  }
  function lobby() {
    const st = C.cfg(S), host = isHost(), playing = C.teams(S).filter(t => t.members.length).length;
    if (!host) {
      const h = C.player(S, S.hostId);
      return `${shareBlock()}${zoneBlock(false)}
        <div class="panel"><div class="kicker">Au programme</div><ul class="sum">
          <li>📷 ${S.photos.length ? plural(S.photos.length, 'photo') + ' à retrouver' : 'Les photos sont en préparation…'}${st.format === 'une' && S.photos.length ? ' (une seule en jeu)' : ''}</li>
          <li>🧭 ${C.FORMATS[st.format]}${st.format === 'chaine' ? ' · ordre ' + C.ORDRES[st.ordre].toLowerCase() : ''}</li>
          <li>⏱ ${st.dur ? st.dur + ' minutes' : 'Sans limite de temps'}</li>
          <li>✅ Validation : ${C.VALIDS[st.valid].toLowerCase()}${st.auto ? ', ou toute seule au GPS' : ''}</li>
          ${st.radar !== 'non' ? `<li>📡 Aide GPS : ${C.RADARS[st.radar].toLowerCase()}</li>` : ''}</ul></div>
        ${teamsBlock(false)}
        <p class="mut" style="text-align:center;margin-top:18px">${h ? esc(h.name) : 'L’organisateur'} lance la chasse quand tout est prêt.</p>`;
    }
    const why = !S.photos.length ? 'Ajoute au moins une photo' : !playing ? 'Il faut au moins un joueur' : '';
    return `${shareBlock()}${zoneBlock(true)}${photosBlock()}${settingsBlock()}${teamsBlock(true)}
      <button class="btn-main" data-a="start" ${why ? 'disabled' : ''} style="margin-top:20px">${why || (S.parties ? 'Lancer une nouvelle chasse' : 'Lancer la chasse')}</button>
      <p class="mut small" style="text-align:center">Les photos s’affichent sur les téléphones au départ.</p>`;
  }

  /* ---------- La chasse ---------- */
  function judgeBanner() {
    const n = C.toJudge(S, myId).length;
    return n ? `<button class="jbanner" data-a="judgenext">📩 ${n > 1 ? n + ' photos attendent' : 'Une photo attend'} ta validation<span>Voir ›</span></button>` : '';
  }
  function standings() {
    const rk = C.ranking(S), me = myTeam();
    return `<div class="panel stand"><div class="kicker">Classement</div><ul class="list">${rk.map((t, i) => `<li class="${t.id === me ? 'me' : ''}"><span class="rk">${i + 1}</span><span class="sw" style="background:${t.c}"></span><span class="grow">${t.e ? t.e + ' ' : ''}${esc(t.name)}${t.done ? ' 🏁' : ''}<br><span class="mut small">${t.n}/${t.total} trouvée${t.n > 1 ? 's' : ''}</span></span><span class="pts">${t.pts}</span></li>`).join('')}</ul></div>`;
  }
  function logBlock() {
    const g = S.game, items = (g.log || []).filter(e => e.k !== 'sub' || isHost()).slice(-8).reverse();
    if (!items.length) return '';
    const w = e => e.k === 'ok' ? `✓ ${tname(e.tm)} a trouvé la photo n° ${pnum(e.p)}${e.by === 'gps' ? ' (GPS)' : ''}` : e.k === 'no' ? `✗ Photo de ${tname(e.tm)} refusée` : e.k === 'done' ? `🏁 ${tname(e.tm)} a tout trouvé (${e.r === 1 ? '1re' : e.r + 'e'})` : `📩 ${tname(e.tm)} propose la photo n° ${pnum(e.p)}`;
    return `<div class="panel"><div class="kicker">En direct</div><ul class="feed">${items.map(e => `<li>${w(e)} <span class="mut small">${ago(e.t)}</span></li>`).join('')}</ul></div>`;
  }
  // une photo à retrouver, avec ses actions
  function detail(pid, big) {
    const tid = myTeam(), p = C.photo(S, pid), st = C.status(S, tid, pid), c = C.cfg(S);
    if (!p) return '';
    const g = S.game, sub = C.pending(S, tid, pid), okE = (g.prog[tid] || {})[pid];
    const last = g.subs.filter(x => x.tm === tid && x.p === pid).pop();
    let act = '';
    if (st === 'ok') act = `<div class="state ok">✓ Trouvée ! <span class="mut small">${ago(okE.t)}</span></div><div class="pair"><img data-ch="s-${okE.s}" data-a="view" alt="Votre photo"></div>`;
    else if (st === 'wait') act = `<div class="state wait">⏳ Photo envoyée, en attente de validation…</div><div class="pair"><img data-ch="s-${sub.i}" data-a="view" alt="Votre photo"></div><button class="btn-line btn-small" data-a="cancel" data-s="${sub.i}">Annuler l’envoi</button>`;
    else act = `${st === 'no' ? `<div class="state no">✗ Refusée${last.why ? ' : ' + esc(last.why) : ''}. Réessaie !</div>` : ''}
      <button class="btn-main shoot" data-a="shoot" data-p="${pid}">📸 J’y suis : je reprends la photo</button>
      <p class="mut small" style="text-align:center;margin:6px 0 0">Place-toi au même endroit, même angle, même cadrage.</p>`;
    const hint = p.hint ? (C.hinted(S, tid, pid) || st === 'ok' ? `<div class="hint">💡 ${esc(p.hint)}</div>` : `<button class="btn-soft btn-small" data-a="hint" data-p="${pid}">💡 Voir l’indice${c.pen ? ' (−' + c.pen + ' pts)' : ''}</button>`) : '';
    const radar = c.radar !== 'non' && p.lat != null && st !== 'ok' ? `<div class="radar" data-radar="${pid}"></div>` : '';
    return `<div class="det ${big ? 'big' : ''}"><div class="shot"><img data-ch="p-${pid}" data-a="view" alt="Photo à retrouver"><span class="vf"></span>${p.src === 'pmx' ? '<span class="cred">📷 Panoramax</span>' : ''}</div>
      <div class="tools">${hint}${radar}</div>${act}</div>`;
  }
  function playView() {
    const g = S.game, tid = myTeam(), c = C.cfg(S);
    if (!tid) return `${judgeBanner()}<div class="panel"><p style="margin:0">Tu ne joues dans aucune équipe.</p>${c.equipes === 'equipes' ? `<div class="chips" style="margin-top:10px">${C.teams(S).map(t => `<button class="chip" data-a="team" data-t="${t.id}">${t.e} ${esc(t.name)}</button>`).join('')}</div>` : ''}</div>${standings()}`;
    const sc = C.score(S, tid), vis = C.visible(S, tid), tot = (g.order[tid] || []).length;
    const head = `<div class="thead" style="--tc:${tcol(tid)}"><span class="tbadge">${tname(tid)}</span><span class="grow"></span><span class="mut small">${sc.n}/${tot}</span><span class="pts">${sc.pts} pts</span></div>`;
    let main;
    if (c.format === 'chaine') {
      const cur = C.current(S, tid);
      const found = vis.filter(pid => C.status(S, tid, pid) === 'ok');
      main = cur ? `<div class="kicker">Photo ${found.length + 1} sur ${tot}</div>${detail(cur, true)}` : `<div class="panel donep"><div style="font-size:44px">🏁</div><h2 style="margin:4px 0">Tout trouvé !</h2><p class="mut" style="margin:0">Bravo ! Attendez les autres équipes${g.end ? ' ou la fin du chrono' : ''}.</p></div>`;
      if (found.length) main += `<div class="kicker" style="margin-top:18px">Déjà trouvées</div><div class="grid sm">${found.map(pid => card(pid)).join('')}</div>`;
    } else if (vis.length === 1) main = detail(vis[0], true);
    else main = `<div class="kicker">${plural(vis.length, 'photo')} à retrouver, dans l’ordre que vous voulez</div><div class="grid">${vis.map(pid => card(pid)).join('')}</div>`;
    return `${judgeBanner()}${head}${zoneMini()}${main}${standings()}${logBlock()}`;
  }
  function zoneMini() { const z = S.zone || {}; return z.txt || z.lat != null ? `<p class="zmini">🗺️ ${esc(z.txt || 'Zone de jeu')}${z.lat != null ? ` · <a href="${mapUrl(z.lat, z.lng)}" target="_blank" rel="noopener">carte</a>` : ''}</p>` : ''; }
  function card(pid) {
    const st = C.status(S, myTeam(), pid);
    return `<button class="pc ${st}" data-a="open" data-p="${pid}"><img data-ch="p-${pid}" alt=""><span class="num">${pnum(pid)}</span>${st ? `<span class="badge">${{ ok: '✓', wait: '⏳', no: '✗' }[st]}</span>` : ''}</button>`;
  }
  // l'organisateur qui arbitre
  function dashboard() {
    const g = S.game, ts = C.live(S), pend = C.toJudge(S, myId);
    const grid = `<div class="panel"><div class="kicker">Avancement</div><div class="prog"><table><tr><th></th>${g.ids.map(pid => `<th>${pnum(pid)}</th>`).join('')}</tr>
      ${ts.map(t => `<tr><td class="tl"><span class="sw" style="background:${t.c}"></span>${t.e ? t.e + ' ' : ''}${esc(t.name)}</td>${g.ids.map(pid => { const s = C.status(S, t.id, pid), cur = C.cfg(S).format === 'chaine' && C.current(S, t.id) === pid; return `<td class="${s} ${cur ? 'cur' : ''}">${{ ok: '✓', wait: '⏳', no: '✗' }[s] || (cur ? '•' : '')}</td>`; }).join('')}</tr>`).join('')}</table></div>
      ${C.cfg(S).format === 'chaine' ? '<p class="mut small" style="margin:6px 0 0">• photo que l’équipe cherche en ce moment</p>' : ''}</div>`;
    return `<div class="kicker">Tu arbitres la chasse</div>
      ${pend.length ? `<h2>À valider (${pend.length})</h2>${pend.map(x => `<button class="jcard" data-a="judge" data-s="${x.i}"><img data-ch="p-${x.p}" alt=""><img data-ch="s-${x.i}" alt=""><span class="grow"><b>${tname(x.tm)}</b><br><span class="small mut">Photo n° ${pnum(x.p)} · ${ago(x.t)}${x.d != null ? ' · à ' + C.fmtDist(x.d) : ''}</span></span><span>›</span></button>`).join('')}` : '<div class="panel mut" style="text-align:center">Aucune photo à valider pour l’instant. Ton téléphone vibre quand une équipe en envoie une.</div>'}
      ${grid}${standings()}${logBlock()}
      <button class="btn-line" data-a="finishask" style="margin-top:14px">Terminer la chasse maintenant</button>`;
  }

  function endView() {
    const g = S.game, rk = C.ranking(S), me = myTeam(), pend = C.toJudge(S, myId);
    const w = rk[0];
    const title = !w ? 'Chasse terminée' : w.id === me ? (C.cfg(S).equipes === 'solo' ? 'Tu as gagné !' : 'Ton équipe gagne !') : (w.e ? w.e + ' ' : '') + esc(w.name) + ' gagne' + (C.cfg(S).equipes === 'solo' ? ' !' : 'nt !');
    const gal = g.ids.map(pid => {
      const reps = rk.map(t => ({ t, e: (g.prog[t.id] || {})[pid] })).filter(x => x.e);
      return `<div class="gal"><div class="gh"><b>Photo n° ${pnum(pid)}</b>${(() => { const p = C.photo(S, pid); return p && p.lat != null ? ` · <a href="${mapUrl(p.lat, p.lng)}" target="_blank" rel="noopener">où c’était</a>` : ''; })()}</div>
        <div class="strip"><figure><img data-ch="p-${pid}" data-a="view" alt=""><figcaption>L’originale</figcaption></figure>${reps.map(x => `<figure><img data-ch="s-${x.e.s}" data-a="view" alt=""><figcaption>${x.t.e ? x.t.e + ' ' : ''}${esc(x.t.name)}</figcaption></figure>`).join('') || '<p class="mut small" style="align-self:center;padding:0 8px">Personne ne l’a trouvée…</p>'}</div></div>`;
    }).join('');
    return `<div class="kicker">${g.why === 'time' ? 'Temps écoulé' : g.why === 'all' ? 'Tout le monde a fini' : 'Chasse terminée'}</div>
      <h1 class="fade" style="font-size:40px;margin:4px 0 10px">${title}</h1>
      ${pend.length ? `<button class="jbanner" data-a="judgenext">📩 ${plural(pend.length, 'photo')} envoyée${pend.length > 1 ? 's' : ''} avant la fin à valider<span>Voir ›</span></button>` : ''}
      ${standings()}
      <h2>Avant / après</h2>${gal}
      ${isHost() ? '<div class="stack" style="margin-top:16px"><button class="btn-main" data-a="lobby">Nouvelle chasse (mêmes photos)</button></div>' : '<p class="mut small" style="text-align:center">L’organisateur peut relancer une chasse.</p>'}`;
  }

  /* ---------- Feuilles ---------- */
  function sheet() {
    const s = ui.sheet, g = S && S.game;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Une chasse aux photos en vrai, dehors, un téléphone par personne (ou par équipe).</p>
      <p><b>1. L’organisateur prépare.</b> Il décrit la zone de jeu (un quartier, un parc, un village…) et ajoute les photos à retrouver : des vues de rue tirées au hasard dans la zone (Panoramax, gratuit), des photos prises sur place, ou des captures de Street View. Il peut ajouter un indice et noter la position GPS de chaque photo.</p>
      <p><b>2. Les joueurs cherchent.</b> En équipes ou chacun pour soi. Au départ, les photos s’affichent : il faut trouver l’endroit exact où chacune a été prise.</p>
      <p><b>3. On reprend la photo.</b> Une fois sur place, « J’y suis » ouvre l’appareil photo : même endroit, même angle, même cadrage. La photo part à la validation.</p>
      <p><b>4. Validation.</b> L’organisateur (ou, selon le réglage, les autres équipes) compare l’originale et la reprise, et valide ou refuse. Avec le réglage GPS, une photo prise à moins de ${C.AUTO_M} m du lieu est validée toute seule.</p>
      <p><b>Formats.</b> Une seule photo (la course !), toutes d’un coup (dans l’ordre qu’on veut), ou en chaîne : valider une photo débloque la suivante. En chaîne, chaque équipe peut recevoir le même lot dans un ordre différent.</p>
      <p><b>Points.</b> ${C.BASE} points par photo trouvée, +${C.FIRST} pour la première équipe à l’avoir reprise. Un indice coûte des points (réglable). À égalité, la plus rapide gagne.</p>
      <p><b>Aide GPS.</b> Si la position de la photo est notée, le radar dit « chaud » ou « froid » (ou la distance exacte), selon le réglage.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'menu') return `<h2>Chasse ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la chasse</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase === 'play' && isHost() ? '<button class="btn-soft" data-a="finishask">Terminer la chasse</button>' : ''}
      ${g && isHost() ? '<button class="btn-soft" data-a="lobbyask">Retour au salon (les scores sont perdus)</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la chasse</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'view') return `<img class="full" data-ch="${esc(s.ch)}" alt=""><button class="btn-soft" data-a="${s.back ? 'back' : 'close'}" style="width:100%;margin-top:10px">Fermer</button>`;
    if (s.k === 'photo') { if (!g || !C.photo(S, s.p)) return ''; return `<h2 style="margin-top:0">Photo n° ${pnum(s.p)}</h2>${detail(s.p, false)}<button class="btn-line" data-a="close" style="margin-top:10px">Fermer</button>`; }
    if (s.k === 'edit') {
      const p = C.photo(S, s.p); if (!p) return '';
      return `<h2 style="margin-top:0">Photo n° ${pnum(p.id)}</h2><div class="shot ${S.hostPlays && !s.seen ? 'blur' : ''}"><img data-ch="p-${p.id}" data-a="${S.hostPlays && !s.seen ? 'unblur' : 'view'}" alt="">${S.hostPlays && !s.seen ? '<span class="reveal">Touche pour voir</span>' : ''}</div>
        ${p.src === 'pmx' ? '<button class="btn-soft btn-small" data-a="pmxswap" style="margin-top:8px">🔄 Une autre vue de rue au hasard</button>' : ''}
        <label for="eh">Indice (facultatif)</label><input id="eh" maxlength="140" value="${esc(p.hint)}" placeholder="ex. Près d’une fontaine" data-enter="savehint">
        <label>Position GPS</label>
        ${p.lat != null && S.hostPlays && !s.seen ? '<p style="margin:0 0 8px">📍 Position notée (cachée tant que tu n’as pas regardé la photo)</p>' : p.lat != null ? `<p style="margin:0 0 8px">📍 ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}${p.acc ? ` <span class="mut small">(±${p.acc} m)</span>` : ''} · <a href="${mapUrl(p.lat, p.lng)}" target="_blank" rel="noopener">voir</a></p>` : '<p class="mut small" style="margin:0 0 8px">Pas de position : pas d’aide GPS ni de validation automatique pour cette photo.</p>'}
        <div class="row"><button class="btn-soft btn-small" data-a="phpos">📍 Je suis à l’endroit</button>${p.lat != null ? '<button class="btn-line btn-small" data-a="phposclr" style="width:auto">Effacer</button>' : ''}</div>
        <div class="row" style="margin-top:8px"><input id="ec" placeholder="ou colle des coordonnées / un lien de carte" data-enter="phcoords"><button class="btn-soft btn-small" data-a="phcoords" style="flex:none;width:auto">OK</button></div>
        <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="savehint">Enregistrer</button><button class="btn-line" data-a="delph">Supprimer cette photo</button></div>`;
    }
    if (s.k === 'pmx') {
      const z = S.zone || {}, c = s.c || (z.lat != null ? { lat: z.lat, lng: z.lng } : null), left = C.MAXPH - S.photos.length;
      return `<h2 style="margin-top:0">🎲 Photos de rue au hasard</h2>
        <p class="mut small" style="margin:-4px 0 6px">L’appli pioche des vues de rue <b>Panoramax</b> (photos libres prises par des contributeurs, surtout en France) dans un cercle autour d’un point, bien réparties. Chacune arrive avec sa position GPS.</p>
        <label>Autour de</label>
        ${c ? `<p style="margin:0 0 8px">📍 ${c.lat.toFixed(4)}, ${c.lng.toFixed(4)} · <a href="${mapUrl(c.lat, c.lng)}" target="_blank" rel="noopener">voir</a>${s.c ? '' : ' <span class="mut small">(centre de la zone)</span>'}</p>` : '<p class="mut small" style="margin:0 0 8px">Choisis un point de départ :</p>'}
        <div class="row"><button class="btn-soft btn-small" data-a="pmxhere">📍 Ma position</button></div>
        <div class="row" style="margin-top:8px"><input id="pc" placeholder="ou colle des coordonnées / un lien de carte" data-enter="pmxcoords"><button class="btn-soft btn-small" data-a="pmxcoords" style="flex:none;width:auto">OK</button></div>
        <label>Rayon</label><div class="chips">${C.RADII.map(r => `<button class="chip ${s.r === r ? 'on' : ''}" data-a="pmxr" data-v="${r}">${r < 1000 ? r + ' m' : r / 1000 + ' km'}</button>`).join('')}</div>
        <label>Nombre de photos</label><div class="chips">${[1, 3, 5, 8, 10].filter(n => n <= left).map(n => `<button class="chip ${s.n === n ? 'on' : ''}" data-a="pmxn" data-v="${n}">${n}</button>`).join('') || '<span class="mut small">Plus de place (maximum atteint).</span>'}</div>
        <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="pmxgo" ${c && left ? '' : 'disabled'}>${s.busy ? 'Recherche…' : 'Tirer ' + plural(Math.min(s.n, left), 'photo')}</button><button class="btn-line" data-a="close">Annuler</button></div>
        <p class="mut small" style="margin:10px 0 0">Pas de photos dans le coin ? Agrandis le rayon, ou ajoute des captures d’écran Street View depuis la galerie.</p>`;
    }
    if (s.k === 'judge') {
      const x = g && g.subs.find(y => y.i === s.s);
      if (!x || x.st !== 'wait') return '';
      const geo = x.d != null ? `📍 Prise à <b>${C.fmtDist(x.d)}</b> du lieu${x.acc ? ` (GPS ±${x.acc} m)` : ''}` : x.lat != null ? '📍 Position de l’équipe connue, mais pas celle de la photo' : 'Position GPS inconnue';
      const p = C.photo(S, x.p);
      return `<h2 style="margin-top:0">${tname(x.tm)} · photo n° ${pnum(x.p)}</h2><p class="mut small" style="margin:-4px 0 10px">Envoyée par ${esc(C.nameOf(S, x.by))} ${ago(x.t)}</p>
        <div class="cmp"><figure><img data-ch="p-${x.p}" data-a="view" alt=""><figcaption>L’originale</figcaption></figure><figure><img data-ch="s-${x.i}" data-a="view" alt=""><figcaption>Leur photo</figcaption></figure></div>
        <p class="small" style="margin:10px 0">${geo}${p && p.hint ? `<br><span class="mut">Indice : ${esc(p.hint)}</span>` : ''}</p>
        <button class="btn-main okb" data-a="verdict" data-ok="1">✓ Valider</button>
        <label>Ou refuser :</label><div class="chips">${C.WHY.map(w => `<button class="chip" data-a="verdict" data-ok="0" data-why="${esc(w)}">${esc(w)}</button>`).join('')}</div>
        <button class="btn-line" data-a="close" style="margin-top:12px">Plus tard</button>`;
    }
    return '';
  }

  /* ---------- Mises à jour légères : chrono, radar ---------- */
  function upd() {
    const g = S && S.game, el = document.getElementById('clk');
    if (el && g) {
      const t = now();
      if (g.end) { const left = g.end - t; el.textContent = '⏱ ' + clock(left); el.classList.toggle('low', left < 5 * 60000); }
      else el.textContent = '⏱ ' + clock(t - g.start);
    }
    document.querySelectorAll('[data-radar]').forEach(r => {
      const p = S && C.photo(S, r.dataset.radar); if (!p) return;
      let h;
      if (watchId == null && !pos) h = `<button class="btn-soft btn-small" data-a="geo">📡 Activer l’aide GPS</button>`;
      else if (!pos) h = `<span class="mut small">${esc(geoErr || 'Recherche de ta position…')}</span>`;
      else {
        const d = C.dist(pos.lat, pos.lng, p.lat, p.lng), ht = C.heat(d);
        h = C.cfg(S).radar === 'distance' ? `<span class="heat h${ht.k}">${ht.e} ${C.fmtDist(d)}</span><span class="mut small">GPS ±${pos.acc} m</span>`
          : `<span class="heat h${ht.k}">${ht.e} ${ht.t}</span><span class="mut small">GPS ±${pos.acc} m</span>`;
      }
      if (r.innerHTML !== h) r.innerHTML = h;
    });
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Point de Vue', text: 'Rejoins la chasse aux photos ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Ajouter des photos (organisateur) et reprendre une photo (joueurs) ---------- */
  let busy = false;
  async function addPhotos(files, cam) {
    if (busy) return; busy = true;
    try {
      const where = cam ? getPos(8000) : Promise.resolve(null);
      for (let k = 0; k < files.length; k++) {
        if (S.photos.length >= C.MAXPH) { toast('Maximum ' + C.MAXPH + ' photos.'); break; }
        toast(files.length > 1 ? `Envoi de la photo ${k + 1}/${files.length}…` : 'Envoi de la photo…');
        let im; try { im = await compress(files[k]); } catch (e) { toast('Image illisible.'); continue; }
        const id = rid(8);
        const ok = await room.pub('p-' + id, { d: im.d });
        if (!ok) { toast('Envoi impossible (connexion ?).'); break; }
        imgs['p-' + id] = im.d;
        const at = await where;
        const o = { id, w: im.w, h: im.h, src: cam ? 'cam' : 'gal' };
        if (at && at.acc < 150) Object.assign(o, { lat: at.lat, lng: at.lng, acc: at.acc });
        await commit(s => C.addPhoto(s, o));
      }
      toast(files.length > 1 ? 'Photos ajoutées.' : 'Photo ajoutée.' + (cam ? '' : ' Touche-la pour ajouter un indice ou une position.'));
    } finally { busy = false; }
  }
  async function shoot(pid, files) {
    if (busy) return; busy = true;
    try {
      toast('Envoi de ta photo…');
      const where = getPos(7000);
      let im; try { im = await compress(files[0]); } catch (e) { toast('Image illisible.'); return; }
      const sid = rid(10);
      const ok = await room.pub('s-' + sid, { d: im.d });
      if (!ok) { toast('Envoi impossible (connexion ?). Réessaie.'); return; }
      imgs['s-' + sid] = im.d;
      const at = await where;
      const o = { i: sid, p: pid }; if (at) Object.assign(o, { lat: at.lat, lng: at.lng, acc: at.acc });
      const done = await commit((s, t) => C.submit(s, myId, o, t));
      if (done) { vib(30); const st = C.status(S, myTeam(), pid); toast(st === 'ok' ? 'Validée par le GPS !' : 'Photo envoyée ! En attente de validation.'); if (ui.sheet && ui.sheet.k === 'photo') { ui.sheet = null; render(); } }
      else room.pub('s-' + sid, null);
    } finally { busy = false; }
  }

  /* ---------- Vues de rue Panoramax ---------- */
  const pool = {};   // dernières recherches, par carré : on ne redemande pas à chaque « une autre »
  async function pmxSearch(lat, lng, r) {
    const url = C.pmxUrl(lat, lng, r);
    if (pool[url]) return pool[url];
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const to = setTimeout(() => ctl && ctl.abort(), 20000);
    try {
      const res = await fetch(url, { signal: ctl ? ctl.signal : undefined, headers: { Accept: 'application/geo+json, application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return (pool[url] = C.pmxParse(await res.json()));
    } finally { clearTimeout(to); }
  }
  async function pmxDraw() {
    const sh = ui.sheet, z = S.zone || {}, c = sh.c || (z.lat != null ? { lat: z.lat, lng: z.lng } : null);
    if (!c || busy || sh.busy) return;
    const n = Math.min(sh.n, C.MAXPH - S.photos.length); if (n < 1) return;
    sh.busy = true; render(); busy = true;
    try {
      let list;
      try { list = await pmxSearch(c.lat, c.lng, sh.r); } catch (e) { toast('Panoramax ne répond pas. Réessaie dans un moment.'); return; }
      const avoid = S.photos.filter(p => p.lat != null).map(p => ({ id: p.pmx || p.id, lat: p.lat, lng: p.lng }));
      const pick = C.spread(list, n, c.lat, c.lng, sh.r, Math.random, avoid);
      if (!pick.length) { toast(list.length ? 'Plus de nouvelles vues ici : agrandis le rayon.' : 'Aucune vue de rue Panoramax dans ce coin : agrandis le rayon ou change de point.'); return; }
      const add = [];
      for (const p of pick) { const id = rid(8); if (await room.pub('p-' + id, { u: p.u })) { imgs['p-' + id] = p.u; add.push({ id, src: 'pmx', pmx: p.id, lat: p.lat, lng: p.lng }); } }
      const ok = await commit(s => {
        add.forEach(o => { if (s.photos.length < C.MAXPH) C.addPhoto(s, o); });
        if ((s.zone || {}).lat == null) C.setZone(s, { lat: c.lat, lng: c.lng });
        s.zone.r = sh.r;
      });
      if (ok) { if (ui.sheet === sh) ui.sheet = null; toast(pick.length < n ? `Seulement ${plural(pick.length, 'vue')} trouvée${pick.length > 1 ? 's' : ''} dans ce rayon.` : plural(pick.length, 'photo') + ' ajoutée' + (pick.length > 1 ? 's' : '') + ' !'); }
    } finally { sh.busy = false; busy = false; render(); }
  }
  async function pmxSwap(pid) {
    const ph = C.photo(S, pid); if (!ph || ph.lat == null || busy) return;
    busy = true; toast('Recherche d’une autre vue…');
    try {
      const z = S.zone || {}, c = z.lat != null ? { lat: z.lat, lng: z.lng } : { lat: ph.lat, lng: ph.lng }, r = z.r || 600;
      let list;
      try { list = await pmxSearch(c.lat, c.lng, r); } catch (e) { toast('Panoramax ne répond pas. Réessaie dans un moment.'); return; }
      const avoid = S.photos.filter(p => p.lat != null && p.id !== pid).map(p => ({ id: p.pmx || p.id, lat: p.lat, lng: p.lng })).concat([{ id: ph.pmx, lat: null }]);
      const p = C.spread(list, 1, c.lat, c.lng, r, Math.random, avoid)[0];
      if (!p) { toast('Pas d’autre vue dans ce rayon.'); return; }
      if (!(await room.pub('p-' + pid, { u: p.u }))) { toast('Envoi impossible (connexion ?).'); return; }
      imgs['p-' + pid] = p.u;
      await commit(s => C.editPhoto(s, pid, { pmx: p.id, lat: p.lat, lng: p.lng, acc: null }));
      if (ui.sheet && ui.sheet.k === 'edit') ui.sheet.seen = false;
      toast('Nouvelle vue !');
    } finally { busy = false; render(); }
  }

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
  });
  $app.addEventListener('change', e => { if (e.target.dataset.blur === 'zone') { const v = e.target.value; commit(s => { if ((s.zone || {}).txt === v.trim()) return false; C.setZone(s, { txt: v }); }); } });
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    if (el.classList.contains('sheet-bg') && e.target !== el) return;
    act(el.dataset.a, el);
  });
  const judgeNext = () => { const l = C.toJudge(S, myId); if (l.length) { ui.sheet = { k: 'judge', s: l[0].i }; } else ui.sheet = null; render(); };

  function act(a, el) {
    const val = id => (document.getElementById(id) || {}).value || '';
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit((s, t) => C.join(s, myId, n, t)); break; }
      case 'share': ui.sheet = null; share(); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'back': ui.sheet = ui.sheet.back; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la chasse ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => C.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; if (n) { store.set('name', n); commit(s => C.rename(s, myId, n)).then(render); } else render(); break; }
      case 'kick': { const id = el.dataset.id; confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', '', () => commit(s => C.removePlayer(s, id)), 'Retirer'); break; }
      // salon
      case 'set': { const k = el.dataset.k, v = el.dataset.v; commit(s => C.setSettings(s, { [k]: v })); break; }
      case 'hostplays': commit(s => C.setHostPlays(s, !s.hostPlays)); break;
      case 'team': commit(s => C.setTeam(s, myId, el.dataset.t)); break;
      case 'cycle': { const id = el.dataset.id; commit(s => { const p = C.player(s, id), n = C.cfg(s).nt; C.setTeam(s, id, 't' + ((+(p.team || 't0').slice(1) + 1) % n)); }); break; }
      case 'shuffle': commit(s => C.shuffleTeams(s)); break;
      case 'zonepos': toast('Recherche de ta position…'); getPos(10000).then(p => { if (!p) return toast('Position introuvable : autorise la localisation.'); commit(s => C.setZone(s, { lat: p.lat, lng: p.lng })); }); break;
      case 'zoneclr': commit(s => C.setZone(s, { lat: null, lng: null })); break;
      case 'addcam': pick(true, false, fs => addPhotos(fs, true)); break;
      case 'addgal': pick(false, true, fs => addPhotos(fs, false)); break;
      case 'mv': commit(s => C.movePhoto(s, el.dataset.p, +el.dataset.d)); break;
      case 'editph': ui.sheet = { k: 'edit', p: el.dataset.p }; render(); break;
      case 'savehint': { const pid = ui.sheet.p, h = val('eh'); ui.sheet = null; commit(s => C.editPhoto(s, pid, { hint: h })).then(render); break; }
      case 'phpos': { const pid = ui.sheet.p; toast('Recherche de ta position…'); getPos(10000).then(p => { if (!p) return toast('Position introuvable : autorise la localisation.'); commit(s => C.editPhoto(s, pid, { lat: p.lat, lng: p.lng, acc: p.acc })).then(() => toast('Position notée (±' + p.acc + ' m).')); }); break; }
      case 'phposclr': { const pid = ui.sheet.p; commit(s => C.editPhoto(s, pid, { lat: null, lng: null })); break; }
      case 'phcoords': { const pid = ui.sheet.p, c = C.parseCoords(val('ec')); if (!c) return toast('Coordonnées non reconnues (ex. 45.7640, 4.8357).'); commit(s => C.editPhoto(s, pid, c)).then(() => toast('Position notée.')); break; }
      case 'delph': { const pid = ui.sheet.p; confirmThen('Supprimer cette photo ?', '', () => commit(s => C.removePhoto(s, pid)).then(ok => { if (ok) room.pub('p-' + pid, null); }), 'Supprimer'); break; }
      case 'start': commit((s, t) => C.start(s, t)); break;
      case 'pmxask': ui.sheet = { k: 'pmx', r: (S.zone && S.zone.r) || 600, n: Math.min(5, C.MAXPH - S.photos.length) || 1, c: null }; render(); break;
      case 'pmxr': ui.sheet.r = +el.dataset.v; render(); break;
      case 'pmxn': ui.sheet.n = +el.dataset.v; render(); break;
      case 'pmxhere': { const sh = ui.sheet; toast('Recherche de ta position…'); getPos(10000).then(p => { if (!p) return toast('Position introuvable : autorise la localisation.'); sh.c = { lat: p.lat, lng: p.lng }; if (ui.sheet === sh) render(); }); break; }
      case 'pmxcoords': { const c = C.parseCoords(val('pc')); if (!c) return toast('Coordonnées non reconnues (ex. 45.7640, 4.8357).'); ui.sheet.c = c; render(); break; }
      case 'pmxgo': pmxDraw(); break;
      case 'pmxswap': pmxSwap(ui.sheet.p); break;
      case 'unblur': ui.sheet.seen = true; render(); break;
      // chasse
      case 'open': ui.sheet = { k: 'photo', p: el.dataset.p }; render(); break;
      case 'view': { const ch = el.dataset.ch; if (!imgs[ch]) return; ui.sheet = { k: 'view', ch, back: ui.sheet && ui.sheet.k !== 'view' ? ui.sheet : null }; render(); break; }
      case 'hint': { const pid = el.dataset.p, pen = C.cfg(S).pen; const go = () => commit(s => C.useHint(s, myId, pid)); if (pen) confirmThen('Voir l’indice ?', 'Cette photo rapportera ' + pen + ' points de moins à ton équipe.', go, 'Voir l’indice'); else go(); break; }
      case 'geo': watch(true); store.set('geo', true); upd(); break;
      case 'shoot': { const pid = el.dataset.p; getPos(1); pick(true, false, fs => shoot(pid, fs)); break; }
      case 'cancel': commit(s => C.cancel(s, myId, el.dataset.s)); break;
      case 'judgenext': judgeNext(); break;
      case 'judge': ui.sheet = { k: 'judge', s: el.dataset.s }; render(); break;
      case 'verdict': { const sid = ui.sheet.s, ok = el.dataset.ok === '1', why = el.dataset.why || ''; commit((s, t) => C.judge(s, myId, sid, ok, why, t)).then(r => { if (r) { vib(20); toast(ok ? 'Validée ✓' : 'Refusée'); } judgeNext(); }); break; }
      case 'finishask': confirmThen('Terminer la chasse ?', 'Le classement est figé (les photos déjà envoyées peuvent encore être validées).', () => commit((s, t) => C.finish(s, t)), 'Terminer'); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'lobbyask': confirmThen('Retour au salon ?', 'La chasse en cours s’arrête et ses scores sont perdus. Les photos restent.', () => commit(s => C.toLobby(s)), 'Retour au salon'); break;
    }
  }

  /* ---------- Chrono ---------- */
  let tickAt = 0;
  setInterval(() => {
    if (!S || !S.game) return;
    upd();
    const t = now();
    if (C.due(S, isHost() ? t : t - 3000) && t - tickAt > 3000) { tickAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
  }, 1000);
  // la liste « il y a n min » vieillit : on redessine de temps en temps si rien n'est en cours de saisie
  setInterval(() => { if (S && S.game && !typing() && !ui.sheet) render(); }, 30000);

  // démarrage : lien #CODE ou dernière chasse
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__pdv = { get state() { return S; }, myId, ui, imgs };
}
