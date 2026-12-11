/* Ploum — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.Ploum;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ploum.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ploum.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  const LAST_MS = C.LAST_MS; // durée d'affichage du pli terminé
  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, sel: null, hk: '' };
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
  const plis = n => plural(n, 'pli');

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
    const mine = g => g && (g.phase === 'play' || g.phase === 'bid') && g.turn === myId;
    if (mine(gb) && (!mine(ga) || ga.phase !== gb.phase || ga.n !== gb.n)) vib([40, 60, 40]);
  }

  // sélection remise à zéro à chaque nouvelle manche ou phase
  function resetSel() {
    const g = S && S.game;
    const k = g ? [g.p, g.n, g.phase].join('|') : '';
    if (k === ui.hk) return;
    ui.hk = k; ui.sel = null;
  }

  // le pli terminé reste affiché un instant avant de laisser jouer la suite
  const showLast = g => g && g.last && !g.trick.length && now() - g.last.at < LAST_MS;
  let lastKey = '', botKey = '', botAt = 0;
  setInterval(() => {
    if (!S || !S.game) return;
    const k = showLast(S.game) ? 'L' + S.game.last.at : '';
    if (k !== lastKey) { lastKey = k; if (!ui.sheet) render(); }
    // les robots jouent depuis le téléphone de l'hôte ; les autres prennent le relais s'il ne répond plus
    const t = now(), g = S.game;
    if (C.player(S, myId) && C.due(S, isHost() ? t : t - 2500)) {
      const bk = g.phase + '|' + g.turn + '|' + g.at + '|' + g.tn + '|' + g.trick.length;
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
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Ploum</h1><p>Annonce tes plis, et fais-les. Pile.<br>Chacun ses cartes sur son téléphone.</p></div>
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

  function seqText(n, st) {
    const seq = C.schedule(n, st), top = seq[0];
    return `${seq.length} manches : ${top} carte${top > 1 ? 's' : ''} → 1${st.back ? ' → 1 → ' + top : ''}`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0, st = C.cfg(S), mx = C.maxCards(Math.max(n, C.MINP));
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
        <label>Cartes à la première manche</label><div class="chips">${C.STARTS.filter(v => !v || v < mx).map(v => chip('startn', v, st.start, v ? v + ' cartes' : 'Le maximum (' + mx + ')')).join('')}</div>
        <label>Fin de partie</label><div class="chips">${chip('back', 0, st.back, 'À la manche à 1 carte')}${chip('back', 1, st.back, 'Aller-retour (on remonte)')}</div>
        <label>Pari de 0 réussi</label><div class="chips">${chip('zero', 0, st.zero, '10 points')}${chip('zero', 1, st.zero, '5 points seulement')}</div>
        ${n >= C.MINP ? `<p class="mut small" style="margin:12px 0 0">À ${n} : ${seqText(n, st)}.</p>` : ''}</div>
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Nouvelle partie' : 'Distribuer les cartes') : 'Il faut au moins ' + C.MINP + ' joueurs'}</button>`;
  }

  function watchView() {
    return `<div class="panel" style="text-align:center;margin-top:30px"><div class="kicker">Partie en cours</div><p>Tu es inscrit·e : tu joueras à la prochaine partie.</p></div>` + tableView(S.game, null);
  }

  // une carte ; data-c pour la main
  function card(c, cls, attrs) {
    const red = c[0] === 'H' || c[0] === 'K';
    const r = C.label(c).slice(0, -1), s = C.SYM[c[0]];
    return `<button class="c ${red ? 'red' : ''} ${cls || ''}" ${attrs || ''} aria-label="${esc(C.longName(c))}"><span class="r">${r}</span><span class="s1">${s}</span><span class="s">${s}</span></button>`;
  }
  const back = (cls, attrs) => `<button class="c back ${cls || ''}" ${attrs || ''} aria-label="Ta carte, face cachée"><span>?</span></button>`;
  const miniCard = c => `<span class="mc ${c[0] === 'H' || c[0] === 'K' ? 'red' : ''}">${C.label(c)}</span>`;

  // infos d'un siège : pari et plis faits
  function seatInfo(g, id) {
    if (g.phase === 'bid') return g.bids[id] != null ? `parie <b>${g.bids[id]}</b>` : g.turn === id ? 'réfléchit…' : '…';
    const b = g.bids[id], w = g.won[id];
    return `<b class="${w === b ? 'ok' : w > b ? 'over' : ''}">${w}</b> / ${b} pli${b > 1 ? 's' : ''}`;
  }

  // la table vue depuis ma place (moi en bas), dans le sens du jeu : le suivant à gauche
  function tableView(g, mid) {
    const o = g.order, k = o.length, base = o.includes(myId) ? o.indexOf(myId) : 0;
    const showL = g.phase === 'play' && showLast(g), trick = showL ? g.last.t : g.phase === 'play' ? g.trick : [];
    const pos = (id, r) => { const j = (o.indexOf(id) - base + k) % k, a = (90 + j * 360 / k) * Math.PI / 180; return [50 + r * Math.cos(a), 50 + r * 0.92 * Math.sin(a)]; };
    let h = '<div class="table">';
    for (const id of o) {
      const [x, y] = pos(id, 41);
      const cls = (g.turn === id && !showL ? 'turn' : '') + (o[g.dealer] === id ? ' dealer' : '');
      // manche à 1 carte : on voit la carte des autres (pas la sienne)
      const blindC = g.blind && id !== myId && g.hands[id] && g.hands[id][0] ? miniCard(g.hands[id][0]) : '';
      h += `<div class="seat ${cls}" style="left:${x}%;top:${Math.min(y, 91)}%">${blindC}<span class="nm">${id === myId ? 'Toi' : nm(id)}</span><span class="info">${seatInfo(g, id)}</span></div>`;
    }
    trick.forEach((x, i) => {
      const [px, py] = pos(x.id, 19);
      h += `<div class="played ${showL && x.id === g.last.w ? 'win' : ''} ${showL ? '' : i === trick.length - 1 ? 'pop' : ''}" style="left:${px}%;top:${py}%;z-index:${i + 1}">${card(x.c, '', 'tabindex="-1"')}</div>`;
    });
    if (mid) h += `<div class="center-msg">${mid}</div>`;
    return h + '</div>';
  }

  function sumText(g) {
    const s = C.bidSum(g), d = s - g.cards;
    return `Paris : ${s} pour ${plis(g.cards)}${d > 0 ? ' · ça va se battre' : d < 0 ? ' · il en restera' : ''}`;
  }

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    if (g.phase === 'score') return scoreView();
    const hand = g.hands[myId] || [], showL = g.phase === 'play' && showLast(g);
    let mid = '', status = '', btn = '';
    const title = `<b>Manche ${g.n + 1}/${g.seq.length}</b>${plural(g.cards, 'carte')}${g.blind ? ' · à l’aveugle !' : ''}`;
    if (g.phase === 'bid') {
      mid = title + `<span class="small"> · ${C.bidSum(g)} parié${C.bidSum(g) > 1 ? 's' : ''}</span>`;
      if (g.turn === myId) {
        const f = C.forbidden(g, myId), opts = C.bidOptions(g, myId);
        status = `<span class="status me">Combien de plis vas-tu faire ?</span>`;
        btn = `<div class="bids">${Array.from({ length: g.cards + 1 }, (_, b) => `<button class="bidn ${ui.sel === b ? 'on' : ''}" data-a="pick" data-v="${b}" ${opts.includes(b) ? '' : 'disabled'}>${b}</button>`).join('')}</div>
          ${f != null ? `<p class="mut small" style="text-align:center;margin:6px 0 0">Tu parles en dernier : ${f} est interdit (la somme ferait ${g.cards}, tout le monde ne peut pas gagner).</p>` : ''}
          <button class="btn-main" data-a="bid" ${ui.sel != null && opts.includes(ui.sel) ? '' : 'disabled'} style="margin-top:10px">${ui.sel != null && opts.includes(ui.sel) ? 'Je parie ' + plis(ui.sel) : 'Choisis ton pari'}</button>`;
      } else status = g.bids[myId] != null ? `<span class="mut">Tu as parié ${plis(g.bids[myId])}. ${nm(g.turn)} réfléchit…</span>` : `<span class="mut">C’est à ${nm(g.turn)} de parier…</span>`;
    } else {
      if (showL) mid = `<b>${g.last.w === myId ? 'Pour toi !' : nm(g.last.w)}</b>${g.last.w === myId ? 'Tu remportes le pli' : 'remporte le pli'}`;
      else if (!g.trick.length && g.tn === 0) mid = `<b>${g.turn === myId ? 'Tu commences' : nm(g.turn) + ' commence'}</b><span class="small">${sumText(g)}</span>`;
      else if (!g.trick.length) mid = `<span class="small">${sumText(g)}</span>`;
      const mine = g.turn === myId && !showL;
      const need = g.bids[myId] - g.won[myId];
      const goal = need > 0 ? `encore ${plis(need)} à faire` : need === 0 ? 'plus aucun pli à faire' : 'pari dépassé';
      if (mine) {
        status = `<span class="status me">À toi de jouer !</span><span class="mut small">(${goal})</span>`;
        if (g.blind) btn = `<button class="btn-main" data-a="playblind">Jouer ma carte (sans la voir)</button>`;
        else { const sel = ui.sel; btn = sel && hand.includes(sel) ? `<button class="btn-main" data-a="play">Jouer ${esc(C.longName(sel))}</button>` : ''; }
      } else if (!showL) status = `<span class="mut">C’est à ${nm(g.turn)} de jouer… <span class="small">(toi : ${goal})</span></span>`;
    }
    const legal = g.phase === 'play' && g.turn === myId && !showL ? C.legal(g, myId) : null;
    const handHtml = g.blind
      ? `<div class="blindhand">${hand.length ? back('', 'data-a="blindtap"') : ''}<p class="mut small">${hand.length ? 'Ta carte est cachée : tu ne la vois pas, mais tu vois celles des autres autour de la table.' : 'Carte jouée.'}</p></div>`
      : `<div class="hand">${hand.map(c => {
        const cls = (ui.sel === c ? 'sel ' : '') + (legal && !legal.includes(c) ? 'off ' : '');
        return card(c, cls, `data-a="card" data-c="${c}"`);
      }).join('')}</div>`;
    return `<div class="kicker">Manche ${g.n + 1}/${g.seq.length} · ${plural(g.cards, 'carte')}${g.phase === 'play' ? ' · pli ' + Math.min(g.tn + 1, g.cards) : ' · paris'}</div>${tableView(g, mid)}
      <div class="status">${status}</div>${handHtml}<div class="act">${btn}</div>`;
  }

  function resultList(r) {
    return `<ul class="res">${C.ranking(S).filter(p => S.game.order.includes(p.id)).map(p => {
      const b = r ? r.b[p.id] : null, w = r ? r.w[p.id] : null, h = r ? r.pts[p.id] : null;
      return `<li>${av(p.id, p.name)}<span>${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${r ? `<span class="mini">pari ${b} · fait ${w}${b === w ? ' ✓' : ''}</span>` : ''}</span>
        ${r ? `<span class="h ${h ? 'z' : ''}">${h ? '+' + h : 'raté'}</span>` : '<span></span>'}<span class="t">${p.score}</span></li>`;
    }).join('')}</ul>`;
  }

  function scoreView() {
    const g = S.game, r = g.hist[g.hist.length - 1], ok = g.order.filter(id => r.b[id] === r.w[id]);
    const nk = g.seq[g.n + 1];
    let h = `<div class="kicker">Fin de la manche ${g.n + 1}/${g.seq.length}</div>`;
    h += `<div class="banner pop2"><div>${r.b[myId] === r.w[myId] ? 'Pari tenu !' : 'Raté…'}</div><div class="big">${r.b[myId] === r.w[myId] ? '+' + r.pts[myId] : 'Ploum !'}</div><div class="small">${ok.length ? ok.length === g.order.length ? 'Tout le monde a réussi son pari.' : ok.length + ' sur ' + g.order.length + ' ont réussi leur pari.' : 'Personne n’a réussi son pari.'}</div></div>`;
    h += `<div class="panel">${resultList(r)}</div>`;
    h += `<button class="btn-main" data-a="next">Manche suivante (${plural(nk, 'carte')}${nk === 1 ? ', à l’aveugle' : ''})</button>
      <p class="mut small" style="text-align:center">Encore ${plural(g.seq.length - g.n - 1, 'manche')}. Le plus gros score gagne.</p>
      <button class="btn-line" data-a="scores">Tableau des scores</button>`;
    return h;
  }

  function endView() {
    const ps = C.ranking(S).filter(p => S.game.order.includes(p.id)), win = C.winners(S);
    const pod = [1, 0, 2].map(i => ps[i] ? `<div class="p${i + 1}"><div style="font-size:26px">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(ps[i].name)}</b><span class="small">${ps[i].score} pts</span></div>` : '<div style="visibility:hidden"></div>').join('');
    const r = S.game.hist[S.game.hist.length - 1];
    return `<div class="kicker">Partie terminée · ${S.game.seq.length} manches</div><h1 class="pop2" style="font-size:40px;margin:4px 0 6px">${win.some(p => p.id === myId) ? 'Tu as gagné !' : win.map(p => esc(p.name)).join(' et ') + (win.length > 1 ? ' gagnent !' : ' gagne !')}</h1>
      <p class="mut" style="margin:0">Le plus gros score l’emporte.</p>
      <div class="pod">${pod}</div>
      <div class="panel">${resultList(r)}</div>
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="scores">Tableau des scores</button><button class="btn-line" data-a="lobby">Retour à la table (réglages, joueurs)</button></div>`;
  }

  function histTable() {
    const g = S.game; if (!g) return '<p class="mut">Pas encore de partie.</p>';
    const o = g.order;
    return `<div style="overflow-x:auto"><table class="hist"><tr><th>Cartes</th>${o.map(id => `<th>${nm(id)}</th>`).join('')}</tr>
      ${g.hist.map(r => `<tr><td>${r.k}</td>${o.map(id => `<td class="${r.b[id] === r.w[id] ? 'okc' : 'ko'}"><span class="bw">${r.b[id]}/${r.w[id]}</span> ${r.pts[id] ? '+' + r.pts[id] : '0'}</td>`).join('')}</tr>`).join('')}
      <tr class="tot"><td>Total</td>${o.map(id => `<td>${(C.player(S, id) || {}).score || 0}</td>`).join('')}</tr></table></div>
      <p class="mut small">Dans chaque case : pari/plis faits, puis les points. ${seqText(o.length, { back: g.back, start: g.seq[0] })}${g.zero ? ' · 0 réussi = 5 pts' : ''}.</p>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>De ${C.MINP} à ${C.MAXP} joueurs, un jeu de 52 cartes, chacun ses cartes sur son téléphone. Un joueur crée la table, les autres la rejoignent avec le code ou le QR code. Une télé peut afficher la table (menu ⋯ › Écran TV).</p>
      <p><b>Les manches :</b> à la première, on distribue le plus de cartes possible, autant à chacun (13 à 4, 10 à 5…). À chaque manche suivante, une carte de moins, jusqu’à la manche à 1 carte. Les cartes sont triées par couleur puis par valeur.</p>
      <p><b>Les paris :</b> à tour de rôle (en commençant à gauche du donneur, qui tourne à chaque manche), chacun annonce combien de plis il va faire. Le dernier à parier n’a pas le droit d’annoncer le nombre qui ferait tomber la somme des paris pile sur le nombre de cartes : tout le monde ne peut pas gagner.</p>
      <p><b>Le jeu :</b> celui qui a parié le plus commence (à égalité, celui qui l’a dit en premier). Il faut <b>fournir</b> la couleur demandée si on en a ; sinon on joue ce qu’on veut, mais on ne gagnera pas le pli. Pas d’atout : la plus forte carte de la couleur demandée remporte le pli, et son gagnant entame le suivant.</p>
      <p><b>Les points :</b> si on fait exactement son pari, on marque le pari + 10 (3 plis annoncés et faits : 13 points). Sinon, rien. Option : un pari de 0 réussi ne rapporte que 5 points.</p>
      <p><b>La manche à 1 carte :</b> on ne voit pas sa propre carte, mais on voit celles des autres (comme une carte collée sur le front). On parie avec ça !</p>
      <p><b>La fin :</b> la partie s’arrête après la manche à 1 carte, ou bien (option aller-retour) on refait une manche à 1 carte puis on remonte d’une carte à chaque manche jusqu’au maximum. Le plus gros score gagne.</p>
      <p>Le téléphone n’autorise que les cartes jouables (les autres sont grisées) : touche une carte pour la choisir, puis le bouton (ou la carte à nouveau) pour la jouer.</p>
      <p><b>Robots :</b> il manque du monde ? L’hôte ajoute des robots à la table. Ils parient et jouent tout seuls en essayant de faire pile leur pari.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'scores') return `<h2>Tableau des scores</h2>${histTable()}<button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Fermer</button>`;
    if (s.k === 'menu') return `<h2>Table ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la table</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${g ? '<button class="btn-soft" data-a="scores">Tableau des scores</button>' : ''}
      ${g && g.last && g.phase === 'play' ? '<button class="btn-soft" data-a="lastask">Revoir le dernier pli</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour à la table)</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la table</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'last') { const L = g.last; return `<h2>Dernier pli</h2><p>${L.w === myId ? 'Tu l’as remporté.' : nm(L.w) + ' l’a remporté.'}</p><div class="hand" style="grid-template-columns:repeat(${L.t.length},1fr);max-width:${L.t.length * 70}px">${L.t.map(x => `<div style="text-align:center">${card(x.c, '', 'tabindex="-1"')}<span class="small mut">${x.id === myId ? 'toi' : nm(x.id)}</span></div>`).join('')}</div><button class="btn-soft" data-a="close" style="width:100%;margin-top:14px">Fermer</button>`; }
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
    try { if (navigator.share) { await navigator.share({ title: 'Ploum', text: 'Viens à la table ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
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
    ui.sel = null; vib(15);
    commit((s, n) => { C.play(s, myId, c, n); });
  }
  function tapCard(c) {
    const g = S.game;
    if (g.phase === 'bid') return toast(g.turn === myId ? 'Choisis d’abord ton pari (les numéros en bas).' : 'On parie d’abord : c’est à ' + C.nameOf(S, g.turn) + '.');
    if (g.phase !== 'play' || showLast(g)) return;
    if (g.turn !== myId) return toast('Patiente, c’est à ' + C.nameOf(S, g.turn) + ' de jouer.');
    if (!C.legal(g, myId).includes(c)) return toast(C.whyNot(g, myId, c));
    if (ui.sel === c) return playCard(c);
    ui.sel = c; render();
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
      case 'up': commit(s => C.move(s, el.dataset.id, -1)); break;
      case 'startn': case 'back': case 'zero': { const v = el.dataset.v, k = a === 'startn' ? 'start' : a; commit(s => C.setSettings(s, { [k]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      case 'card': tapCard(el.dataset.c); break;
      case 'play': if (ui.sel) playCard(ui.sel); break;
      case 'blindtap': if (S.game.phase === 'play' && S.game.turn === myId && !showLast(S.game)) playCard(S.game.hands[myId][0]); else toast('Pas de triche : on ne regarde pas sa carte !'); break;
      case 'playblind': playCard(S.game.hands[myId][0]); break;
      case 'pick': ui.sel = +el.dataset.v; render(); break;
      case 'bid': { const b = ui.sel; if (b == null) return; vib(20); commit((s, n) => { C.bid(s, myId, b, n); }); break; }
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
  window.__ploum = { get state() { return S; }, myId, ui };
}
