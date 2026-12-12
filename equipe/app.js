/* Fine Équipe — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const E = window.Equipe, K = E.Cards;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('equipe.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('equipe.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#f2b84b', '#7fd3ff', '#ff8a7a', '#9be39b', '#c9a6ff', '#ffb3c7', '#e8e08a', '#8fe3ee', '#ffc58a', '#b8c4ff'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? E.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');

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
    if (pendingName && !E.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => E.join(st, myId, n)).then(ok => { if (!ok) render(); });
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
  function createRoom(name) { const c = newCode(); enterRoom(c, null, E.newRoom(c, myId, name, Date.now())); }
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
    if (!gb || !ga || ga.p !== gb.p) return;
    if (gb.stole && (!ga.stole || ga.stole.at !== gb.stole.at) && gb.stole.from === myId && gb.phase === 'bet') {
      vib([60, 50, 60]); toast(E.nameOf(b, gb.stole.by) + ' t’a pris le jeton ' + gb.stole.num + ' : reprends-en un.');
    }
    if (gb.phase === 'bet' && ga.n === gb.n && gb.st > ga.st) { vib(30); toast(E.STREETS[gb.st] + ' : ' + (gb.st === 1 ? '3 cartes dévoilées' : '1 carte de plus') + '. Nouveaux jetons !'); }
    if (gb.phase === 'pick' && ga.phase !== 'pick') vib(30);
  }

  // l'abattage se dévoile main après main ; les robots jouent depuis le téléphone de l'hôte (relais des autres après 2,5 s)
  let animKey = '', botKey = '', botAt = 0;
  setInterval(() => {
    if (!S || !S.game) return;
    const g = S.game, t = now();
    if (g.phase === 'show') {
      const k = Math.min(g.order.length + 1, Math.floor((t - g.show.at) / E.SHOW_MS));
      const key = g.n + ':' + k;
      if (key !== animKey) { animKey = key; if (!ui.sheet) render(); }
    }
    if (E.player(S, myId) && E.due(S, isHost() ? t : t - 2500)) {
      const bk = [g.n, g.st, g.phase, g.at, JSON.stringify(g.tok[g.st]), Object.keys(g.ready).length].join('|');
      if (bk !== botKey || t - botAt > 3000) { botKey = bk; botAt = t; commit((s, n) => E.tick(s, n) ? undefined : false); }
    }
  }, 200);

  /* ---------- Écrans ---------- */
  function render() {
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!E.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game && (S.game.order.includes(myId) || S.game.phase === 'end') ? gameView() : S.game ? watchView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
  }

  function topbar() {
    const g = S && S.game;
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${g ? `<button class="pill" data-a="hist" aria-label="Bilan des manches">✔ ${g.wins} · ✘ ${g.fails}</button>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Fine Équipe</h1><p>Le poker où l’on gagne ensemble.<br>Sans un mot, classez vos mains de la plus faible à la plus forte.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre l’équipe</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre l’équipe</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle partie</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur partie (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle partie</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une partie</button></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <p class="mut small" style="text-align:center;margin-top:22px">${E.MINP} à ${E.MAXP} joueurs · coopératif · robots pour compléter l’équipe · écran TV facultatif</p></div>`;
  }

  function joinForm() {
    const busy = S.game && S.game.phase !== 'end';
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre l’équipe</h2>
      ${busy ? '<p class="mut">Une partie est en cours : tu pourras jouer à la prochaine.</p>' : ''}
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Rejoindre</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0, st = E.cfg(S);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    return `<div class="panel" style="text-align:center"><div class="kicker">L’équipe</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em;font-style:normal">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Les joueurs (${n}/${E.MAXP})</h2>
      <ul class="list">${S.players.map(p => `<li>${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.bot ? ' <span class="tag">🤖 robot</span>' : ''}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}</span>
        ${isHost() || p.id === myId ? `<button class="btn-small" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>
      ${isHost() && n < E.MAXP ? '<button class="btn-line" data-a="bot" style="margin-top:10px">🤖 Ajouter un robot</button>' : ''}
      <div class="panel"><div class="kicker">Réglages</div>
        <label>L’équipe gagne avec… (et perd avec autant de manches ratées)</label><div class="chips">${E.GOALS.map(v => chip('goal', v, st.goal, v + ' réussites')).join('')}</div>
        <label>Imprévus : une complication après chaque réussite, un coup de pouce après chaque raté</label><div class="chips">${chip('imp', 0, st.imp, 'Non')}${chip('imp', 1, st.imp, 'Oui')}</div></div>
      <button class="btn-main" data-a="start" ${n >= E.MINP ? '' : 'disabled'}>${n >= E.MINP ? (ended ? 'Nouvelle partie' : 'Distribuer les cartes') : 'Il faut au moins ' + E.MINP + ' joueurs (ou des robots)'}</button>`;
  }

  function watchView() {
    return `<div class="panel" style="text-align:center;margin-top:30px"><div class="kicker">Partie en cours</div><p>Tu es inscrit·e : tu joueras à la prochaine partie.</p><p class="mut small">L’équipe en est à ✔ ${S.game.wins} · ✘ ${S.game.fails}.</p></div>`;
  }

  function card(c, cls, attrs) {
    if (!c) return `<span class="c ${cls || 'slot'}"></span>`;
    return `<button class="c ${K.red(c) ? 'red' : ''} ${cls || ''}" ${attrs || 'tabindex="-1"'} aria-label="${esc(K.text(c))}"><span class="r">${K.label(c)}</span><span class="s">${K.sym(c)}</span></button>`;
  }
  const tok = (num, st, cls, attrs) => `<button class="tk s${st} ${cls || ''}" ${attrs || 'tabindex="-1"'}>${num}</button>`;

  function boardHtml(g) {
    const b = E.boardNow(g);
    return `<div class="board">${[0, 1, 2, 3, 4].map(i => b[i] ? card(b[i]) : `<span class="c ${i < 3 || g.phase !== 'show' ? 'back' : 'back'}"></span>`).join('')}</div>`;
  }
  function streetBar(g) {
    return `<div class="street">${E.STREETS.map((n, i) => `<span class="${i === g.st && g.phase !== 'show' ? 'on' : i < g.st || g.phase === 'show' ? 'done' : ''}">${n}</span>`).join('')}</div>`;
  }
  function modHtml(g) {
    if (!g.mod) return '';
    const m = E.MODS[g.mod];
    return `<div class="mod ${m.kind}"><span class="e">${m.emo}</span><div><b>${m.kind === 'comp' ? 'Complication' : 'Coup de pouce'} : ${esc(m.name)}</b><span>${esc(m.txt)}</span></div></div>`;
  }
  function scoreHtml(g) {
    const pips = (n, c) => Array.from({ length: g.goal }, (_, i) => i < n ? c : '·').join('');
    return `<div class="score"><span class="w">Réussites <span class="pips">${pips(g.wins, '✔')}</span></span><span class="f">Ratés <span class="pips">${pips(g.fails, '✘')}</span></span></div>`;
  }
  function myCombo(g) {
    const b = E.boardNow(g), h = g.hands[myId] || [];
    if (b.length < 3 || h.length !== 2) return '';
    return `Ta combinaison : <b>${esc(K.name(K.best(h.concat(b))))}</b>`;
  }

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    if (g.phase === 'show') return showView();
    const hand = g.hands[myId] || [], mineTok = g.tok[g.st][myId];
    let status = '', btn = '', handCls = () => '';
    if (g.phase === 'pick') {
      const done = g.pick.done[myId];
      if (done) status = `<span class="mut">${g.pick.type === 'discard' ? 'Carte jetée.' : done === 'keep' ? 'Tu gardes tes cartes.' : 'Carte changée.'} On attend les autres…</span>`;
      else if (g.pick.type === 'discard') { status = `<span class="status-big">Main lourde</span><span class="mut small">Touche la carte à jeter (il t’en restera 2).</span>`; handCls = () => 'pickme'; }
      else { status = `<span class="status-big">Seconde chance</span><span class="mut small">Touche une carte pour l’échanger contre une carte du paquet, ou garde ta main.</span>`; handCls = () => 'pickme'; btn = '<button class="btn-soft" data-a="keep">Garder mes cartes</button>'; }
    } else {
      const ready = !!g.ready[myId], need = g.order.filter(id => !(id in g.tok[g.st]) || !g.ready[id]);
      const inv = g.mod === 'envers';
      if (mineTok == null) status = `<span class="status-big">Prends un jeton</span><span class="mut small">${inv ? '1 = ta main est la plus forte' : '1 = la plus faible'}, ${g.order.length} = ${inv ? 'la plus faible' : 'la plus forte'}. <span class="tch">Au centre, ou chez un autre${g.mod === 'sansvol' ? ' (pas cette manche)' : ''}.</span><span class="kbd">Touches <kbd>1</kbd>…<kbd>${g.order.length}</kbd>.</span></span>`;
      else if (!ready) status = `<span class="mut">Tu as le ${mineTok}. Content·e ? Dis-le quand tu ne veux plus bouger.</span>`;
      else status = `<span class="mut">${need.length ? 'On attend ' + need.map(id => id === myId ? 'toi' : nm(id)).join(', ') + '…' : '…'}</span>`;
      btn = `<div class="row">${mineTok != null ? '<button class="btn-soft" data-a="drop" style="flex:0 0 34%">Reposer</button>' : ''}<button class="btn-main btn-ready ${ready ? 'on' : ''}" data-a="ready" ${mineTok == null ? 'disabled' : ''}>${ready ? 'J’hésite encore' : 'Je ne bouge plus ✓'}<span class="kbd" style="font-size:13px;font-weight:500"> <kbd>Entrée</kbd></span></button></div>`;
    }
    const center = g.phase === 'bet' ? E.free(g, g.st) : [];
    return `${scoreHtml(g)}${modHtml(g)}${streetBar(g)}${boardHtml(g)}
      <div class="mine">${hand.map(c => card(c, handCls(c), g.phase === 'pick' && !g.pick.done[myId] ? `data-a="pickc" data-c="${c}"` : '')).join('')}</div>
      <div class="combo">${myCombo(g)}</div>
      ${g.phase === 'bet' ? `<div class="kicker" style="text-align:center;margin-top:8px">Jetons au centre · ${E.STREETS[g.st].toLowerCase()}</div>
      <div class="pot">${center.length ? center.map(n => tok(n, g.st, 'big', `data-a="take" data-n="${n}" aria-label="Prendre le jeton ${n}"`)).join('') : '<span class="empty">Tous les jetons sont pris</span>'}</div>` : ''}
      <div class="status">${status}</div>
      ${crewHtml(g)}
      <div class="act">${btn}</div>`;
  }

  // les joueurs, leurs jetons des tours précédents et celui du tour en cours (toucher pour le prendre)
  function crewHtml(g) {
    return `<ul class="crew">${g.order.map(id => {
      const cur = g.tok[g.st][id], me = id === myId;
      const prev = [0, 1, 2].filter(k => k < g.st && g.tok[k][id] != null).map(k => tok(g.tok[k][id], k, 'sm')).join('');
      const ready = g.phase === 'bet' && g.ready[id];
      const curHtml = g.phase !== 'bet' ? '' : cur != null ? tok(cur, g.st, (me ? 'mine-tk' : ''), !me && g.mod !== 'sansvol' ? `data-a="take" data-n="${cur}" aria-label="Prendre le jeton ${cur} de ${nm(id)}"` : '') : tok('?', g.st, 'ghost');
      return `<li class="${me ? 'me' : ''}">${av(id, E.nameOf(S, id))}<div class="who"><span class="n">${me ? 'Toi' : nm(id)}</span><div class="hist">${prev}${g.ann && g.ann[id] ? `<span class="ann">📣 ${esc(g.ann[id])}</span>` : ''}${g.phase === 'pick' && g.pick.done[id] ? '<span class="mut small">✓ fait</span>' : ''}</div></div>
        <span class="ok">${ready ? '✓' : ''}</span>${curHtml}</li>`;
    }).join('')}</ul>`;
  }

  function showView() {
    const g = S.game, R = g.show, k = Math.floor((now() - R.at) / E.SHOW_MS), n = g.order.length, done = k >= n;
    const inv = g.mod === 'envers';
    let h = `${scoreHtml(done ? g : Object.assign({}, g, R.ok ? { wins: g.wins - 1 } : { fails: g.fails - 1 }))}${modHtml(g)}<div class="kicker">Manche ${g.n} · abattage</div>${boardHtml(g)}`;
    h += `<p class="mut small" style="text-align:center;margin:10px 0 4px">On dévoile les mains dans l’ordre des jetons de la river${inv ? ' (tête en bas : du plus grand numéro au plus petit)' : ''}, de la plus faible à la plus forte.</p>`;
    h += `<div class="panel" style="padding:8px 14px"><ul class="reveal">${R.seq.map((id, i) => {
      const vis = i < k, bad = vis && R.bad.includes(i);
      return `<li class="${vis ? '' : 'wait'} ${bad ? 'bad' : ''}">${tok(g.tok[3][id], 3, 'sm')}<div class="two">${vis ? g.hands[id].map(c => card(c)).join('') : '<span class="c back"></span><span class="c back"></span>'}</div>
        <div class="hn"><b>${id === myId ? 'Toi' : nm(id)}</b>${vis ? esc(R.names[id]) : '…'}</div><span class="v">${vis ? (i === 0 ? '' : bad ? '✘' : '✔') : ''}</span></li>`;
    }).join('')}</ul></div>`;
    if (done) {
      const last = E.over(g);
      h += `<div class="banner ${R.ok ? 'win' : 'lose'} pop"><div class="big">${R.ok ? 'Fine équipe !' : 'Raté…'}</div><div class="small">${R.ok ? (R.bad.length ? 'Une erreur, mais elle est pardonnée.' : 'Toutes les mains sont dans le bon ordre.') : 'Une main est plus faible que celle d’avant.'}${g.imp && !last ? (R.ok ? ' Prochaine manche : une complication.' : ' Prochaine manche : un coup de pouce.') : ''}</div></div>
        <button class="btn-main" data-a="next">${last ? 'Voir le bilan' : 'Manche suivante'}</button>`;
    }
    return h;
  }

  function timeline(g) {
    return `<div class="tline">${g.hist.map(x => `<span class="${x.ok ? 'w' : 'f'}" title="${x.mod ? esc(E.MODS[x.mod].name) : ''}">${x.ok ? '✔' : '✘'}</span>`).join('')}</div>`;
  }
  function endView() {
    const g = S.game, win = g.wins >= g.goal;
    return `<div class="kicker">Partie terminée · ${plural(g.hist.length, 'manche')}</div>
      <div class="banner ${win ? 'win' : 'lose'} pop"><div class="big">${win ? 'Victoire de l’équipe !' : 'L’équipe a perdu'}</div><div>${g.wins} réussite${g.wins > 1 ? 's' : ''} · ${g.fails} raté${g.fails > 1 ? 's' : ''}</div></div>
      ${timeline(g)}
      <p class="mut small" style="text-align:center">${g.order.map(id => nm(id)).join(', ')}</p>
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Retour au salon (réglages, joueurs)</button></div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p><b>Un poker où tout le monde est dans le même camp.</b> De ${E.MINP} à ${E.MAXP} joueurs, chacun ses 2 cartes sur son téléphone. Les 5 cartes communes se dévoilent comme au Texas Hold’em : 3 au flop, 1 au turn, 1 à la river. Les mains se comptent comme au poker (meilleure combinaison de 5 cartes parmi ses 2 et les 5 communes).</p>
      <p><b>Le but :</b> sans jamais dire ce qu’on a en main, se classer de la main la plus faible à la plus forte.</p>
      <p><b>Les jetons :</b> à chaque tour (avant le flop, flop, turn, river), des jetons numérotés de 1 au nombre de joueurs apparaissent au centre, d’une couleur par tour. Chacun prend celui qui correspond à la force qu’il prête à sa main : <b>1 = la plus faible</b>, le plus grand numéro = la plus forte. On peut prendre un jeton au centre ou <b>chez un autre joueur</b> : il doit alors en reprendre un. Son ancien jeton retourne au centre.</p>
      <p><b>Fin du tour :</b> quand chacun a un jeton et a touché « Je ne bouge plus », on dévoile les cartes suivantes. Les jetons des tours précédents restent affichés à côté des prénoms : ils racontent ce que chacun pensait.</p>
      <p><b>L’abattage :</b> après la river, les mains se dévoilent dans l’ordre des jetons, du 1 au plus grand. Si chaque main est au moins aussi forte que la précédente, la manche est <b>réussie</b> (deux mains de même force passent dans un sens comme dans l’autre). Sinon, elle est <b>ratée</b>.</p>
      <p><b>La partie :</b> l’équipe gagne en réussissant ${E.cfg(S || { settings: {} }).goal} manches avant d’en rater autant (réglable).</p>
      <p><b>Imprévus (option) :</b> après une réussite, la manche suivante a une complication ; après un raté, un coup de pouce.</p>
      ${Object.values(E.MODS).map(m => `<p>${m.emo} <b>${esc(m.name)}</b> (${m.kind === 'comp' ? 'complication' : 'coup de pouce'}) : ${esc(m.txt)}</p>`).join('')}
      <p><b>On ne parle pas de ses cartes</b>, ni dans la discussion 💬 : seuls les jetons parlent. Les mimiques, ça, personne ne peut vous les interdire.</p>
      <p><b>Robots :</b> l’hôte peut compléter l’équipe avec des robots. Ils estiment leur main, prennent le jeton libre le plus proche de leur estimation et ne volent jamais : à vous de leur prendre le bon.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'hist') return `<h2>Les manches</h2>${g && g.hist.length ? timeline(g) + `<ul class="list">${g.hist.map((x, i) => `<li><span class="grow">Manche ${i + 1}${x.mod ? ' · ' + E.MODS[x.mod].emo + ' ' + esc(E.MODS[x.mod].name) : ''}</span><b style="color:${x.ok ? 'var(--ok)' : 'var(--red)'}">${x.ok ? 'réussie' : 'ratée'}</b></li>`).join('')}</ul>` : '<p class="mut">Pas encore de manche jouée.</p>'}${g ? `<p class="mut small">Objectif : ${g.goal} réussites avant ${g.goal} ratés.</p>` : ''}<button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Fermer</button>`;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${S && E.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour au salon)</button>' : ''}
      ${S && E.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter l’équipe</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(E.player(S, myId).name)}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Fine Équipe', text: 'Rejoins l’équipe ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); e.stopPropagation(); act(m, e.target); }
  });
  // clavier (ordinateur) : 1…6 prend un jeton, Entrée / Espace « je ne bouge plus », 0 ou Retour arrière repose le jeton
  document.addEventListener('keydown', e => {
    if (!S || !S.game || ui.sheet || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) || e.ctrlKey || e.metaKey || e.altKey) return;
    const g = S.game;
    if (g.phase === 'bet' && g.order.includes(myId)) {
      if (/^[1-6]$/.test(e.key) && +e.key <= g.order.length) { e.preventDefault(); return act('take', { dataset: { n: e.key } }); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (g.tok[g.st][myId] != null) act('ready'); return; }
      if (e.key === '0' || e.key === 'Backspace') { e.preventDefault(); return act('drop'); }
    }
    if (g.phase === 'pick' && !g.pick.done[myId] && /^[1-3]$/.test(e.key)) { const c = g.hands[myId][+e.key - 1]; if (c) { e.preventDefault(); act('pickc', { dataset: { c } }); } }
    if (g.phase === 'show' && e.key === 'Enter' && document.querySelector('[data-a="next"]')) { e.preventDefault(); act('next'); }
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
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => E.join(s, myId, n)); break; }
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'hist': ui.sheet = { k: 'hist' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter l’équipe ?', S.game && S.game.phase !== 'end' ? 'La partie en cours sera arrêtée pour tout le monde.' : 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => E.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => E.rename(s, myId, n)); break; }
      case 'bot': commit(s => E.addBot(s)); break;
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); if (E.isBot(S, id)) return commit(s => E.removePlayer(s, id)); confirmThen('Retirer ' + E.nameOf(S, id) + ' ?', 'Sa place se libère.', () => commit(s => E.removePlayer(s, id)), 'Retirer'); break; }
      case 'goal': case 'imp': { const v = el.dataset.v; commit(s => E.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => E.start(s, n)); break;
      case 'take': { const n = +el.dataset.n, g = S.game; if (g.tok[g.st][myId] === n) return; vib(15); commit((s, t) => { E.take(s, myId, n, t); }); break; }
      case 'drop': commit((s, t) => { E.drop(s, myId, t); }); break;
      case 'ready': { const on = !S.game.ready[myId]; vib(on ? 25 : 10); commit((s, t) => { E.setReady(s, myId, on, t); }); break; }
      case 'pickc': { const c = el.dataset.c, g = S.game; if (g.pick.type === 'discard') confirmThen('Jeter ' + K.text(c) + ' ?', 'Il te restera ' + g.hands[myId].filter(x => x !== c).map(K.text).join(' et ') + '.', () => commit((s, t) => { E.pick(s, myId, c, t); }), 'Jeter'); else confirmThen('Changer ' + K.text(c) + ' ?', 'Tu reçois une carte du paquet à la place, sans retour en arrière.', () => commit((s, t) => { E.pick(s, myId, c, t); }), 'Changer'); break; }
      case 'keep': commit((s, t) => { E.pick(s, myId, null, t); }); break;
      case 'next': commit((s, n) => E.next(s, n) ? undefined : false); break;
      case 'lobby': commit(s => E.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour au salon : la partie en cours est perdue.', () => commit(s => { E.toLobby(s); }), 'Arrêter'); break;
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
  window.__equipe = { get state() { return S; }, myId, ui };
}
