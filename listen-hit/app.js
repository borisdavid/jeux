/* Listen Hit — interface téléphone : préparation et pilotage (animateur), réponses (équipes).
   État synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const H = window.Hit, N = window.Sons, fmt = Atelier.fmt;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PFX = 'listenhit.' + (qs.get('id') ? qs.get('id') + '.' : ''); // ?id= sépare aussi la mémoire (tests à plusieurs onglets)
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PFX + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch (e) {} }
  };
  const rnd = n => Array.from({ length: n }, () => ALPHA[Math.random() * ALPHA.length | 0]).join('');
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = rnd(12); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null, orga = qs.get('orga');
  let ui = { sheet: null, tab: 'm', edit: null, rp: '', hide: false, busy: false };
  const $app = document.getElementById('app'), dock = document.getElementById('dock');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const now = () => Sync.now(), clone = o => JSON.parse(JSON.stringify(o));
  const host = () => !!S && H.isHost(S, myId);
  const me = () => S && H.player(S, myId);
  const mine = () => { const p = me(); return p && p.team && H.team(S, p.team); };
  const s_ = n => n > 1 ? 's' : '';
  const num = H.num, pts = n => num(n) + ' pt' + (n >= 2 ? 's' : '');
  const tn = t => `<span class="t"><i style="background:${t.c}"></i>${esc(t.name)}</span>`;
  const lvl = r => r && r.lvl ? `<span class="tag l${r.lvl}">${H.LEVELS[r.lvl]}</span>` : '';
  const player = N.Player({ box: document.getElementById('ytin'), controls: true });

  const notes = TeamNotes.Notes(document.getElementById('notes'), document.getElementById('nt'), document.getElementById('ntst'));

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }
  window.lhToast = toast;
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (S) { forget(code); toast('Ce Listen Hit a été supprimé.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast('Partie introuvable : vérifie le code.'); leave(); return;
    }
    if (pendingCreate) {
      if (s.key !== pendingCreate.key) { const c = pendingCreate; pendingCreate = null; createRoom(c.players[0].name); return; }
      pendingCreate = null;
    }
    const old = S; S = s;
    effects(old, S);
    if (orga) { const k = orga; orga = null; if (!host()) { commit(st => H.addHost(st, myId, k, store.get('name', ''))).then(ok => { if (ok) toast('Tu es animateur de ce Listen Hit.'); }); return; } }
    if (pendingName && !me()) { const n = pendingName; pendingName = null; commit(st => H.join(st, myId, n)).then(ok => { if (!ok) render(); }); return; }
    pendingName = null;
    if (me()) remember();
    render();
    if (incoming && host()) { const o = incoming; incoming = null; load(o, true); }
  }
  function commit(fn) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = clone(cur);
      if (fn(next, now()) === false) throw { silent: true };
      next.v = cur.v + 1; next.ts = Date.now(); return next;
    }).then(r => {
      if (!r.ok) { if (r.error && !r.error.silent) toast(r.error.user ? r.error.message : 'Pas enregistré : vérifie ta connexion et réessaie.'); return false; }
      render(); return true;
    });
  }
  const list = () => store.get('list', []);
  function remember() {
    const o = { c: code, nom: S.nom, h: host() ? 1 : 0, n: S.rounds.length }, l = list();
    if (l[0] && JSON.stringify(l[0]) === JSON.stringify(o)) return;
    store.set('list', [o].concat(l.filter(x => x.c !== code)).slice(0, 20));
  }
  function forget(c) { store.set('list', list().filter(x => x.c !== c)); }

  function createRoom(name) { const c = rnd(5); enterRoom(c, null, H.newRoom(c, rnd(16), myId, name, Date.now())); }
  function pageUrl(params) { const q = new URLSearchParams(location.search); q.delete('orga'); for (const k in params || {}) { if (params[k] == null) q.delete(k); else q.set(k, params[k]); } const s = q.toString(); return location.pathname + (s ? '?' + s : ''); }
  function enterRoom(c, asName, create) {
    if (room) room.close();
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false; ui = { sheet: null, tab: 'm', edit: null, rp: '', hide: false, busy: false };
    history.replaceState(null, '', pageUrl() + '#' + c);
    room = Sync.open(c, {
      onState, onConn: on => { connected = on; const d = document.querySelector('.dot'); if (d) d.classList.toggle('on', on); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    render(); keepAwake();
  }
  function leave() {
    if (room) { room.close(); room = null; }
    Atelier.close(true); player.stop();
    S = null; code = null; connected = false; ui.sheet = null; ui.edit = null; pendingCreate = null;
    history.replaceState(null, '', pageUrl()); render();
  }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && code) { keepAwake(); if (room) room.reconnect(); } });

  function effects(a, b) {
    const ga = a && a.game, gb = b && b.game, t = mine();
    if (a && t && !gb && (H.player(a, myId) || {}).team !== t.id) { toast('Tu es dans l’équipe « ' + t.name + ' ».'); vib([40, 40, 80]); }
    if (ga && gb && t && ga.n === gb.n) { const k = H.bonus(b, t.id) - H.bonus(a, t.id); if (k > 0) { toast('+ ' + num(k) + ' point' + (k >= 2 ? 's' : '') + ' bonus pour ton équipe !'); vib([40, 40, 80]); } }
    if (ga && gb && t && gb.phase === 'step' && ga.n === gb.n && ga.r === gb.r && ga.step === gb.step) { // verdict donné pendant le chrono
      const v = g => (g.hist[g.r].acts[g.step][t.id] || {}).v, k = v(gb); if (k != null && k !== v(ga)) vib(k ? [70, 50, 70, 50, 140] : 200);
    }
    if (!gb || !ga) { if (gb) ui.rp = ''; return; }
    if (ga.phase !== gb.phase || ga.step !== gb.step) {
      if (gb.phase === 'step') ui.rp = '';
      if (gb.phase === 'point' && t) { const x = H.hist(b).acts[gb.step][t.id]; vib(x && x.ok ? [70, 50, 70, 50, 140] : 40); }
      if (gb.phase === 'judge' && host()) vib(80);
      window.scrollTo(0, 0);
    }
  }

  /* ---------- Son et chrono ---------- */
  const soundHere = () => { const g = S && S.game; if (!g) return false; const m = S.settings.son; return m === 'tous' ? true : m === 'hote' && g.by === myId; };
  const curX = () => { const g = S && S.game, r = g && H.cur(S); return r && g.au ? r.ex[g.au.j] : null; };
  let stageKey = '', tickAt = 0;
  function stage() {
    const g = S && S.game; if (!g) return '';
    const t = now(), x = curX();
    return [g.n, g.r, g.phase, g.step, g.au ? g.au.n + (t < g.au.t0 ? 'a' : t < g.au.t0 + x.dur * 1000 ? 'b' : 'c') : '', player.ok, player.error, player.blocked].join('|');
  }
  setInterval(() => {
    const g = S && S.game, t = now();
    const here = soundHere() && g.phase !== 'end';
    if (here) {
      const x = curX(); player.sync(g.au, x, t, room, S.settings.son === 'tous');
      const r = H.cur(S), nx = r && (g.phase === 'intro' ? r.ex[0] : g.phase === 'point' ? r.ex[g.step + 1] : null); if (nx) player.prep(nx, room);
    } else player.stop();
    const x = here && host() && curX(); dock.classList.toggle('off', !(x && x.k === 'yt') || Atelier.isOpen);
    if (!g) return;
    const k = stage(); if (k !== stageKey) { render(); return; }
    ticks(t);
    if (H.due(S, host() ? t + 1400 : t - 2500) && Date.now() - tickAt > 2500) { tickAt = Date.now(); const n = g.n, r = g.r, st = g.step; commit(s => s.game && s.game.n === n && s.game.r === r && s.game.step === st && s.game.phase === 'step' && now() > s.game.end ? H.close(s, now()) : false); }
  }, 200);
  function ticks(t) {
    document.querySelectorAll('[data-until]').forEach(el => {
      const left = Math.max(0, +el.dataset.until - t);
      if (el.tagName === 'I') { el.style.width = Math.min(100, 100 * left / +el.dataset.span) + '%'; el.parentNode.classList.toggle('low', left < 10000); }
      else { el.textContent = clock(left); el.classList.toggle('low', left < 10000); }
    });
  }
  const clock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  /* ---------- Écrans ---------- */
  function render() {
    stageKey = stage();
    document.body.classList.toggle('nochat', Atelier.isOpen || !!ui.sheet || (host() && !S.game)); // la bulle de discussion gênerait la préparation
    const f = document.activeElement, active = f && f.id && $app.contains(f) ? f.id : null, sel = active && f.selectionStart;
    const keep = {}; if (ui.sheet) document.querySelectorAll('.sheet input[id],.sheet textarea[id]').forEach(el => { keep[el.id] = el.value; });
    const sc = document.querySelector('.sheet'), scr = sc && sc.scrollTop;
    let h;
    if (!code) h = home();
    else if (!S) h = topbar() + `<div class="wrap"><p class="mut mid" style="margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!me()) h = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else h = topbar() + `<div class="wrap">${S.game ? (host() ? hostGame() : teamGame()) : host() ? (ui.edit ? editor() : prep()) : lobby()}</div>`;
    if (ui.sheet) h += `<div class="sheet-bg" data-a="close"><div class="sheet" role="dialog">${sheet()}</div></div>`;
    $app.innerHTML = h;
    for (const id in keep) { const el = document.getElementById(id); if (el && el.closest('.sheet')) el.value = keep[id]; }
    if (scr) { const e = document.querySelector('.sheet'); if (e) e.scrollTop = scr; }
    if (active) { const el = document.getElementById(active); if (el) { el.focus({ preventScroll: true }); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) {} } }
    const tm = mine(), g = S && S.game, nk = me() && !host() && tm && g && g.phase !== 'end';
    notes.sync(room, nk ? 'n-' + tm.id : null, nk ? g.n + '.' + g.r : null);
    const q = document.getElementById('qrimg'); if (q) try { const c = qrcode(0, 'M'); c.addData(joinUrl()); c.make(); q.src = c.createDataURL(6, 2); } catch (e) { q.classList.add('hidden'); }
    ticks(now());
  }
  function topbar() {
    const t = S && S.game && mine();
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie, code ${esc(code)}"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${t ? `<span class="tag">${pts(H.score(S, t.id))}</span>` : host() ? '<span class="tag y">Animateur</span>' : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }
  const stair = '<div class="stair" aria-hidden="true"><i style="height:100%"></i><i style="height:76%"></i><i style="height:52%"></i><i style="height:34px"></i></div>';
  function home() {
    const name = store.get('name', ''), h = (location.hash || '').replace('#', '').toUpperCase(), inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    const l = list();
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero">${stair}<h1>Listen<br>Hit</h1><p>Quatre extraits, un thème caché. Plus vite ton équipe le trouve, plus elle marque.</p></div>
      ${inv ? `<div class="panel invite"><div class="mut">Tu es invité·e à rejoindre la partie</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <button class="btn-main" data-a="join" style="margin-top:14px">Rejoindre la partie</button></div>
      <button class="linkish" data-a="create">Pas invité·e ? Préparer un nouveau Listen Hit</button>` : `
      ${l.length ? `<div class="panel"><div class="opt-t">Mes Listen Hit</div><ul class="list">${l.map(x => `<li><button class="btn-soft" data-a="open" data-c="${esc(x.c)}" style="justify-content:flex-start;text-align:left"><span class="grow">${esc(x.nom)}</span><small class="mut">${x.h ? x.n + ' manche' + s_(x.n) : 'joueur'}</small></button></li>`).join('')}</ul></div>` : ''}
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de la partie, ou ouvre le lien reçu.</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" placeholder="ABCDE" aria-label="Code de la partie" style="text-transform:uppercase;letter-spacing:.14em;font-weight:800"><button class="btn-dark fit" data-a="join">Rejoindre</button></div></div>
      <div class="panel"><div class="opt-t">Animer</div><p class="opt-d">Prépare tes manches tranquillement, des jours à l’avance si tu veux. Elles restent là jusqu’à la soirée.</p><button class="btn-main" data-a="create">Préparer un Listen Hit</button><label class="linkish filebtn">Reprendre depuis un fichier<input type="file" id="imp" accept=".json,application/json"></label></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button></div>`;
  }
  function joinForm() {
    return `<div class="panel" style="margin-top:20px"><h2 style="margin-top:0">${esc(S.nom)}</h2><label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille"><button class="btn-main" data-a="joinname" style="margin-top:14px">Entrer</button></div>`;
  }

  /* ---------- Animateur : préparation ---------- */
  function prep() {
    const tab = (k, l) => `<button class="${ui.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}">${l}</button>`, ok = H.playable(S).length;
    let h = `<h2 style="margin:8px 0 10px;font-size:26px">${esc(S.nom)}</h2><div class="tabs">${tab('m', 'Manches (' + S.rounds.length + ')')}${tab('e', 'Salon (' + H.guests(S).length + ')')}${tab('r', 'Réglages')}</div>`;
    if (S.paused) h += `<div class="panel" style="border:2px solid var(--g)"><div class="opt-t">Partie en pause</div><p class="opt-d">Manche ${S.paused.r + 1} sur ${S.paused.order.length}, depuis le ${new Date(S.paused.at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Tout est gardé en ligne.</p><div class="stack"><button class="btn-main" data-a="resume">Reprendre la partie</button><button class="linkish" data-a="dropask">Abandonner cette partie</button></div></div>`;
    if (ui.tab === 'm') h += S.rounds.map((r, i) => {
      const m = H.missing(r);
      return `<div class="rcard ${r.off ? 'off' : ''}"><div class="row"><span class="tag">${i + 1}</span><button class="th grow" data-a="edit" data-id="${r.id}">${esc(r.theme || 'Thème à trouver')}</button><button class="ico" data-a="rmenu" data-id="${r.id}" aria-label="Options de la manche ${i + 1}">⋯</button></div>
        <div class="minis">${r.ex.map(x => x ? `<span>${esc(x.t || x.a)}</span>` : '<span class="no">vide</span>').join('')}</div>
        <div class="small">${r.lvl ? lvl(r) + ' ' : ''}${r.off ? 'Mise de côté : elle ne sera pas jouée.' : m.length ? `<b style="color:var(--r)">Il manque ${m.join(' et ')}.</b>` : '<b style="color:var(--g)">Prête</b>' + (r.clue ? '' : ' <span class="mut">(sans indice de départ)</span>')}</div></div>`;
    }).join('') + (S.rounds.length ? '' : `<div class="panel"><div class="opt-t">Ta première manche</div><p class="opt-d">Choisis un thème, puis quatre extraits qui y mènent : chanson, mème, reportage, bruitage… Mets le plus dur en premier.</p></div>`) +
      `<div class="stack"><button class="${S.rounds.length ? 'btn-dark' : 'btn-main'}" data-a="newround">Ajouter une manche</button><button class="btn-line" data-a="ideas">Piocher dans les manches toutes prêtes</button></div>`;
    if (ui.tab === 'e') h += `<div class="panel mid"><div class="mut">Les joueurs scannent ou tapent le code</div><img class="qr" id="qrimg" alt="QR code pour rejoindre"><div class="bigcode">${esc(code)}</div><button class="btn-soft" data-a="share">Partager le lien</button></div>${teams(true)}`;
    if (ui.tab === 'r') h += settings();
    const wait = H.guests(S).filter(p => !p.team).length;
    const why = !ok ? 'Il faut au moins une manche complète.' : !S.teams.length ? 'Ajoute au moins une équipe.' : wait ? wait + ' joueur' + s_(wait) + ' sans équipe pour l’instant.' : '';
    h += `<div class="foot"><button class="${S.paused ? 'btn-dark' : 'btn-main'}" data-a="start" ${ok && S.teams.length ? '' : 'disabled'}>${S.paused ? 'Lancer une nouvelle partie' : 'Lancer la partie'}${ok ? ' (' + ok + ' manche' + s_(ok) + ')' : ''}</button>${why ? `<p class="mut small mid" style="margin:6px 0 0">${why}</p>` : ''}</div>`;
    return h;
  }
  function settings() {
    const st = S.settings, chip = (k, v, l) => `<button class="chip ${st[k] === v ? 'on' : ''}" data-a="set" data-k="${k}" data-v="${v}">${l}</button>`;
    return `<div class="panel"><label for="nom" style="margin-top:0">Nom de la soirée</label><input id="nom" maxlength="40" value="${esc(S.nom)}">
      <label>Temps de discussion après chaque extrait</label><div class="chips">${H.TALKS.map(v => chip('talk', v, v < 60 ? v + ' s' : v % 60 ? '1 min 30' : v / 60 + ' min')).join('')}</div>
      <label>Le son sort</label><div class="chips">${chip('son', 'hote', 'de mon téléphone')}${chip('son', 'tv', 'de l’écran TV')}${chip('son', 'tous', 'de tous les téléphones')}</div>
      <p class="mut small" style="margin:8px 0 0">${{ hote: 'Branche une enceinte sur l’appareil qui lance la partie.', tv: 'Ouvre l’écran TV et touche « Activer le son » avant de commencer.', tous: 'Pour jouer à distance : chacun entend les extraits chez soi. Sur iPhone, le titre d’un extrait YouTube peut apparaître dans les commandes de lecture.' }[st.son]}</p></div>
      <div class="panel"><div class="opt-t">Sauvegarde</div><p class="opt-d">Tes manches sont enregistrées en ligne au fur et à mesure. Télécharge en plus un fichier pour en garder une copie chez toi, sons importés compris.</p><div class="stack"><button class="btn-dark" data-a="export" ${S.rounds.length ? '' : 'disabled'}>Télécharger mes manches</button><label class="btn btn-soft filebtn">Ajouter les manches d’un fichier<input type="file" id="imp" accept=".json,application/json"></label></div></div>
      <div class="stack"><button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button><button class="btn-soft" data-a="orgalink">Lien d’animateur (autre appareil ou co-animateur)</button><button class="btn-line" data-a="delask">Supprimer ce Listen Hit</button></div>`;
  }
  // salon commun : tout le monde voit les mêmes équipes se remplir ; l'animateur (edit) peut en plus toucher un joueur ou une équipe
  function teams(edit) {
    const all = H.guests(S), free = all.filter(p => !p.team), my = me().team, fixed = S.settings.lock, stuck = fixed && my && !edit;
    const who = p => edit ? `<button class="who" data-a="pmenu" data-id="${p.id}">${esc(p.name)}</button>` : `<span class="who ${p.id === myId ? 'me' : ''}">${esc(p.name)}${p.id === myId ? ' (toi)' : ''}</span>`;
    const box = (l, empty) => `<div class="whos">${l.map(who).join('') || `<span class="mut">${empty}</span>`}</div>`;
    return `<h2>${all.length ? all.length + ' joueur' + s_(all.length) + ' dans le salon' : 'Le salon est vide'}</h2>
      ${edit ? `<div class="stack" style="margin-bottom:14px"><button class="btn-dark" data-a="drawask" ${all.length > 1 && !S.game && !S.paused ? '' : 'disabled'}>Tirer les équipes au hasard</button>${free.length && free.length < all.length && S.teams.length ? `<button class="btn-soft" data-a="dealfree">Placer au hasard ${free.length > 1 ? 'les ' + free.length + ' joueurs' : 'le joueur'} sans équipe</button>` : ''}</div>` : ''}
      ${free.length ? `<div class="panel free"><b>Pas encore d’équipe</b>${box(free, '')}${!edit && !my && S.teams.length ? '<button class="btn-dark" data-a="luck" style="margin-top:12px">Me placer au hasard</button>' : ''}</div>` : ''}
      ${S.teams.map(t => { const m = H.members(S, t.id);
      return `<div class="panel team" style="border-color:${t.c}"><div class="row">${tn(t).replace('class="t"', 'class="t grow" style="font-size:18px"')}<span class="mut small">${m.length || ''}</span>
        ${edit ? `<button class="ico" data-a="tmenu" data-id="${t.id}" aria-label="Modifier ${esc(t.name)}">⋯</button>` : my === t.id ? '<span class="tag g">Ton équipe</span>' : stuck ? '' : `<button class="btn-dark sm" data-a="jointeam" data-id="${t.id}">Rejoindre</button>`}</div>
        ${box(m, edit ? 'Sans téléphone : tu répondras pour elle.' : 'Personne pour l’instant')}</div>`; }).join('')}
      ${stuck ? '<p class="mut mid">L’animateur a fixé les équipes.</p>' : '<button class="btn-line" data-a="newteam">Créer une équipe</button>'}
      ${edit ? `<div class="panel"><div class="opt-t">Changer d’équipe</div><p class="opt-d">Un joueur sans équipe peut toujours en choisir une.</p><div class="chips"><button class="chip ${fixed ? '' : 'on'}" data-a="set" data-k="lock" data-v="0">Chacun peut changer</button><button class="chip ${fixed ? 'on' : ''}" data-a="set" data-k="lock" data-v="1">Équipes fixées</button></div></div>` : ''}`;
  }
  // tirage au sort : combien d'équipes, et ce que ça donne
  function drawSheet() {
    const n = H.guests(S).length, max = Math.min(10, n), k = Math.min(max, Math.max(2, ui.nt || S.teams.length || Math.round(n / 4))), lo = Math.floor(n / k), more = n % k, cutd = S.teams.slice(k);
    ui.nt = k;
    return `<h2>Tirer les équipes au hasard</h2><label>Nombre d’équipes</label><div class="chips">${Array.from({ length: max - 1 }, (_, i) => i + 2).map(v => `<button class="chip ${v === k ? 'on' : ''}" data-a="nt" data-v="${v}">${v}</button>`).join('')}</div>
      <p style="margin:14px 0">${n} joueurs : ${more ? `${more} équipe${s_(more)} de ${lo + 1} et ${k - more} de ${lo}` : `${k} équipes de ${lo}`}. Tout le monde est remélangé.${cutd.length ? ` <b>Équipe${s_(cutd.length)} supprimée${s_(cutd.length)} : ${cutd.map(t => esc(t.name)).join(', ')}.</b>` : ''}</p>
      <h2 style="margin:18px 0 4px">Toujours ensemble</h2><p class="mut small" style="margin:0 0 8px">${ui.pk && H.player(S, ui.pk) ? `Avec qui mettre <b>${esc(H.nameOf(S, ui.pk))}</b> ?` : 'Touche deux prénoms pour les mettre dans la même équipe. Les joueurs ne le voient pas.'}</p>
      ${H.pairs(S).map(([a, b]) => `<div class="row pair"><b class="grow">${esc(H.nameOf(S, a))} + ${esc(H.nameOf(S, b))}</b><button class="sm" data-a="pair" data-id="${a}" data-t="${b}">Séparer</button></div>`).join('')}
      <div class="whos" style="margin-bottom:16px">${H.guests(S).map(p => `<button class="who ${ui.pk === p.id ? 'me' : ''}" data-a="pk" data-id="${p.id}" aria-pressed="${ui.pk === p.id}">${esc(p.name)}</button>`).join('')}</div>
      <div class="stack"><button class="btn-main" data-a="draw">Tirer au sort</button><button class="btn-line" data-a="close">Annuler</button></div>`;
  }
  function editor() {
    const r = ui.edit, i = S.rounds.findIndex(x => x.id === r.id);
    return `<div class="row" style="margin:4px 0"><button class="ico" data-a="editdone" aria-label="Retour aux manches">←</button><h2 style="margin:0">${i >= 0 ? 'Manche ' + (i + 1) : 'Nouvelle manche'}</h2></div>
      <label for="eth">Thème caché</label><input id="eth" maxlength="80" autocomplete="off" value="${esc(r.theme)}" placeholder="ex. La pluie">
      <label for="ecl">Indice donné au début</label><textarea id="ecl" maxlength="160" placeholder="ex. Prévoyez de quoi vous couvrir.">${esc(r.clue)}</textarea>
      <label for="eal">Autres réponses acceptées (facultatif)</label><input id="eal" maxlength="200" autocomplete="off" value="${esc(r.alt)}" placeholder="ex. averse, orage">
      <label id="lvl">Niveau de la manche (facultatif)</label><div class="chips" role="group" aria-labelledby="lvl">${[6, 1, 2, 3, 4, 5].map(n => `<button class="chip ${r.lvl === n ? 'on' : ''}" data-a="lvl" data-v="${n}" aria-pressed="${r.lvl === n}">${H.LEVELS[n]}</button>`).join('')}</div>${r.lvl === 6 ? '<p class="mut small" style="margin:8px 0 0">Pour apprendre les règles : cette manche ne rapporte aucun point. Mets-la en premier.</p>' : ''}
      <h2>Les quatre extraits</h2><p class="mut small" style="margin:-4px 0 12px">Du plus dur au plus facile : le premier rapporte 4 points, le dernier 1.</p>
      ${r.ex.map((x, k) => `<div class="slot"><b class="p${4 - k}">${4 - k}</b>${x ? `<button class="go" data-a="ex" data-i="${k}"><b>${esc(x.t || x.a)}</b><span>${esc([x.t ? x.a : '', { yt: 'YouTube', dz: 'Deezer', it: 'iTunes', f: 'Fichier' }[x.k] + (x.k === 'yt' ? ' à ' + fmt(x.start) : ''), String(x.dur).replace('.', ',') + ' s'].filter(Boolean).join(' · '))}</span></button>` : `<button class="go no" data-a="ex" data-i="${k}">Ajouter un extrait</button>`}
        <div class="mv"><button data-a="exup" data-i="${k}" ${k ? '' : 'disabled'} aria-label="Monter l’extrait">▲</button><button data-a="exdown" data-i="${k}" ${k < 3 ? '' : 'disabled'} aria-label="Descendre l’extrait">▼</button></div></div>`).join('')}
      <div class="foot"><button class="btn-main" data-a="editdone">C’est bon</button></div>`;
  }
  // enregistre la manche en cours d'écriture (à chaque changement)
  let saveT = 0;
  function saveEdit() { clearTimeout(saveT); saveT = 0; const r = ui.edit && clone(ui.edit); if (!r || (!r.theme && !r.clue && !r.alt && !r.ex.some(Boolean))) return Promise.resolve(true); 
    const base = ui.base && ui.base.id === r.id ? ui.base : null;
    return commit(s => H.saveRound(s, H.mergeRound(base, r, H.round(s, r.id)))).then(ok => {
      const e = ui.edit, n = ok && S && H.round(S, r.id);
      if (n && e && e.id === r.id) { // reprend ce que les autres ont changé, sans toucher à ce qui a été tapé entre-temps
        const m = H.mergeRound(r, e, clone(n)); ['theme', 'alt', 'clue', 'lvl'].forEach(k => { if (m[k] == null) delete e[k]; else e[k] = m[k]; }); e.ex = m.ex;
        ui.base = clone(n); render();
      }
      return ok;
    });
  }
  function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveEdit, 1200); }
  const blank = () => ({ id: 'r' + rnd(8), theme: '', alt: '', clue: '', ex: [null, null, null, null] });
  // les sons importés qui ne servent plus sont effacés de la base
  function dropSound(x) { if (x && x.k === 'f' && room && !(S && S.rounds.some(r => r.ex.some(y => y && y.ref === x.ref)))) N.drop(room, x.ref); }
  function openEx(i) {
    const r = ui.edit, old = r.ex[i];
    dock.classList.add('off'); document.body.classList.add('nochat');
    Atelier.open({ x: old, slot: i, room, close: render, save: async (x, son) => {
      if (son) { const ok = await N.publish(room, x.ref, son); if (!ok) { toast('Le son n’a pas pu être envoyé. Vérifie ta connexion et réessaie.'); return false; } }
      r.ex[i] = x; const ok = await saveEdit();
      if (!ok) { r.ex[i] = old; return false; }
      if (old && old.ref !== x.ref) dropSound(old);
      render(); return true;
    } });
  }
  async function addIdea(i) {
    const d = window.Idees[i], r = blank(); r.theme = d.theme; r.alt = d.alt; r.clue = d.clue;
    ui.sheet = { k: 'wait', text: 'Recherche des quatre chansons…' }; render();
    const norm = x => String(x).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
    r.ex = await Promise.all(d.ex.map(async e => {
      const [t, a] = e.split('|');
      try { const l = await N.search(a + ' ' + t), x = l.find(y => norm(y.t).includes(norm(t).slice(0, 12)) && norm(y.a).includes(norm(a).slice(0, 6))) || l.find(y => norm(y.t).includes(norm(t).slice(0, 12))); return x ? { k: x.k, ref: x.ref, start: 0, dur: 20, t, a, img: x.img } : null; } catch (er) { return null; }
    }));
    const n = r.ex.filter(Boolean).length; ui.sheet = null;
    if (!n) { toast('Les chansons sont introuvables pour l’instant. Vérifie ta connexion.'); render(); return; }
    if (await commit(s => H.saveRound(s, r))) toast(n === 4 ? 'Manche « ' + r.theme + ' » ajoutée' : 'Manche ajoutée, ' + (4 - n) + ' extrait' + s_(4 - n) + ' à compléter');
  }

  /* ---------- Sauvegarde dans un fichier ---------- */
  let incoming = null; // sauvegarde à charger dès que la nouvelle salle est créée
  async function exportFile() {
    if (window.AppliJeux) { toast('L’appli Android ne sait pas enregistrer ce fichier : ouvre le site dans Chrome.'); return; }
    const refs = [...new Set(S.rounds.flatMap(r => r.ex).filter(x => x && x.k === 'f').map(x => x.ref))], sons = {}, st = clone(S);
    ui.sheet = { k: 'wait', text: 'Préparation du fichier…' }; render();
    const lost = (await Promise.all(refs.map(r => N.fetchSon(room, r).then(o => { sons[r] = o; return 0; }, () => 1)))).reduce((a, b) => a + b, 0);
    ui.sheet = null; render();
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(H.toFile(st, sons))], { type: 'application/json' })), d = new Date();
    a.href = u; a.download = (st.nom.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'listen-hit') + '-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
    toast(lost ? 'Fichier enregistré, mais ' + lost + ' son' + s_(lost) + ' importé' + s_(lost) + ' introuvable' + s_(lost) : 'Fichier enregistré dans tes téléchargements');
  }
  async function readFile(f) {
    if (!f) return;
    let o; try { o = H.fromFile(JSON.parse(await f.text()), () => rnd(10).toLowerCase()); } catch (e) { toast(e.user ? e.message : 'Ce fichier n’est pas une sauvegarde Listen Hit.'); return; }
    if (S && host()) return load(o, false);
    const n = (document.getElementById('nm') || {}).value || store.get('name', '');
    if (!n.trim()) return toast('Entre d’abord ton prénom.');
    store.set('name', n.trim()); incoming = o; createRoom(n.trim());
  }
  async function load(o, all) {
    ui.sheet = { k: 'wait', text: 'Chargement des manches…' }; render();
    const refs = Object.keys(o.sons), ok = await Promise.all(refs.map(r => N.publish(room, r, o.sons[r])));
    ui.sheet = null;
    if (ok.includes(false)) { refs.forEach(r => N.drop(room, r)); toast('Les sons n’ont pas pu être envoyés. Vérifie ta connexion et réessaie.'); render(); return; }
    const done = await commit(s => { H.addRounds(s, o.rounds); if (all) H.setSettings(s, Object.assign({}, o.settings, { nom: o.nom })); });
    if (done) toast(o.rounds.length + ' manche' + s_(o.rounds.length) + ' chargée' + s_(o.rounds.length)); else refs.forEach(r => N.drop(room, r));
    ui.tab = 'm'; render();
  }

  /* ---------- Salon côté joueur ---------- */
  function lobby() {
    return `<h2 style="margin:8px 0 4px;font-size:28px">${esc(S.nom)}</h2><p class="mut" style="margin:0">${S.paused && mine() ? '<b>Partie en pause.</b> Les scores sont gardés, l’animateur la reprendra plus tard.' : mine() ? 'L’animateur va bientôt lancer la partie.' : S.teams.length ? 'Choisis ton équipe, ou crées-en une.' : 'Crée la première équipe, ou attends le tirage au sort de l’animateur.'}</p>${teams(false)}`;
  }

  /* ---------- Partie : morceaux communs ---------- */
  function steps() {
    const g = S.game, t = now(), x = curX(), on = g.au && t < g.au.t0 + x.dur * 1000 && t >= g.au.t0;
    return `<div class="steps" aria-label="Extrait ${g.step + 1} sur 4">${H.PTS.map((p, i) => { const now_ = g.phase !== 'intro' && i === g.step; return `<div class="${now_ ? 'now p' + p + (on ? ' playing' : '') : i < g.step ? 'past' : ''}">${p}</div>`; }).join('')}</div>`;
  }
  // chrono : l'extrait passe, puis discussion
  function timer() {
    const g = S.game, t = now(), x = curX(); if (g.phase !== 'step') return '';
    if (g.au && t < g.au.t0) return '<div class="clock"><b>Prêts ?</b><span>L’extrait arrive…</span></div>';
    const talk = S.settings.talk * 1000;
    if (!H.searching(S).length) return x && t < g.au.t0 + x.dur * 1000 ? '<div class="clock"><b style="min-width:0">Écoutez…</b></div>' : '';
    if (x && t < g.au.t0 + x.dur * 1000) return '<div class="clock"><b style="min-width:0">Écoutez…</b><span class="mut">puis ' + (talk >= 60000 ? clock(talk) : talk / 1000 + ' s') + ' pour discuter</span></div>';
    return `<div class="clock"><div class="bar"><i data-until="${g.end}" data-span="${talk}"></i></div><b data-until="${g.end}">${clock(Math.max(0, g.end - t))}</b></div>`;
  }
  const clue = () => { const r = H.cur(S); return r.clue ? `<div class="clue"><small>Indice de départ</small><p>${esc(r.clue)}</p></div>` : ''; };
  const ref = x => `<b>${esc(x.t || x.a)}</b>${x.t && x.a ? `<span>${esc(x.a)}</span>` : ''}`;
  function ranking(edit) {
    const rk = H.ranking(S), g = S.game, h = H.hist(S);
    return `<ul class="list">${rk.map((x, i) => { const b = H.bonus(S, x.t.id); return `<li><span class="score mut" style="width:28px">${H.rank(rk, i)}</span><span class="grow">${tn(x.t)}${b ? `<br><span class="mut small">dont ${num(b)} bonus</span>` : ''}</span>${g.phase === 'reveal' && h.pts[x.t.id] && !edit ? `<b style="color:var(--g)">+${h.pts[x.t.id]}</b>` : ''}${edit ? `<span class="pp"><button data-a="bonus" data-id="${x.t.id}" data-v="-1" ${b ? '' : 'disabled'} aria-label="Retirer du bonus à ${esc(x.t.name)}">−</button><button data-a="bonus" data-id="${x.t.id}" data-v="1" aria-label="Donner du bonus à ${esc(x.t.name)}">+</button></span>` : ''}<span class="score" ${edit ? 'style="min-width:44px;text-align:right"' : ''}>${num(x.n)}</span></li>`; }).join('')}</ul>`;
  }
  const undoBtn = () => H.canBack(S) ? '<button class="sm" data-a="back">↩ Annuler</button>' : '';
  const board = () => S.game.board ? `<div class="panel pop"><h2 style="margin:0 0 4px">Classement</h2>${ranking()}</div>` : '';
  // animateur : classement pour lui seul, affichage à tous, points bonus
  const scoreBar = () => `<div class="row" style="margin-top:14px"><button class="btn-soft sm grow" data-a="scores">Scores et bonus</button><button class="${S.game.board ? 'btn-dark' : 'btn-soft'} sm grow" data-a="board" data-v="${S.game.board ? 0 : 1}">${S.game.board ? 'Cacher le classement' : 'Afficher le classement'}</button></div>`;
  function soundBits() {
    if (!soundHere()) return S.settings.son === 'tv' && host() ? '<p class="mut small mid">Le son sort de l’écran TV.</p>' : '';
    let h = '';
    if (!player.ok) h += '<button class="btn-dark" data-a="unlock" style="margin:10px 0">🔊 Activer le son ici</button>';
    if (player.error) h += `<p class="warn">${esc(player.error)}${host() && curX() && curX().k === 'yt' ? ` <a href="https://www.youtube.com/watch?v=${esc(curX().ref)}&t=${Math.floor(curX().start)}" target="_blank" rel="noopener">Ouvrir dans YouTube</a>` : ''}</p>`;
    else if (player.blocked && host()) h += `<p class="warn">Le son ne démarre pas. ${curX() && curX().k === 'yt' ? 'Touche la vidéo en bas de l’écran.' : 'Touche « Réécouter ».'}</p>`;
    return h + `<div class="vol"><button class="ico" data-a="mute" aria-label="${player.muted ? 'Remettre' : 'Couper'} le son">${player.muted ? '🔇' : '🔊'}</button><input id="vol" type="range" min="0" max="100" step="5" value="${Math.round(player.volume * 100)}" aria-label="Volume"></div>`;
  }

  /* ---------- Animateur : pilotage ---------- */
  function hostGame() {
    const g = S.game, r = H.cur(S), h = H.hist(S);
    if (g.phase === 'end') return endView();
    const last = g.r + 1 >= g.order.length, a = h.acts[g.step];
    let out = `<div class="row" style="margin:4px 0 8px"><div class="kicker grow" style="margin:0">Manche ${g.r + 1} sur ${g.order.length} ${lvl(r)}</div>${undoBtn()}</div>
      <div class="theme"><div class="grow"><small>${g.phase === 'reveal' ? 'Thème révélé' : 'Thème, pour toi seul'}</small><div class="disp">${ui.hide && g.phase !== 'reveal' ? '• • • • •' : esc(r.theme)}</div></div>${g.phase === 'reveal' ? '' : `<button class="sm" data-a="hide">${ui.hide ? 'Voir' : 'Cacher'}</button>`}</div>`;
    if (g.phase !== 'reveal') out += steps();
    const btn = l => `<button class="btn-main" data-a="next" data-st="${g.r + g.phase + g.step}">${l}</button>`;
    let main = '';
    if (g.phase === 'intro') { out += clue() + `<p>${r.clue ? 'L’indice de départ est affiché chez tout le monde. Lis-le à voix haute.' : 'Pas d’indice de départ pour cette manche.'}</p>`; main = btn('Lancer l’extrait 1'); }
    if (g.phase === 'step') {
      out += timer() + exLine(g.step);
      out += `<h2>Les équipes</h2><ul class="list">${S.teams.map(t => { const f = H.foundAt(h, t.id), x = a[t.id];
        return `<li style="flex-wrap:wrap"><span class="grow">${tn(t)}<br><span class="mut small">${f >= 0 ? 'A trouvé à l’extrait ' + (f + 1) : !x ? 'Discute…' : x.k === 'p' ? 'Propose <b class="prop">« ' + esc(x.x) + ' »</b>' : x.k === 'i' ? 'A reçu l’indice : ' + esc([r.ex[g.step].t, r.ex[g.step].a].filter(Boolean).join(', ')) : 'Passe'}</span></span>${f >= 0 ? '<span class="tag g">Trouvé</span>' : x ? `<button class="sm" data-a="undo" data-id="${t.id}">Effacer</button>` : `<button class="sm" data-a="for" data-id="${t.id}">Répondre pour elle</button>`}${x && x.k === 'p' && f < 0 ? `<div class="verdict live"><button class="ok ${x.v === true ? 'on' : ''}" data-a="judge" data-id="${t.id}" data-v="1" aria-pressed="${x.v === true}">Juste</button><button class="ko ${x.v === false ? 'on' : ''}" data-a="judge" data-id="${t.id}" data-v="0" aria-pressed="${x.v === false}">Faux</button></div>` : ''}</li>`; }).join('')}</ul>
        <div class="row" style="margin-top:12px">${H.searching(S).length ? '<button class="btn-soft sm grow" data-a="time" data-v="30">+ 30 s</button>' : ''}<button class="btn-soft sm grow" data-a="replay" data-i="${g.step}">Réécouter</button>${g.au ? '<button class="btn-soft sm grow" data-a="silence">Couper</button>' : ''}</div>`;
      const seek = H.searching(S).length, all = H.searching(S).every(t => a[t.id]); // le chrono va au bout : c'est l'animateur qui passe à la suite
      if (!seek) out += '<p class="mid" style="margin:14px 0 0"><b>Tout le monde a déjà trouvé.</b> Pas de chrono : passe à la suite quand tu veux.</p>';
      else if (all) out += '<p class="mid" style="margin:14px 0 0"><b>Toutes les équipes ont joué.</b> Passe à la suite quand tu veux.</p>';
      if (H.props(S).length) out += '<p class="mut small mid" style="margin:10px 0 0">Dès que tu valides, l’équipe voit le résultat sur son téléphone.</p>';
      main = btn(!seek ? (g.step < 3 ? 'Lancer l’extrait ' + (g.step + 2) : 'Révéler le thème') : H.judged(S) ? (all ? 'Annoncer le résultat' : 'Terminer et annoncer le résultat') : !all ? 'Terminer la discussion' : H.props(S).length ? 'Valider les réponses' : 'Passer à la suite');
    }
    if (g.phase === 'judge') {
      out += `<h2>Valide les réponses</h2>${H.props(S).map(x => `<div class="panel" style="margin:0 0 10px">${tn(x.team)}<div class="said">${esc(x.x)}</div><div class="verdict"><button class="ok ${x.ok ? 'on' : ''}" data-a="judge" data-id="${x.team.id}" data-v="1" aria-pressed="${!!x.ok}">Juste${H.tuto(S) ? '' : ', +' + H.PTS[g.step]}</button><button class="ko ${x.ok ? '' : 'on'}" data-a="judge" data-id="${x.team.id}" data-v="0" aria-pressed="${!x.ok}">Faux</button></div></div>`).join('')}
        <p class="mut small">Les réponses proches du thème sont déjà cochées « Juste ». C’est toi qui décides.</p>`;
      main = btn('Annoncer le résultat');
    }
    if (g.phase === 'point') {
      const ok = S.teams.filter(t => a[t.id] && a[t.id].ok), left = H.searching(S);
      out += `<div class="banner ${ok.length ? 'ok' : ''}"><div class="big">${ok.length ? ok.map(t => esc(t.name)).join(', ') : 'Personne n’a trouvé'}</div><p>${ok.length && H.tuto(S) ? (ok.length > 1 ? 'ont' : 'a') + ' trouvé. Manche tuto : pas de points.' : ok.length ? (ok.length > 1 ? 'marquent ' : 'marque ') + pts(H.PTS[g.step]) + (ok.length > 1 ? ' chacune' : '') : g.step < 3 ? 'On passe à la suite.' : 'C’était le dernier extrait.'}</p></div>`;
      const fin = g.step >= 3 || !left.length;
      if (!fin) out += `<p class="mut">Encore en course : ${left.map(t => esc(t.name)).join(', ')}.</p>` + exLine(g.step + 1, 'Prochain extrait');
      else if (g.step < 3) out += `<div class="panel"><b>Tout le monde a trouvé.</b><p class="opt-d">Tu peux faire écouter la suite avant de révéler le thème, sans points en jeu.</p><button class="btn-dark" data-a="more" data-st="${g.r + g.phase + g.step}">Lancer quand même l’extrait ${g.step + 2}</button></div>`;
      main = btn(fin ? 'Révéler le thème' : 'Lancer l’extrait ' + (g.step + 2));
    }
    if (g.phase === 'reveal') {
      out += exList(true) + (H.tuto(S) ? '<p class="mut">Manche tuto : aucun point n’est compté.</p>' : `<h2>Les points de la manche</h2><ul class="list">${S.teams.map(t => `<li><span class="grow">${tn(t)}<br><span class="mut small">${tries(h, t.id)}</span></span><span class="pp">${[0, 1, 2, 3, 4].map(n => `<button class="${(h.pts[t.id] || 0) === n ? 'on' : ''}" data-a="pts" data-id="${t.id}" data-v="${n}" aria-label="${pts(n)} pour ${esc(t.name)}">${n}</button>`).join('')}</span></li>`).join('')}</ul>`);
      main = btn(last ? 'Voir le classement final' : 'Manche suivante');
    }
    out += scoreBar() + soundBits() + `<div class="foot">${main}${['step', 'point', 'judge'].includes(g.phase) && !(g.phase === 'point' && (g.step >= 3 || !H.searching(S).length)) ? '<button class="linkish" data-a="revealask">Révéler le thème tout de suite</button>' : ''}</div>`;
    return out;
  }
  function exLine(i, l) { const x = H.cur(S).ex[i]; return `<div class="hint"><span class="mut small">${l || 'Extrait ' + (i + 1)}, pour toi seul</span>${ui.hide ? '<b>• • •</b>' : ref(x)}</div>`; }
  function exList(play) {
    const g = S.game, on = i => g.au && g.au.j === i && now() < g.au.t0 + H.cur(S).ex[i].dur * 1000;
    return `<h2>Les quatre extraits</h2>${play ? '<p class="mut" style="margin:-4px 0 4px">Fais-les réécouter un par un pour expliquer le lien avec le thème.</p>' : ''}<ul class="list">${H.cur(S).ex.map((x, i) => `<li><span class="tag">${i + 1}</span><span class="grow"><b>${esc(x.t || x.a)}</b>${x.t && x.a ? `<br><span class="mut small">${esc(x.a)}</span>` : ''}</span>${play ? on(i) ? '<button class="btn-dark sm" data-a="silence">Couper</button>' : `<button class="sm" data-a="replay" data-i="${i}">Écouter</button>` : on(i) ? '<span class="tag g">En écoute</span>' : ''}</li>`).join('')}</ul>`;
  }
  const tries = (h, id) => h.acts.map((a, i) => a[id] && (a[id].k === 'p' ? `${i + 1} : « ${esc(a[id].x)} »` : a[id].k === 'i' ? `${i + 1} : indice` : '')).filter(Boolean).join(' · ') || 'Aucune réponse';

  /* ---------- Équipe ---------- */
  function teamGame() {
    const g = S.game, t = mine(), r = H.cur(S), h = H.hist(S);
    if (g.phase === 'end') return endView();
    if (!t) return `<p style="margin-top:16px"><b>La partie est lancée.</b> Choisis ton équipe pour jouer.</p>${teams(false)}`;
    const a = h.acts[g.step][t.id], f = H.foundAt(h, t.id), hs = H.hints(h, t.id);
    let out = `<div class="row" style="margin:4px 0 8px"><div class="kicker grow" style="margin:0">Manche ${g.r + 1} sur ${g.order.length} ${lvl(r)}</div>${tn(t)}</div>`;
    if (g.phase === 'reveal') {
      const p = h.pts[t.id] || 0;
      return out + `<div class="rev pop"><div>Le thème était</div><div class="disp">${esc(r.theme)}</div></div>${H.tuto(S) ? `<div class="banner ${f >= 0 ? 'ok' : ''}"><div class="big">${f >= 0 ? 'Trouvé !' : 'Raté'}</div><p>Manche tuto : elle ne compte pas.</p></div>` : `<div class="banner ${p ? 'ok' : ''}"><div class="big">${p ? '+ ' + pts(p) : 'Pas de point'}</div><p>${p ? 'Bien entendu !' : 'La prochaine sera la bonne.'}</p></div>`}${board()}${exList()}${soundBits()}`;
    }
    out += board() + steps() + clue();
    const hints = hs.map(i => `<div class="hint pop"><span class="mut small">Votre indice, extrait ${i + 1}</span>${ref(r.ex[i])}</div>`).join('');
    const old = h.acts.map((x, i) => (i < g.step || g.phase === 'point') && x[t.id] && x[t.id].k === 'p' && !x[t.id].ok ? x[t.id].x : null).filter(Boolean);
    if (g.phase === 'intro') out += '<div class="banner"><div class="big">Tendez l’oreille</div><p>L’animateur va lancer le premier extrait.</p></div>';
    else if (f >= 0 && (f < g.step || g.phase === 'point')) out += `<div class="banner ok pop"><div class="big">Trouvé !</div><p>${H.tuto(S) ? 'Manche tuto, sans points' : '+ ' + pts(H.PTS[f])}. Gardez le thème pour vous.</p></div>`;
    else if (g.phase === 'step') {
      out += timer() + hints;
      if (a && a.v === true) out += `<div class="banner ok pop"><div class="big">Trouvé !</div><p>${H.tuto(S) ? 'Manche tuto, sans points' : '+ ' + pts(H.PTS[g.step])}. Gardez le thème pour vous.</p></div>`;
      else if (a && a.v === false) out += `<div class="banner ko pop"><div class="big">Raté</div><p>Ce n’est pas « ${esc(a.x)} ». ${g.step < 3 ? 'Nouvelle chance au prochain extrait.' : 'C’était le dernier extrait.'}</p></div>`;
      else if (a) out += `<div class="banner"><div class="big">${a.k === 'p' ? '« ' + esc(a.x) + ' »' : a.k === 'i' ? 'Indice reçu' : 'Vous passez'}</div><p>${a.k === 'p' ? 'Réponse envoyée. L’animateur va la valider.' : a.k === 'i' ? 'Vous pourrez proposer un thème au prochain extrait.' : 'On attend les autres équipes.'}</p></div>`;
      else if (now() >= g.t1 - 200) out += `<label for="rp">Le thème, d’après vous</label><input id="rp" maxlength="90" autocomplete="off" value="${esc(ui.rp)}" placeholder="Votre proposition" data-enter="propask"><button class="btn-main" data-a="propask" style="margin-top:10px">Proposer${H.tuto(S) ? '' : ' (' + pts(H.PTS[g.step]) + ' si c’est juste)'}</button>
          <div class="or">ou, à la place</div><button class="btn-soft" data-a="hintask">Demander l’indice : titre et auteur</button><button class="linkish" data-a="pass">Passer cet extrait</button>`;
    }
    else if (g.phase === 'judge') out += hints + `<div class="banner"><div class="big">L’animateur délibère</div>${a && a.k === 'p' ? `<p>Votre réponse : « ${esc(a.x)} »</p>` : ''}</div>`;
    else out += (a && a.k === 'p' ? `<div class="banner ko pop"><div class="big">Raté</div><p>Ce n’est pas « ${esc(a.x)} ».</p></div>` : '<div class="banner"><div class="big">Suite au prochain extrait</div></div>') + hints;
    if (old.length) out += `<p class="mut small">Déjà tenté : ${old.map(x => '« ' + esc(x) + ' »').join(', ')}</p>`;
    return out + soundBits();
  }
  function endView() {
    const rk = H.ranking(S), top = rk.filter(x => x.n === (rk[0] || {}).n), g = S.game;
    return `<div class="rev pop" style="margin-top:8px"><div>${top.length > 1 ? 'Égalité en tête' : 'Victoire de l’équipe'}</div><div class="disp">${top.map(x => esc(x.t.name)).join(', ')}</div></div>${ranking()}
      <h2>Les thèmes</h2><ul class="list">${g.order.map((id, i) => { const r = H.round(S, id); return r && g.hist[i] ? `<li><span class="tag">${i + 1}</span><span class="grow">${esc(r.theme)}</span></li>` : ''; }).join('')}</ul>
      ${host() ? '<button class="btn-soft" data-a="scores">Corriger avec des points bonus</button>' + (H.canBack(S) ? '<button class="btn-line" data-a="back" style="margin-top:10px">↩ Annuler : revenir à la dernière manche</button>' : '') + '<button class="btn-main" data-a="stop" style="margin-top:16px">Retour à la préparation</button>' : '<p class="mut mid">Merci d’avoir joué !</p>'}`;
  }

  /* ---------- Fenêtres ---------- */
  function sheet() {
    const s = ui.sheet, x = '<button class="btn-line" data-a="close">Annuler</button>';
    if (s.k === 'wait') return `<h2>${esc(s.text)}</h2>`;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p><b>Le but.</b> Chaque manche cache un thème. Quatre extraits y mènent : chansons, mèmes, reportages, bruitages… Trouvez ce qui les relie.</p>
      <p><b>Le déroulé.</b> L’animateur donne un indice de départ, puis lance le premier extrait. Les équipes ont ensuite ${S ? clock(S.settings.talk * 1000) : '1:00'} pour discuter.</p>
      <p><b>À chaque extrait, un seul choix par équipe :</b> proposer un thème, ou demander l’indice, c’est-à-dire le titre et l’auteur de l’extrait. L’indice n’est montré qu’à l’équipe qui l’a demandé.</p>
      <p><b>Les points.</b> Thème trouvé au 1er extrait : 4 points, au 2e : 3, au 3e : 2, au 4e : 1. Plusieurs équipes peuvent trouver. Une mauvaise réponse ne coûte rien, on retente à l’extrait suivant.</p>
      <p><b>L’animateur</b> prépare les manches, lance les extraits, valide les réponses et peut corriger les points. Il ne joue pas. Une équipe sans téléphone peut répondre à voix haute : l’animateur saisit pour elle.</p></div><button class="btn-soft" data-a="close">Compris</button>`;
    if (s.k === 'menu') return `<h2>${esc(S ? S.nom : code)}</h2><div class="stack"><button class="btn-soft" data-a="share">Partager le lien de la partie</button><button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${me() ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}${me() && !host() && mine() && !S.settings.lock ? '<button class="btn-soft" data-a="leaveteam">Changer d’équipe</button>' : ''}
      ${host() && S.game && S.game.phase !== 'end' ? '<button class="btn-soft" data-a="pauseask">Mettre la partie en pause</button>' : ''}${host() && S.game ? '<button class="btn-soft" data-a="stopask">Arrêter la partie</button>' : ''}${me() && !host() ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p>${esc(s.text)}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok)}</button>${x}</div>`;
    if (s.k === 'ask') return `<h2>${esc(s.title)}</h2><input id="ask" maxlength="${s.max || 22}" value="${esc(s.val || '')}" placeholder="${esc(s.ph || '')}" aria-label="${esc(s.title)}" data-enter="askok"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="askok">Valider</button>${x}</div>`;
    if (s.k === 'ideas') return `<h2>Manches toutes prêtes</h2><p class="mut">Touche un thème pour l’ajouter, tu pourras tout modifier ensuite.</p><div class="stack">${window.Idees.map((d, i) => { const has = S.rounds.some(r => r.theme === d.theme); return `<button class="btn-soft" data-a="idea" data-i="${i}" ${has ? 'disabled' : ''} style="justify-content:space-between"><span>${esc(d.theme)}</span><small>${has ? 'ajoutée' : '4 chansons'}</small></button>`; }).join('')}<button class="btn-line" data-a="close">Fermer</button></div>`;
    if (s.k === 'rmenu') { const r = H.round(S, s.id); if (!r) return x; return `<h2>${esc(r.theme || 'Manche sans thème')}</h2><div class="stack"><button class="btn-soft" data-a="edit" data-id="${r.id}">Modifier</button><div class="row"><button class="btn-soft" data-a="rup" data-id="${r.id}">Monter</button><button class="btn-soft" data-a="rdown" data-id="${r.id}">Descendre</button></div><button class="btn-soft" data-a="roff" data-id="${r.id}">${r.off ? 'Remettre dans la partie' : 'Mettre de côté'}</button><button class="btn-soft" data-a="rdel" data-id="${r.id}">Supprimer</button><button class="btn-line" data-a="close">Fermer</button></div>`; }
    if (s.k === 'scores') return !S.game ? x : `<h2>Scores et bonus</h2><p class="mut" style="margin:0">${S.game.phase === 'end' || S.game.board ? 'Le classement est affiché à tout le monde.' : 'Pour toi seul : les équipes ne voient pas le classement.'}</p><div class="row" style="margin:12px 0 4px"><label for="bv" class="grow" style="margin:0">Points par appui sur − ou +</label><input id="bv" inputmode="decimal" maxlength="5" autocomplete="off" value="1" style="width:86px;text-align:center;font-weight:800"></div><div class="chips">${['0,25', '0,5', '1', '2'].map(v => `<button class="chip" data-a="bv" data-v="${v}">${v}</button>`).join('')}</div>${ranking(true)}<div class="stack" style="margin-top:14px">${S.game.phase === 'end' ? '' : `<button class="btn-dark" data-a="board" data-v="${S.game.board ? 0 : 1}">${S.game.board ? 'Cacher le classement' : 'Afficher le classement à tous'}</button>`}<button class="btn-line" data-a="close">Fermer</button></div>`;
    if (s.k === 'draw') return H.guests(S).length < 2 ? x : drawSheet();
    if (s.k === 'pmenu') { const p = H.player(S, s.id); if (!p) return x; return `<h2>${esc(p.name)}</h2><p class="mut">Dans quelle équipe ?</p><div class="stack">${S.teams.map(t => `<button class="btn-soft" data-a="put" data-id="${p.id}" data-t="${t.id}" ${p.team === t.id ? 'disabled' : ''}>${tn(t)}</button>`).join('')}${p.team ? `<button class="btn-soft" data-a="put" data-id="${p.id}" data-t="">Sans équipe</button>` : ''}<button class="btn-soft" data-a="kick" data-id="${p.id}">Retirer de la partie</button><button class="btn-line" data-a="close">Fermer</button></div>`; }
    if (s.k === 'tmenu') { const t = H.team(S, s.id); if (!t) return x; return `<h2>${esc(t.name)}</h2><div class="stack"><button class="btn-soft" data-a="tname" data-id="${t.id}">Renommer</button>${H.members(S, t.id).map(p => `<button class="btn-soft" data-a="kick" data-id="${p.id}">Retirer ${esc(p.name)}</button>`).join('')}<button class="btn-soft" data-a="tdel" data-id="${t.id}">Supprimer l’équipe</button><button class="btn-line" data-a="close">Fermer</button></div>`; }
    if (s.k === 'for') { const t = H.team(S, s.id); return `<h2>${esc(t.name)}</h2><label for="forx">Leur proposition</label><input id="forx" maxlength="90" autocomplete="off" data-enter="forp"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="forp">Enregistrer la proposition</button><button class="btn-soft" data-a="fori">Donner l’indice à cette équipe</button><button class="btn-soft" data-a="forn">Elle passe</button>${x}</div>`; }
    return x;
  }

  /* ---------- Partage ---------- */
  const joinUrl = () => location.origin + pageUrl({ id: null }) + '#' + code;
  const tvUrl = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + pageUrl().replace(/^[^?]*/, '') + '#' + code;
  async function sharing(title, text, url) {
    try { if (navigator.share) { await navigator.share({ title, text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, ok, fn) { ui.sheet = { k: 'confirm', title, text, ok }; ui.fn = fn; render(); }
  function ask(title, val, ph, fn, max) { ui.sheet = { k: 'ask', title, val, ph, max }; ui.fn = fn; render(); const i = document.getElementById('ask'); if (i) { i.focus(); i.select(); } }

  /* ---------- Actions ---------- */
  $app.addEventListener('input', e => {
    const t = e.target, r = ui.edit;
    if (t.id === 'rp') ui.rp = t.value;
    if (t.id === 'vol') player.setVolume(t.value / 100);
    if (r && { eth: 1, ecl: 1, eal: 1 }[t.id]) { r[{ eth: 'theme', ecl: 'clue', eal: 'alt' }[t.id]] = t.value; saveSoon(); }
  });
  $app.addEventListener('change', e => { if (e.target.id === 'imp') { const f = e.target.files[0]; e.target.value = ''; readFile(f); return; } if (e.target.id === 'nom') { const v = e.target.value; commit(s => H.setSettings(s, { nom: v })); } });
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet && !Atelier.isOpen && ui.sheet.k !== 'wait') { ui.sheet = null; render(); } });
  $app.addEventListener('pointerdown', () => { if (S && S.settings && (S.settings.son === 'tous' || (S.settings.son === 'hote' && host()))) player.unlock(); });
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el) return;
    if (el.classList.contains('sheet-bg') && (e.target !== el || ui.sheet.k === 'wait')) return;
    act(el.dataset.a, el);
  });
  function act(a, el) {
    const val = id => ((document.getElementById(id) || {}).value || '').trim(), d = (el && el.dataset) || {}, sh = ui.sheet;
    const shut = fn => { ui.sheet = null; return commit(fn).then(() => render()); };
    const team = () => mine() && mine().id;
    switch (a) {
      case 'create': { const n = val('nm'); if (!n) return toast('Entre d’abord ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Entre le code de la partie (5 caractères).'); const n = val('nm'); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'open': enterRoom(d.c, null); break;
      case 'joinname': { const n = val('jn'); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => H.join(s, myId, n)); break; }
      case 'share': ui.sheet = null; render(); sharing('Listen Hit', 'Rejoins « ' + (S ? S.nom : code) + ' »', joinUrl()); break;
      case 'orgalink': sharing('Lien d’animateur', 'Lien d’animateur de « ' + S.nom + ' » (il montre les réponses, ne le donne pas aux joueurs)', location.origin + pageUrl({ id: null, orga: S.key }) + '#' + code); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': case 'menu': case 'ideas': ui.sheet = { k: a }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.fn; ui.sheet = null; ui.fn = null; render(); if (f) f(); break; }
      case 'askok': { const v = val('ask'), f = ui.fn; ui.sheet = null; ui.fn = null; render(); if (f) f(v); break; }
      case 'leave': saveEdit(); leave(); break;
      case 'quit': confirmThen('Quitter la partie ?', 'Tu pourras revenir avec le même lien.', 'Quitter', () => commit(s => H.removePlayer(s, myId)).then(ok => { if (ok) { forget(code); leave(); } })); break;
      case 'renameask': ask('Ton prénom', H.nameOf(S, myId), '', n => { if (n) { store.set('name', n); commit(s => H.join(s, myId, n)); } }, 18); break;
      // préparation
      case 'tab': ui.tab = d.v; render(); window.scrollTo(0, 0); break;
      case 'set': commit(s => H.setSettings(s, { [d.k]: d.v })); break;
      case 'newround': ui.edit = blank(); ui.base = null; render(); window.scrollTo(0, 0); break;
      case 'edit': { ui.sheet = null; const r = H.round(S, d.id); if (r) { ui.edit = clone(r); ui.base = clone(r); while (ui.edit.ex.length < 4) ui.edit.ex.push(null); render(); window.scrollTo(0, 0); } break; }
      case 'editdone': saveEdit().then(ok => { if (ok) { ui.edit = null; render(); } }); break;
      case 'lvl': { const n = +d.v; if (ui.edit.lvl === n) delete ui.edit.lvl; else ui.edit.lvl = n; render(); saveEdit(); break; }
      case 'ex': openEx(+d.i); break;
      case 'exup': case 'exdown': { const i = +d.i, j = i + (a === 'exup' ? -1 : 1), x = ui.edit.ex; [x[i], x[j]] = [x[j], x[i]]; render(); saveEdit(); break; }
      case 'rmenu': case 'tmenu': case 'pmenu': case 'for': ui.sheet = { k: a, id: d.id }; render(); break;
      case 'rup': commit(s => H.moveRound(s, d.id, -1)); break;
      case 'rdown': commit(s => H.moveRound(s, d.id, 1)); break;
      case 'roff': shut(s => H.toggleRound(s, d.id)); break;
      case 'rdel': { const r = H.round(S, d.id); confirmThen('Supprimer cette manche ?', 'Le thème et ses extraits seront perdus.', 'Supprimer', () => commit(s => H.removeRound(s, r.id)).then(ok => { if (ok) r.ex.forEach(dropSound); })); break; }
      case 'idea': addIdea(+d.i); break;
      case 'export': exportFile(); break;
      case 'delask': confirmThen('Supprimer ce Listen Hit ?', 'Toutes ses manches seront perdues, pour tout le monde.', 'Tout supprimer', () => { S.rounds.forEach(r => r.ex.forEach(x => { if (x && x.k === 'f') N.drop(room, x.ref); })); S.teams.forEach(t => room.pub('n-' + t.id, null)); const c = code; room.remove(); forget(c); if (code) leave(); }); break;
      // équipes
      case 'newteam': ask('Nom de l’équipe', '', H.NOMS.find(n => !S.teams.some(t => t.name === n)) || '', n => { const id = 't' + rnd(6); commit(s => { H.addTeam(s, id, n); H.pickTeam(s, myId, id); }); }); break;
      case 'jointeam': commit(s => H.pickTeam(s, myId, d.id)); break;
      case 'luck': commit(s => H.luck(s, myId)); break;
      case 'drawask': ui.nt = 0; ui.pk = null; ui.sheet = { k: 'draw' }; render(); break;
      case 'pk': {
        const one = ui.pk; ui.pk = one === d.id ? null : one && H.player(S, one) ? null : d.id;
        if (one && one !== d.id && !ui.pk && !H.pairs(S).some(p => p.includes(one) && p.includes(d.id))) commit(s => H.togglePair(s, one, d.id)); else render();
        break;
      }
      case 'pair': commit(s => H.togglePair(s, d.id, d.t)); break;
      case 'nt': ui.nt = +d.v; render(); break;
      case 'draw': { const n = ui.nt; shut(s => H.draw(s, n)); break; }
      case 'dealfree': commit(s => H.dealFree(s)); break;
      case 'put': shut(s => H.setTeam(s, d.id, d.t || null)); break;
      case 'leaveteam': shut(s => H.pickTeam(s, myId, null)); break;
      case 'tname': ask('Nom de l’équipe', H.team(S, d.id).name, '', n => commit(s => H.renameTeam(s, d.id, n))); break;
      case 'kick': shut(s => H.removePlayer(s, d.id)); break;
      case 'tdel': shut(s => H.removeTeam(s, d.id)); break;
      // partie : animateur
      case 'start': {
        const go = () => { if (S.settings.son !== 'tv') player.unlock(); commit((s, n) => H.start(s, n, myId)); };
        if (S.paused) confirmThen('Lancer une nouvelle partie ?', 'La partie en pause sera abandonnée, avec ses scores.', 'Nouvelle partie', go); else go();
        break;
      }
      case 'next': { const st = d.st; commit((s, n) => { const g = s.game; if (!g || g.r + g.phase + g.step !== st) return false; H.next(s, n); }); break; }
      case 'more': { const st = d.st; commit((s, n) => { const g = s.game; if (!g || g.r + g.phase + g.step !== st) return false; H.more(s, n); }); break; }
      case 'scores': ui.sheet = { k: 'scores' }; render(); break;
      case 'board': { const on = d.v === '1'; ui.sheet = null; commit(s => H.setBoard(s, on)); break; }
      case 'bv': document.getElementById('bv').value = d.v; break;
      case 'bonus': { const k = Math.round(parseFloat(val('bv').replace(',', '.')) * 100) / 100; if (!(k > 0 && k <= 99)) return toast('Écris un nombre de points, par exemple 0,5.'); commit(s => H.addBonus(s, d.id, d.v === '1' ? k : -k)); break; }
      case 'pauseask': confirmThen('Mettre la partie en pause ?', 'Manche, scores et réponses sont gardés. Tu reprendras quand tu veux, même un autre jour.', 'Mettre en pause', () => commit((s, n) => H.pause(s, n)).then(ok => { if (ok) { ui.tab = 'm'; ui.edit = null; render(); toast('Partie en pause.'); } })); break;
      case 'resume': if (S.settings.son !== 'tv') player.unlock(); commit((s, n) => H.resume(s, n, myId)); break;
      case 'dropask': confirmThen('Abandonner la partie en pause ?', 'Ses scores seront perdus, tes manches sont gardées.', 'Abandonner', () => commit(s => H.dropPaused(s))); break;
      case 'back': {
        const g = S.game, n = g.undo && g.undo.length, k = g.r + g.phase + g.step;
        const go = () => commit((s, t) => { const x = s.game; if (!x || !x.undo || x.undo.length !== n || x.r + x.phase + x.step !== k) return false; H.back(s, t); }).then(ok => { if (ok && S.game) toast('Retour : ' + (S.game.phase === 'intro' ? 'début de la manche ' + (S.game.r + 1) : S.game.phase === 'reveal' ? 'thème de la manche ' + (S.game.r + 1) + ' révélé' : 'extrait ' + (S.game.step + 1)) + '.'); });
        if (g.phase === 'step' && Object.keys(H.hist(S).acts[g.step]).length) confirmThen('Revenir en arrière ?', 'Les réponses déjà données pour l’extrait ' + (g.step + 1) + ' seront effacées.', 'Revenir', go); else go();
        break;
      }
      case 'hide': ui.hide = !ui.hide; render(); break;
      case 'time': commit((s, n) => H.addTime(s, +d.v, n)); break;
      case 'replay': commit((s, n) => H.replay(s, +d.i, n)); break;
      case 'silence': commit(s => H.silence(s)); break;
      case 'undo': commit(s => H.undo(s, d.id)); break;
      case 'forp': { const v = val('forx'); if (!v) return toast('Écris leur proposition.'); shut((s, n) => H.act(s, sh.id, 'p', v, myId, n)); break; }
      case 'fori': shut((s, n) => H.act(s, sh.id, 'i', '', myId, n)); break;
      case 'forn': shut((s, n) => H.act(s, sh.id, 'x', '', myId, n)); break;
      case 'judge': commit(s => H.judge(s, d.id, d.v === '1')); break;
      case 'pts': commit(s => H.setPts(s, d.id, d.v)); break;
      case 'revealask': confirmThen('Révéler le thème ?', 'Les extraits restants ne seront pas joués.', 'Révéler', () => commit((s, n) => H.reveal(s, n))); break;
      case 'stopask': confirmThen('Arrêter la partie ?', 'Les scores seront perdus, tes manches sont gardées.', 'Arrêter', () => commit(s => H.stop(s))); break;
      case 'stop': commit(s => H.stop(s)); break;
      case 'unlock': player.unlock(); render(); break;
      case 'mute': player.mute(); render(); break;
      // partie : équipe
      case 'propask': { const v = ui.rp.trim(); if (!v) return toast('Écris votre proposition.'); confirmThen('Proposer « ' + v + ' » ?', 'C’est la réponse de toute l’équipe pour cet extrait. Vous n’aurez pas l’indice.', 'Envoyer', () => commit((s, n) => H.act(s, team(), 'p', v, myId, n)).then(ok => { if (ok) { ui.rp = ''; render(); } })); break; }
      case 'hintask': confirmThen('Demander l’indice ?', 'Vous verrez le titre et l’auteur de cet extrait, mais vous ne pourrez pas proposer de thème avant le prochain.', 'Voir l’indice', () => commit((s, n) => H.act(s, team(), 'i', '', myId, n))); break;
      case 'pass': confirmThen('Passer cet extrait ?', 'Ton équipe ne propose rien et ne prend pas l’indice.', 'Passer', () => commit((s, n) => H.act(s, team(), 'x', '', myId, n))); break;
    }
  }

  /* ---------- Nouvelle version du site ----------
     Une page restée ouverte se recharge seule si rien n'est en cours ; pendant l'écriture d'une manche, un bandeau le propose ; en partie, on attend la fin. */
  const VER = (document.querySelector('meta[name="version"]') || {}).content;
  let newVer = null, verAt = 0;
  async function checkVersion() {
    if (document.hidden) return;
    if (!newVer && Date.now() - verAt > 60000) {
      verAt = Date.now();
      try {
        const r = await fetch(location.pathname, { cache: 'no-store' }), m = r.ok && /<meta name="version" content="(\w+)"/.exec(await r.text());
        if (m && m[1] !== VER) newVer = m[1];
      } catch (e) {}
    }
    const bar = document.querySelector('.maj');
    if (!newVer || (S && S.game) || Atelier.isOpen) { if (bar) bar.remove(); return; }
    const f = document.activeElement, typing = f && /^(INPUT|TEXTAREA)$/.test(f.tagName);
    let tried = null; try { tried = sessionStorage.getItem('lh.maj'); } catch (e) { tried = newVer; }
    if (tried !== newVer && !ui.edit && !ui.sheet && !ui.busy && !typing) { sessionStorage.setItem('lh.maj', newVer); location.reload(); return; }
    if (bar) return;
    const b = document.createElement('div'); b.className = 'maj'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>Nouvelle version du jeu</span><button class="btn-main">Recharger</button>';
    b.querySelector('button').onclick = () => (ui.edit ? saveEdit() : Promise.resolve(true)).then(ok => { if (ok) location.reload(); });
    document.body.appendChild(b);
  }
  setInterval(checkVersion, 15000);
  document.addEventListener('visibilitychange', checkVersion);

  // démarrage : lien #CODE (et ?orga=CLÉ pour un animateur)
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (h.length >= 4 && h.length <= 6 && (orga || store.get('name', '') || list().some(x => x.c === h))) enterRoom(h, orga ? null : store.get('name', '') || null);
  else render();
  window.__lh = { get state() { return S; }, myId, player, get room() { return room; } };
}
