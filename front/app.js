/* Sur le Front ! — interface téléphone (et ordinateur).
   Deux façons de jouer :
   - « Un seul téléphone » : la partie vit sur ce téléphone (localStorage), on se le passe et on le tient sur son front ;
   - « Chacun son téléphone » : partie synchronisée par sync.js (Firebase, sinon MQTT), le devineur ne voit pas les mots,
     ses coéquipiers les voient et valident, l'équipe adverse peut signaler une faute. */
{
  const C = window.Front;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const SOLO = 'SOLO';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('front.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('front.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const rid = n => Array.from({ length: n }, () => ALPHA[Math.random() * ALPHA.length | 0]).join('');
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = rid(12); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  const ui = { sheet: null, tilt: store.get('tilt', false), sound: store.get('sound', true) };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const now = () => (code === SOLO ? Date.now() : Sync.now());
  const solo = () => code === SOLO;
  const isHost = () => S && (solo() || S.hostId === myId);
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const secs = ms => Math.max(0, Math.ceil(ms / 1000));
  const clone = o => JSON.parse(JSON.stringify(o));
  const tName = t => esc(S && S.teams[t] ? S.teams[t].name : C.TEAMS[t]);
  const EMB = ['☀️', '🌙', '⭐', '☄️'];
  const NT = () => S ? C.ntOf(S) : 2;
  const TS = () => Array.from({ length: NT() }, (_, i) => i);
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const VB = g => g && g.meneur ? 'fait deviner' : 'devine';
  const free = () => !!(S && (S.game ? S.game.libre : C.libre(S)));

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

  /* ---------- Sons (petits bips synthétisés) ---------- */
  let actx = null;
  function beep(f, d, type, when, vol) {
    if (!ui.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime + (when || 0), o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(vol || .18, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d);
      o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + d + .02);
    } catch (e) {}
  }
  const SND = {
    ok: () => { beep(880, .12, 'triangle'); beep(1320, .18, 'triangle', .1); },
    pass: () => beep(220, .25, 'sawtooth', 0, .1),
    foul: () => { beep(180, .2, 'square', 0, .12); beep(140, .3, 'square', .18, .12); },
    tick: () => beep(1000, .06, 'square', 0, .07),
    count: () => beep(660, .12, 'sine'),
    go: () => beep(990, .3, 'sine'),
    end: () => { beep(523, .2, 'triangle'); beep(392, .2, 'triangle', .18); beep(262, .45, 'triangle', .36); }
  };
  function flash(k) { const f = document.getElementById('flash'); f.className = 'flash'; void f.offsetWidth; f.className = 'flash ' + k; }

  /* ---------- Le rôle de ce téléphone pendant une manche ---------- */
  // solo : ce téléphone fait tout ; multi : guess (devine), give (fait deviner), ref (équipe adverse : surveille)
  function role() {
    const g = S && S.game;
    if (solo()) return 'solo';
    if (!g || g.team == null) return 'none';
    // g.guesser : celui qui devine (mot sur le front) ou, en mode meneur, celui qui fait deviner
    if (g.guesser === myId) return g.meneur ? 'give' : 'guess';
    if (g.libre) return g.meneur ? 'guess' : 'give';
    return C.teamOf(S, myId) === g.team ? (g.meneur ? 'guess' : 'give') : 'ref';
  }

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (S) { toast('La partie a été fermée.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast('Partie introuvable : vérifie le code.'); leave(); return;
    }
    if (pendingCreate) {
      if (s.hostId !== myId) { const c = pendingCreate; pendingCreate = null; createRoom(C.nameOf(c, myId)); return; }
      pendingCreate = null;
    }
    const old = S; S = s;
    effects(old, S);
    if (pendingName && !solo() && !C.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => C.join(st, myId, n)).then(ok => { if (!ok) render(); });
      return;
    }
    pendingName = null;
    if (!soft()) render();
  }

  // fn(copie, heure) modifie la copie ; renvoyer false annule sans message.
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

  // un seul téléphone : la « salle » est locale, gardée dans le téléphone
  function localRoom(cur) {
    const api = {
      commit: build => {
        try { const next = build(cur); cur = next; store.set('solo', cur); setTimeout(() => onState(cur), 0); return Promise.resolve({ ok: true }); }
        catch (e) { return Promise.resolve({ ok: false, error: e }); }
      },
      close: () => {}, reconnect: () => {}
    };
    setTimeout(() => onState(cur), 0);
    return api;
  }
  function openSolo(fresh) {
    if (room) room.close();
    code = SOLO; S = null; pendingName = null; pendingCreate = null; connected = true; ui.sheet = null;
    let cur = fresh ? null : store.get('solo', null);
    if (!cur || !cur.code) {
      const old = store.get('solo', null);
      cur = C.newRoom(SOLO, myId, '', Date.now(), true);
      // on garde les équipes de la dernière fois
      if (old && old.players) { cur.players = old.players; cur.teams = old.teams || cur.teams; cur.settings = old.settings || cur.settings; }
      store.set('solo', cur);
    }
    history.replaceState(null, '', location.pathname + location.search);
    room = localRoom(cur);
    render(); keepAwake();
  }

  function createRoom(name) { const c = rid(4); enterRoom(c, null, C.newRoom(c, myId, name, Date.now())); }
  function enterRoom(c, asName, create) {
    if (room) room.close();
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
    if (room) { room.close(); room = null; }
    const wasSolo = solo();
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null;
    if (!wasSolo) store.set('room', null);
    exitFull();
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && code) { keepAwake(); if (room) room.reconnect(); } });

  function effects(a, b) {
    const ga = a && a.game, gb = b && b.game;
    if (!gb) return;
    const r = role();
    if (gb.phase === 'play' && ga && ga.phase === 'play' && gb.last && (!ga.last || ga.last.t !== gb.last.t || ga.last.i !== gb.last.i)) {
      const k = gb.last.r;
      flash(k === 'ok' ? 'ok' : k === 'foul' ? 'foul' : 'pass');
      (SND[k] || SND.pass)();
      vib(k === 'ok' ? [30, 30, 60] : k === 'foul' ? [120, 50, 120] : 40);
    }
    if (ga && ga.phase === 'play' && gb.phase === 'review') { SND.end(); vib([200, 80, 200]); exitFull(); }
    if (gb.phase === 'ready' && (!ga || ga.phase !== 'ready' || ga.team !== gb.team) && r === 'guess') vib([60, 40, 60]);
  }

  /* ---------- Rendu : complet quand l'étape change, sinon mises à jour légères ---------- */
  let stageKey = '';
  function stage() {
    const g = S && S.game;
    if (!code) return 'home';
    if (!S) return 'wait';
    if (!solo() && !C.player(S, myId)) return 'join';
    if (!g) return 'lobby';
    const t = now();
    return [g.n, g.phase, g.cur, g.step, g.team, g.guesser, role(), g.phase === 'play' && t < g.start, g.phase === 'review' ? g.words.map(w => w.r).join() : ''].join('|');
  }
  function soft() {
    if (ui.sheet || stage() !== stageKey) return false;
    const g = S && S.game;
    if (!g) return false;   // salon : rendu complet (sauf si on tape dans un champ)
    upd(); return true;
  }
  function render() {
    // on ne casse pas un champ en cours de saisie dans le salon
    const ae = document.activeElement;
    if (S && !S.game && ae && ae.tagName === 'INPUT' && ae.dataset.keep && document.body.contains(ae) && stageKey === stage()) { lobbyLight(); return; }
    stageKey = stage();
    const g = S && S.game;
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">${solo() ? 'Chargement…' : 'Connexion à la partie ' + esc(code) + '…'}</p></div>`;
    else if (!solo() && !C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else if (!g) $app.innerHTML = topbar() + `<div class="wrap">${lobby()}</div>`;
    else $app.innerHTML = gameView();
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet">${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    upd();
  }
  function lobbyLight() {
    // seulement les listes d'équipes et le bouton, pour ne pas fermer le clavier
    const t = document.getElementById('teams'); if (t) { const ae = document.activeElement, id = ae && ae.id, val = ae && ae.value; t.outerHTML = teamsBlock(); const n = id && document.getElementById(id); if (n) { n.value = val; n.focus({ preventScroll: true }); } }
    const b = document.getElementById('startb'); if (b) b.outerHTML = startBtn();
  }

  function topbar(extra) {
    const left = solo() ? `<button class="code" data-a="menu" style="letter-spacing:0;font-size:17px">📱 Un seul téléphone</button>`
      : `<button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button>`;
    return `<div class="top">${left}<span class="grow"></span>${extra || ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) && h !== SOLO ? h : '';
    const saved = store.get('solo', null);
    const resume = saved && saved.game && saved.game.phase !== 'end';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Sur le <em>Front</em> !</h1><p>Le mot est sur ton front, ton équipe te le fait deviner :<br>en mimant, en fredonnant, en bruitages… Une minute, un max de mots !</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la partie</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la partie</button></div></div>
      <button class="linkish" data-a="noinv">Pas invité·e ? Créer une nouvelle partie</button>` : `
      <div class="panel"><div class="opt-t">📱 Un seul téléphone</div><p class="opt-d">On se le passe : celui qui devine le tient sur son front, écran tourné vers son équipe.</p>
        <button class="btn-main" data-a="solo">Jouer sur ce téléphone</button>
        ${resume ? '<button class="btn-line" data-a="resume" style="margin-top:10px">Reprendre la partie en cours</button>' : ''}</div>
      <div class="or">ou chacun son téléphone</div>
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur partie (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h === SOLO ? '' : h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="panel"><div class="opt-t">Nouvelle partie multi-téléphones</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code. Le devineur ne voit pas les mots, son équipe les voit sur ses téléphones.</p><button class="btn-main" data-a="create">Créer une partie</button></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <p class="mut small" style="text-align:center;margin-top:22px">2 équipes · ${Object.keys(C.THEMES).length} épreuves · ${C.allWords().length} mots · ${C.GAGES.length} contraintes</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la partie</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  /* ---------- Salon : équipes et réglages ---------- */
  function teamsBlock() {
    if (free()) {
      const li = S.players.map(p => `<li class="${p.id === myId ? 'me' : ''}"><span class="grow">${esc(p.name)}${!solo() && p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}</span>
        ${solo() ? `<button data-a="del" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}">×</button>` : (isHost() && p.id !== myId ? `<button data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}">×</button>` : '')}</li>`).join('')
        || `<li class="mut small" style="font-weight:500">${solo() ? 'Prénoms facultatifs : ils servent à savoir qui devine.' : 'Personne pour l’instant'}</li>`;
      const add = solo() ? `<div class="add"><input id="add0" data-keep="1" maxlength="18" placeholder="Prénom" data-enter="add" data-t="0"><button data-a="add" data-t="0" aria-label="Ajouter">+</button></div>` : '';
      return `<div class="teams" id="teams" style="grid-template-columns:1fr"><div class="team" style="--tc:var(--yel)"><div class="tn">🎉 Tout le monde</div><ul>${li}</ul>${add}</div></div>`;
    }
    const col = t => {
      const ms = C.members(S, t), edit = isHost();
      const head = edit ? `<div class="tn"><span class="emb">${EMB[t]}</span><input id="tn${t}" data-keep="1" maxlength="18" value="${tName(t)}" aria-label="Nom de l’équipe" data-a2="tname" data-t="${t}"></div>`
        : `<div class="tn"><span class="emb">${EMB[t]}</span>${tName(t)}</div>`;
      const li = ms.map(p => `<li class="${p.id === myId ? 'me' : ''}"><span class="grow">${esc(p.name)}${!solo() && p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}</span>
        ${!solo() && (edit || p.id === myId) ? `<button data-a="move" data-id="${p.id}" aria-label="Changer ${esc(p.name)} d’équipe" title="Changer d’équipe">⇄</button>` : ''}
        ${solo() ? `<button data-a="move" data-id="${p.id}" aria-label="Changer ${esc(p.name)} d’équipe">⇄</button><button data-a="del" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}">×</button>` : (edit && p.id !== myId ? `<button data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}">×</button>` : '')}</li>`).join('')
        || `<li class="mut small" style="font-weight:500">${solo() ? 'Prénoms facultatifs : ils servent à savoir qui devine.' : 'Personne pour l’instant'}</li>`;
      const add = solo() ? `<div class="add"><input id="add${t}" data-keep="1" maxlength="18" placeholder="Prénom" data-enter="add" data-t="${t}"><button data-a="add" data-t="${t}" aria-label="Ajouter">+</button></div>` : '';
      return `<div class="team t${t}">${head}<ul>${li}</ul>${add}</div>`;
    };
    return `<div class="teams" id="teams">${TS().map(col).join('')}</div>`;
  }
  function startBtn() {
    const ok = C.canStart(S);
    return `<button id="startb" class="btn-main" data-a="start" ${ok && isHost() ? '' : 'disabled'}>${!ok ? (free() ? 'Il faut au moins 2 joueurs' : 'Il faut au moins 2 joueurs par équipe') : isHost() ? (S.parties ? 'Nouvelle partie' : 'Lancer la partie') : 'L’hôte lance la partie'}</button>`;
  }
  function settingsBlock() {
    const st = Object.assign({}, C.DEF, S.settings), h = isHost();
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="set" data-k="${a}" data-v="${v}" ${h ? '' : 'disabled'}>${label}</button>`;
    return `<div class="panel"><div class="kicker">Réglages</div>
      ${st.libre ? '' : `<label style="margin-top:0">Nombre d’équipes</label><div class="chips">${[2, 3, 4].map(n => chip('nt', n, C.ntOf(S), n + ' équipes')).join('')}</div>`}
      <label${st.libre ? ' style="margin-top:0"' : ''}>Qui voit le mot ?</label><div class="chips">${chip('meneur', false, !!st.meneur, '🙈 Tout le monde sauf le devineur (sur le front)')}${chip('meneur', true, !!st.meneur, '🗣️ Un seul, qui fait deviner les autres')}</div>
      <label>Temps ${st.libre ? 'par tour' : 'par équipe et par épreuve'}</label><div class="chips">${C.TIMES.map(n => chip('t', n, st.t, n + ' s')).join('')}</div>
      ${st.libre ? '' : `<label>Épreuves du plateau</label><div class="chips">${C.NS.map(n => chip('n', n, st.n, n + ' au hasard')).join('')}${chip('n', 0, st.n, '✋ À la carte')}</div>
        ${st.n === 0 ? `<p class="mut small" style="margin:8px 0">Touche les épreuves à mettre sur le plateau (${(st.sel || []).length} choisie${(st.sel || []).length > 1 ? 's' : ''}) :</p><div class="chips">${C.KEYS.map(k => `<button class="chip ${(st.sel || []).includes(k) ? 'on' : ''}" data-a="set" data-k="sel" data-v="${k}" ${h ? '' : 'disabled'}>${C.THEMES[k].ico} ${esc(C.THEMES[k].nom)}</button>`).join('')}</div>` : ''}`}
      <label>Contraintes (${st.libre ? 'une à chaque tour' : 'une par équipe et par épreuve'})</label><div class="chips">${chip('gages', true, st.gages, 'Oui')}${chip('gages', false, st.gages, 'Non')}</div></div>`;
  }
  function modeBlock() {
    const st = Object.assign({}, C.DEF, S.settings), h = isHost();
    const b = (v, label, d) => `<button class="chip ${!!st.libre === v ? 'on' : ''}" data-a="set" data-k="libre" data-v="${v}" ${h ? '' : 'disabled'}>${label}</button>`;
    return `<div class="chips" style="margin:12px 0 4px">${b(false, '⚔️ En équipes')}${b(true, '🎉 Sans équipes, pour le fun')}</div>
      <p class="mut small" style="margin:0 0 4px">${st.libre ? 'Chacun devine à son tour, tous les autres font deviner. On choisit l’épreuve à chaque tour (ou au hasard), on arrête quand on veut.' : (C.ntOf(S) > 2 ? C.ntOf(S) + ' équipes' : 'Deux équipes') + ', un plateau d’épreuves, la meilleure équipe gagne.'}</p>`;
  }
  function lobby() {
    const intro = solo()
      ? `<div class="kicker">Un seul téléphone</div><h2 style="margin:0 0 4px">${free() ? 'Qui joue ?' : 'Formez ' + ['', '', 'deux', 'trois', 'quatre'][C.ntOf(S)] + ' équipes'}</h2>${modeBlock()}<p class="mut small" style="margin:0">${free() ? 'Les prénoms sont facultatifs : le téléphone dira à qui le tour de deviner.' : 'Donnez un nom aux équipes et, si vous voulez, les prénoms : le téléphone dira à qui le tour de deviner.'}</p>`
      : `<div class="panel" style="text-align:center"><div class="kicker">Le plateau</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">📺 Écran TV</button></div></div>
        ${modeBlock()}<h2>${free() ? 'Les joueurs' : 'Les équipes'} (${S.players.length})</h2>`;
    return `${intro}${teamsBlock()}
      ${!solo() && isHost() && !free() ? '<button class="btn-line" data-a="mix" style="margin-bottom:6px">Mélanger les équipes</button>' : ''}
      ${!solo() && !isHost() && !free() ? '<p class="mut small" style="margin:0 0 6px">Touche ⇄ à côté de ton prénom pour changer d’équipe.</p>' : ''}
      ${settingsBlock()}
      ${startBtn()}
      <p class="mut small" style="text-align:center">${free() ? 'Sans gagnant obligé : on compte quand même les mots trouvés par chacun.' : 'Chaque épreuve se joue par toutes les équipes, une minute chacune : le plus de mots trouvés l’emporte.'}</p>`;
  }

  /* ---------- Le jeu ---------- */
  function scoreBar() {
    if (S.game.libre) { const g = S.game; return `<div class="score"><div class="sc on" style="--tc:var(--yel)"><span>🎉 Tour ${g.turn + 1}${g.guesser ? ' · ' + nm(g.guesser) + ' ' + VB(g) : ''}</span><b>${g.total}</b></div></div>`; }
    const g = S.game, on = g.phase === 'pick' ? g.chooser : g.team;
    return `<div class="score ${g.nt > 2 ? 'many' : ''}">${TS().map(t => `<div class="sc t${t} ${on === t ? 'on' : ''}"><span>${EMB[t]} <span class="nm">${tName(t)}</span></span><b>${g.pts[t]}</b></div>`).join('')}</div>`;
  }
  function tile(k, can) {
    const g = S.game, th = C.THEMES[k], r = g.res[k];
    const done = C.done(r);
    const b = done ? r.indexOf(Math.max(...r)) : -1, w = done && r.filter(x => x === r[b]).length === 1 ? ' w' + b : '';
    const inner = `<span class="e">${th.ico}</span><span class="n">${esc(th.nom)}</span>${done ? `<span class="res">${r.map((x, i) => `<i style="color:var(--t${i})">${x}</i>`).join('–')}</span>` : `<span class="r">${esc(th.regle)}</span>`}`;
    if (done || !can) return `<div class="tile ${done ? 'done' : ''}${w}${g.cur === k && !done ? ' cur' : ''}">${inner}</div>`;
    return `<button class="tile" data-a="pick" data-k="${k}">${inner}</button>`;
  }
  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return topbar() + `<div class="wrap">${endView()}</div>`;
    if (g.phase === 'play' && solo()) return frontView();
    let body = '';
    if (g.phase === 'pick' && g.libre) {
      const gname = g.guesser ? nm(g.guesser) : null;
      body = `<div class="kicker">Tour ${g.turn + 1} · ${gname ? (g.guesser === myId ? (g.meneur ? 'c’est toi qui fais deviner' : 'c’est toi qui devines') : gname + ' ' + VB(g)) : 'au suivant'}</div>
        <h2 style="margin:0 0 4px">Choisissez l’épreuve</h2><p class="mut small" style="margin:0">N’importe qui peut choisir. La règle de l’épreuve s’affiche ensuite.</p>
        <div class="board" style="--tc:var(--yel)">${C.KEYS.map(k => `<button class="tile${k === g.prev ? ' cur' : ''}" data-a="pick" data-k="${k}"><span class="e">${C.THEMES[k].ico}</span><span class="n">${esc(C.THEMES[k].nom)}</span><span class="r">${esc(C.THEMES[k].regle)}</span></button>`).join('')}</div>
        <button class="btn-soft" data-a="rnd">🎲 Au hasard</button>${g.prev ? '<p class="mut small" style="text-align:center">Encadrée : l’épreuve du tour précédent.</p>' : ''}`;
    } else if (g.phase === 'pick') {
      const can = solo() || C.teamOf(S, myId) === g.chooser;
      body = `<div class="kicker t${g.chooser}" style="color:var(--tc)">${EMB[g.chooser]} ${tName(g.chooser)} ${solo() || !can ? 'choisissent' : '(ton équipe) choisissez'} l’épreuve</div>
        <p class="mut small" style="margin:0">${Object.keys(g.res).length ? 'L’équipe qui a le moins de points choisit, et joue en premier.' : 'Tirée au sort pour commencer. L’équipe qui choisit joue en premier.'}</p>
        <div class="board">${g.board.map(k => tile(k, can)).join('')}</div>
        ${can ? '<button class="btn-soft" data-a="rnd">🎲 Au hasard</button>' : `<p class="mut" style="text-align:center">On attend le choix de ${tName(g.chooser)}…</p>`}`;
    } else if (g.phase === 'ready') body = readyView();
    else if (g.phase === 'play') body = playView();
    else if (g.phase === 'review') body = reviewView();
    return topbar() + scoreBar() + `<div class="wrap">${body}</div>`;
  }
  function themeCard(withGage) {
    const g = S.game, th = C.THEMES[g.cur];
    return `<div class="card ${g.libre ? '' : 't' + g.team}"><div class="e">${th.ico}</div><div class="n">${esc(th.nom)}</div><span class="rule">${esc(th.regle)}</span><p>${esc(th.d)}</p>
      ${withGage && g.gage ? `<div class="gage"><b>${g.libre ? 'Contrainte' : 'Contrainte pour ' + tName(g.team)}</b><span>${esc(g.gage)}</span></div>` : ''}</div>`;
  }
  function readyView() {
    const g = S.game, r = role(), gname = g.guesser ? nm(g.guesser) : null;
    const step = g.libre ? `<div class="kicker">Tour ${g.turn + 1}</div>` : `<div class="kicker">Épreuve ${Object.keys(g.res).length}/${g.board.length} · ${g.step === 0 ? 'première équipe' : 'deuxième équipe'}</div>`;
    if (g.libre) return freeReady(step, r, gname);
    if (r === 'solo') {
      return `${step}<div class="t${g.team}"><div class="who">${EMB[g.team]} ${tName(g.team)}</div>
        <p style="margin:4px 0 12px;font-weight:600">${g.meneur ? (gname ? `<b style="font-size:20px">${gname}</b>, prends le téléphone : c’est toi qui fais deviner ton équipe !` : 'Un joueur de l’équipe prend le téléphone : c’est lui qui fait deviner les autres.') : (gname ? `<b style="font-size:20px">${gname}</b>, prends le téléphone : c’est toi qui devines !` : 'Un joueur de l’équipe prend le téléphone : c’est lui qui devine.')}</p></div>
        ${themeCard(true)}
        ${g.meneur ? leadHow() : `<p class="mut small" style="margin:12px 0 4px">Tiens le téléphone sur ton front, l’écran tourné vers ton équipe.</p>
        <div class="howto"><div class="l">${ui.tilt ? 'Écran vers le plafond' : '<span class="tch">Tape côté main gauche</span><span class="kbd"><kbd>←</kbd></span>'}<br>= je passe</div><div class="r">${ui.tilt ? 'Écran vers le sol' : '<span class="tch">Tape côté main droite</span><span class="kbd"><kbd>→</kbd></span>'}<br>= trouvé !</div></div>
        ${ui.tilt ? '' : '<p class="mut small tch" style="margin:0 0 10px">Les coéquipiers peuvent aussi toucher l’écran : à gauche (vu de face) « trouvé », à droite « passer ».</p>'}
        <button class="tgl ${ui.tilt ? 'on' : ''}" data-a="tilt"><i></i><span>Valider en inclinant le téléphone<br><span class="mut small">vers le sol = trouvé, vers le plafond = passer</span></span></button>`}
        <div class="stack" style="margin-top:12px"><button class="btn-main" data-a="go">C’est parti !</button>
        ${C.members(S, g.team).length > 1 ? `<button class="btn-line" data-a="nextg">Quelqu’un d’autre ${g.meneur ? 'fait deviner' : 'devine'}</button>` : ''}</div>`;
    }
    const mine = C.teamOf(S, myId) === g.team;
    let me = '';
    if (g.meneur) {
      if (r === 'give') me = `<div class="who">C’est toi qui fais deviner !</div><p style="margin:4px 0 12px">Les mots vont s’afficher sur ton téléphone (cache l’écran !) : fais-les deviner à ton équipe et touche « Trouvé ! » quand c’est bon.</p>`;
      else if (r === 'guess') me = `<div class="who">${gname || '?'} fait deviner</div><p style="margin:4px 0 12px">Tu ne verras pas les mots : regarde ${gname || 'ton coéquipier'} et trouve un maximum de mots avec ton équipe !</p>`;
      else me = `<div class="who">${tName(g.team)} joue</div><p style="margin:4px 0 12px">${gname || '?'} fait deviner son équipe. Tu vois les mots : surveille et touche « Faute ! » si la règle ou la contrainte n’est pas respectée (le mot est annulé).</p>`;
    } else if (r === 'guess') me = `<div class="who">C’est toi qui devines !</div><p style="margin:4px 0 12px">Tu ne verras pas les mots : ton équipe les voit sur ses téléphones et te les fait deviner. Garde ton écran pour le chrono.</p>`;
    else if (r === 'give') me = `<div class="who">${gname || '?'} devine</div><p style="margin:4px 0 12px">Les mots vont s’afficher sur ton téléphone : fais-les deviner à ${gname || 'ton coéquipier'} et touche « Trouvé ! » quand c’est bon.</p>`;
    else me = `<div class="who">${tName(g.team)} joue</div><p style="margin:4px 0 12px">${gname || '?'} devine. Tu vois les mots : surveille et touche « Faute ! » si la règle ou la contrainte n’est pas respectée (le mot est annulé).</p>`;
    return `${step}<div class="t${g.team}">${me}</div>${themeCard(true)}
      <div class="stack" style="margin-top:14px">${mine ? `<button class="btn-main" data-a="go">${r === 'guess' && !g.meneur ? 'Je suis prêt·e, c’est parti !' : 'C’est parti !'}</button>` : `<p class="mut" style="text-align:center">On attend que ${tName(g.team)} lance le chrono…</p>`}
      ${mine && C.members(S, g.team).length > 2 ? `<button class="btn-line" data-a="nextg">Quelqu’un d’autre ${g.meneur ? 'fait deviner' : 'devine'}</button>` : ''}</div>`;
  }
  // un seul téléphone, mode meneur : on tient le téléphone face à soi
  function leadHow() {
    return `<p class="mut small" style="margin:12px 0 4px">Tiens le téléphone face à toi, sans montrer l’écran aux autres.</p>
        <div class="howto"><div class="l"><span class="tch">Touche à gauche</span><span class="kbd"><kbd>←</kbd></span><br>= je passe</div><div class="r"><span class="tch">Touche à droite</span><span class="kbd"><kbd>→</kbd></span><br>= trouvé !</div></div>`;
  }
  function freeReady(step, r, gname) {
    const g = S.game;
    let me;
    if (g.meneur) {
      if (r === 'solo') me = `<p style="margin:4px 0 12px;font-weight:600;font-size:18px">${gname ? `<b style="font-size:24px;color:var(--yel)">${gname}</b>, prends le téléphone : c’est toi qui fais deviner les autres !` : 'Quelqu’un prend le téléphone : c’est lui qui fait deviner, tous les autres devinent.'}</p>`;
      else if (r === 'give') me = `<div class="who" style="color:var(--yel)">C’est toi qui fais deviner !</div><p style="margin:4px 0 12px">Le mot s’affiche sur ton téléphone (cache l’écran !) : fais-le deviner à tous les autres et touche « Trouvé ! » quand quelqu’un a trouvé.</p>`;
      else me = `<div class="who" style="color:var(--yel)">${gname || '?'} fait deviner</div><p style="margin:4px 0 12px">Regarde ${gname || 'le meneur'} et trouve les mots le plus vite possible !</p>`;
    } else if (r === 'solo') me = `<p style="margin:4px 0 12px;font-weight:600;font-size:18px">${gname ? `<b style="font-size:24px;color:var(--yel)">${gname}</b>, prends le téléphone : c’est toi qui devines !` : 'Quelqu’un prend le téléphone : c’est lui qui devine, tous les autres font deviner.'}</p>`;
    else if (r === 'guess') me = `<div class="who" style="color:var(--yel)">C’est toi qui devines !</div><p style="margin:4px 0 12px">Tous les autres voient le mot sur leur téléphone et te le font deviner.</p>`;
    else me = `<div class="who" style="color:var(--yel)">${gname || '?'} devine</div><p style="margin:4px 0 12px">Le mot va s’afficher sur ton téléphone : fais-le deviner et touche « Trouvé ! » quand c’est bon.</p>`;
    const howto = r === 'solo' && g.meneur ? leadHow() : r === 'solo' ? `<p class="mut small" style="margin:12px 0 4px">Tiens le téléphone sur ton front, l’écran tourné vers les autres.</p>
        <div class="howto"><div class="l">${ui.tilt ? 'Écran vers le plafond' : '<span class="tch">Tape côté main gauche</span><span class="kbd"><kbd>←</kbd></span>'}<br>= je passe</div><div class="r">${ui.tilt ? 'Écran vers le sol' : '<span class="tch">Tape côté main droite</span><span class="kbd"><kbd>→</kbd></span>'}<br>= trouvé !</div></div>
        <button class="tgl ${ui.tilt ? 'on' : ''}" data-a="tilt"><i></i><span>Valider en inclinant le téléphone<br><span class="mut small">vers le sol = trouvé, vers le plafond = passer</span></span></button>` : '';
    return `${step}${me}<div style="--tc:var(--yel)">${themeCard(true)}</div>${howto}
      <div class="stack" style="margin-top:12px"><button class="btn-main" data-a="go">${r === 'guess' && !g.meneur ? 'Je suis prêt·e, c’est parti !' : 'C’est parti !'}</button>
      <div class="row"><button class="btn-soft" data-a="reroll">↩︎ Changer d’épreuve</button>${S.players.length > 1 ? '<button class="btn-soft" data-a="nextg">Quelqu’un d’autre</button>' : ''}</div></div>`;
  }
  // multi : le mot (ou le chrono pour le devineur) et les boutons
  function playView() {
    const g = S.game, r = role(), t = now();
    const hd = `<div class="hd t${g.team}"><div class="clock" id="clk"></div><div class="grow">${g.libre ? (g.guesser === myId ? (g.meneur ? 'Tu fais deviner' : 'Tu devines') : nm(g.guesser) + ' ' + VB(g)) : EMB[g.team] + ' ' + tName(g.team)}<br><span class="mut small">${esc(C.THEMES[g.cur].nom)} · ${esc(C.THEMES[g.cur].regle)}</span></div><div class="count" id="cnt"></div></div>`;
    if (t < g.start) return `<div class="play t${g.team}">${hd}<div class="big pop" id="cd"></div><p class="mut" style="text-align:center">${r === 'guess' ? 'Prépare-toi à deviner !' : 'Attention…'}</p></div>`;
    if (r === 'guess' && g.meneur) return `<div class="play t${g.team}">${hd}<div class="word"><div><b>Devine !</b><small>${g.guesser ? nm(g.guesser) : 'Le meneur'} te fait deviner.</small></div></div></div>`;
    if (r === 'guess') return `<div class="play t${g.team}">${hd}<div class="word"><div><b>Devine !</b><small>Tes coéquipiers voient le mot.</small></div></div>
      <button class="b-no" data-a="mark" data-r="pass" style="min-height:64px;font:800 20px/1 'Baloo 2',sans-serif;border-radius:18px">Je passe <span class="kbd"><kbd>←</kbd></span></button></div>`;
    const word = `<div class="word" id="wd"></div>`;
    if (r === 'give') return `<div class="play t${g.team}">${hd}${word}<div class="acts"><button class="b-no" data-a="mark" data-r="pass">Passer <span class="kbd"><kbd>←</kbd></span></button><button class="b-ok" data-a="mark" data-r="ok">Trouvé ! <span class="kbd"><kbd>→</kbd></span></button></div></div>`;
    return `<div class="play t${g.team}">${hd}${word}<button class="b-foul" data-a="mark" data-r="foul">Faute ! <span class="kbd"><kbd>F</kbd></span></button>
      <p class="mut small" style="text-align:center;margin:0">Règle : ${esc(C.THEMES[g.cur].d)}${g.gage ? '<br>Contrainte : ' + esc(g.gage) : ''}</p></div>`;
  }
  // un seul téléphone : le mot en énorme, zones à toucher
  function frontView() {
    const g = S.game, t = now();
    if (t < g.start) return `<div class="front t${g.team}"><div class="fw"><div><div class="cd pop" id="cd"></div><small>${g.meneur ? 'Cache l’écran aux autres !' : 'Le téléphone sur le front !'}</small></div></div></div>`;
    return `<div class="front t${g.team}"><div class="fh"><span>${EMB[g.team]} <span id="cnt"></span></span><div class="clock" id="clk"></div></div>
      <button class="stopb" data-a="stopask">■ Stop</button>
      <div class="fw"><div id="wd"></div></div>
      ${g.meneur ? '<div class="lbl"><span class="l">✗ passer</span><span class="r">trouvé ✓</span></div><div class="zones"><button data-a="mark" data-r="pass" aria-label="Passer"></button><button data-a="mark" data-r="ok" aria-label="Trouvé"></button></div>'
        : (ui.tilt ? '<div class="lbl"><span class="r">sol = trouvé</span><span class="l">plafond = passer</span></div>' : '<div class="lbl"><span class="r">✓ trouvé</span><span class="l">passer ✗</span></div>')
          + '<div class="zones"><button data-a="mark" data-r="ok" aria-label="Trouvé"></button><button data-a="mark" data-r="pass" aria-label="Passer"></button></div>'}</div>`;
  }
  function reviewView() {
    const g = S.game, n = C.found(g), can = solo() || !!C.player(S, myId);
    const why = { pass: 'passé', foul: 'faute' };
    const nextP = g.libre && S.players.length ? S.players[(g.turn + 1) % S.players.length] : null;
    return `<div class="kicker t${g.team}" style="color:var(--tc)">${g.libre ? (g.guesser ? nm(g.guesser) : 'Tour ' + (g.turn + 1)) : EMB[g.team] + ' ' + tName(g.team)} · ${esc(C.THEMES[g.cur].nom)}</div>
      <h2 style="margin:0">Temps écoulé ! <span style="color:var(--ok)">${plural(n, 'mot')}</span></h2>
      <p class="mut small" style="margin:4px 0 10px">${can ? 'Touchez un mot pour corriger (trouvé ↔ raté), puis validez.' : ''}</p>
      <ul class="rec">${g.words.map((w, i) => `<li class="${w.r}"><button data-a="tog" data-i="${i}"><span class="m">${w.r === 'ok' ? '✓' : '✗'}</span><span>${esc(w.w)}</span>${why[w.r] && w.r === 'foul' ? '<em>faute</em>' : ''}</button></li>`).join('') || '<li class="mut" style="padding:12px 0">Aucun mot cette fois…</li>'}</ul>
      <div style="margin-top:16px"><button class="btn-main" data-a="validate">Valider ${plural(n, 'point')} <span class="kbd"><kbd>Entrée</kbd></span></button></div>
      <p class="mut small" style="text-align:center">${g.libre ? `Ensuite : ${nextP ? 'au tour de ' + esc(nextP.name) : 'le tour suivant'}, et on choisit l’épreuve.${isHost() ? ' <button class="linkish" data-a="finishask" style="width:auto;min-height:0;display:inline">Terminer la partie</button>' : ''}` : g.step < g.nt - 1 ? `Ensuite : ${tName(g.order[g.step + 1])} sur la même épreuve.` : 'Ensuite : le plateau, pour choisir l’épreuve suivante.'}</p>`;
  }
  function freeEnd() {
    const g = S.game, ps = C.ranking(S).filter(p => p.score || S.players.length);
    return `<div class="kicker">Partie terminée</div><div class="win" style="color:var(--yel)">${plural(g.total, 'mot')} trouvé${g.total > 1 ? 's' : ''} !</div>
      <p class="mut" style="margin:0">en ${plural(g.turn, 'tour')}</p>
      ${ps.length ? `<div class="panel"><ul class="list">${ps.map((p, i) => `<li><span class="mut" style="width:22px">${i === 0 && p.score ? '🏆' : i + 1}</span><span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}</span><b class="disp" style="font-size:20px;color:var(--yel)">${p.score}</b></li>`).join('')}</ul><p class="mut small" style="margin:8px 0 0">Mots trouvés par chacun quand il ${g.meneur ? 'faisait deviner' : 'devinait'}.</p></div>` : ''}
      ${isHost() ? '<div class="stack"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Changer les joueurs ou les réglages</button></div>' : '<p class="mut" style="text-align:center">L’hôte peut relancer une partie.</p>'}`;
  }
  function endView() {
    if (S.game.libre) return freeEnd();
    const g = S.game, w = C.winner(g), ws = C.wins(g);
    const cells = r => { const m = Math.max(...r.map(x => x || 0)); return TS().map(i => `<td class="v t${i} ${r[i] != null && r[i] === m && r.filter(x => x === m).length === 1 ? 'w' : ''}">${r[i] == null ? '–' : r[i]}</td>`).join(''); };
    const rows = g.board.map(k => `<tr><td>${C.THEMES[k].ico} ${esc(C.THEMES[k].nom)}</td>${cells(g.res[k] || TS().map(() => null))}</tr>`).join('');
    const rk = C.teamRanking(g);
    const mine = solo() ? -2 : C.teamOf(S, myId);
    return `<div class="kicker">Partie terminée</div>
      ${w < 0 ? '<div class="win" style="color:var(--yel)">Égalité parfaite !</div>' : `<div class="t${w}"><div class="win fade">${EMB[w]} ${tName(w)} ${mine === w ? '(ton équipe) ' : ''}gagne${S.teams[w].name.match(/^les\s/i) ? 'nt' : ''} !</div></div>`}
      <p class="mut" style="margin:0">${g.nt > 2 ? rk.map((t, i) => `${i + 1}. ${EMB[t]} ${tName(t)} : ${plural(g.pts[t], 'mot')}`).join(' · ') : `${g.pts[0]} mots contre ${g.pts[1]}`} · épreuves gagnées : ${ws.join(' – ')}</p>
      <div class="panel"><table class="res-t"><tr><td></td>${TS().map(i => `<td class="v t${i}" style="font-size:20px">${EMB[i]}</td>`).join('')}</tr>${rows}
      <tr><td><b>Total</b></td>${cells(g.pts)}</tr></table></div>
      ${isHost() ? '<div class="stack"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Changer les équipes ou les réglages</button></div>' : '<p class="mut" style="text-align:center">L’hôte peut relancer une partie.</p>'}`;
  }

  // mises à jour légères : chrono, compte à rebours, mot
  let lastSec = -1, wdSig = '';
  function upd() {
    const g = S && S.game; if (!g || g.phase !== 'play') { wdSig = ''; return; }
    const t = now(), el = id => document.getElementById(id);
    if (t < g.start) { const c = el('cd'); if (c) { const n = secs(g.start - t); if (c.textContent !== String(n)) { c.textContent = n; SND.count(); } } return; }
    const left = g.end - t, s = secs(left);
    const k = el('clk'); if (k) { k.textContent = s; k.classList.toggle('low', left < 10000); }
    if (s !== lastSec) { if (s <= 5 && s > 0 && lastSec > s) SND.tick(); lastSec = s; }
    const c = el('cnt'); if (c) c.textContent = '✓ ' + C.found(g);
    const w = el('wd');
    if (w) {
      const i = C.current(g), word = i >= 0 ? g.words[i].w : '';
      const h = solo() ? `<b class="pop">${esc(word)}</b><small>${esc(C.THEMES[g.cur].regle)}${g.gage ? ' · ' + esc(g.gage) : ''}</small>` : `<div><b class="pop">${esc(word)}</b><small>${esc(C.THEMES[g.cur].nom)}</small></div>`;
      if (h !== wdSig) { wdSig = h; w.innerHTML = h; }
    }
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Deux équipes (ou trois, ou quatre : réglage « Nombre d’équipes ») s’affrontent sur un plateau d’épreuves. À chaque épreuve, chaque équipe a ${C.DEF.t} secondes (réglable) : un joueur devine, ses coéquipiers lui font deviner un maximum de mots.</p>
      <p><b>Le plateau.</b> L’équipe qui a le moins de points choisit l’épreuve suivante et joue en premier ; les autres équipes jouent ensuite la même épreuve. Chaque épreuve a sa façon de faire deviner : décrire, mimer, fredonner, bruitages, un seul mot par indice, trois mots maximum, dessiner dans les airs, imiter.</p>
      <p><b>La contrainte.</b> Chaque équipe tire en plus une contrainte pour l’épreuve (debout sur un pied, en chuchotant, comme un commentateur sportif…).</p>
      <p><b>Un seul téléphone.</b> Celui qui devine tient le téléphone sur son front, écran vers son équipe : il tape l’écran côté main droite quand il a trouvé, côté main gauche pour passer (ou il incline le téléphone vers le sol / le plafond si l’option est activée).</p>
      <p><b>Chacun son téléphone.</b> Le devineur ne voit pas les mots. Ses coéquipiers les voient et touchent « Trouvé ! » ou « Passer ». Les équipes adverses voient aussi les mots et peut crier « Faute ! » si la règle n’est pas respectée : le mot est annulé.</p>
      <p><b>Sans équipes, pour le fun.</b> À choisir avant de lancer : chacun devine à son tour, tous les autres font deviner, l’épreuve se choisit à chaque tour (ou « Au hasard »), avec une contrainte tirée au sort. On s’arrête quand on veut avec « Terminer la partie » : on voit combien de mots chacun a trouvés.</p>
      <p><b>Qui voit le mot ?</b> Réglage du salon. Par défaut, le mot est « sur le front » : un joueur devine, ceux qui voient le mot le font deviner. Avec « Un seul, qui fait deviner les autres », c’est l’inverse : un seul joueur voit le mot (sur son téléphone, écran caché) et le fait deviner à son équipe (ou à tout le monde, sans équipes) ; il touche « Trouvé ! » ou « Passer ».</p>
      <p><b>Écran TV.</b> En mode « chacun son téléphone », le bouton « 📺 Écran TV » (salon ou menu ⋯) ouvre un écran pour la télé : plateau, scores, épreuve, contrainte, chrono et mots trouvés. Il n’affiche jamais le mot à deviner.</p>
      <p><b>Les points.</b> Un mot trouvé = un point. À la fin du chrono, on peut corriger la liste avant de valider. L’équipe qui a le plus de points à la fin du plateau gagne.</p>
      <p class="kbd">Au clavier : <kbd>→</kbd> ou <kbd>Espace</kbd> trouvé, <kbd>←</kbd> passer, <kbd>F</kbd> faute, <kbd>Entrée</kbd> pour lancer ou valider.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'menu') return `<h2>${solo() ? 'Un seul téléphone' : 'Partie ' + esc(code)}</h2><div class="stack">
      ${!solo() ? '<button class="btn-soft" data-a="share">Partager le lien de la partie</button><button class="btn-soft" data-a="tv">📺 Ouvrir l’écran TV</button>' : ''}
      ${!solo() && S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      <button class="btn-soft" data-a="sound">${ui.sound ? '🔇 Couper le son' : '🔊 Remettre le son'}</button>
      ${g && g.phase === 'play' ? '<button class="btn-soft" data-a="stopask">Arrêter le chrono</button>' : ''}
      ${g && g.libre && g.phase !== 'end' && g.phase !== 'play' && isHost() ? '<button class="btn-soft" data-a="finishask">Terminer la partie (voir les scores)</button>' : ''}
      ${g && g.phase !== 'end' && isHost() ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour aux équipes)</button>' : ''}
      ${!solo() && S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Sur le Front !', text: 'Rejoins la partie ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Plein écran (un seul téléphone) et inclinaison ---------- */
  function goFull() {
    try {
      const d = document.documentElement;
      const p = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen ? d.webkitRequestFullscreen() : null;
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }
  function exitFull() { try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) {} }
  let armed = true, tiltOn = false;
  async function askTilt() {
    try { if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { toast('Inclinaison refusée : touche l’écran à la place.'); return false; } } } catch (e) { return false; }
    if (!tiltOn) { tiltOn = true; addEventListener('deviceorientation', onTilt); }
    return true;
  }
  // z : composante « écran vers le haut » de la gravité ; > 0 vers le plafond, < 0 vers le sol, ~0 tenu droit
  function onTilt(e) {
    if (!ui.tilt || !solo() || e.beta == null) return;
    const g = S && S.game; if (g && g.meneur) return; if (!g || g.phase !== 'play' || now() < g.start) { armed = true; return; }
    const r = Math.PI / 180, z = Math.cos(e.beta * r) * Math.cos(e.gamma * r);
    if (Math.abs(z) < .35) { armed = true; return; }
    if (!armed) return;
    if (z < -.6) { armed = false; doMark('ok'); }
    else if (z > .6) { armed = false; doMark('pass'); }
  }

  /* ---------- Actions ---------- */
  function doMark(r) {
    const g = S && S.game; if (!g || g.phase !== 'play' || now() < g.start) return;
    const ro = role();
    if (r === 'foul' && ro !== 'ref') return;
    if (r === 'ok' && !(ro === 'solo' || ro === 'give')) return;
    if (r === 'pass' && ro === 'ref') return;
    const i = C.current(g); if (i < 0) return;
    commit((s, n) => C.mark(s, i, r, n));
  }
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (ui.sheet) { if (e.key === 'Escape') { ui.sheet = null; render(); } return; }
    const g = S && S.game; if (!g) return;
    const k = e.key;
    if (g.phase === 'play') {
      if (k === 'ArrowRight' || k === ' ' || k === 'Enter') { e.preventDefault(); doMark(role() === 'ref' ? 'foul' : 'ok'); }
      else if (k === 'ArrowLeft' || k === 'Backspace') { e.preventDefault(); doMark('pass'); }
      else if (k === 'f' || k === 'F') doMark('foul');
    } else if (k === 'Enter') {
      if (g.phase === 'ready' && (solo() || g.libre || C.teamOf(S, myId) === g.team)) act('go');
      else if (g.phase === 'review') act('validate');
    }
  });
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
  });
  $app.addEventListener('change', e => {
    const el = e.target; if (el.dataset.a2 === 'tname') { const t = +el.dataset.t, v = el.value; commit(s => C.teamName(s, t, v)); }
  });
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    if (el.classList.contains('sheet-bg') && e.target !== el) return;
    act(el.dataset.a, el);
  });

  function act(a, el) {
    const val = id => (document.getElementById(id) || {}).value || '';
    switch (a) {
      case 'solo': openSolo(true); break;
      case 'resume': openSolo(false); break;
      case 'noinv': history.replaceState(null, '', location.pathname + location.search); render(); break;
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => C.join(s, myId, n)); break; }
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'sound': ui.sound = !ui.sound; store.set('sound', ui.sound); ui.sheet = null; render(); break;
      case 'quit': confirmThen('Quitter la partie ?', 'Tu seras retiré·e de ton équipe.', () => commit((s, n) => C.removePlayer(s, myId, n)).then(ok => { if (ok) { store.set('room', null); leave(); } }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)).then(render); break; }
      case 'kick': { const id = el.dataset.id; confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Il ou elle pourra revenir avec le code.', () => commit((s, n) => C.removePlayer(s, id, n)), 'Retirer'); break; }
      // salon
      case 'add': { const t = +el.dataset.t, inp = document.getElementById('add' + t), n = (inp && inp.value || '').trim(); if (!n) return; inp.value = ''; commit(s => C.join(s, 's' + rid(8), n, t)).then(() => { setTimeout(() => { const i2 = document.getElementById('add' + t); if (i2) i2.focus(); }, 30); }); break; }
      case 'del': { const id = el.dataset.id; commit((s, n) => C.removePlayer(s, id, n)); break; }
      case 'move': { const id = el.dataset.id; commit(s => C.nextTeam(s, id)); break; }
      case 'mix': commit(s => C.shuffleTeams(s)); break;
      case 'set': { const k = el.dataset.k, v = el.dataset.v; commit(s => C.setSettings(s, { [k]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour aux équipes : les scores de cette partie sont perdus.', () => commit(s => C.toLobby(s)), 'Arrêter'); break;
      // jeu
      case 'pick': { const k = el.dataset.k; vib(20); commit(s => C.choose(s, solo() ? -1 : C.teamOf(s, myId), k)); break; }
      case 'rnd': commit(s => C.chooseRandom(s, solo() ? -1 : C.teamOf(s, myId))); break;
      case 'tilt': ui.tilt = !ui.tilt; store.set('tilt', ui.tilt); if (ui.tilt) askTilt(); render(); break;
      case 'nextg': commit(s => C.nextGuesser(s)); break;
      case 'reroll': commit(s => C.reroll(s)); break;
      case 'finishask': confirmThen('Terminer la partie ?', 'On affiche les mots trouvés par chacun.', () => commit(s => C.finish(s)), 'Terminer'); break;
      case 'go': {
        if (solo()) { goFull(); if (ui.tilt && !S.game.meneur) askTilt(); }
        beep(0, .01); // débloque le son sur iPhone
        lastSec = -1;
        const k0 = S.game.cur + S.game.step;
        commit((s, n) => { if (!s.game || s.game.cur + s.game.step !== k0) return false; return C.go(s, n); });
        break;
      }
      case 'mark': doMark(el.dataset.r); break;
      case 'stopask': confirmThen('Arrêter le chrono ?', 'On passe directement au récapitulatif des mots.', () => commit((s, n) => C.stop(s, n)), 'Arrêter'); break;
      case 'tog': { const i = +el.dataset.i; commit(s => C.toggle(s, i)); break; }
      case 'validate': { const k0 = S.game.cur + S.game.step; commit(s => { if (!s.game || s.game.phase !== 'review' || s.game.cur + s.game.step !== k0) return false; return C.validate(s); }); break; }
    }
  }

  /* ---------- Chrono : mise à jour légère + fin de manche ---------- */
  let tickKey = '', tickAt = 0;
  setInterval(() => {
    if (!S || !S.game) return;
    const g = S.game, t = now();
    if (stage() !== stageKey && !ui.sheet) render(); else upd();
    // l'hôte termine la manche à l'heure ; les autres prennent le relais s'il ne répond plus
    if (C.due(S, isHost() ? t : t - 1500)) {
      const tk = [g.n, g.cur, g.step].join('|');
      if (tk !== tickKey || t - tickAt > 2500) { tickKey = tk; tickAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    }
  }, 200);
  // le « top départ » sonne à la fin du compte à rebours
  let goSaid = '';
  setInterval(() => { const g = S && S.game; if (g && g.phase === 'play') { const k = g.n + g.cur + g.step; if (now() >= g.start && goSaid !== k) { goSaid = k; SND.go(); vib(80); } } }, 100);

  // démarrage : lien #CODE ou dernière partie
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6 && h !== SOLO) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__front = { get state() { return S; }, myId, ui, role };
}
