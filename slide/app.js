/* À qui la slide ? — interface téléphone : préparation et pilotage (animateur), votes (invités). */
{
  const C = window.Slide, qs = new URLSearchParams(location.search), ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PFX = 'slide.' + (qs.get('id') ? qs.get('id') + '.' : ''); // ?id= sépare la mémoire (tests à plusieurs onglets)
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PFX + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch (e) {} }
  };
  const rnd = n => Array.from({ length: n }, () => ALPHA[Math.random() * ALPHA.length | 0]).join('');
  let myId = qs.get('id') || store.get('id', null); if (!myId) { myId = rnd(12); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, orga = qs.get('orga'), animKey = '';
  let ui = { sheet: null, tab: 's', edit: null, see: false, sending: null };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const now = () => Sync.now(), clone = o => JSON.parse(JSON.stringify(o)), s_ = n => n > 1 ? 's' : '';
  const host = () => !!S && C.isHost(S, myId), me = () => S && C.player(S, myId);
  const mine = () => { const p = me(); return p && p.g && C.guest(S, p.g); };
  const pts = n => n + ' point' + s_(n);
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const album = Photos.Album(() => render());

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (S) { forget(code); toast('Cette soirée a été supprimée.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast('Partie introuvable : vérifie le code.'); leave(); return;
    }
    if (pendingCreate) { if (s.key !== pendingCreate.key) { const n = pendingCreate.players[0].name; pendingCreate = null; createRoom(n); return; } pendingCreate = null; }
    const old = S; S = s;
    if (orga) { const k = orga; orga = null; if (!host()) commit(st => C.addHost(st, myId, k, store.get('name', ''))).then(ok => { if (ok) toast('Tu es animateur de cette soirée.'); }); }
    if (old && C.stage(old) !== C.stage(s)) {
      ui.see = false; window.scrollTo(0, 0);
      const g = mine(), G = s.game; if (g && G) vib(G.phase !== 'board' && G.phase !== 'end' && old.game && old.game.r === G.r && C.foundAt(s, G.r, g.id) >= 0 && C.foundAt(old, G.r, g.id) < 0 ? [70, 50, 70, 50, 140] : 40);
    }
    if (me()) remember();
    render();
  }
  function commit(fn) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = clone(cur); if (fn(next, now()) === false) throw { silent: true };
      next.v = cur.v + 1; next.ts = Date.now(); return next;
    }).then(r => {
      if (!r.ok) { if (!r.error || !r.error.silent) toast(r.error && r.error.user ? r.error.message : 'Pas enregistré : vérifie ta connexion et réessaie.'); return false; }
      return true;
    });
  }
  const list = () => store.get('list', []);
  function remember() { const o = { c: code, nom: S.nom, h: host() ? 1 : 0, n: S.slides.length }, l = list(); if (JSON.stringify(l[0]) !== JSON.stringify(o)) store.set('list', [o].concat(l.filter(x => x.c !== code)).slice(0, 10)); }
  function forget(c) { store.set('list', list().filter(x => x.c !== c)); }
  function pageUrl(p) { const q = new URLSearchParams(location.search); q.delete('orga'); for (const k in p || {}) if (p[k] == null) q.delete(k); else q.set(k, p[k]); const s = q.toString(); return location.pathname + (s ? '?' + s : ''); }
  function createRoom(name) { const c = rnd(5); enterRoom(c, C.newRoom(c, rnd(16), myId, name, Date.now())); }
  function enterRoom(c, create) {
    if (room) room.close();
    code = c; S = null; pendingCreate = create || null; connected = false; ui = { sheet: null, tab: 's', edit: null, see: false, sending: null };
    history.replaceState(null, '', pageUrl() + '#' + c);
    room = Sync.open(c, { onState, onConn: on => { connected = on; const d = document.querySelector('.dot'); if (d) d.classList.toggle('on', on); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); } });
    album.open(room); render(); keepAwake();
  }
  function leave() { if (room) { room.close(); room = null; } album.open(null); S = null; code = null; ui.sheet = null; ui.edit = null; pendingCreate = null; history.replaceState(null, '', pageUrl()); render(); }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && code) { keepAwake(); if (room) room.reconnect(); } });
  const base = (p) => { const q = new URLSearchParams(location.search); q.delete('id'); q.delete('orga'); for (const k in p || {}) q.set(k, p[k]); return location.origin + location.pathname.replace(/index\.html$/, '') + (q.toString() ? '?' + q : '') + '#' + code; };
  const tvUrl = () => location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code;

  /* ---------- Chrono ---------- */
  const clock = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  let wasOpen = false;
  function ticks() {
    const G = S && S.game; if (!G) return;
    const o = C.open(S, now()); if (o !== wasOpen) { wasOpen = o; render(); return; }
    document.querySelectorAll('[data-until]').forEach(el => { const l = Math.max(0, +el.dataset.until - now()); if (el.tagName === 'I') { el.style.width = Math.min(100, 100 * l / (S.settings.secs * 1000)) + '%'; el.parentNode.classList.toggle('low', l < 6000); } else el.textContent = clock(l); });
  }
  setInterval(ticks, 200);

  /* ---------- Rendu ---------- */
  function render() {
    document.body.classList.toggle('nochat', !!ui.sheet || (host() && !S.game) || !!(S && !mine() && !host()));
    const f = document.activeElement, act = f && f.id && $app.contains(f) ? f.id : null, sel = act && f.selectionStart, keep = {};
    document.querySelectorAll('#app input[id]:not([type=file]),#app textarea[id]').forEach(el => { keep[el.id] = el.value; });
    const sh = document.querySelector('.sheet'), scr = sh && sh.scrollTop;
    let h;
    if (!code) h = home();
    else if (!S) h = topbar() + `<div class="wrap"><p class="mid" style="margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (host()) h = topbar() + `<div class="wrap">${S.game ? game() : ui.edit ? editor() : prep()}</div>`;
    else if (!mine()) h = topbar() + `<div class="wrap">${pick()}</div>`;
    else h = topbar() + `<div class="wrap">${S.game ? game() : lobby()}</div>`;
    if (ui.sheet) h += `<div class="sheet-bg" data-a="close"><div class="sheet" role="dialog">${sheet()}</div></div>`;
    $app.innerHTML = h;
    for (const id in keep) { const el = document.getElementById(id); if (el && el.type !== 'hidden' && (id === act || el.dataset.keep != null)) el.value = keep[id]; }
    if (scr) { const e = document.querySelector('.sheet'); if (e) e.scrollTop = scr; }
    if (act) { const el = document.getElementById(act); if (el) { el.focus({ preventScroll: true }); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) {} } }
    const q = document.getElementById('qrimg'); if (q) try { const c = qrcode(0, 'M'); c.addData(base()); c.make(); q.src = c.createDataURL(6, 2); } catch (e) { q.classList.add('hidden'); }
    animKey = S ? C.stage(S) : '';
  }
  function topbar() {
    const g = S && mine();
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie, code ${esc(code)}"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${g ? `<b>${esc(g.name)}${S.game ? ' · ' + C.score(S, g.id) + '&nbsp;pt' + s_(C.score(S, g.id)) : ''}</b>` : host() ? '<b>Animateur</b>' : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }
  function home() {
    const name = store.get('name', ''), h = (location.hash || '').replace('#', '').toUpperCase(), inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '', l = list();
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><h1>À qui la slide ?</h1><p>Une slide par invité, dévoilée deux indices à la fois. Vote sur ton téléphone : plus tu trouves tôt, plus tu marques.</p></div>
      ${inv ? `<div class="panel invite"><div>Tu es invité·e à rejoindre la partie</div><div class="bigcode">${esc(inv)}</div><input id="jc" type="hidden" value="${esc(inv)}"><button class="btn-main" data-a="join" style="margin-top:10px">Rejoindre la partie</button></div>
      <button class="linkish" data-a="create">Pas invité·e ? Préparer une nouvelle soirée</button>` : `
      ${l.length ? `<div class="panel"><div class="opt-t">Mes soirées</div><ul class="list">${l.map(x => `<li><button class="btn-soft" data-a="open" data-c="${esc(x.c)}"><span class="grow" style="text-align:left">${esc(x.nom)}</span><small>${esc(x.c)}${x.h ? ' · ' + x.n + ' slide' + s_(x.n) : ''}</small></button></li>`).join('')}</ul></div>` : ''}
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de la partie, ou ouvre le lien reçu.</p><div class="row"><input id="jc" data-keep maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="ABCDE" aria-label="Code de la partie" data-enter="join" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-dark" style="width:auto" data-a="join">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Animer</div><p class="opt-d">Prépare les slides des invités, elles restent là jusqu’à la soirée.</p><button class="btn-main" data-a="create">Préparer une soirée</button><label class="linkish btn file">Reprendre depuis un fichier<input type="file" id="imp" accept=".json,application/json"></label></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button></div>`;
  }
  // « Qui es-tu ? »
  function pick() {
    const free = S.guests.filter(g => !C.taken(S, g.id)), used = S.guests.filter(g => C.taken(S, g.id));
    return `<h2 style="font-size:34px;margin-top:14px">Qui es-tu ?</h2>${free.length ? `<div class="names">${free.map(g => `<button data-a="sit" data-id="${g.id}">${esc(g.name)}</button>`).join('')}</div>` : ''}
      <div class="panel"><label for="jn" style="margin-top:0">${S.guests.length ? 'Pas dans la liste ? Ton prénom' : 'Ton prénom'}</label><div class="row"><input id="jn" data-keep maxlength="18" autocomplete="given-name" value="${esc(store.get('name', ''))}" placeholder="ex. Camille" data-enter="sitnew"><button class="btn-dark" style="width:auto" data-a="sitnew">Entrer</button></div></div>
      ${used.length ? `<p class="small" style="margin:0 0 8px">Déjà entrés. C’est toi, avec un autre téléphone ? Touche ton prénom.</p><div class="names">${used.map(g => `<button data-a="takeask" data-id="${g.id}" style="background:var(--soft)">${esc(g.name)}</button>`).join('')}</div>` : ''}${host() ? '<button class="linkish" data-a="close">Annuler</button>' : ''}`;
  }
  const whos = () => { const l = C.seated(S); return `<h2>${l.length} joueur${s_(l.length)} dans la partie</h2><div class="chips">${l.map(g => `<span class="tag" style="background:var(--card);font-size:16px;padding:7px 14px">${esc(C.whoName(S, g))}</span>`).join('') || '<span>Personne pour l’instant.</span>'}</div>`; };
  function lobby() { return `<h2 style="font-size:34px;margin-top:14px">${esc(S.nom)}</h2><p style="font-size:18px;margin:0">C’est bon, ${esc(mine().name)}, tu es dans la partie. Regarde la télé, ça va commencer.</p>${whos()}<button class="linkish" data-a="stand" style="margin-top:16px">Ce n’est pas moi, changer de prénom</button>`; }

  /* ---------- Animateur : préparation ---------- */
  function prep() {
    const tab = (k, l) => `<button class="${ui.tab === k ? 'on' : ''}" data-a="tab" data-v="${k}">${l}</button>`, ok = C.playable(S).length, fakes = S.slides.filter(x => x.who === C.FAKE).length;
    let h = `<div class="tabs">${tab('s', 'Slides (' + S.slides.length + ')')}${tab('e', 'Invités (' + S.guests.length + ')')}${tab('r', 'Réglages')}</div>`;
    if (ui.tab === 's') {
      album.want(S.slides.map(x => x.c[4].img));
      h += S.slides.map((x, i) => {
        const m = C.missing(S, x), im = x.c[4].img && album.get(x.c[4].img);
        return `<div class="sl ${x.off ? 'off' : ''}">${im ? `<img class="th" src="${im}" alt="">` : `<span class="th">${i + 1}</span>`}<button class="go" data-a="edit" data-id="${x.id}"><span><b>${i + 1}. ${x.who === C.FAKE ? 'Slide factice' : x.who ? esc(C.whoName(S, x.who)) : 'À qui ?'}</b><small class="${m.length ? 'ko' : 'mut'}">${x.off ? 'Mise de côté' : m.length ? 'Il manque ' + esc(m.length > 2 ? m.length + ' éléments' : m.join(' et ')) : 'Prête'}</small></span></button><button class="ico" style="background:var(--soft)" data-a="smenu" data-id="${x.id}" aria-label="Options">⋯</button></div>`;
      }).join('') || `<div class="panel"><div class="opt-t">Ta première slide</div><p class="opt-d">Un prénom, quatre indices et une photo d’enfance. Ajoute aussi quelques slides factices, qui ne sont à personne.</p></div>`;
      h += `<div class="stack"><button class="${ok ? 'btn-dark' : 'btn-main'}" data-a="new">Ajouter une slide</button><button class="btn-line" data-a="newfake">Ajouter une slide factice</button></div>`;
    }
    if (ui.tab === 'e') h += `<div class="panel mid"><div>Les invités scannent ou tapent le code</div><img class="qr" id="qrimg" alt="QR code pour rejoindre"><div class="bigcode">${esc(code)}</div><button class="btn-soft" data-a="share">Partager le lien</button></div>
      <div class="panel"><div class="opt-t">La liste des votes</div><p class="opt-d">Tout le monde peut voter pour ces prénoms, plus « slide factice ». Vert : son téléphone est connecté.</p><div class="chips">${S.guests.map(g => `<button class="chip" ${C.taken(S, g.id) ? 'style="background:var(--g);color:#fff"' : ''} data-a="gmenu" data-id="${g.id}">${esc(g.name)}</button>`).join('')}</div>
      <div class="row" style="margin-top:12px"><input id="gn" data-keep maxlength="18" autocomplete="off" placeholder="Prénom" aria-label="Ajouter un invité" data-enter="gadd"><button class="btn-dark" style="width:auto" data-a="gadd">Ajouter</button></div></div>
      <div class="panel"><div class="opt-t">${mine() ? 'Tu votes en tant que ' + esc(mine().name) : 'Tu veux voter aussi ?'}</div><p class="opt-d">${mine() ? 'Tu verras les boutons d’animation sous tes votes. La réponse reste cachée.' : 'Tu pourras animer et jouer sur le même téléphone.'}</p>${mine() ? '<button class="btn-soft" data-a="stand">Animer sans voter</button>' : '<button class="btn-soft" data-a="pickme">Jouer aussi</button>'}</div>`;
    if (ui.tab === 'r') {
      const st = S.settings, chip = (k, v, l) => `<button class="chip ${st[k] === v ? 'on' : ''}" data-a="set" data-k="${k}" data-v="${v}">${l}</button>`;
      h += `<div class="panel"><label for="nom" style="margin-top:0">Nom de la soirée</label><input id="nom" maxlength="40" value="${esc(S.nom)}">
        <div class="lb">Temps de vote à chaque étape</div><div class="chips">${C.SECS.map(v => chip('secs', v, v ? v + ' s' : 'Sans chrono')).join('')}</div>
        <div class="lb">Ordre des slides</div><div class="chips">${chip('mix', 1, 'Au hasard')}${chip('mix', 0, 'Celui de la liste')}</div></div>
        <div class="panel"><div class="opt-t">Les indices</div><p class="opt-d">1 et 2 pour 3 points, 3 et 4 pour 2 points, 5 pour 1 point.</p>${C.LABELS.map((_, i) => `<label for="lb${i}">Indice ${i + 1}</label><input id="lb${i}" data-label="${i}" maxlength="40" value="${esc(C.label(S, i))}">`).join('')}</div>
        <div class="panel"><div class="opt-t">Sauvegarde</div><p class="opt-d">Un fichier avec les textes et les photos, à garder chez toi.</p><div class="stack"><button class="btn-dark" data-a="export" ${S.slides.length ? '' : 'disabled'}>Télécharger les slides</button><label class="btn btn-soft file">Ajouter les slides d’un fichier<input type="file" id="imp" accept=".json,application/json"></label></div></div>
        <div class="stack"><button class="btn-dark" data-a="orgalink">Lien pour un autre animateur</button><button class="btn-line" data-a="delask">Supprimer la soirée et les photos</button></div>`;
    }
    const n = C.seated(S).length;
    return h + `<div class="foot"><div class="row"><button class="btn-dark" data-a="tv" style="width:auto;min-height:56px">Écran TV</button><button class="btn-main" data-a="start" ${ok ? '' : 'disabled'}>Lancer (${ok} slide${s_(ok)})</button></div><p class="small mid" style="margin:6px 0 0">${n} téléphone${s_(n)} connecté${s_(n)}, ${fakes} slide${s_(fakes)} factice${s_(fakes)}</p></div>`;
  }
  function editor() {
    const e = ui.edit;
    return `<div class="row" style="margin:4px 0 6px"><button class="ico" data-a="editback" aria-label="Retour sans enregistrer">←</button><h2 style="margin:0">${e.fake ? 'Slide factice' : C.slide(S, e.id) ? 'Modifier la slide' : 'Nouvelle slide'}</h2></div>
      ${e.fake ? '' : `<label for="en">À qui est-elle ?</label><input id="en" maxlength="18" autocomplete="off" value="${esc(e.name)}" placeholder="Prénom" list="gl"><datalist id="gl">${S.guests.map(g => `<option value="${esc(g.name)}">`).join('')}</datalist>`}
      <button class="linkish" data-a="fake">${e.fake ? 'En faire la slide d’un invité' : 'En faire une slide factice'}</button>
      ${e.c.map((c, i) => { const im = c.img && album.get(c.img); return `<div class="clue-ed"><label for="ec${i}">${i + 1}. ${esc(C.label(S, i))}</label><textarea id="ec${i}" data-clue="${i}" rows="1" maxlength="160" placeholder="${i === 4 ? 'Légende (facultatif)' : 'Texte'}">${esc(c.t)}</textarea>
        ${c.img ? im ? `<img src="${im}" alt="">` : '<p class="small">Photo en cours de chargement…</p>' : ''}
        <div class="row" style="margin-top:10px"><label class="btn sm file" style="margin:0;${i === 4 && !c.img ? 'background:var(--ink);color:var(--card)' : ''}">${ui.sending === i ? 'Envoi…' : c.img ? 'Changer la photo' : 'Ajouter une photo'}<input type="file" accept="image/*" data-pic="${i}"></label>${c.img ? `<button class="sm" data-a="unpic" data-i="${i}">Enlever</button>` : ''}</div></div>`; }).join('')}
      <div class="foot"><button class="btn-main" data-a="editok">Enregistrer</button></div>`;
  }
  let drops = []; // photos remplacées, effacées une fois la slide enregistrée
  function openEdit(x, fake) { drops = []; ui.edit = x ? { id: x.id, fake: x.who === C.FAKE, name: x.who && x.who !== C.FAKE ? C.whoName(S, x.who) : '', c: clone(x.c) } : Object.assign(C.blank(), { fake: !!fake, name: '' }); album.want(ui.edit.c.map(c => c.img)); render(); window.scrollTo(0, 0); }
  async function addPic(i, file) {
    if (ui.sending != null) return; ui.sending = i; render();
    try { const d = await Photos.shrink(file), id = C.uid(), e = ui.edit; if (!await album.put(id, d)) throw { user: true, message: 'La photo n’a pas pu être envoyée. Réessaie.' }; if (e.c[i].img) drops.push(e.c[i].img); e.c[i].img = id; }
    catch (er) { toast(er && er.user ? er.message : 'La photo n’a pas pu être envoyée.'); }
    ui.sending = null; render();
  }

  /* ---------- Partie ---------- */
  function dias(all, part) { // part : 'new' ou 'old', pour glisser les votes entre la photo et les anciens indices
    const G = S.game, x = C.cur(S), k = all ? 2 : G.step, fresh = animKey !== C.stage(S);
    const ids = C.STEPS.slice(part === 'new' ? k : 0, part === 'old' ? k : k + 1).flat(); album.want(ids.map(i => x.c[i].img));
    return `<div class="dias">${ids.slice().sort((a, b) => stepOf(b) - stepOf(a) || a - b).map(i => { const c = x.c[i], im = c.img && album.get(c.img), nw = !all && stepOf(i) === k; if (!c.t && !c.img) return '';
      return `<div class="dia ${i === 4 ? 'big' : ''} ${nw ? fresh ? 'pop' : '' : 'old'}"><div class="win ${c.img ? 'pic' : ''}">${c.img ? im ? `<img src="${im}" alt="${esc(C.label(S, i))}">` : '<span>Chargement…</span>' : ''}${c.t ? `<span>${esc(c.t)}</span>` : ''}</div><small>${esc(C.label(S, i))}</small></div>`; }).join('')}</div>`;
  }
  const stepOf = i => i === 4 ? 2 : i >> 1;
  function game() {
    const G = S.game, g = mine(), H = host(), f = g ? C.foundAt(S, G.r, g.id) : -1, x = C.cur(S), own = g && x.who === g.id;
    if (G.phase === 'end') return endView();
    let h = `<div class="row" style="margin:2px 0 8px"><b class="grow">Slide ${G.r + 1} sur ${G.order.length}</b>${G.phase === 'step' ? `<span class="tag" style="background:var(--ink);color:var(--card)">${pts(C.PTS[G.step])}</span>` : ''}</div>`;
    if (G.phase === 'board') h += `<h2 style="font-size:32px;margin-top:4px">Classement</h2><div class="panel">${ranks()}</div>`;
    else if (G.phase === 'reveal') {
      h += `<div class="rev pop ${x.who === C.FAKE ? 'fk' : ''}">${x.who === C.FAKE ? '<div class="disp">Slide factice !</div><div>Elle n’est à personne.</div>' : `<div>C’est la slide de</div><div class="disp">${esc(C.whoName(S, x.who))}</div>`}</div>`;
      if (g) h += own ? '<div class="ban"><p style="margin:0">C’était la tienne : pas de points sur celle-ci.</p></div>' : f >= 0 ? `<div class="ban ok"><div class="disp">+ ${pts(C.PTS[f])}</div><p>Trouvé ${['dès les deux premiers indices', 'au quatrième indice', 'grâce à la photo'][f]}.</p></div>` : '<div class="ban ko"><div class="disp">Raté</div><p>La prochaine sera la bonne.</p></div>';
      h += dias(true);
    } else {
      const op = C.open(S, now()), v = g && G.votes[G.r][G.step][g.id], tr = g ? C.tried(S, g.id) : [];
      if (G.end) h += op ? `<div class="clock"><div class="bar"><i data-until="${G.end}"></i></div><b data-until="${G.end}">${clock(G.end - now())}</b></div>` : '<div class="ban ko"><b>Vote fermé</b></div>';
      if (g && !own && f < 0 && G.votes[G.r][G.step - 1] && G.votes[G.r][G.step - 1][g.id]) h += `<div class="ban ko"><b>Raté, ce n’est pas ${tr[tr.length - 1] === C.FAKE ? 'une slide factice' : esc(C.whoName(S, tr[tr.length - 1]))}.</b> Nouvelle chance !</div>`;
      const split = G.step === 2 && g; h += dias(false, split ? 'new' : '');
      if (g && f >= 0) h += `<div class="ban ok ${animKey !== C.stage(S) ? 'pop' : ''}"><div class="disp">Trouvé ! + ${pts(C.PTS[f])}</div><p>C’est ${x.who === C.FAKE ? 'une slide factice' : 'la slide de ' + esc(C.whoName(S, x.who))}. Garde-le pour toi.</p></div>`;
      else if (g) {
        const past = C.past(S), nm = S.guests.slice().sort((a, b) => a.name.localeCompare(b.name, 'fr')).filter(q => !past.includes(q.id) && (own || q.id !== g.id));
        h += `<h2 style="margin:6px 0 ${own ? 4 : 10}px">${v && !op ? 'Ton vote : ' + esc(v === C.FAKE ? 'slide factice' : C.whoName(S, v)) : 'À qui la slide ?'}</h2>${own ? '<p class="small" style="margin:0 0 10px">C’est la tienne : vote au hasard pour brouiller les pistes, ça ne compte pas.</p>' : ''}
          <div class="names">${nm.map(q => `<button class="${v === q.id ? 'on' : tr.includes(q.id) ? 'no' : ''}" aria-pressed="${v === q.id}" data-a="vote" data-v="${q.id}" ${!op || (tr.includes(q.id) && !own) ? 'disabled' : ''}>${esc(q.name)}</button>`).join('')}<button class="fake ${v === C.FAKE ? 'on' : tr.includes(C.FAKE) ? 'no' : ''}" aria-pressed="${v === C.FAKE}" data-a="vote" data-v="x" ${!op || (tr.includes(C.FAKE) && !own) ? 'disabled' : ''}>Personne, slide factice</button></div>
          ${v && op ? '<p class="mid small" style="margin:10px 0 0">Vote enregistré. Tu peux encore changer d’avis.</p>' : ''}`;
      }
      if (split) h += '<div style="height:14px"></div>' + dias(false, 'old');
    }
    if (H) {
      const p = G.phase === 'step' ? C.progress(S) : null, last = G.r + 1 >= G.order.length;
      const lab = p ? ['Indices 3 et 4', 'La photo', 'Révéler la réponse'][G.step] : G.phase === 'reveal' ? 'Voir le classement' : last ? 'Le podium' : 'Slide suivante';
      h += `<div class="ctl">${p ? `<div class="row" style="margin-bottom:10px"><b class="grow">${p.n} vote${s_(p.n)} sur ${p.of}${p.found ? ', ' + p.found + ' déjà trouvé' + s_(p.found) : ''}</b>${ui.see ? `<b>${x.who === C.FAKE ? 'Factice' : esc(C.whoName(S, x.who))}</b>` : '<button class="sm" data-a="see">Voir la réponse</button>'}</div>` : ''}
        <button class="btn-main" data-a="next" data-st="${C.stage(S)}">${lab}</button><div class="row" style="margin-top:10px">${C.canBack(S) ? '<button class="btn-soft" data-a="back">← Revenir</button>' : ''}${p && G.end ? '<button class="btn-soft" data-a="time">+ 15 s</button>' : ''}</div></div>`;
    }
    return h;
  }
  function ranks() { const g = mine(); return `<ul class="list">${C.ranking(S).map(x => `<li class="${g && x.g === g.id ? 'meli' : ''}"><span class="score mut" style="width:30px">${x.rk}</span><span class="grow"><b>${esc(x.name)}</b></span>${x.plus ? `<b style="color:var(--g)">+${x.plus}</b>` : ''}<span class="score">${x.n}</span></li>`).join('')}</ul>`; }
  function endView() {
    const rk = C.ranking(S), top = rk.filter(x => x.rk === 1);
    return `<div class="rev pop"><div>${top.length > 1 ? 'Égalité en tête' : 'Victoire de'}</div><div class="disp">${top.map(x => esc(x.name)).join(', ')}</div></div><div class="panel">${ranks()}</div>${host() ? '<div class="stack"><button class="btn-line" data-a="back">← Revenir à la dernière slide</button><button class="btn-dark" data-a="stopask">Terminer et revenir à la préparation</button></div>' : '<p class="mid">Merci d’avoir joué, bonne soirée !</p>'}`;
  }

  /* ---------- Fenêtres ---------- */
  function sheet() {
    const s = ui.sheet, x = '<button class="btn-line" data-a="close">Annuler</button>';
    if (s.k === 'wait') return `<h2>${esc(s.text)}</h2>`;
    if (s.k === 'pick') return pick();
    if (s.k === 'rules') return `<h2>Comment on joue</h2><p><b>Le but.</b> Chaque slide décrit un des invités. Devine à qui elle est. Attention, certaines slides sont factices et ne sont à personne.</p>
      <p><b>Trois essais.</b> Deux indices, tu votes. Deux de plus, tu votes encore. Puis la photo d’enfance et un dernier vote.</p><p><b>Les points.</b> Trouvé au 1er essai : 3 points. Au 2e : 2. À la photo : 1. Se tromper ne coûte rien. Reconnaître une slide factice rapporte autant.</p>
      <p><b>Ta propre slide</b> ne te rapporte rien. Vote au hasard et garde ton sérieux.</p><button class="btn-dark" data-a="close">Compris</button>`;
    if (s.k === 'menu') return `<h2>${esc(S ? S.nom : code)}</h2><div class="stack"><button class="btn-soft" data-a="share">Partager le lien de la partie</button><button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>${mine() && !host() ? '<button class="btn-soft" data-a="stand">Changer de prénom</button>' : ''}${host() && S.game ? '<button class="btn-soft" data-a="stopask">Arrêter la partie</button>' : ''}${host() && S.game && !mine() ? '<button class="btn-soft" data-a="pickme">Voter aussi</button>' : ''}<button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p>${esc(s.text)}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok)}</button>${x}</div>`;
    if (s.k === 'smenu') { const o = C.slide(S, s.id); if (!o) return x; return `<h2>${o.who ? o.who === C.FAKE ? 'Slide factice' : esc(C.whoName(S, o.who)) : 'Slide sans prénom'}</h2><div class="stack"><button class="btn-soft" data-a="edit" data-id="${o.id}">Modifier</button><div class="row"><button class="btn-soft" data-a="mv" data-id="${o.id}" data-d="-1">Monter</button><button class="btn-soft" data-a="mv" data-id="${o.id}" data-d="1">Descendre</button></div><button class="btn-soft" data-a="soff" data-id="${o.id}">${o.off ? 'Remettre dans la partie' : 'Mettre de côté (invité absent)'}</button><button class="btn-soft" data-a="sdel" data-id="${o.id}">Supprimer</button>${x}</div>`; }
    if (s.k === 'gmenu') { const g = C.guest(S, s.id); if (!g) return x; return `<h2>${esc(g.name)}</h2><label for="grn">Prénom</label><input id="grn" data-keep maxlength="18" value="${esc(g.name)}" data-enter="gren"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="gren" data-id="${g.id}">Renommer</button>${C.taken(S, g.id) ? `<button class="btn-soft" data-a="gfree" data-id="${g.id}">Libérer ce prénom (mauvais téléphone)</button>` : ''}<button class="btn-soft" data-a="gdel" data-id="${g.id}">Retirer de la liste</button>${x}</div>`; }
    return x;
  }
  const ask = (title, text, ok, fn) => { ui.sheet = { k: 'confirm', title, text, ok, fn }; render(); };
  async function share(url, text) {
    if (navigator.share) try { await navigator.share({ title: 'À qui la slide ?', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié'); } catch (e) { toast(url); }
  }

  /* ---------- Fichier ---------- */
  async function exportFile() {
    if (window.AppliJeux) { toast('L’appli Android ne sait pas enregistrer ce fichier : ouvre le site dans Chrome.'); return; }
    ui.sheet = { k: 'wait', text: 'Préparation du fichier…' }; render();
    const ids = C.refs(S), lost = await album.load(ids), ph = {}; ids.forEach(i => { ph[i] = album.get(i); });
    ui.sheet = null; render();
    const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(C.toFile(S, ph))], { type: 'application/json' }));
    a.href = u; a.download = 'a-qui-la-slide-' + code + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
    if (lost) toast(lost + ' photo' + s_(lost) + ' manquante' + s_(lost) + ' dans le fichier.');
  }
  let incoming = null;
  async function importFile(file) {
    let o; try { o = C.fromFile(JSON.parse(await file.text())); } catch (e) { toast(e && e.user ? e.message : 'Ce fichier ne se lit pas.'); return; }
    if (!code) { incoming = o; createRoom(store.get('name', '')); } else load(o);
  }
  async function load(o) {
    ui.sheet = { k: 'wait', text: 'Chargement des slides…' }; render();
    for (const id in o.photos) { let d = o.photos[id]; if (d.length > 330000) d = await Photos.shrink(d); if (!await album.put(id, d)) { ui.sheet = null; render(); toast('Une photo n’a pas pu être envoyée. Vérifie ta connexion et recommence.'); return; } }
    const ok = await commit(s => { o.slides.forEach(x => { C.saveSlide(s, x); if (x.off) C.slide(s, x.id).off = 1; }); o.invites.forEach(n => C.addGuest(s, n)); if (o.labels) s.settings.labels = o.labels; });
    ui.sheet = null; render(); if (ok) toast(o.slides.length + ' slide' + s_(o.slides.length) + ' ajoutée' + s_(o.slides.length));
  }
  setInterval(() => { if (incoming && S && host()) { const o = incoming; incoming = null; load(o); } }, 300);

  /* ---------- Actions ---------- */
  const val = id => { const e = document.getElementById(id); return e ? e.value : ''; };
  const sitDone = ok => { if (ok) { ui.sheet = null; store.set('name', (mine() || {}).name || ''); render(); } };
  const A = {
    create() { createRoom(store.get('name', '')); },
    join() { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) { toast('Entre le code de la partie.'); return; } enterRoom(c); },
    open(d) { enterRoom(d.c); },
    sit(d) { commit(s => C.sit(s, myId, d.id)).then(sitDone); },
    sitnew() { const n = val('jn'); commit(s => C.sitNew(s, myId, n)).then(sitDone); },
    takeask(d) { const n = C.whoName(S, d.id); ask('Tu es ' + n + ' ?', 'Ce téléphone prendra la place de l’autre, avec ses votes et ses points.', 'Oui, c’est moi', () => commit(s => C.sit(s, myId, d.id)).then(sitDone)); },
    stand() { commit(s => C.stand(s, myId)).then(() => { ui.sheet = null; render(); }); },
    pickme() { ui.sheet = { k: 'pick' }; render(); },
    tab(d) { ui.tab = d.v; render(); window.scrollTo(0, 0); },
    new() { openEdit(null); }, newfake() { openEdit(null, true); },
    edit(d) { ui.sheet = null; openEdit(C.slide(S, d.id)); },
    editback() { ui.edit = null; render(); },
    fake() { ui.edit.fake = !ui.edit.fake; render(); },
    unpic(d) { const c = ui.edit.c[d.i]; drops.push(c.img); c.img = null; render(); },
    editok() { if (ui.sending != null) { toast('Attends la fin de l’envoi de la photo.'); return; } const e = clone(ui.edit), dr = drops; commit(s => C.saveSlide(s, e)).then(ok => { if (!ok) return; dr.forEach(album.drop); drops = []; ui.edit = null; render(); }); },
    smenu(d) { ui.sheet = { k: 'smenu', id: d.id }; render(); },
    mv(d) { commit(s => C.moveSlide(s, d.id, +d.d)); },
    soff(d) { ui.sheet = null; commit(s => { const x = C.slide(s, d.id); if (x.off) delete x.off; else x.off = 1; }).then(render); },
    sdel(d) { const im = C.slide(S, d.id).c.map(c => c.img).filter(Boolean); ask('Supprimer cette slide ?', 'Ses indices et sa photo seront effacés.', 'Supprimer', () => commit(s => C.delSlide(s, d.id)).then(ok => { if (ok) im.forEach(album.drop); })); },
    gadd() { const n = val('gn'), e = document.getElementById('gn'); commit(s => { C.addGuest(s, n); }).then(ok => { if (ok && (document.getElementById('gn') || e)) document.getElementById('gn').value = ''; }); },
    gmenu(d) { ui.sheet = { k: 'gmenu', id: d.id }; render(); },
    gren(d) { const id = d.id || ui.sheet.id, n = val('grn'); commit(s => C.renameGuest(s, id, n)).then(ok => { if (ok) { ui.sheet = null; render(); } }); },
    gfree(d) { ui.sheet = null; commit(s => { const p = C.taken(s, d.id); if (!p) return false; C.stand(s, p.id); }).then(render); },
    gdel(d) { ui.sheet = null; commit(s => C.delGuest(s, d.id)).then(render); },
    set(d) { commit(s => { s.settings[d.k] = +d.v; }); },
    start() { const seats = C.seated(S).length, go = () => commit((s, t) => C.start(s, t)); if (!seats) ask('Lancer sans joueurs ?', 'Aucun téléphone n’est connecté pour l’instant. On peut rejoindre en cours de route.', 'Lancer quand même', go); else go(); },
    next(d) { commit((s, t) => C.stage(s) === d.st ? C.next(s, t) : false); },
    back() { commit((s, t) => C.back(s, t)); },
    time() { commit((s, t) => C.moreTime(s, t, 15)); },
    see() { ui.see = true; render(); },
    vote(d) { const st = C.stage(S); commit((s, t) => C.vote(s, myId, st, d.v, t)).then(ok => { if (ok) vib(25); }); },
    stopask() { ask('Arrêter la partie ?', 'Les scores seront effacés. Les slides restent.', 'Arrêter', () => commit(s => C.stop(s))); },
    delask() { ask('Supprimer la soirée ?', 'Les slides, les photos et les scores seront effacés pour tout le monde.', 'Tout supprimer', async () => {
      const r = room, c = code; await Promise.all(C.refs(S).map(i => r.pub('p-' + i, null)));
      forget(c); S = null; await r.remove(); if (code === c) leave(); toast('Soirée supprimée.');
    }); },
    export: exportFile,
    share() { share(base(), 'Rejoins « ' + (S ? S.nom : 'À qui la slide ?') + ' », code ' + code); },
    orgalink() { share(base({ orga: S.key }), 'Lien d’animateur (à ne pas donner aux joueurs)'); },
    tv() { window.open(tvUrl(), '_blank'); },
    rules() { ui.sheet = { k: 'rules' }; render(); }, menu() { ui.sheet = { k: 'menu' }; render(); },
    close() { ui.sheet = null; render(); }, yes() { const f = ui.sheet.fn; ui.sheet = null; render(); f(); }, leave
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    if (b.classList.contains('sheet-bg') && e.target !== b) return;
    if (b.classList.contains('sheet-bg') && ui.sheet && ui.sheet.k === 'wait') return;
    A[b.dataset.a](b.dataset);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter) { e.preventDefault(); A[e.target.dataset.enter]({}); } if (e.key === 'Escape' && ui.sheet && ui.sheet.k !== 'wait') A.close(); });
  document.addEventListener('input', e => { const t = e.target; if (!ui.edit) return; if (t.id === 'en') ui.edit.name = t.value; else if (t.dataset.clue) ui.edit.c[t.dataset.clue].t = t.value; });
  document.addEventListener('change', e => {
    const t = e.target, f = t.files && t.files[0];
    if (t.dataset.pic && f) addPic(+t.dataset.pic, f);
    else if (t.id === 'imp' && f) importFile(f);
    else if (t.id === 'nom') commit(s => { s.nom = C.cut(t.value, 40) || 'À qui la slide ?'; });
    else if (t.dataset.label) commit(s => { s.settings.labels[+t.dataset.label] = C.cut(t.value, 40); });
  });

  const h0 = Sync.parseHash(location.hash), l0 = h0 && list().find(x => x.c === h0.code);
  if (h0 && (l0 || orga)) enterRoom(h0.code); else render();
  addEventListener('hashchange', () => { const h = Sync.parseHash(location.hash); if (h && h.code !== code) { if (room) { room.close(); room = null; } code = null; S = null; render(); } });
}
