/* Dame de Pique — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.Dame;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('dame.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('dame.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  const LAST_MS = 1600; // durée d'affichage du pli terminé
  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, sel: [], hk: '' };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#f2b84b', '#7fd3ff', '#ff8a7a', '#9be39b', '#c9a6ff', '#ffb3c7', '#e8e08a', '#8fe3ee', '#ffc58a', '#b8c4ff'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');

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
    if (pendingName && !C.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => C.join(st, myId, n)).then(ok => { if (!ok) render(); });
      return;
    }
    pendingName = null;
    render();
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
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  let wake = null;
  async function keepAwake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && code) { keepAwake(); if (room) room.reconnect(); } });

  function effects(a, b) {
    if (b.notice && (!a || a.notice !== b.notice)) toast(b.notice);
    const ga = a && a.game, gb = b.game;
    if (!gb) return;
    if (gb.phase === 'play' && gb.turn === myId && (!ga || ga.turn !== myId || ga.phase !== 'play')) vib([40, 60, 40]);
    if (ga && ga.phase === 'pass' && gb.phase === 'play' && gb.recv[myId]) toast('Tu as reçu ' + gb.recv[myId].map(C.label).join(', ') + ' de ' + nm(passFrom(gb)) + '.');
    if (ga && gb.last && (!ga.last || ga.last.at !== gb.last.at) && gb.last.t.some(x => x.c === C.QS)) { if (gb.last.w === myId) vib([200, 80, 200]); }
  }
  const passFrom = g => g.order.find(id => C.passTarget(g, id) === myId);

  // sélection remise à zéro à chaque nouvelle donne ou phase
  function resetSel() {
    const g = S && S.game;
    const k = g ? [g.p, g.n, g.phase].join('|') : '';
    if (k === ui.hk) return;
    ui.hk = k; ui.sel = [];
  }

  // le pli terminé reste affiché un instant avant de laisser jouer la suite
  const showLast = g => g && g.phase !== 'pass' && g.last && !g.trick.length && now() - g.last.at < LAST_MS;
  let lastKey = '', botKey = '', botAt = 0;
  setInterval(() => {
    if (!S || !S.game) return;
    const k = showLast(S.game) ? 'L' + S.game.last.at : '';
    if (k !== lastKey) { lastKey = k; if (!ui.sheet) render(); }
    // les robots jouent depuis le téléphone de l'hôte ; les autres prennent le relais s'il ne répond plus
    const t = now(), g = S.game;
    if (C.player(S, myId) && C.due(S, isHost() ? t : t - 2500)) {
      const bk = g.turn + '|' + g.at + '|' + g.tn + '|' + g.trick.length;
      if (bk !== botKey || t - botAt > 3000) { botKey = bk; botAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    }
  }, 150);

  /* ---------- Écrans ---------- */
  function render() {
    resetSel();
    if (S && S.game) lastKey = showLast(S.game) ? 'L' + S.game.last.at : '';
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game && S.game.hands && (S.game.hands[myId] || S.game.phase === 'end') ? gameView() : S.game ? watchView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
  }

  function topbar() {
    const me = S && C.player(S, myId);
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${S && S.game && me ? `<button class="pill" data-a="scores" aria-label="Tableau des scores">${me.score} pts</button>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Dame<br>de Pique</h1><p>Chacun ses cartes sur son téléphone.<br>Évitez les cœurs… et surtout elle.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la table</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la table</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle table</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur table (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle table</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une table</button></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs (idéal à 4) · robots pour compléter la table · écran TV facultatif</p></div>`;
  }

  function joinForm() {
    const busy = S.game && S.game.phase !== 'end';
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la table</h2>
      ${busy ? '<p class="mut">Une partie est en cours : tu pourras t’asseoir à la prochaine.</p>' : ''}
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">S’asseoir</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0, st = C.cfg(S);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    return `<div class="panel" style="text-align:center"><div class="kicker">La table</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em;font-style:normal">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Autour de la table (${n}/${C.MAXP})</h2>
      <ul class="list">${S.players.map((p, i) => `<li><span class="mut" style="width:16px;text-align:right">${i + 1}</span>${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.bot ? ' <span class="tag">🤖 robot</span>' : ''}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}</span>
        ${isHost() && n > 1 ? `<button class="btn-small" data-a="up" data-id="${p.id}" aria-label="Monter ${esc(p.name)}" ${i ? '' : 'disabled'}>↑</button>` : ''}
        ${isHost() || p.id === myId ? `<button class="btn-small" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>
      ${isHost() && n < C.MAXP ? '<button class="btn-line" data-a="bot" style="margin-top:10px">🤖 Ajouter un robot</button>' : ''}
      <p class="mut small">On joue dans l’ordre de la liste, dans le sens des aiguilles d’une montre : asseyez-vous dans cet ordre ${isHost() ? '(les flèches ↑ changent les places)' : ''}.</p>
      <div class="panel"><div class="kicker">Réglages</div>
        <label>Fin de partie quand un joueur atteint</label><div class="chips">${C.LIMITS.map(v => chip('limit', v, st.limit, v + ' points')).join('')}</div>
        <label>Grand chelem (ramasser les 26 points)</label><div class="chips">${chip('moon', 1, st.moon, 'Les autres prennent 26')}${chip('moon', 0, st.moon, 'Pas de chelem')}</div></div>
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Nouvelle partie' : 'Distribuer les cartes') : 'Il faut au moins ' + C.MINP + ' joueurs'}</button>
      ${n >= C.MINP && n !== 4 ? `<p class="mut small" style="text-align:center">À ${n}, on retire ${C.REMOVED[n].map(C.label).join(', ')} pour que tout le monde ait autant de cartes.</p>` : ''}`;
  }

  function watchView() {
    return `<div class="panel" style="text-align:center;margin-top:30px"><div class="kicker">Partie en cours</div><p>Tu es inscrit·e : tu joueras à la prochaine partie.</p></div>` + tableView(S.game, null);
  }

  // une carte ; data-c pour la main
  function card(c, cls, attrs) {
    const red = c[0] === 'H' || c[0] === 'K';
    const r = C.label(c).slice(0, -1), s = C.SYM[c[0]];
    return `<button class="c ${red ? 'red' : ''} ${c === C.QS ? 'q' : ''} ${cls || ''}" ${attrs || ''} aria-label="${esc(C.longName(c))}"><span class="r">${r}</span><span class="s1">${s}</span><span class="s">${s}</span></button>`;
  }

  // la table vue depuis ma place (moi en bas), dans le sens du jeu : le suivant à gauche
  function tableView(g, mid) {
    const o = g.order, k = o.length, base = o.includes(myId) ? o.indexOf(myId) : 0;
    const showL = showLast(g), trick = showL ? g.last.t : g.trick;
    const pos = (id, r) => { const j = (o.indexOf(id) - base + k) % k, a = (90 + j * 360 / k) * Math.PI / 180; return [50 + r * Math.cos(a), 50 + r * 0.92 * Math.sin(a)]; };
    let h = '<div class="table">';
    for (const id of o) {
      const [x, y] = pos(id, 41), pts = C.handPoints(g, id), left = (g.hands[id] || []).length;
      const cls = (g.phase === 'play' && g.turn === id && !showL ? 'turn' : '') + (g.phase === 'pass' && g.passed[id] ? ' done' : '');
      h += `<div class="seat ${cls}" style="left:${x}%;top:${Math.min(y, 91)}%"><span class="nm">${id === myId ? 'Toi' : nm(id)}</span><span class="info">${g.phase === 'pass' ? (g.passed[id] ? 'prêt' : 'choisit…') : `${left} carte${left > 1 ? 's' : ''}${pts ? ` · <b>${pts} pt${pts > 1 ? 's' : ''}</b>` : ''}`}</span></div>`;
    }
    trick.forEach((x, i) => {
      const [px, py] = pos(x.id, 19);
      h += `<div class="played ${showL && x.id === g.last.w ? 'win' : ''} ${showL ? '' : i === trick.length - 1 ? 'pop' : ''}" style="left:${px}%;top:${py}%;z-index:${i + 1}">${card(x.c, '', 'tabindex="-1"')}</div>`;
    });
    if (mid) h += `<div class="center-msg">${mid}</div>`;
    return h + '</div>';
  }

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    if (g.phase === 'score') return scoreView();
    const hand = g.hands[myId] || [], showL = showLast(g);
    let mid = '', status = '', btn = '';
    if (g.phase === 'pass') {
      const t = C.passTarget(g, myId), done = g.passed[myId];
      mid = `<b>Donne ${g.n + 1}</b>On passe 3 cartes ${C.DIRNAME[g.dir]}`;
      if (done) {
        const wait = g.order.filter(id => !g.passed[id]);
        status = `<span class="mut">Cartes passées à ${nm(t)}. On attend ${wait.map(nm).join(', ')}.</span>`;
        btn = `<button class="btn-line" data-a="unpass">Reprendre mes cartes</button>`;
      } else {
        status = `Choisis 3 cartes à passer à ${nm(t)} (${C.DIRNAME[g.dir]})`;
        btn = `<button class="btn-main" data-a="pass" ${ui.sel.length === C.PASS_N ? '' : 'disabled'}>${ui.sel.length === C.PASS_N ? 'Passer ces 3 cartes à ' + nm(t) : `Encore ${C.PASS_N - ui.sel.length} carte${C.PASS_N - ui.sel.length > 1 ? 's' : ''} à choisir`}</button>`;
      }
    } else {
      if (showL) mid = `<b>${g.last.w === myId ? 'Pour toi !' : nm(g.last.w)}</b>${g.last.w === myId ? 'Tu ramasses le pli' : 'ramasse le pli'}${(() => { const p = g.last.t.reduce((a, x) => a + C.penalty(x.c), 0); return p ? ` · ${p} point${p > 1 ? 's' : ''}` : ''; })()}`;
      else if (!g.trick.length && g.tn === 0) mid = `<b>Donne ${g.n + 1}</b>${g.dir === 'none' ? 'On garde ses cartes · ' : ''}le 2♣ ouvre`;
      else if (!g.trick.length && !g.broken) mid = `<span class="small">Cœurs pas encore ouverts</span>`;
      const mine = g.turn === myId && !showL;
      if (mine) {
        status = '<span class="status me">À toi de jouer !</span>';
        const sel = ui.sel[0];
        btn = sel && hand.includes(sel) ? `<button class="btn-main" data-a="play">Jouer ${esc(C.longName(sel))}</button>` : '';
      } else if (!showL) status = `<span class="mut">C’est à ${nm(g.turn)} de jouer…</span>`;
    }
    const legal = g.phase === 'play' && g.turn === myId && !showL ? C.legal(g, myId) : null;
    const recv = g.phase === 'play' && g.tn === 0 && g.recv[myId] || [];
    const passed = g.phase === 'pass' && g.passed[myId] || [];
    const handHtml = `<div class="hand">${hand.map(c => {
      const sel = ui.sel.includes(c) || passed.includes(c);
      const cls = (sel ? 'sel ' : '') + (legal && !legal.includes(c) ? 'off ' : '') + (recv.includes(c) ? 'new' : '');
      return card(c, cls, `data-a="card" data-c="${c}"`);
    }).join('')}</div>`;
    return `<div class="kicker">Donne ${g.n + 1}${g.phase === 'play' ? ' · pli ' + (g.tn + 1) : ' · passage'}</div>${tableView(g, mid)}
      <div class="status ${g.turn === myId && g.phase === 'play' && !showL ? '' : ''}">${status}</div>${handHtml}<div class="act">${btn}</div>`;
  }

  function resultList(pts) {
    return `<ul class="res">${C.ranking(S).filter(p => S.game.order.includes(p.id)).map(p => {
      const h = pts ? pts[p.id] : null, taken = S.game.taken[p.id] || [];
      return `<li>${av(p.id, p.name)}<span>${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${taken.length && pts ? `<span class="mini">${C.sortHand(taken).reverse().map(c => `<span class="${c === C.QS ? 'k' : ''}">${C.label(c)}</span>`).join('')}</span>` : ''}</span>
        ${pts ? `<span class="h ${h ? '' : 'z'}">${h ? '+' + h : '0'}</span>` : '<span></span>'}<span class="t">${p.score}</span></li>`;
    }).join('')}</ul>`;
  }

  function scoreView() {
    const g = S.game, R = g.res;
    let h = `<div class="kicker">Fin de la donne ${g.n + 1}</div>`;
    if (R.moon) h += `<div class="banner moon pop2"><div>Grand chelem !</div><div class="big">${R.moon === myId ? 'Toi !' : nm(R.moon)}</div><div class="small">${R.moon === myId ? 'Tu as' : 'a'} ramassé tous les cœurs et la dame : 26 points pour tous les autres.</div></div>`;
    else if (R.qs) h += `<div class="banner pop2"><div>La dame de pique est pour</div><div class="big">${R.qs === myId ? 'toi !' : nm(R.qs)}</div></div>`;
    h += `<div class="panel">${resultList(R.pts)}</div>`;
    h += `<button class="btn-main" data-a="next">Donne suivante (${C.DIRNAME[C.passDir(g.n + 1, g.order.length)].replace('on garde ses cartes', 'sans passage')})</button>
      <p class="mut small" style="text-align:center">La partie s’arrête quand quelqu’un atteint ${g.limit} points. Le plus petit score gagne.</p>
      <button class="btn-line" data-a="scores">Tableau des scores</button>`;
    return h;
  }

  function endView() {
    const ps = C.ranking(S).filter(p => S.game.order.includes(p.id)), me = ps.findIndex(p => p.id === myId), win = C.winners(S);
    const pod = [1, 0, 2].map(i => ps[i] ? `<div class="p${i + 1}"><div style="font-size:26px">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(ps[i].name)}</b><span class="small">${ps[i].score} pts</span></div>` : '<div style="visibility:hidden"></div>').join('');
    const R = S.game.res;
    return `<div class="kicker">Partie terminée · ${S.game.n + 1} donnes</div><h1 class="pop2" style="font-size:40px;margin:4px 0 6px">${win.some(p => p.id === myId) ? 'Tu as gagné !' : win.map(p => esc(p.name)).join(' et ') + (win.length > 1 ? ' gagnent !' : ' gagne !')}</h1>
      <p class="mut" style="margin:0">${R && R.moon ? nm(R.moon) + ' a fait le grand chelem à la dernière donne. ' : ''}Le plus petit score l’emporte.</p>
      <div class="pod">${pod}</div>
      <div class="panel">${resultList(R && R.pts)}</div>
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="scores">Tableau des scores</button><button class="btn-line" data-a="lobby">Retour à la table (réglages, joueurs)</button></div>`;
  }

  function histTable() {
    const g = S.game; if (!g) return '<p class="mut">Pas encore de partie.</p>';
    const o = g.order;
    return `<table class="hist"><tr><th></th>${o.map(id => `<th>${nm(id)}</th>`).join('')}</tr>
      ${g.hist.map((r, i) => `<tr><td>Donne ${i + 1}</td>${o.map(id => `<td>${r[id] || 0}</td>`).join('')}</tr>`).join('')}
      <tr class="tot"><td>Total</td>${o.map(id => `<td>${(C.player(S, id) || {}).score || 0}</td>`).join('')}</tr></table>
      <p class="mut small">Fin à ${g.limit} points · ${o.map(id => { const p = C.player(S, id) || {}; return `${nm(id)} : dame ×${p.queens || 0}${p.moons ? `, chelem ×${p.moons}` : ''}`; }).join(' · ')}</p>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>De ${C.MINP} à ${C.MAXP} joueurs (idéal à 4), chacun ses cartes sur son téléphone. Un joueur crée la table, les autres la rejoignent avec le code ou le QR code. Une télé peut afficher la table (menu ⋯ › Écran TV).</p>
      <p><b>Le but :</b> marquer le moins de points possible. Chaque <b>cœur</b> ramassé vaut <b>1 point</b>, la <b>dame de pique</b> vaut <b>13 points</b>. La partie s’arrête quand quelqu’un atteint la limite (100 points par défaut) : le plus petit score gagne.</p>
      <p><b>Le passage :</b> avant chaque donne, chacun choisit 3 cartes à donner : à gauche, puis à droite, puis en face (à 4), puis on garde ses cartes, et on recommence.</p>
      <p><b>Les plis :</b> celui qui a le 2♣ l’entame. Il faut <b>fournir</b> la couleur demandée si on en a ; sinon on joue ce qu’on veut (c’est le moment de se débarrasser de la dame ou de ses cœurs). La plus forte carte de la couleur demandée remporte le pli, et son gagnant entame le suivant. Il n’y a pas d’atout.</p>
      <p><b>Premier pli :</b> pas de cœur ni de dame de pique (sauf si on n’a rien d’autre).</p>
      <p><b>Les cœurs :</b> on ne peut pas entamer à cœur tant qu’un cœur n’a pas été joué (sauf s’il ne reste que des cœurs en main).</p>
      <p><b>Grand chelem :</b> qui ramasse tous les cœurs <i>et</i> la dame marque 0, et tous les autres prennent 26 points (option).</p>
      <p>Le téléphone n’autorise que les cartes jouables (les autres sont grisées) : touchez une carte pour la choisir, puis le bouton (ou la carte à nouveau) pour la jouer.</p>
      <p><b>Robots :</b> il manque du monde ? L’hôte ajoute des robots à la table (bouton « Ajouter un robot »). Ils passent leurs cartes et jouent tout seuls, en évitant les cœurs et la dame.</p>
      <p>À 3, 5 ou 6 joueurs, on retire quelques petits carreaux et piques pour que tout le monde ait autant de cartes, et on ne passe pas « en face ».</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'scores') return `<h2>Tableau des scores</h2>${histTable()}<button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Fermer</button>`;
    if (s.k === 'menu') return `<h2>Table ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la table</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${g ? '<button class="btn-soft" data-a="scores">Tableau des scores</button>' : ''}
      ${g && g.last ? '<button class="btn-soft" data-a="lastask">Revoir le dernier pli</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour à la table)</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la table</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'last') { const L = g.last; return `<h2>Dernier pli</h2><p>${L.w === myId ? 'Tu l’as ramassé.' : nm(L.w) + ' l’a ramassé.'}</p><div class="hand" style="grid-template-columns:repeat(${L.t.length},1fr);max-width:${L.t.length * 70}px">${L.t.map(x => `<div style="text-align:center">${card(x.c, '', 'tabindex="-1"')}<span class="small mut">${x.id === myId ? 'toi' : nm(x.id)}</span></div>`).join('')}</div><button class="btn-soft" data-a="close" style="width:100%;margin-top:14px">Fermer</button>`; }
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
    try { if (navigator.share) { await navigator.share({ title: 'Dame de Pique', text: 'Viens à la table ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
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

  function playCard(c) {
    ui.sel = []; vib(15);
    commit((s, n) => { C.play(s, myId, c, n); });
  }
  function tapCard(c) {
    const g = S.game;
    if (g.phase === 'pass') {
      if (g.passed[myId]) return toast('Cartes déjà passées : « Reprendre mes cartes » pour changer.');
      const i = ui.sel.indexOf(c);
      if (i >= 0) ui.sel.splice(i, 1);
      else if (ui.sel.length < C.PASS_N) ui.sel.push(c);
      else return toast('3 cartes maximum : touche une carte choisie pour la reprendre.');
      return render();
    }
    if (g.phase !== 'play' || showLast(g)) return;
    if (g.turn !== myId) return toast('Patiente, c’est à ' + C.nameOf(S, g.turn) + ' de jouer.');
    if (!C.legal(g, myId).includes(c)) return toast(C.whyNot(g, myId, c));
    if (ui.sel[0] === c) return playCard(c);
    ui.sel = [c]; render();
  }

  function act(a, el) {
    const val = id => (document.getElementById(id) || {}).value || '';
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => C.join(s, myId, n)); break; }
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'scores': ui.sheet = { k: 'scores' }; render(); break;
      case 'lastask': ui.sheet = { k: 'last' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la table ?', S.game && S.game.phase !== 'end' ? 'La partie en cours sera arrêtée pour tout le monde.' : 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => C.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'bot': commit(s => C.addBot(s)); break;
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); if (C.isBot(S, id)) return commit(s => C.removePlayer(s, id)); confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Sa place se libère.', () => commit(s => C.removePlayer(s, id)), 'Retirer'); break; }
      case 'up': { const id = el.dataset.id; commit(s => C.move(s, id, -1)); break; }
      case 'limit': case 'moon': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      case 'card': tapCard(el.dataset.c); break;
      case 'play': if (ui.sel[0]) playCard(ui.sel[0]); break;
      case 'pass': { const cards = ui.sel.slice(); if (cards.length !== C.PASS_N) return; vib(20); commit(s => { C.pass(s, myId, cards); }).then(ok => { if (ok) ui.sel = []; render(); }); break; }
      case 'unpass': commit(s => { if (!s.game || s.game.phase !== 'pass') return false; C.unpass(s, myId); }); break;
      case 'next': ui.sheet = null; commit((s, n) => C.next(s, n) ? undefined : false); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour à la table : les scores de cette partie sont perdus.', () => commit(s => { C.toLobby(s); s.players.forEach(p => { p.score = 0; }); }), 'Arrêter'); break;
    }
  }

  // démarrage : lien #CODE ou dernière table
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__dame = { get state() { return S; }, myId, ui };
}
