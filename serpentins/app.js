/* Serpentins ! — interface téléphone.
   La salle (joueurs, manches, points) est synchronisée par transactions. Pendant une manche, le téléphone envoie
   seulement « gauche / droite / tout droit » ; l'arbitre (la TV, sinon le téléphone de l'hôte) fait avancer tout le monde
   et publie l'arène, que chaque téléphone affiche en petit. */
{
  const C = window.SP, D = window.SPDraw;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('sp.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('sp.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null };
  let tv = null;            // dernier signe de vie de l'écran TV { dev, ts }
  let lastSim = performance.now(), simRound = null, evSeen = {}, needAt = 0;
  let solo = null;          // entraînement seul : { S, arb, room }
  let dir = 0, sentDir = null, sentAt = 0;
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const sw = col => `<span class="sw" style="background:${C.COLS[col] ? C.COLS[col][0] : '#888'}"></span>`;
  const swId = id => { const p = S && C.player(S, id); return sw(p ? p.col : 7); };

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

  // l'arène : un seul canvas, déplacé dans la page à chaque affichage
  const cv = document.createElement('canvas'); cv.className = 'arena';
  const arena = new D.Arena(cv);

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (S) { toast('La salle a été fermée.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast('Salle introuvable : vérifie le code.'); leave(); return;
    }
    if (pendingCreate) {
      if (s.hostId !== myId) { const c = pendingCreate; pendingCreate = null; createRoom(c.players[0].name); return; }
      pendingCreate = null;
    }
    const old = S; S = s;
    if (pendingName && !C.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => C.join(st, myId, n)).then(ok => { if (!ok) render(); });
      return;
    }
    pendingName = null;
    const r = S.round;
    if (r && (!old || !old.round || old.round.id !== r.id)) { lastSim = performance.now(); dir = 0; sentDir = null; }
    if (r && r.over && old && old.round && old.round.id === r.id && !old.round.over && r.rank && r.rank[0] === myId && r.ids.length > 1) vib([60, 40, 60, 40, 120]);
    render();
  }
  function onSim(m) {
    if (!m) return;
    if (S && S.round && m.r === S.round.id) lastSim = performance.now();
    const need = arena.feed(m);
    if (need && room && performance.now() - needAt > 1500) { needAt = performance.now(); room.pub('need', { r: m.r, id: myId, ts: now() }); }
    events(m);
  }
  // les événements de la manche : élimination, bonus, fin
  function events(m) {
    if (!S || !S.round || m.r !== S.round.id) return;
    const r = S.round, me = r.ids.indexOf(myId), seen = evSeen[m.r] || 0;
    (m.ev || []).forEach(e => {
      if (e.n <= seen) return;
      evSeen[m.r] = Math.max(evSeen[m.r] || 0, e.n);
      if (!seen && m.k > 6) return; // arrivé en cours de route : on ne rejoue pas les anciens
      if (e.k === 'ko' && e.i === me) { vib(300); pop('Touché !', 'warn', e.by === 'mur' ? 'dans le bord' : e.by === 'soi' ? 'dans ta propre trace' : 'dans la trace de ' + C.nameOf(S, r.ids[e.by])); }
      else if (e.k === 'bonus') {
        const B = C.BONUS[e.b]; if (!B) return;
        if (e.i === me) { vib(30); pop(B.ico + ' ' + B.name, '', B.txt); }
        else if (B.who === 'others' && me >= 0) { vib([20, 30, 20]); pop(B.ico + ' ' + B.name, 'warn', 'de ' + C.nameOf(S, r.ids[e.i])); }
        else if (B.who === 'all') pop(B.ico + ' ' + B.name, '', B.txt);
      } else if (e.k === 'end' && me >= 0 && r.ids.length > 1) { if (e.i === me) pop('Dernier en piste !', '', 'la manche est pour toi'); }
    });
  }

  // fn(copie, heure serveur) modifie la copie ; renvoyer false annule sans message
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
  function createRoom(name) { const c = newCode(); enterRoom(c, null, C.newRoom(c, myId, name, Date.now())); }
  let offs = [];
  function enterRoom(c, asName, create) {
    if (room) { offs.forEach(f => f()); room.close(); }
    stopSolo();
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false; arena.reset();
    store.set('room', c);
    if (location.hash !== '#' + c) history.replaceState(null, '', location.pathname + location.search + '#' + c);
    room = Sync.open(c, {
      onState, onConn: on => { connected = on; const d = document.querySelector('.dot'); if (d) d.classList.toggle('on', on); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    offs = [room.sub('sim', onSim), room.sub('snap', s => arena.snap(s)), room.sub('tv', v => { const was = !!tvDev(); tv = v; if (was !== !!tvDev() && !playing()) render(); })];
    render(); keepAwake();
  }
  function leave() {
    if (room) { offs.forEach(f => f()); offs = []; room.close(); room = null; }
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null; tv = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (code || solo)) { keepAwake(); if (room) room.reconnect(); } });

  // l'arbitre : actif seulement si la manche m'est confiée (pas de TV)
  const arb = new SPArbiter({
    room: { pub: (ch, o) => room && room.pub(ch, o), sub: (ch, fn) => room ? room.sub(ch, fn) : () => {} },
    dev: myId, getS: () => S, commit: fn => commit(fn),
    local: () => ({ id: myId, d: dir }), onMsg: m => onSim(m)
  });
  const tvDev = () => tv && tv.dev && now() - (tv.ts || 0) < 6000 ? tv.dev : null;
  setInterval(() => {
    if (!S || !room) return;
    SPChores({ S, dev: myId, isHost: isHost(), isTv: false, tvDev: tvDev(), lastSim, commit });
    sendDir(false);
    tick();
  }, 450);

  /* ---------- Mes commandes ---------- */
  function playing() { const r = S && S.round; return r && !r.over && r.ids.includes(myId) ? r : null; }
  function sendDir(force) {
    const r = playing(); if (!r || !room) return;
    const t = performance.now();
    if (force || dir !== sentDir || t - sentAt > 1500) { sentDir = dir; sentAt = t; room.pub('i-' + myId, { r: r.id, d: dir, ts: now() }); }
  }
  const held = new Map(); // doigt -> côté
  const keys = { l: false, r: false };
  function setDir() {
    let l = keys.l, rr = keys.r;
    held.forEach(v => { if (v < 0) l = true; else rr = true; });
    const d = l && !rr ? -1 : rr && !l ? 1 : 0;
    document.querySelectorAll('.zone').forEach(z => z.classList.toggle('on', (z.dataset.d === '-1' && l) || (z.dataset.d === '1' && rr)));
    if (d !== dir) { dir = d; if (solo) return; sendDir(true); }
  }
  function bindPads(el) {
    const side = e => { const b = el.getBoundingClientRect(); return e.clientX < b.left + b.width / 2 ? -1 : 1; };
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} held.set(e.pointerId, side(e)); setDir(); vib(8); });
    el.addEventListener('pointermove', e => { if (!held.has(e.pointerId)) return; const s = side(e); if (s !== held.get(e.pointerId)) { held.set(e.pointerId, s); setDir(); } });
    const up = e => { if (held.delete(e.pointerId)) setDir(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  const KL = ['ArrowLeft', 'q', 'Q', 'a', 'A'], KR = ['ArrowRight', 'd', 'D'];
  document.addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (KL.includes(e.key)) { keys.l = true; setDir(); e.preventDefault(); } else if (KR.includes(e.key)) { keys.r = true; setDir(); e.preventDefault(); } });
  document.addEventListener('keyup', e => { if (KL.includes(e.key)) { keys.l = false; setDir(); } else if (KR.includes(e.key)) { keys.r = false; setDir(); } });
  window.addEventListener('blur', () => { held.clear(); keys.l = keys.r = false; setDir(); });

  function pop(msg, cls, sub) {
    const el = document.getElementById('pop'); if (!el) return;
    el.innerHTML = esc(msg) + (sub ? `<small>${esc(sub)}</small>` : ''); el.className = 'popmsg show ' + (cls || '');
    clearTimeout(pop.t); pop.t = setTimeout(() => { el.className = 'popmsg'; }, 1600);
  }

  /* ---------- Dessin ---------- */
  function curRound() { return solo ? solo.S.round : S && S.round; }
  function cols() {
    const r = curRound(); if (!r) return [];
    if (solo) return [C.COLS[store.get('col', 0)][0]];
    return r.ids.map(id => C.colOf(S, id));
  }
  function loop(t) {
    requestAnimationFrame(loop);
    const slot = document.getElementById('slot');
    if (!slot) return;
    if (cv.parentNode !== slot) slot.appendChild(cv);
    const W = slot.clientWidth, H = slot.clientHeight;
    const w = Math.min(W, H * C.W / C.H), h = w * C.H / C.W;
    arena.size(w, h);
    const r = curRound();
    arena.setCols(cols());
    arena.me = r ? (solo ? 0 : r.ids.indexOf(myId)) : -1;
    const mine = r && arena.me >= 0 && (solo || playing()) ? { i: arena.me, d: dir, lead: solo ? 0 : 0.1 } : null;
    arena.frame(t, { r: r && r.id, ring: true, local: mine });
    hud(r);
  }
  requestAnimationFrame(loop);
  // compte à rebours et chiffres au-dessus des commandes
  let hudKey = '';
  function hud(r) {
    const el = document.getElementById('hud'); if (!el || !r) return;
    const m = arena.msg && arena.msg.r === r.id ? arena.msg : null, me = solo ? 0 : r.ids.indexOf(myId);
    let txt;
    const left = r.at - now();
    if (left > 0) txt = `<b class="cd">${Math.ceil(left / 1000)}</b><span class="mut">Prêt·e ? Repère ta couleur et sa flèche.</span>`;
    else if (!m) txt = '<span class="mut">Connexion à l’arène…</span>';
    else {
      const h = m.h[me], dead = h && (h[3] & C.F.dead), alive = m.h.filter(x => !(x[3] & C.F.dead)).length;
      if (solo) txt = `<span>${dead ? 'Touché ! ' : ''}Tenu <b class="pts">${Math.floor(m.t / C.HZ)} s</b></span><span class="mut">record ${store.get('best', 0)} s</span>`;
      else txt = `<span>${dead ? '<b style="color:var(--red)">Éliminé·e</b> · ' : ''}+${m.pts[me] || 0} cette manche</span><span class="mut">${plural(alive, 'serpentin')} en piste</span>`;
    }
    if (txt !== hudKey) { hudKey = txt; el.innerHTML = txt; }
  }
  function tick() { const el = document.getElementById('next'); if (el && S && S.next) { const s = Math.max(0, Math.ceil((S.next - now()) / 1000)); el.textContent = s > 0 ? 'Manche suivante dans ' + s + ' s' : 'C’est reparti…'; } }

  /* ---------- Entraînement seul ---------- */
  function startSolo() {
    stopSolo();
    const st = { sp: store.get('sp', 2), bonus: store.get('bonus', true) };
    const at = now() + 2500;
    const s = { round: { n: 1, id: 'solo-' + Date.now(), seed: (Math.random() * 2 ** 31) >>> 0, at, auth: 'solo', ids: ['me'], sp: C.SPEEDS[st.sp][0], bonus: st.bonus, over: false } };
    solo = { S: s };
    solo.arb = new SPArbiter({
      room: { pub() {}, sub() { return () => {}; } }, dev: 'solo', getS: () => solo && solo.S,
      commit: fn => { const r = s.round; r.over = true; const m = arena.msg, sec = m ? Math.floor(m.t / C.HZ) : 0; if (sec > store.get('best', 0)) { store.set('best', sec); solo.rec = true; } solo.sec = sec; setTimeout(() => { if (solo && solo.S === s) { ui.sheet = { k: 'soloend' }; render(); } }, 300); return Promise.resolve(true); },
      local: () => ({ id: 'me', d: dir }), onMsg: m => { arena.feed(m); }
    });
    ui.sheet = null; arena.reset(); render(); keepAwake();
  }
  function stopSolo() { if (solo) { solo.arb.destroy(); solo = null; arena.reset(); } }

  /* ---------- Écrans ---------- */
  let viewKey = '';
  function render() {
    const r = S && S.round;
    const key = solo ? 'solo' + solo.S.round.id : playing() && C.player(S, myId) ? 'play' + r.id : '';
    if (key && key === viewKey && !ui.sheet && !document.querySelector('.sheet-bg')) return;
    viewKey = key; hudKey = '';
    if (solo) $app.innerHTML = playView(true);
    else if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la salle ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else if (key) $app.innerHTML = playView(false);
    else if (S.champ) $app.innerHTML = topbar() + `<div class="wrap">${champView()}</div>`;
    else if (r && !r.over) $app.innerHTML = topbar() + `<div class="wrap">${watchView()}</div>`;
    else if (r && r.over) $app.innerHTML = topbar() + `<div class="wrap">${resultView()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    const p = document.getElementById('pads'); if (p) bindPads(p);
    document.body.classList.toggle('playing', !!key);
    tick();
  }

  function topbar() {
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la salle"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }
  const logo = `<div class="logo" aria-hidden="true"><svg viewBox="0 0 320 70" class="wiggle"><path d="M8 52 C 40 10, 70 10, 96 40 S 150 66, 180 34 S 240 6, 270 30 S 300 52, 312 22" fill="none" stroke="url(#lg)" stroke-width="9" stroke-linecap="round" stroke-dasharray="70 14 400"/><defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#ff4f8b"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#33e1cf"/></linearGradient></defs><circle cx="312" cy="22" r="9" fill="#33e1cf"/></svg><div class="word">Serpentins<span>!</span></div></div>`;
  function home() {
    const name = store.get('name', ''), best = store.get('best', 0);
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><h1 class="sr">Serpentins !</h1>${logo}<p>Chacun son serpentin, qui avance tout seul et laisse sa trace.<br>Tu tournes à gauche ou à droite, tu évites tout le monde.<br>Le dernier en piste marque gros.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la salle</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la salle</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle salle</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur salle (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle salle</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une salle</button></div>`}
      <div class="row"><button class="btn-soft" data-a="solo">S’entraîner seul</button><button class="btn-line" data-a="rules">Les règles</button></div>
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs · un téléphone chacun · l’arène sur l’écran TV${best ? `<br>Ton record à l’entraînement : <b class="pts">${best} s</b>` : ''}</p></div>`;
  }
  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la salle</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }
  function players(showGain) {
    const r = S.round, st = { ...C.DEF, ...S.settings };
    return `<ul class="list">${C.ranking(S).map(p => `<li>${p.id === myId ? `<button class="swb" data-a="colors" aria-label="Changer de couleur">${sw(p.col)}</button>` : sw(p.col)}
      <span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${p.cups ? ` <span class="tag">${p.cups} 🏆</span>` : ''}</span>
      ${showGain && r && r.gain && r.gain[p.id] != null ? `<span class="gain">+${r.gain[p.id]}</span>` : ''}
      ${(S.rounds || 0) > 0 ? `<span class="pts">${p.pts || 0}</span>` : ''}
      ${isHost() && p.id !== myId && !(r && !r.over) ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>
      ${(S.rounds || 0) > 0 && S.players.length > 1 ? `<p class="mut small" style="margin:6px 0 0">Objectif : ${C.target(S, r && r.ids ? r.ids.length : 0)} points, avec 2 points d’avance.</p>` : ''}`;
  }
  function settingsPanel() {
    const st = { ...C.DEF, ...S.settings };
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}" ${isHost() ? '' : 'disabled'}>${label}</button>`;
    const n = S.players.length;
    return `<div class="panel"><div class="kicker">Vitesse</div><div class="chips">${Object.keys(C.SPEEDS).map(k => chip('sp', k, st.sp, C.SPEEDS[k][1])).join('')}</div>
      <div class="kicker" style="margin-top:16px">Durée de la partie</div><div class="chips">${Object.keys(C.GOALS).map(k => chip('goal', k, st.goal, C.GOALS[k])).join('')}</div>
      <p class="mut small" style="margin:8px 0 0">${n > 1 ? `Premier à ${st.goal * (n - 1)} points (${st.goal} × ${n - 1}) avec 2 points d’avance.` : 'L’objectif dépend du nombre de joueurs.'}</p>
      <div class="kicker" style="margin-top:16px">Bonus dans l’arène</div><div class="chips">${chip('bonus', 'true', !!st.bonus, 'Oui')}${chip('bonus', 'false', !!st.bonus, 'Non')}</div></div>`;
  }
  function lobby() {
    const n = S.players.length;
    return `<div class="panel" style="text-align:center"><div class="kicker">La salle</div>
        <p class="disp" style="font-size:30px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div>
        <p class="mut small" style="margin:10px 0 0">${tvDev() ? '📺 L’écran TV est branché : c’est lui qui fera tourner l’arène.' : 'Conseil : ouvre l’écran TV sur une télé ou un ordinateur, l’arène y est bien plus grande.'}</p></div>
      <h2>Joueurs (${n})</h2>${players(false)}
      <p class="mut small" style="margin:6px 0 0">Touche ta pastille pour changer de couleur.</p>
      ${settingsPanel()}
      ${isHost() ? `<button class="btn-main" data-a="start">${n > 1 ? 'Lancer la partie' : 'Jouer (seul pour l’instant)'}</button>`
        : `<p class="mut" style="text-align:center">${nm(S.hostId)} lance la partie.</p>`}`;
  }
  function resultView() {
    const r = S.round, multi = r.ids.length > 1;
    const title = r.cancelled ? 'Manche annulée' : !multi ? 'Tenu ' + ((r.life || {})[myId] || 0) + ' s' : r.rank[0] === myId ? 'Tu gagnes la manche !' : r.rank[0] ? nm(r.rank[0]) + ' gagne la manche' : 'Manche terminée';
    return `<div class="result pop"><div class="kicker">Manche ${r.n}</div><h1>${title}</h1>
      ${r.cancelled ? '<p class="mut">L’appareil qui faisait tourner l’arène ne répond plus.</p>' : ''}</div>
      <div class="slot small-slot" id="slot"></div>
      <p class="next" id="next"></p>
      <h2>Classement</h2>${players(true)}`;
  }
  function champView() {
    const w = C.player(S, S.champ.id), list = C.ranking(S);
    return `<div class="result pop"><div class="kicker">Partie terminée</div><div class="crown">👑</div><h1>${w ? esc(w.name) : '?'} remporte la partie !</h1></div>
      <ol class="list podium">${list.map((p, i) => `<li><span class="rk">${i + 1}</span>${sw(p.col)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}</span><span class="pts">${p.pts} pts</span></li>`).join('')}</ol>
      ${isHost() ? '<button class="btn-main" data-a="again">Nouvelle partie</button>' : `<p class="mut" style="text-align:center">${nm(S.hostId)} peut lancer une nouvelle partie.</p>`}`;
  }
  function watchView() {
    const r = S.round;
    return `<div class="kicker" style="margin-top:12px">Manche ${r.n} en cours</div>
      <p class="mut" style="margin:0 0 12px">Tu joueras à la prochaine manche. En attendant, on regarde :</p>
      <div class="slot" id="slot"></div>${players(false)}`;
  }
  function playView(isSolo) {
    const p = !isSolo && C.player(S, myId), col = isSolo ? store.get('col', 0) : p ? p.col : 7;
    return `<div class="play" style="--me:${C.COLS[col][0]}">
      <div class="ptop">${isSolo ? '<b class="disp" style="font-size:20px">Entraînement</b>' : `<button class="code" data-a="share" aria-label="Partager"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button>`}
        <span class="grow"></span><span class="me">${sw(col)} ${isSolo ? 'toi' : esc(p.name)}${isSolo ? '' : ` · <b class="pts">${p.pts || 0}</b> pts`}</span>
        <button class="ico" data-a="${isSolo ? 'quitsolo' : 'menu'}" aria-label="${isSolo ? 'Arrêter' : 'Menu'}">${isSolo ? '✕' : '⋯'}</button></div>
      <div class="hud" id="hud"></div>
      <div id="pads" class="field"><div class="slot" id="slot"></div><div class="zone l" data-d="-1"><span>↶</span></div><div class="zone r" data-d="1"><span>↷</span></div><div id="pop" class="popmsg"></div></div>
      <p class="hint">Doigt sur la moitié gauche ou droite de l’écran pour tourner</p>
    </div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Chaque joueur dirige un <b>serpentin</b> qui avance tout seul et laisse une trace de sa couleur. Tu ne fais que <b>tourner</b> : garde le doigt sur la moitié gauche ou droite de ton écran.</p>
      <p><b>Touché = éliminé</b> : le bord de l’arène, une trace (même la tienne) ou la tête d’un autre. De temps en temps, ta trace s’interrompt un instant : ces <b>trous</b> laissent passer qui ose s’y faufiler.</p>
      <p><b>Les points.</b> À chaque élimination, tous ceux encore en piste gagnent 1 point. Le dernier survivant gagne donc la manche avec le plus de points. La partie se joue en plusieurs manches : premier à l’objectif (par exemple 10 points à 3 joueurs en partie normale), avec 2 points d’avance.</p>
      <p><b>Les bonus</b> (si l’hôte les a mis) : passe dessus pour les prendre. Bord vert = pour toi, rouge = contre les autres, bleu = pour tout le monde.</p>
      <ul>${C.BKEYS.map(k => `<li>${C.BONUS[k].ico} <b>${esc(C.BONUS[k].name)}</b> : ${esc(C.BONUS[k].txt)}</li>`).join('')}</ul>
      <p><b>L’écran TV</b> montre l’arène en grand : c’est là qu’on regarde. Ton téléphone l’affiche aussi, en petit, avec un anneau autour de ta tête.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'menu') return `<h2>Salle ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la salle</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      <button class="btn-soft" data-a="rules">Les règles</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button><button class="btn-soft" data-a="colors">Changer de couleur</button>' : ''}
      ${S && S.round && isHost() ? '<button class="btn-soft" data-a="stopask">Arrêter la partie</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la salle</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'colors') {
      const used = S ? S.players.filter(p => p.id !== myId).map(p => p.col) : [];
      const cur = S ? (C.player(S, myId) || {}).col : store.get('col', 0);
      return `<h2>Ta couleur</h2><div class="cols">${C.COLS.map(([c, n], i) => `<button class="colb ${i === cur ? 'on' : ''}" data-a="setcol" data-v="${i}" style="--c:${c}"><span></span>${esc(n)}${used.includes(i) ? '<small>échange</small>' : ''}</button>`).join('')}</div>
        <button class="btn-line" data-a="close" style="margin-top:12px">Fermer</button>`;
    }
    if (s.k === 'soloend') return `<h2>Touché !</h2><p style="font-size:20px;margin:0">Tenu <b class="pts">${solo ? solo.sec : 0} s</b></p><p class="mut">${solo && solo.rec ? 'Nouveau record !' : 'Record : ' + store.get('best', 0) + ' s'}</p>
      <div class="kicker" style="margin-top:14px">Vitesse</div><div class="chips">${Object.keys(C.SPEEDS).map(k => `<button class="chip ${String(store.get('sp', 2)) === k ? 'on' : ''}" data-a="solosp" data-v="${k}">${C.SPEEDS[k][1]}</button>`).join('')}</div>
      <div class="kicker" style="margin-top:14px">Bonus</div><div class="chips">${[['true', 'Oui'], ['false', 'Non']].map(([v, l]) => `<button class="chip ${String(store.get('bonus', true)) === v ? 'on' : ''}" data-a="solobonus" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="solo">Rejouer</button><button class="btn-line" data-a="quitsolo">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Serpentins !', text: 'Viens jouer, salle ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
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
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => C.join(s, myId, n)); break; }
      case 'solo': startSolo(); break;
      case 'solosp': store.set('sp', +el.dataset.v); render(); break;
      case 'solobonus': store.set('bonus', el.dataset.v === 'true'); render(); break;
      case 'quitsolo': stopSolo(); ui.sheet = null; render(); break;
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'colors': ui.sheet = { k: 'colors' }; render(); break;
      case 'setcol': { const v = +el.dataset.v; ui.sheet = null; if (S) commit(s => C.setColor(s, myId, v)); else { store.set('col', v); render(); } break; }
      case 'close': { ui.sheet = solo && solo.S.round.over ? { k: 'soloend' } : null; render(); break; }
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la salle ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => C.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Ses points sont perdus.', () => commit(s => C.removePlayer(s, id)), 'Retirer'); break; }
      case 'sp': case 'goal': case 'bonus': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.startRound(s, n, tvDev() || myId)); break;
      case 'again': commit(s => C.newMatch(s)); break;
      case 'stopask': confirmThen('Arrêter la partie ?', 'On revient à la salle ; les points de la partie sont remis à zéro.', () => commit(s => C.newMatch(s)), 'Arrêter'); break;
    }
  }

  // démarrage : lien #CODE ou dernière salle
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__sp = { get state() { return S; }, get arena() { return arena; }, get dir() { return dir; }, get solo() { return solo; }, myId, ui };
}
