/* Dégringole ! — interface téléphone.
   La salle (joueurs, manches) est synchronisée par transactions ; pendant une manche, chaque téléphone fait tourner
   son propre plateau et publie un résumé (plateau, score, lignes envoyées à chacun) quelques fois par seconde. */
{
  const C = window.DG, D = window.DGDraw;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('dg.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('dg.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let lives = {};          // résumés publiés par chaque joueur
  let ui = { sheet: null };
  let G = null;            // ma partie en cours : { n, game, got: {id: lignes déjà reçues}, out: {id: lignes envoyées}, dead, last }
  let solo = null;         // partie seul, sans salle
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#45d6c4', '#ffd166', '#b984ff', '#7bd389', '#ff6b7a', '#5aa9ff', '#ff9f43', '#ff8fc7', '#ece4d0'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2600);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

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
    room.watch(S.players.map(p => p.id));
    if (pendingName && !C.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => C.join(st, myId, n)).then(ok => { if (!ok) render(); });
      return;
    }
    pendingName = null;
    if (old && old.round && S.round && old.round.n === S.round.n && !old.round.over && S.round.over) vib([60, 40, 60]);
    render();
  }
  function onLive(id, L) {
    if (L) lives[id] = L; else delete lives[id];
    // lignes de pénalité qu'on m'envoie
    if (G && L && id !== myId && L.n === G.n && L.out) {
      const have = L.out[myId] || 0, got = G.got[id] || 0;
      if (have > got) { G.got[id] = have; G.game.attack(have - got); }
    }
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
  function enterRoom(c, asName, create) {
    if (room) room.close();
    code = c; S = null; lives = {}; G = null; solo = null; pendingName = asName || null; pendingCreate = create || null; connected = false;
    store.set('room', c);
    if (location.hash !== '#' + c) history.replaceState(null, '', location.pathname + location.search + '#' + c);
    room = Sync.open(c, {
      onState, onLive, onConn: on => { connected = on; const d = document.querySelector('.dot'); if (d) d.classList.toggle('on', on); },
      onError: e => { toast(/permission/i.test(String(e && (e.code || e.message))) ? 'Accès refusé par la base de données.' : 'Problème de connexion au serveur.'); leave(); }
    });
    render(); keepAwake();
  }
  function leave() {
    if (room) { room.close(); room = null; }
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null; lives = {}; G = null; solo = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (code || solo)) { keepAwake(); if (room) room.reconnect(); } });

  /* ---------- Ma partie pendant une manche ---------- */
  function ensureGame() {
    const r = S && S.round;
    if (!r || r.over || !r.ids.includes(myId)) { if (G && (!r || r.n !== G.n)) G = null; return; }
    if (G && G.n === r.n) return;
    const L = lives[myId];
    G = { n: r.n, game: new C.Game({ seed: r.seed, gseed: (r.seed ^ hash(myId)) >>> 0, level: r.lvl, four: !!r.four, rush: r.ids.length > 1 }), got: {}, out: {}, dead: 0, last: null, pub: 0, sig: '' };
    // revenu sur la page en pleine manche : on ne peut pas reprendre, on compte K.O.
    if ((L && L.n === r.n) || now() > r.at + 3000) { G.dead = (L && L.dead) || now(); G.game.over = true; G.late = true; publish(true); }
    Object.keys(lives).forEach(id => { const o = lives[id]; if (o && o.n === r.n && o.out && o.out[myId]) G.got[id] = o.out[myId]; });
  }
  const hash = s => [...String(s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7);
  function publish(force) {
    if (!G || !room) return;
    const t = now();
    const sum = G.game.summary();
    const sig = sum.b + sum.inc + G.dead + JSON.stringify(G.out);
    if (!force && sig === G.sig && t - G.pub < 2000) return;
    if (!force && t - G.pub < 180) return;
    G.sig = sig; G.pub = t;
    const o = Object.assign({ n: G.n, out: G.out, dead: G.dead || 0, ts: t }, sum);
    lives[myId] = o; room.live(myId, o);
  }
  function handleEvents(P, evs, multi) {
    evs.forEach(e => {
      if (e.k === 'clear') {
        P.flash = { rows: e.rows.map(y => y - C.HID), t: 0 };
        vib(e.n >= 4 ? [30, 30, 60] : 25);
        let msg = e.n >= 4 ? 'Quadruplé !' : e.n === 3 ? 'Triplé !' : e.n === 2 ? 'Doublé !' : '';
        if (e.clean) msg = 'Tout propre !';
        if (e.combo >= 2) msg = (msg ? msg + ' ' : '') + 'Série ×' + e.combo;
        let sub = '';
        if (multi && e.out > 0) {
          const to = C.target(S, lives, myId, now(), G.last);
          if (to) { G.out[to] = (G.out[to] || 0) + e.out; G.last = to; sub = '+' + plural(e.out, 'ligne') + ' pour ' + C.nameOf(S, to); }
        }
        if (msg || sub) pop(msg, '', sub);
      } else if (e.k === 'rise') vib([40, 30, 40]);
      else if (e.k === 'incoming') pop('⚠ ' + plural(e.n, 'ligne') + ' en approche', 'warn');
      else if (e.k === 'ko') {
        vib(250);
        if (multi) { G.dead = now(); publish(true); }
        else { const best = store.get('best', 0); if (P.game.score > best) store.set('best', P.game.score); solo.koAt = Date.now(); }
      }
    });
  }
  function pop(msg, cls, sub) {
    const el = document.getElementById('pop'); if (!el) return;
    el.innerHTML = esc(msg) + (sub ? `<small>${esc(sub)}</small>` : ''); el.className = 'popmsg show ' + (cls || '');
    clearTimeout(pop.t); pop.t = setTimeout(() => { el.className = 'popmsg'; }, 1400);
  }

  /* ---------- Boucle de jeu ---------- */
  let lastT = 0;
  function loop(t) {
    requestAnimationFrame(loop);
    const dt = Math.min(100, lastT ? t - lastT : 16); lastT = t;
    const P = active();
    if (P && document.getElementById('board')) {
      const start = P === G ? S.round.at : 0;
      const running = !P.game.over && now() >= start && !(P === solo && solo.paused);
      if (running) { P.game.update(dt); }
      handleEvents(P, P.game.take(), P === G);
      if (P.flash) { P.flash.t += dt; if (P.flash.t > 260) P.flash = null; }
      if (P === G) publish(false);
      draw(P, start);
    } else if (S && S.round && !S.round.over && document.getElementById('watch')) drawWatch();
  }
  requestAnimationFrame(loop);
  const active = () => solo || (G && S && S.round && S.round.n === G.n && !S.round.over ? G : null);

  // l'hôte termine la manche quand il ne reste qu'un survivant ; les autres prennent le relais s'il ne répond plus
  let endTry = 0;
  setInterval(() => {
    if (!S || !S.round || S.round.over) return;
    const t = now();
    if (C.due(S, lives, isHost() ? t : t - 1500) && t - endTry > 2000) { endTry = t; commit((s, n) => C.finish(s, lives, n) ? undefined : false); }
    if (G && !G.game.over) publish(false);
    const cd = document.getElementById('count'); if (cd) countdown(cd);
  }, 400);

  /* ---------- Dessin du plateau ---------- */
  let lay = null;
  function layout() {
    const f = document.getElementById('field'); if (!f) return null;
    const w = f.clientWidth, h = f.clientHeight;
    const side = Math.max(52, Math.min(78, w * 0.17));
    const cell = Math.floor(Math.min((w - 2 * side - 16) / C.W, (h - 8) / C.H));
    return { w, h, side, cell, bx: Math.round((w - cell * C.W) / 2), by: Math.round((h - cell * C.H) / 2) };
  }
  function draw(P, start) {
    const cv = document.getElementById('board');
    lay = layout(); if (!lay) return;
    const { w, h, cell, bx, by, side } = lay, g = P.game;
    const c = D.fit(cv, w, h);
    const grid = g.grid.slice(C.HID);
    const cur = g.over ? null : g.cells().map(([x, y]) => [x, y - C.HID]);
    D.board(c, bx, by, cell, grid, { cur, t: g.cur.t, ghost: g.over ? 0 : g.ghost() - g.cur.y, dim: g.over, flash: P.flash ? { rows: P.flash.rows, a: 0.7 * (1 - P.flash.t / 260) } : null });
    // à gauche : réserve, puis jauge des pénalités en attente
    const lx = bx - 8 - side, rx = bx + cell * C.W + 8, ps = Math.max(9, Math.min(15, side / 4.6));
    c.fillStyle = '#9d93b8'; c.font = '700 11px "DM Sans",sans-serif'; c.textAlign = 'center';
    c.fillText('RÉSERVE', lx + side / 2, by + 11);
    c.fillStyle = 'rgba(255,255,255,.05)'; D.rr(c, lx, by + 16, side, side * 0.8, 10); c.fill();
    D.piece(c, lx + side / 2, by + 16 + side * 0.4, ps, g.hold, g.held ? 0.35 : 1);
    const inc = g.pending();
    const mh = cell * C.H * 0.55, my = by + cell * C.H - mh;
    c.fillStyle = 'rgba(255,255,255,.06)'; D.rr(c, bx - 7, my, 4, mh, 2); c.fill();
    if (inc) { const hh = Math.min(mh, inc * cell); c.fillStyle = '#ff6b7a'; D.rr(c, bx - 7, by + cell * C.H - hh, 4, hh, 2); c.fill();
      c.fillStyle = '#ff6b7a'; c.font = '800 20px "Lilita One",sans-serif'; c.fillText('+' + inc, lx + side / 2, by + cell * C.H - 6); }
    // à droite : les 3 suivantes
    c.fillStyle = '#9d93b8'; c.font = '700 11px "DM Sans",sans-serif'; c.fillText('SUIVANTES', rx + side / 2, by + 11);
    c.fillStyle = 'rgba(255,255,255,.05)'; D.rr(c, rx, by + 16, side, side * 2.1, 10); c.fill();
    g.queue.slice(0, 3).forEach((t, i) => D.piece(c, rx + side / 2, by + 16 + side * (0.38 + i * 0.66), i ? ps * 0.8 : ps, t, i ? 0.8 : 1));
    // chiffres
    const st = [['SCORE', fmt(g.score)], ['LIGNES', g.lines], ['NIVEAU', g.level]];
    if (P === G) st.push(['ENVOYÉES', g.sent]);
    st.forEach(([k, v], i) => {
      const y = by + 16 + side * 0.8 + 26 + i * 44;
      c.fillStyle = '#9d93b8'; c.font = '700 10px "DM Sans",sans-serif'; c.fillText(k, lx + side / 2, y);
      c.fillStyle = '#fff4e0'; c.font = '400 19px "Lilita One",sans-serif'; c.fillText(String(v), lx + side / 2, y + 20);
    });
    // compte à rebours
    const left = start - now();
    if (left > 0) {
      c.fillStyle = 'rgba(13,11,23,.55)'; c.fillRect(bx, by, cell * C.W, cell * C.H);
      c.fillStyle = '#ffd166'; c.font = `400 ${cell * 4}px "Lilita One",sans-serif`; c.textBaseline = 'middle';
      c.fillText(String(Math.ceil(left / 1000)), bx + cell * C.W / 2, by + cell * C.H / 2); c.textBaseline = 'alphabetic';
    }
    if (g.over) {
      c.fillStyle = '#fff4e0'; c.font = `400 ${cell * 2}px "Lilita One",sans-serif`; c.textBaseline = 'middle';
      c.fillText('K.O.', bx + cell * C.W / 2, by + cell * C.H * 0.38); c.textBaseline = 'alphabetic';
      c.font = `600 ${Math.max(13, cell * 0.55)}px "DM Sans",sans-serif`; c.fillStyle = '#c9bfdc';
      const msg = P === G ? (G.late ? 'Tu as quitté la manche en cours.' : 'Les autres jouent encore…') : 'Score : ' + fmt(g.score);
      c.fillText(msg, bx + cell * C.W / 2, by + cell * C.H * 0.38 + cell * 1.4);
    }
    if (P === G) drawOpps();
  }
  // les adversaires en petit, en haut
  function drawOpps() {
    const box = document.getElementById('opps'); if (!box) return;
    box.querySelectorAll('canvas[data-id]').forEach(cv => {
      const id = cv.dataset.id, L = lives[id], r = S.round;
      const ok = L && L.n === r.n, s = 4;
      const c = D.fit(cv, C.W * s + 4, C.H * s + 4);
      const dead = ok ? !!L.dead || now() - L.ts > C.STALE : false;
      D.board(c, 2, 2, s, C.decode(ok ? L.b : ''), { dim: dead });
      if (ok && L.inc) { c.fillStyle = '#ff6b7a'; c.fillRect(0, C.H * s + 4 - Math.min(C.H * s, L.inc * s), 2, Math.min(C.H * s, L.inc * s)); }
      const lab = cv.nextElementSibling;
      if (lab) { const txt = (dead ? '✖ ' : '') + C.nameOf(S, id); if (lab.textContent !== txt) lab.textContent = txt; }
    });
  }
  // pendant une manche où je ne joue pas : les plateaux en grand
  function drawWatch() {
    document.querySelectorAll('#watch canvas[data-id]').forEach(cv => {
      const id = cv.dataset.id, L = lives[id], r = S.round, ok = L && L.n === r.n;
      const s = Math.max(6, Math.floor(Math.min((cv.parentNode.clientWidth - 4) / C.W, 240 / C.H)));
      const c = D.fit(cv, C.W * s + 4, C.H * s + 4);
      D.board(c, 2, 2, s, C.decode(ok ? L.b : ''), { dim: ok && (L.dead || now() - L.ts > C.STALE) });
      const lab = cv.parentNode.querySelector('.wl');
      if (lab) lab.textContent = ok ? (L.dead ? 'K.O. · ' : '') + fmt(L.sc || 0) + ' pts · ' + (L.l || 0) + ' lignes' : 'en attente';
    });
  }
  function countdown(el) { const r = S && S.round; if (!r) return; const left = r.at - now(); el.textContent = left > 0 ? 'Départ dans ' + Math.ceil(left / 1000) + '…' : ''; }

  /* ---------- Commandes tactiles ---------- */
  // glisser à gauche/droite : déplacer · toucher : tourner · glisser vers le bas : descendre · lancer vers le bas : chute directe · lancer vers le haut : réserve
  let tp = null;
  function bindTouch(el) {
    el.addEventListener('pointerdown', e => {
      const P = active(); if (!P || P.game.over) return;
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      tp = { id: e.pointerId, x0: e.clientX, y0: e.clientY, ax: e.clientX, ay: e.clientY, t0: performance.now(), moved: false, soft: false, pts: [[e.clientX, e.clientY, performance.now()]] };
    });
    el.addEventListener('pointermove', e => {
      if (!tp || e.pointerId !== tp.id) return;
      const P = active(); if (!P) return;
      const cell = (lay && lay.cell) || 30, stepX = Math.max(16, cell * 0.8);
      tp.pts.push([e.clientX, e.clientY, performance.now()]); if (tp.pts.length > 8) tp.pts.shift();
      const dx = e.clientX - tp.ax, dyTot = e.clientY - tp.y0, dxTot = e.clientX - tp.x0;
      if (!tp.soft && Math.abs(dx) >= stepX) {
        const k = Math.trunc(dx / stepX); for (let i = 0; i < Math.abs(k); i++) P.game.move(Math.sign(k));
        tp.ax += k * stepX; tp.moved = true;
      }
      // descente douce : quand le geste est clairement vertical
      if (dyTot > cell * 1.1 && dyTot > Math.abs(dxTot) * 1.4) {
        tp.soft = true; tp.moved = true;
        const k = Math.floor((e.clientY - tp.ay) / Math.max(12, cell * 0.7));
        for (let i = 0; i < k; i++) if (P.game.down()) P.game.score += 1;
        if (k > 0) tp.ay += k * Math.max(12, cell * 0.7);
      }
    });
    const end = e => {
      if (!tp || e.pointerId !== tp.id) return;
      const P = active(), t = performance.now(), q = tp; tp = null;
      if (!P || P.game.over) return;
      const dx = e.clientX - q.x0, dy = e.clientY - q.y0;
      const ref = q.pts.find(p => t - p[2] < 110) || q.pts[0], vy = (e.clientY - ref[1]) / Math.max(1, t - ref[2]);
      if (dy > 50 && vy > 0.9 && Math.abs(dy) > Math.abs(dx)) { P.game.drop(); vib(15); return; }
      if (dy < -50 && vy < -0.7 && Math.abs(dy) > Math.abs(dx)) { if (P.game.swap()) vib(15); return; }
      if (!q.moved && Math.abs(dx) < 12 && Math.abs(dy) < 12 && t - q.t0 < 350) { P.game.rotate(1); }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', () => { tp = null; });
  }
  // clavier (ordinateur) : flèches, espace, Z / X / ↑, C
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    // P ou Échap : pause (entraînement seul)
    if (solo && !solo.game.over && (e.key === 'p' || e.key === 'P' || e.key === 'Escape')) {
      if (solo.paused && ui.sheet && ui.sheet.k === 'pause') act('resume'); else if (!solo.paused) act('pause');
      e.preventDefault(); return;
    }
    const P = active(); if (!P || P.game.over || (P === solo && solo.paused)) return;
    const g = P.game, k = e.key;
    if (k === 'ArrowLeft') g.move(-1); else if (k === 'ArrowRight') g.move(1);
    else if (k === 'ArrowDown') { if (g.down()) g.score += 1; }
    else if (k === ' ') g.drop(); else if (k === 'ArrowUp' || k === 'x' || k === 'X') g.rotate(1);
    else if (k === 'z' || k === 'Z' || k === 'w' || k === 'W') g.rotate(-1); else if (k === 'c' || k === 'C') g.swap();
    else return;
    e.preventDefault();
  });

  /* ---------- Écrans ---------- */
  let viewKey = '';
  function render() {
    ensureGame();
    const key = solo ? 'solo' + solo.id : S && S.round && !S.round.over && S.round.ids.includes(myId) && C.player(S, myId) ? 'play' + S.round.n : '';
    if (key && key === viewKey && !ui.sheet && !document.querySelector('.sheet-bg')) { refreshPlay(); return; }
    viewKey = key;
    if (solo) $app.innerHTML = playView(true);
    else if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la salle ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else if (key) $app.innerHTML = playView(false);
    else if (S.round && !S.round.over) $app.innerHTML = topbar() + `<div class="wrap">${watchView()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.round && S.round.over ? resultView() : ''}${lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    const f = document.getElementById('field'); if (f) bindTouch(f);
    document.body.classList.toggle('playing', !!key);
  }
  // pendant une manche, on ne redessine que la rangée d'adversaires si la liste change
  function refreshPlay() {
    const box = document.getElementById('opps'); if (!box || !S) return;
    const ids = S.round.ids.filter(id => id !== myId).join(',');
    if (box.dataset.ids !== ids) box.outerHTML = oppsHtml();
  }

  function topbar() {
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la salle"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  const logo = `<div class="logo" aria-hidden="true">${[...'DÉGRINGOLE'].map((l, i) => `<span style="--c:${D.COL[(i % 9) + 1]};--r:${[-6, 4, -3, 7, -5, 3, -7, 5, -2, 6][i]}deg;--d:${i * 60}ms">${l}</span>`).join('')}<span class="ex" style="--c:#fff4e0;--r:8deg;--d:620ms">!</span></div>`;
  function home() {
    const name = store.get('name', ''), best = store.get('best', 0);
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><h1 class="sr">Dégringole !</h1>${logo}<p>Les blocs tombent, vous empilez.<br>Chaque ligne effacée en fait monter chez les autres.<br>Le dernier debout gagne.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la salle</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la salle</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle salle</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur salle (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle salle</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une salle</button></div>`}
      <div class="panel"><label style="margin-top:0">Pièces pour l’entraînement</label><div class="chips">${[['false', 'Les 9 pièces'], ['true', 'Seulement à 4 cubes']].map(([v, l]) => `<button class="chip ${String(!!store.get('four', false)) === v ? 'on' : ''}" data-a="four" data-v="${v}">${l}</button>`).join('')}</div>
        <div style="margin-top:12px"><button class="btn-soft" data-a="solo">S’entraîner seul</button></div></div>
      <div class="row"><button class="btn-line" data-a="rules">Les règles</button></div>
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs · un téléphone chacun · écran TV facultatif${best ? `<br>Ton record en solo : <b class="pts">${fmt(best)}</b>` : ''}</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la salle</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function lobby() {
    const n = S.players.length, st = Object.assign({}, C.DEF, S.settings), played = (S.rounds || 0) > 0;
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}" ${isHost() ? '' : 'disabled'}>${label}</button>`;
    return `${played ? '' : `<div class="panel" style="text-align:center"><div class="kicker">La salle</div>
        <p class="disp" style="font-size:30px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>`}
      <h2>Joueurs (${n})</h2>
      <ul class="list">${C.ranking(S).map(p => `<li>${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${p.best ? `<br><span class="mut small">record ${fmt(p.best)}</span>` : ''}</span>
        ${played ? `<span class="pts" title="manches gagnées">${p.wins || 0} 🏆</span>` : ''}
        ${isHost() && p.id !== myId ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>
      <div class="panel"><div class="kicker">Vitesse de départ</div><div class="chips">${C.LVLS.map(([v, l]) => chip('lvl', v, st.lvl, l)).join('')}</div>
        <p class="mut small" style="margin:8px 0 0">Ça accélère toutes les 8 lignes, et toutes les 35 secondes à plusieurs.</p>
        <div class="kicker" style="margin-top:16px">Pièces</div><div class="chips">${chip('four', 'false', !!st.four, 'Les 9 pièces')}${chip('four', 'true', !!st.four, 'Seulement à 4 cubes')}</div>
        <p class="mut small" style="margin:8px 0 0">${st.four ? 'Les 7 pièces de quatre cubes, sans le bâtonnet ni le coin.' : 'Les 7 pièces de quatre cubes, plus le bâtonnet et le coin (trois cubes).'}</p></div>
      ${isHost() ? `<button class="btn-main" data-a="start">${played ? 'Manche suivante' : n > 1 ? 'Lancer la manche' : 'Jouer (seul pour l’instant)'}</button>`
        : `<p class="mut" style="text-align:center">${nm(S.hostId)} lance la manche.</p>`}
      ${played ? '<div class="row" style="margin-top:10px"><button class="btn-soft" data-a="share">Inviter</button><button class="btn-soft" data-a="tv">Écran TV</button></div>' : ''}`;
  }

  function resultView() {
    const r = S.round, multi = r.ids.length > 1, myPos = r.rank.indexOf(myId);
    const title = !multi ? 'Partie terminée' : r.rank[0] === myId ? 'Tu gagnes la manche !' : r.rank[0] ? nm(r.rank[0]) + ' gagne la manche !' : 'Manche terminée';
    return `<div class="result pop"><div class="kicker">Manche ${r.n}</div><h1>${title}</h1>
      ${myPos >= 0 && multi ? `<p class="mut" style="margin:6px 0 0">Tu finis ${C.place(myPos)} sur ${r.ids.length}.</p>` : ''}</div>
      <ul class="list podium">${r.rank.map((id, i) => { const st = (r.stats || {})[id] || {}; return `<li><span class="rk">${i + 1}</span>${av(id, C.nameOf(S, id))}<span class="grow">${nm(id)}${id === myId ? ' <span class="mut small">(toi)</span>' : ''}<br><span class="mut small">${fmt(st.sc || 0)} pts · ${st.l || 0} lignes${multi ? ' · ' + (st.s || 0) + ' envoyées' : ''}</span></span>${i === 0 && multi ? '<span class="crown">👑</span>' : ''}</li>`; }).join('')}</ul>`;
  }

  function watchView() {
    const r = S.round, ids = r.ids;
    return `<div class="kicker" style="margin-top:12px">Manche ${r.n} en cours</div>
      <p class="mut" style="margin:0 0 12px">Tu joueras à la prochaine manche. En attendant, on regarde : <span id="count"></span></p>
      <div id="watch" class="watch">${ids.map(id => `<div class="wb"><div class="wn">${av(id, C.nameOf(S, id))}${nm(id)}</div><canvas data-id="${id}"></canvas><div class="wl mut small"></div></div>`).join('')}</div>`;
  }

  function oppsHtml() {
    const ids = S.round.ids.filter(id => id !== myId);
    return `<div id="opps" class="opps" data-ids="${ids.join(',')}">${ids.map(id => `<div class="op"><canvas data-id="${id}"></canvas><span>${nm(id)}</span></div>`).join('') || ''}</div>`;
  }
  function playView(isSolo) {
    return `<div class="play">
      <div class="ptop">${isSolo ? '<b class="disp" style="font-size:20px">Entraînement</b>' : `<button class="code" data-a="share" aria-label="Partager"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button>`}
        ${isSolo ? '' : oppsHtml()}<span class="grow"></span><button class="ico" data-a="${isSolo ? 'pause' : 'menu'}" aria-label="${isSolo ? 'Pause' : 'Menu'}">${isSolo ? 'Ⅱ' : '⋯'}</button></div>
      <div id="field" class="field"><canvas id="board"></canvas><div id="pop" class="popmsg"></div></div>
      <div class="pad">
        <button data-k="hold" aria-label="Réserve">⇅<small>réserve</small></button>
        <button data-k="left" aria-label="Tourner à gauche">↺<small>tourner</small></button>
        <button data-k="right" aria-label="Tourner à droite">↻<small>tourner</small></button>
        <button data-k="drop" aria-label="Chute directe" class="drop">⤓<small>chute</small></button>
      </div>
      <p class="hint"><span class="tch">Glisse : déplacer · touche : tourner · lance ↓ : lâcher · ↑ : réserve</span><span class="kbd"><kbd>←</kbd><kbd>→</kbd> déplacer · <kbd>↑</kbd> ou <kbd>X</kbd> tourner · <kbd>W</kbd> ou <kbd>Z</kbd> tourner ↺ · <kbd>↓</kbd> descendre · <kbd>Espace</kbd> chute · <kbd>C</kbd> réserve${isSolo ? ' · <kbd>P</kbd> pause' : ''}</span></p>
    </div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Des blocs tombent sur ton plateau. Pose-les pour remplir des <b>lignes complètes</b> : elles disparaissent. Si ta pile dépasse le haut, tu es <b>K.O.</b></p>
      <p><b>Les gestes.</b> Glisse le doigt à gauche ou à droite pour déplacer la pièce, <b>touche</b> l’écran pour la tourner, glisse vers le bas pour la faire descendre, <b>lance</b> vers le bas pour la lâcher d’un coup, et vers le haut pour la mettre en <b>réserve</b>. Les boutons du bas font pareil.</p>
      <p><b>Les pièces.</b> Neuf formes : sept de quatre cubes et deux petites de trois (le bâtonnet et le coin), bien pratiques pour boucher les trous. On peut jouer seulement avec celles de quatre cubes (réglage « Pièces »).</p>
      <p><b>À plusieurs.</b> Tout le monde reçoit les mêmes pièces. Effacer 2 lignes d’un coup en envoie 1 à un adversaire, 3 lignes en envoient 2, 4 lignes en envoient 4. Les séries (des lignes à plusieurs poses de suite) en ajoutent, et un plateau vidé en entier envoie 4 lignes de plus.</p>
      <p><b>Les lignes reçues</b> s’annoncent en rouge à gauche du plateau et montent par le bas, avec un trou, à ta prochaine pose sans ligne. Efface des lignes avant : ça les annule.</p>
      <p><b>Le dernier debout</b> gagne la manche. Ça accélère avec le temps, pour que ça finisse !</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'menu') return `<h2>Salle ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la salle</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      <button class="btn-soft" data-a="rules">Les règles</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${S && S.round && !S.round.over && isHost() ? '<button class="btn-soft" data-a="stopask">Arrêter la manche</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la salle</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'pause') return `<h2>Pause</h2><div class="stack"><button class="btn-main" data-a="resume">Reprendre</button><button class="btn-soft" data-a="restart">Recommencer</button><button class="btn-soft" data-a="rules">Les règles</button><button class="btn-line" data-a="quitsolo">Revenir à l’accueil</button></div>`;
    if (s.k === 'soloend') return `<h2>K.O. !</h2><p style="font-size:20px;margin:0">Score : <b class="pts">${fmt(solo.game.score)}</b></p><p class="mut">${plural(solo.game.lines, 'ligne')} · niveau ${solo.game.level}${solo.game.score >= store.get('best', 0) && solo.game.score ? ' · nouveau record !' : ' · record ' + fmt(store.get('best', 0))}</p><div class="stack"><button class="btn-main" data-a="restart">Rejouer</button><button class="btn-line" data-a="quitsolo">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }
  // fin de partie en solo : on montre le score
  setInterval(() => { if (solo && solo.koAt && !ui.sheet && Date.now() - solo.koAt > 900) { ui.sheet = { k: 'soloend' }; render(); } }, 300);

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Dégringole !', text: 'Viens jouer, salle ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }
  function startSolo() { solo = { id: Date.now(), game: new C.Game({ seed: (Math.random() * 2 ** 31) >>> 0, level: 1, four: !!store.get('four', false) }), koAt: 0 }; ui.sheet = null; render(); keepAwake(); }

  /* ---------- Actions ---------- */
  // boutons du bas : réagissent dès l'appui
  $app.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    e.preventDefault();
    const P = active(); if (!P || P.game.over) return;
    const g = P.game, k = b.dataset.k;
    if (k === 'hold') g.swap(); else if (k === 'left') g.rotate(-1); else if (k === 'right') g.rotate(1); else if (k === 'drop') g.drop();
    vib(10);
  });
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
      case 'pause': if (solo) { solo.paused = true; ui.sheet = { k: 'pause' }; render(); } break;
      case 'resume': if (solo) solo.paused = false; ui.sheet = null; render(); break;
      case 'restart': startSolo(); break;
      case 'quitsolo': solo = null; ui.sheet = null; render(); break;
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules', back: ui.sheet && ui.sheet.k === 'pause' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'close': { const back = ui.sheet && ui.sheet.back; ui.sheet = back ? { k: 'pause' } : null; if (solo && solo.koAt && !back) ui.sheet = { k: 'soloend' }; render(); break; }
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la salle ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => C.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Ses victoires sont perdues.', () => commit(s => C.removePlayer(s, id)), 'Retirer'); break; }
      case 'four': { const v = el.dataset.v; if (!code) { const n = val('nm').trim(); if (n) store.set('name', n); store.set('four', v === 'true'); render(); break; } commit(s => C.setSettings(s, { four: v })); break; }
      case 'lvl': { const v = el.dataset.v; commit(s => C.setSettings(s, { lvl: v })); break; }
      case 'start': commit((s, n) => C.startRound(s, n)); break;
      case 'stopask': confirmThen('Arrêter la manche ?', 'Personne ne gagne cette manche.', () => commit(s => { if (!s.round || s.round.over) return false; C.toLobby(s); }), 'Arrêter'); break;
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
  window.__dg = { get state() { return S; }, get lives() { return lives; }, get G() { return G; }, get solo() { return solo; }, myId, ui };
  window.addEventListener('resize', () => { lay = null; });
}
