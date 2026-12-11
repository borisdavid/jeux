/* Président — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.President;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pres.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('pres.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  const LAST_MS = C.LAST_MS;
  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, sel: [], hk: '', bySuit: store.get('bySuit', false) };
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
  const role = r => r ? C.ROLES[r] : null;
  const roleTag = r => r ? `<span class="role r-${r}">${C.ROLES[r].emo} ${C.ROLES[r].name}</span>` : '';

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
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
    if (ga && ga.phase === 'swap' && gb.phase === 'play' && gb.recv[myId]) {
      const w = gb.swaps.find(x => x.lo === myId);
      toast('Le ' + C.ROLES[gb.roles[w.hi]].name + ' ' + C.nameOf(S, w.hi) + ' te rend ' + gb.recv[myId].map(C.label).join(', ') + '.');
    }
    if (ga && gb.fin && gb.fin.includes(myId) && !(ga.fin || []).includes(myId) && gb.phase === 'play') { vib([80, 60, 160]); toast('Plus de cartes ! Tu finis ' + ordinal(gb.fin.indexOf(myId)) + '.'); }
    if (ga && gb.revd !== ga.revd && gb.phase === 'play') toast(gb.revd ? 'Révolution ! Le 3 devient la plus forte, le 2 la plus faible.' : 'Contre-révolution : l’ordre normal revient.');
  }
  const ordinal = i => i === 0 ? '1er' : (i + 1) + 'e';

  // sélection remise à zéro à chaque nouvelle donne, phase ou nouveau coup
  function resetSel() {
    const g = S && S.game;
    const k = g ? [g.p, g.n, g.phase, g.tn, g.pile ? g.pile.length : 0, g.turn].join('|') : '';
    if (k === ui.hk) return;
    ui.hk = k; ui.sel = [];
  }

  // le pli fermé reste affiché un instant
  const showLast = g => g && g.phase === 'play' && g.last && !g.pile.length && now() - g.last.at < LAST_MS;
  let lastKey = '', botKey = '', botAt = 0;
  setInterval(() => {
    if (!S || !S.game) return;
    const k = showLast(S.game) ? 'L' + S.game.last.at : '';
    if (k !== lastKey) { lastKey = k; if (!ui.sheet) render(); }
    // les robots jouent depuis le téléphone de l'hôte ; les autres prennent le relais s'il ne répond plus
    const t = now(), g = S.game;
    if (C.player(S, myId) && C.due(S, isHost() ? t : t - 2500)) {
      const bk = [g.turn, g.at, g.tn, g.pile.length, g.passes.length].join('|');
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
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Président</h1><p>Chacun ses cartes sur son téléphone.<br>Videz votre main le premier… ou finissez Trou du cul.</p></div>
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
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs · robots pour compléter la table · écran TV facultatif</p></div>`;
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
    const yn = (a, cur, yes, no) => `<div class="chips">${chip(a, 1, cur, yes)}${chip(a, 0, cur, no)}</div>`;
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
        <label>Durée de la partie</label><div class="chips">${C.DONNES.map(v => chip('donnes', v, st.donnes, v ? v + ' donnes' : 'Sans fin')).join('')}</div>
        <label>« Ou rien » : poser la même valeur oblige le suivant à suivre</label>${yn('ourien', st.ourien, 'Oui (7… 7 ou rien !)', 'Non, toujours plus fort')}
        <label>4 cartes de même valeur dans le pli le ferment</label>${yn('carre', st.carre, 'Oui', 'Non')}
        <label>Révolution : un carré inverse l’ordre des cartes</label>${yn('rev', st.rev, 'Oui', 'Non')}
        <label>Suites : au moins ${C.MIN_SUITE} cartes qui se suivent dans la même couleur (sans le 2)</label>${yn('suites', st.suites, 'Oui', 'Non')}
        <label>Après avoir passé</label><div class="chips">${chip('out', 0, st.out, 'On peut rejouer au tour suivant')}${chip('out', 1, st.out, 'On est hors du pli')}</div></div>
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Nouvelle partie' : 'Distribuer les cartes') : 'Il faut au moins ' + C.MINP + ' joueurs'}</button>`;
  }

  function watchView() {
    return `<div class="panel" style="text-align:center;margin-top:30px"><div class="kicker">Partie en cours</div><p>Tu es inscrit·e : tu joueras à la prochaine partie.</p></div>` + tableView(S.game, null);
  }

  function card(c, cls, attrs) {
    const red = c[0] === 'H' || c[0] === 'K';
    const r = C.label(c).slice(0, -1), s = C.SYM[c[0]];
    return `<button class="c ${red ? 'red' : ''} ${cls || ''}" ${attrs || ''} aria-label="${esc(C.longName(c))}"><span class="r">${r}</span><span class="s1">${s}</span><span class="s">${s}</span></button>`;
  }

  function seatInfo(g, id) {
    const left = (g.hands[id] || []).length, f = g.fin.indexOf(id);
    if (g.phase === 'swap') { const w = C.swapOf(g, id); return w ? (w.back ? 'a rendu ✓' : 'choisit…') : `${left} cartes`; }
    if (f >= 0) return `<b class="fin">fini ${ordinal(f)}</b>`;
    return `${left} carte${left > 1 ? 's' : ''}${g.passes.includes(id) && g.pile.length ? ' · passe' : ''}`;
  }

  // la table vue depuis ma place (moi en bas), dans le sens du jeu
  function tableView(g, mid) {
    const o = g.order, k = o.length, base = o.includes(myId) ? o.indexOf(myId) : 0;
    const showL = showLast(g), plays = showL ? g.last.t : g.pile;
    const pos = (id, r) => { const j = (o.indexOf(id) - base + k) % k, a = (90 + j * 360 / k) * Math.PI / 180; return [50 + r * Math.cos(a), 50 + r * 0.92 * Math.sin(a)]; };
    let h = `<div class="table ${g.revd ? 'rev' : ''}">`;
    for (const id of o) {
      const [x, y] = pos(id, 41), r = C.roleNow(g, id);
      const cls = (g.phase === 'play' && g.turn === id && !showL ? 'turn' : '') + (g.fin.includes(id) ? ' out' : '') + (g.passes.includes(id) && g.pile.length ? ' passed' : '');
      h += `<div class="seat ${cls}" style="left:${x}%;top:${Math.min(y, 91)}%"><span class="nm">${r ? C.ROLES[r].emo + ' ' : ''}${id === myId ? 'Toi' : nm(id)}</span><span class="info">${seatInfo(g, id)}</span></div>`;
    }
    // le pli : la dernière combinaison bien visible, les deux précédentes en dessous
    const shown = plays.slice(-3);
    shown.forEach((x, i) => {
      const depth = shown.length - 1 - i, n = x.c.length;
      h += `<div class="pile d${depth} ${!showL && depth === 0 ? 'pop' : ''} ${showL && depth === 0 ? 'win' : ''}" style="--n:${n}">${x.c.map(c => card(c, '', 'tabindex="-1"')).join('')}${depth === 0 ? `<span class="by">${x.id === myId ? 'toi' : nm(x.id)}</span>` : ''}</div>`;
    });
    if (mid) h += `<div class="center-msg ${plays.length ? 'low' : ''}">${mid}</div>`;
    return h + '</div>';
  }

  function midText(g) {
    const showL = showLast(g);
    if (g.phase === 'swap') return `<b>Donne ${g.n + 1}</b>Échange des cartes`;
    if (showL) {
      const by = g.last.by, me = by === myId;
      const w = { top: (me ? 'Ta' : 'Sa') + ' carte maîtresse ferme le pli', carre: 'Les 4 sont tombés : pli fermé', pass: 'Tout le monde passe', fin: '' }[g.last.why] || '';
      return `<b>${w}</b>${g.turn ? (g.turn === myId ? 'À toi d’ouvrir' : nm(g.turn) + ' ouvre') : ''}`;
    }
    if (!g.pile.length) return g.tn === 0 && g.n === 0 ? `<b>Donne 1</b>${g.turn === myId ? 'Tu as la dame de cœur : à toi d’ouvrir' : nm(g.turn) + ' a la dame de cœur et ouvre'}` : g.tn === 0 ? `<b>Donne ${g.n + 1}</b>Le Trou du cul ouvre` : '';
    if (g.forced != null) return `<b class="ourien">${esc(C.rankLabel(g.forced))} ou rien !</b>`;
    return '';
  }

  // valeurs de ma main jouables maintenant (avec le bon nombre de cartes)
  // cartes de ma main qui peuvent faire partie d'un coup permis maintenant
  function playableCards(g) {
    const t = C.top(g), hand = g.hands[myId] || [], out = new Set();
    if (!t) return new Set(hand);
    if (!C.isSet(t.c)) { C.suitesIn(hand, t.c.length).filter(w => C.canPlay(g, myId, w)).forEach(w => w.forEach(c => out.add(c))); return out; }
    for (const gr of C.groups(hand, g.revd)) if (gr.c.length >= t.c.length && C.canPlay(g, myId, gr.c.slice(0, t.c.length))) gr.c.forEach(c => out.add(c));
    return out;
  }
  const bySuit = h => h.slice().sort((a, b) => C.SUITS.indexOf(a[0]) - C.SUITS.indexOf(b[0]) || C.str(C.rank(a)) - C.str(C.rank(b)));

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    if (g.phase === 'score') return scoreView();
    const hand = g.suites && ui.bySuit ? bySuit(g.hands[myId] || []) : C.sortHand(g.hands[myId] || [], g.revd), showL = showLast(g), myRole = C.roleNow(g, myId);
    let status = '', btn = '';
    let off = null;
    if (g.phase === 'swap') {
      const mine = C.swapOf(g, myId), lo = g.swaps.find(w => w.lo === myId);
      if (mine && !mine.back) {
        status = `Tu reçois ${mine.best.map(C.label).join(' et ')} de ${nm(mine.lo)}. Choisis ${plural(mine.n, 'carte')} à lui rendre.`;
        btn = `<button class="btn-main" data-a="give" ${ui.sel.length === mine.n ? '' : 'disabled'}>${ui.sel.length === mine.n ? 'Donner ' + ui.sel.map(C.label).join(' et ') + ' à ' + nm(mine.lo) : `Encore ${plural(mine.n - ui.sel.length, 'carte')} à choisir`}</button>`;
      } else if (mine) {
        status = `<span class="mut">Cartes rendues à ${nm(mine.lo)}. On attend les autres échanges.</span>`;
        btn = `<button class="btn-line" data-a="ungive">Changer les cartes rendues</button>`;
      } else if (lo) {
        status = `<span class="mut">Tu as dû donner tes ${lo.n > 1 ? lo.n + ' meilleures cartes' : 'meilleure carte'} (${lo.best.map(C.label).join(', ')}) à ${nm(lo.hi)}. ${C.ROLES[g.roles[lo.hi]].name} te rend ${lo.n > 1 ? lo.n + ' cartes' : '1 carte'}…</span>`;
      } else status = `<span class="mut">Échanges entre ${g.swaps.map(w => nm(w.hi) + ' et ' + nm(w.lo)).join(', puis ')}…</span>`;
    } else {
      const mine = g.turn === myId && !showL, fin = g.fin.indexOf(myId);
      if (fin >= 0) status = `<span class="status-big">Fini ${ordinal(fin)} !</span><span class="mut">${fin === 0 ? 'Tu seras Président à la prochaine donne.' : 'On attend la fin de la donne.'}</span>`;
      else if (mine) {
        const t = C.top(g);
        status = `<span class="status-big">À toi !</span><span class="mut small">${t ? (g.forced != null ? esc(C.rankLabel(g.forced)) + ' ou rien' : 'Plus fort que ' + esc(C.comboName(t.c))) + ' ou passe' : 'Pose ce que tu veux : 1 à 4 cartes de même valeur' + (g.suites ? ', ou une suite' : '')}</span>`;
        const okSel = ui.sel.length && C.canPlay(g, myId, ui.sel);
        btn = `<div class="row">${t ? '<button class="btn-pass" data-a="pass">Passer</button>' : ''}<button class="btn-main" data-a="play" ${okSel ? '' : 'disabled'}>${okSel ? 'Poser ' + esc(C.comboName(ui.sel)) : ui.sel.length ? esc(C.why(g, myId, ui.sel)) : 'Choisis tes cartes'}</button></div>`;
        const pc = playableCards(g); off = c => !pc.has(c);
      } else if (!showL) status = `<span class="mut">C’est à ${nm(g.turn)} de jouer…</span>`;
    }
    const recv = (g.phase === 'swap' ? g.got[myId] : g.phase === 'play' && g.tn === 0 && (g.recv[myId] || g.got[myId])) || [];
    const handHtml = `<div class="hand">${hand.map(c => {
      const cls = (ui.sel.includes(c) ? 'sel ' : '') + (off && off(c) ? 'off ' : '') + (recv.includes(c) ? 'new ' : '') + (g.phase === 'swap' && C.swapOf(g, myId) && C.swapOf(g, myId).back && C.swapOf(g, myId).back.includes(c) ? 'sel' : '');
      return card(c, cls, `data-a="card" data-c="${c}"`);
    }).join('')}</div>`;
    return `<div class="kicker">Donne ${g.n + 1}${g.phase === 'play' ? ' · pli ' + (g.tn + 1) : ' · échange'}${g.revd ? ' · <span class="revtag">révolution</span>' : ''}</div>
      ${myRole ? `<div class="myrole">${roleTag(myRole)}</div>` : ''}${tableView(g, midText(g))}
      <div class="status">${status}</div>${g.suites ? `<div class="sortbar"><button class="btn-small" data-a="sort">${ui.bySuit ? 'Trier par valeur' : 'Trier par couleur'}</button></div>` : ''}${handHtml}<div class="act">${btn}</div>`;
  }

  function resultList(R) {
    const k = S.game.order.length;
    return `<ul class="res">${(R ? R.fin : C.ranking(S).filter(p => S.game.order.includes(p.id)).map(p => p.id)).map((id, i) => {
      const p = C.player(S, id) || { name: '?', score: 0 }, r = R ? C.roleOf(i, k) : null;
      return `<li>${av(id, p.name)}<span>${esc(p.name)}${id === myId ? ' <span class="mut small">(toi)</span>' : ''}${r ? `<span class="mini">${C.ROLES[r].emo} ${C.ROLES[r].name}</span>` : ''}</span>
        ${R ? `<span class="h">+${R.pts[id]}</span>` : '<span></span>'}<span class="t">${p.score}</span></li>`;
    }).join('')}</ul>`;
  }

  function scoreView() {
    const g = S.game, R = g.res, k = g.order.length, i = R.fin.indexOf(myId), r = C.roleOf(i, k);
    let h = `<div class="kicker">Fin de la donne ${g.n + 1}${g.donnes ? ' sur ' + g.donnes : ''}</div>`;
    h += `<div class="banner b-${r} pop2"><div>${i >= 0 ? 'À la prochaine donne, tu es' : ''}</div><div class="big">${C.ROLES[r].emo} ${C.ROLES[r].name}</div><div class="small">${{ pres: 'Le Trou du cul te donnera ses 2 meilleures cartes.', vp: 'Le Vice-trou du cul te donnera sa meilleure carte.', neutre: 'Pas d’échange pour toi.', vt: 'Tu donneras ta meilleure carte au Vice-président.', trou: 'Tu donneras tes 2 meilleures cartes au Président… et tu ouvriras.' }[r]}</div></div>`;
    h += `<div class="panel">${resultList(R)}</div>`;
    h += `<button class="btn-main" data-a="next">Donne suivante</button>
      <p class="mut small" style="text-align:center">Points : ${k - 1} au Président, puis un de moins à chaque place, 0 au Trou du cul.${g.donnes ? ' Le plus gros total après ' + g.donnes + ' donnes gagne.' : ''}</p>
      <button class="btn-line" data-a="scores">Tableau des scores</button>`;
    return h;
  }

  function endView() {
    const ps = C.ranking(S).filter(p => S.game.order.includes(p.id)), win = C.winners(S);
    const pod = [1, 0, 2].map(i => ps[i] ? `<div class="p${i + 1}"><div style="font-size:26px">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(ps[i].name)}</b><span class="small">${ps[i].score} pts</span></div>` : '<div style="visibility:hidden"></div>').join('');
    return `<div class="kicker">Partie terminée · ${S.game.n + 1} donnes</div><h1 class="pop2" style="font-size:40px;margin:4px 0 6px">${win.some(p => p.id === myId) ? 'Tu as gagné !' : win.map(p => esc(p.name)).join(' et ') + (win.length > 1 ? ' gagnent !' : ' gagne !')}</h1>
      <p class="mut" style="margin:0">Le plus gros total de points l’emporte.</p>
      <div class="pod">${pod}</div>
      <div class="panel">${resultList(null)}</div>
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="scores">Tableau des scores</button><button class="btn-line" data-a="lobby">Retour à la table (réglages, joueurs)</button></div>`;
  }

  function histTable() {
    const g = S.game; if (!g) return '<p class="mut">Pas encore de partie.</p>';
    const o = g.order;
    return `<table class="hist"><tr><th></th>${o.map(id => `<th>${nm(id)}</th>`).join('')}</tr>
      ${g.hist.map((r, i) => `<tr><td>Donne ${i + 1}</td>${o.map(id => `<td>${r[id] || 0}</td>`).join('')}</tr>`).join('')}
      <tr class="tot"><td>Total</td>${o.map(id => `<td>${(C.player(S, id) || {}).score || 0}</td>`).join('')}</tr></table>
      <p class="mut small">${g.donnes ? 'Partie en ' + g.donnes + ' donnes' : 'Partie sans fin'} · ${o.map(id => { const p = C.player(S, id) || {}; return `${nm(id)} : 👑×${p.pres || 0}, 💩×${p.trou || 0}`; }).join(' · ')}</p>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>De ${C.MINP} à ${C.MAXP} joueurs, chacun ses cartes sur son téléphone. Un joueur crée la table, les autres la rejoignent avec le code ou le QR code. Une télé peut afficher la table (menu ⋯ › Écran TV). Il manque du monde ? L’hôte ajoute des robots.</p>
      <p><b>Le but :</b> se débarrasser de toutes ses cartes le premier. Tout le paquet est distribué.</p>
      <p><b>L’ordre des cartes :</b> 3, 4, 5… 10, valet, dame, roi, as, et le <b>2</b>, la plus forte. Les couleurs ne comptent pas.</p>
      <p><b>Le pli :</b> celui qui ouvre pose une carte seule, une paire, un brelan ou un carré (cartes de même valeur). Chacun à son tour doit poser <b>le même nombre de cartes, plus fortes</b>, ou passer. Quand tout le monde passe, le dernier à avoir posé ouvre le pli suivant.</p>
      <p><b>Le 2 ferme le pli :</b> celui qui le pose rouvre aussitôt. Option : quand les 4 cartes d’une même valeur sont tombées dans le pli, il se ferme aussi.</p>
      <p><b>« … ou rien » (option) :</b> on peut poser la même valeur que la carte précédente ; le suivant doit alors poser cette valeur aussi, ou passer. « 7… 7 ou rien ! »</p>
      <p><b>Les rôles :</b> le premier à finir devient <b>Président</b> 👑, le deuxième Vice-président 🎩, l’avant-dernier Vice-trou du cul 🪣 et le dernier <b>Trou du cul</b> 💩 (à 3 joueurs : Président, Neutre, Trou du cul).</p>
      <p><b>L’échange :</b> à la donne suivante, le Trou du cul donne d’office ses 2 meilleures cartes au Président, qui lui rend les 2 cartes de son choix (1 carte entre les vices, dès 4 joueurs). Puis le Trou du cul ouvre. À la toute première donne, c’est la dame de cœur qui ouvre.</p>
      <p><b>Les points :</b> à chaque donne, le Président marque autant de points qu’il y a d’autres joueurs, puis un de moins à chaque place, 0 pour le Trou du cul. Le plus gros total gagne à la fin de la partie (5, 10 ou 15 donnes, ou sans fin).</p>
      <p><b>Révolution (option) :</b> poser un carré inverse l’ordre des cartes jusqu’à la fin de la donne (le 3 devient la plus forte et ferme le pli). Un autre carré le remet à l’endroit.</p>
      <p><b>Suites (option) :</b> pour ouvrir un pli, on peut poser au moins ${C.MIN_SUITE} cartes qui se suivent dans la même couleur (ex. 5♥ 6♥ 7♥, sans le 2). Les suivants doivent poser une suite de même longueur, plus haute (n’importe quelle couleur), ou passer. Le bouton « Trier par couleur » aide à les repérer.</p>
      <p>Sur le téléphone : touche une carte pour la choisir (le bon nombre de cartes est choisi d’office quand on suit), puis « Poser ». Les valeurs qu’on ne peut pas jouer sont grisées.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'scores') return `<h2>Tableau des scores</h2>${histTable()}<button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Fermer</button>`;
    if (s.k === 'menu') return `<h2>Table ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la table</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${g ? '<button class="btn-soft" data-a="scores">Tableau des scores</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour à la table)</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la table</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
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
    try { if (navigator.share) { await navigator.share({ title: 'Président', text: 'Viens à la table ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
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

  function tapCard(c) {
    const g = S.game;
    if (g.phase === 'swap') {
      const w = C.swapOf(g, myId);
      if (!w) return toast('Pas de carte à choisir : ce sont les rôles du haut qui rendent des cartes.');
      if (w.back) return toast('Cartes déjà rendues : « Changer les cartes rendues » pour changer.');
      const i = ui.sel.indexOf(c);
      if (i >= 0) ui.sel.splice(i, 1);
      else if (ui.sel.length < w.n) ui.sel.push(c);
      else if (w.n === 1) ui.sel = [c];
      else return toast(w.n + ' cartes maximum : touche une carte choisie pour la reprendre.');
      return render();
    }
    if (g.phase !== 'play' || showLast(g)) return;
    if (g.fin.includes(myId)) return;
    if (g.turn !== myId) return toast('Patiente, c’est à ' + C.nameOf(S, g.turn) + ' de jouer.');
    const r = C.rank(c), t = C.top(g), same = (g.hands[myId] || []).filter(x => C.rank(x) === r);
    // suites : on compose la suite carte par carte
    const suiteOk = sel => sel.every(x => x[0] === sel[0][0] && C.rank(x) !== 2) && new Set(sel.map(C.rank)).size === sel.length;
    if (t && !C.isSet(t.c)) {
      if (ui.sel.includes(c)) { if (C.canPlay(g, myId, ui.sel)) return playSel(); ui.sel = ui.sel.filter(x => x !== c); return render(); }
      const nx = ui.sel.concat(c);
      ui.sel = suiteOk(nx) && nx.length <= t.c.length ? nx : [c];
      return render();
    }
    if (!t && g.suites && ui.sel.length && !ui.sel.includes(c)) {
      const nx = ui.sel.concat(c);
      ui.sel = C.isSet(nx) || suiteOk(nx) ? nx : [c];
      return render();
    }
    if (ui.sel.includes(c)) {
      // carte déjà choisie : si la combinaison est complète, on la pose ; sinon on la retire
      if (t && C.canPlay(g, myId, ui.sel)) return playSel();
      ui.sel = ui.sel.filter(x => x !== c); return render();
    }
    if (ui.sel.length && C.rank(ui.sel[0]) !== r) ui.sel = [];
    if (t) {
      const n = t.c.length;
      if (same.length < n) return toast('Il faut ' + (n === 2 ? 'une paire' : n === 3 ? 'un brelan' : 'un carré') + ' : tu n’as que ' + plural(same.length, 'carte') + ' de cette valeur.');
      if (!C.canPlay(g, myId, same.slice(0, n))) return toast(C.why(g, myId, same.slice(0, n)));
      ui.sel = ui.sel.length ? ui.sel.concat(c).slice(-n) : [c].concat(same.filter(x => x !== c)).slice(0, n);
    } else ui.sel = ui.sel.concat(c);
    render();
  }
  function playSel() {
    const cards = ui.sel.slice(); ui.sel = []; vib(15);
    commit((s, n) => { C.play(s, myId, cards, n); });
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
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la table ?', S.game && S.game.phase !== 'end' ? 'La partie en cours sera arrêtée pour tout le monde.' : 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => C.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'bot': commit(s => C.addBot(s)); break;
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); if (C.isBot(S, id)) return commit(s => C.removePlayer(s, id)); confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Sa place se libère.', () => commit(s => C.removePlayer(s, id)), 'Retirer'); break; }
      case 'up': { const id = el.dataset.id; commit(s => C.move(s, id, -1)); break; }
      case 'donnes': case 'ourien': case 'carre': case 'rev': case 'out': case 'suites': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      case 'card': tapCard(el.dataset.c); break;
      case 'play': if (ui.sel.length) playSel(); break;
      case 'sort': ui.bySuit = !ui.bySuit; store.set('bySuit', ui.bySuit); render(); break;
      case 'pass': ui.sel = []; vib(10); commit((s, n) => { C.pass(s, myId, n); }); break;
      case 'give': { const cards = ui.sel.slice(); vib(20); commit((s, n) => { C.give(s, myId, cards, n); }).then(ok => { if (ok) ui.sel = []; render(); }); break; }
      case 'ungive': commit(s => { if (!s.game || s.game.phase !== 'swap') return false; C.ungive(s, myId); }); break;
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
  window.__pres = { get state() { return S; }, myId, ui };
}
