/* Gauche ou Droite ? — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.GD;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('gd.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('gd.' + k, JSON.stringify(v)); } catch (e) {} }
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
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const SEAT = { g: '#ff4f6d', d: '#4d8dff', on: '#f6f1e7', off: '#3a3647' };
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
    if (!soft(old)) render();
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
    const ga = a && a.game, gb = b && b.game;
    if (!gb) return;
    if (gb.phase === 'pick' && gb.picker === myId && (!ga || ga.phase !== 'pick' || ga.i !== gb.i)) vib([80, 60, 80]);
    if (gb.phase === 'vote' && (!ga || ga.i !== gb.i || ga.n !== gb.n || ga.phase !== 'vote')) vib(80);
    else if (ga && gb.phase === 'vote' && ga.theme.x !== gb.theme.x) toast('Nouveau thème !');
    if (ga && ga.phase !== gb.phase && gb.phase === 'reveal') vib([60, 40, 60]);
  }

  // pendant le vote, un vote d'un autre joueur ne redessine que le compteur
  function soft(old) {
    const ga = old && old.game, g = S && S.game;
    if (ga && g && ga.phase === 'pick' && g.phase === 'pick' && ga.i === g.i && ga.n === g.n && document.getElementById('pk') && !ui.sheet) return true;
    if (!ga || !g || g.phase !== 'vote' || ga.phase !== 'vote' || ga.theme.x !== g.theme.x || ga.i !== g.i || ga.n !== g.n || ui.sheet) return false;
    if (ga.votes[myId] !== g.votes[myId]) return false;
    const el = document.querySelector('[data-prog]'); if (el) el.innerHTML = progress(g);
    return true;
  }

  /* ---------- Chrono : mise à jour légère + avancement de la partie ---------- */
  let stageKey = '', tickKey = '', tickAt = 0;
  function stage() { const g = S && S.game; return g ? [g.n, g.i, g.phase, g.theme.x].join('|') : ''; }
  setInterval(() => {
    if (!S || !S.game) return;
    const g = S.game, t = now();
    const k = stage(); if (k !== stageKey) { stageKey = k; render(); return; }
    updTimers(t);
    // l'hôte fait avancer la partie à l'heure ; les autres (et la TV) prennent le relais s'il ne répond plus
    if (C.due(S, isHost() ? t : t - 1500)) {
      const tk = k + '|' + g.voteEnd;
      if (tk !== tickKey || t - tickAt > 2500) { tickKey = tk; tickAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    }
  }, 250);
  function updTimers(t) {
    document.querySelectorAll('[data-until]').forEach(el => {
      const until = +el.dataset.until, span = +el.dataset.span, left = Math.max(0, until - t);
      if (el.tagName === 'I') { el.style.width = (100 * left / span) + '%'; el.parentNode.classList.toggle('low', left < 6000); }
      else el.textContent = Math.ceil(left / 1000);
    });
  }

  /* ---------- Écrans ---------- */
  function render() {
    stageKey = stage();
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game ? gameView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    const ct = document.getElementById('ct'); if (ct) ct.focus();
  }

  function topbar() {
    const me = S && C.player(S, myId);
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${S && S.game && S.game.pts !== false && me ? `<span class="pts">${me.score} pt${me.score > 1 ? 's' : ''}</span>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  const logo = `<div class="logo" aria-hidden="true"><span class="lg">Gauche</span><span class="ou">ou</span><span class="ld">Droite ?</span></div>`;
  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1 class="sr">Gauche ou Droite ?</h1>${logo}<p>La raclette, c’est de gauche ou de droite ?<br>Et les chaussettes dans les sandales ? Votez, comptez, chamaillez-vous.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la partie</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la partie</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle partie</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur partie (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle partie</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une partie</button></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs · ${C.pool('tout').length} thèmes · écran TV facultatif</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la partie</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function scoreList(opts) {
    opts = opts || {};
    const g = S.game;
    return `<ul class="list">${C.ranking(S).map((p, i) => `<li>${opts.rank ? `<span class="mut" style="width:20px;text-align:right">${i + 1}</span>` : ''}${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${opts.lean ? leanBar(p) : ''}</span>
      ${opts.gain && g && g.res && g.res.pts[p.id] ? `<span class="small" style="color:var(--gold);font-weight:700">+${g.res.pts[p.id]}</span>` : ''}
      ${opts.score !== false ? `<span class="pts">${p.score}</span>` : ''}
      ${opts.kick ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }
  // petite jauge gauche/droite d'un joueur
  function leanBar(p) {
    const x = C.lean(p);
    return `<span class="lean">${x == null ? '' : `<span class="meter"><i style="left:${(1 - x) * 100}%"></i></span>`}<span class="mut small">${esc(C.leanLabel(x))}${x == null ? '' : ` · ${p.g || 0} G / ${p.d || 0} D`}</span></span>`;
  }

  function settingsBlock() {
    const st = Object.assign({}, C.DEF, S.settings), F = C.FAM();
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    return `<div class="panel"><div class="kicker">Réglages</div>
      <label>Thèmes</label><div class="chips">${Object.keys(F).map(k => chip('fam', k, st.fam, F[k][1] + ' ' + esc(F[k][0]))).join('')}</div>
      <label>Temps pour voter</label><div class="chips">${C.TS.map(n => chip('t', n, st.t, n ? n + ' s' : 'Sans limite')).join('')}</div>
      <label>Nombre de manches</label><div class="chips">${C.NS.map(n => chip('n', n, st.n, n)).join('')}</div>
      <label>Un joueur choisit le thème</label><div class="chips">${chip('pick', 0, st.pick, 'Jamais')}${chip('pick', 4, st.pick, 'Parfois (1 manche sur 4)')}${chip('pick', 2, st.pick, 'Souvent (1 sur 2)')}</div>
      <label>Les points</label><div class="chips">${chip('pts', 'true', st.pts, 'Avec points')}${chip('pts', 'false', st.pts, 'Sans points, juste pour débattre')}</div>
      <label>Les votes</label><div class="chips">${chip('anon', 'false', st.anon, 'À visage découvert')}${chip('anon', 'true', st.anon, 'À bulletin secret')}</div>
      <p class="mut small" style="margin:8px 0 0">${st.anon ? 'On ne voit que la proportion : personne ne sait qui a voté quoi.' : 'Au résultat, on voit qui a voté gauche et qui a voté droite.'}</p></div>`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0;
    return `<div class="panel" style="text-align:center"><div class="kicker">L’hémicycle</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Joueurs (${n})</h2>${scoreList({ score: ended, kick: true })}
      ${settingsBlock()}
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Lancer une nouvelle partie' : 'Lancer la partie') : 'Il faut au moins ' + C.MINP + ' joueurs'}</button>
      <p class="mut small" style="text-align:center">Plus on est nombreux, plus c’est drôle. Défendez vos votes à voix haute !</p>`;
  }

  const timer = (until, span) => `<div class="bar"><i data-until="${until}" data-span="${span}" style="width:${Math.max(0, 100 * (until - now()) / span)}%"></i></div>`;
  const header = g => { const f = C.famName(g.theme.f); return `<div class="row" style="justify-content:space-between"><div class="kicker">Manche ${g.i + 1}/${g.total}</div><span class="tag">${f[1]} ${esc(f[0])}</span></div>`; };
  const by = g => g.theme.by ? `<div class="by">proposé par ${nm(g.theme.by)}</div>` : '';
  const themeCard = g => `<div class="theme pop"><div class="q">${esc(g.theme.x)}</div><div class="sub">c’est de gauche ou de droite ?</div>${by(g)}</div>`;
  const progress = g => { const n = S.players.length, k = Object.keys(g.votes).length; return `${k}/${n} ont voté<div class="who">${S.players.map(p => `<span title="${esc(p.name)}" style="opacity:${g.votes[p.id] ? 1 : .3}">${av(p.id, p.name)}</span>`).join('')}</div>`; };

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    if (g.phase === 'pick') return `<div class="kicker">Manche ${g.i + 1}/${g.total}</div>` + pickView(g);
    return header(g) + (g.phase === 'vote' ? voteView(g) : revealView(g));
  }

  function pickView(g) {
    const t = timer(g.pickEnd, C.PICK_MS);
    if (g.picker === myId) return `<div class="theme pop"><div class="q" style="font-size:28px">À toi de choisir le thème&nbsp;!</div><div class="sub">Un plat, un objet, une habitude… qui va bien diviser la table.</div></div>
      ${t}
      <label for="pk">Ton thème</label><input id="pk" maxlength="80" placeholder="ex. Le ketchup sur les pâtes">
      <div style="margin-top:12px"><button class="btn-main" data-a="choose">Soumettre au vote</button></div>
      ${g.sugg && g.sugg.length ? `<label>Ou pioche une idée</label><div class="chips">${g.sugg.map(x => `<button class="chip" data-a="choosesug" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
      <p class="mut small" style="text-align:center;margin-top:14px">Sans réponse au bout du temps, un thème est tiré au sort.</p>`;
    return `<div class="theme pop"><div class="q" style="font-size:28px">🎤 ${nm(g.picker)} choisit le thème…</div><div class="sub">Préparez vos arguments.</div></div>${t}
      ${isHost() ? `<div style="margin-top:16px"><button class="btn-soft" data-a="pickrandomask">Tirer un thème au sort à sa place</button></div>` : ''}`;
  }

  function voteView(g) {
    const my = g.votes[myId];
    return `${themeCard(g)}
      ${g.voteEnd ? `<div class="row" style="gap:12px"><div class="grow">${timer(g.voteEnd, g.t * 1000)}</div><b class="secs" data-until="${g.voteEnd}">${Math.ceil(Math.max(0, g.voteEnd - now()) / 1000)}</b></div>` : ''}
      <div class="sides">
        <button class="side gauche ${my === 'g' ? 'on' : my ? 'off' : ''}" data-a="vote" data-v="g"><span class="arr">←</span>De gauche</button>
        <button class="side droite ${my === 'd' ? 'on' : my ? 'off' : ''}" data-a="vote" data-v="d"><span class="arr">→</span>De droite</button>
      </div>
      <p class="mut small" style="text-align:center;margin:10px 0 4px">${my ? 'A voté ! Tu peux encore changer d’avis.' : 'Pas de « je sais pas » : il faut choisir un camp.'}</p>
      <div class="mut small" style="text-align:center" data-prog>${progress(g)}</div>
      ${isHost() ? `<div class="row" style="margin-top:14px"><button class="btn-soft btn-small grow" data-a="skip">Autre thème</button><button class="btn-soft btn-small grow" data-a="customask">Mon thème</button><button class="btn-soft btn-small grow" data-a="revealask">Dépouiller</button></div>` : ''}`;
  }

  // la grande jauge : part de gauche / part de droite
  function gauge(R) {
    if (R.pct == null) return `<div class="gauge empty"><span>Aucun vote</span></div>`;
    const pg = R.pct, pd = 100 - pg;
    return `<div class="gauge"><i class="g" style="width:${pg}%"></i><i class="d" style="width:${pd}%"></i></div>
      <div class="gnums"><span class="cg"><b>${pg} %</b> gauche · ${R.g}</span><span class="cd">${R.d} · droite <b>${pd} %</b></span></div>`;
  }

  function revealView(g) {
    const R = g.res, my = g.votes[myId];
    let mine = '';
    if (my && R.maj) mine = my === R.maj ? `<div class="me ok">Dans la majorité${g.pts !== false ? ' : +' + C.P.maj + ' point' : ' !'}</div>` : `<div class="me ko">Minoritaire ! Défends-toi.</div>`;
    else if (my && R.pct != null && R.g === R.d) mine = `<div class="me">Égalité parfaite${g.pts !== false ? ', personne ne marque' : ' : le pays est coupé en deux'}.</div>`;
    else if (!my) mine = `<div class="me">Tu n’as pas voté.</div>`;
    const col = side => S.players.filter(p => g.votes[p.id] === side).map(p => `<li>${av(p.id, p.name)}<span>${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}</span></li>`).join('') || '<li class="mut small">Personne</li>';
    return `<div class="theme small">${esc(g.theme.x)}${by(g)}</div>
      <div class="verdict pop"><div class="vt">${esc(R.title)}</div><div class="vl">${esc(R.line)}</div></div>
      ${C.svgHemi(C.hemiItems(S, SEAT))}
      ${gauge(R)}${mine}
      ${g.anon ? '<p class="mut small" style="text-align:center">Vote à bulletin secret : on ne saura pas qui a voté quoi.</p>' : `<div class="cols"><div><div class="kicker" style="color:var(--g)">← Gauche</div><ul class="mini">${col('g')}</ul></div><div><div class="kicker" style="color:var(--d);text-align:right">Droite →</div><ul class="mini r">${col('d')}</ul></div></div>`}
      ${isHost() ? `<div class="stack" style="margin-top:16px"><button class="btn-main" data-a="next">${g.i + 1 >= g.total ? 'Voir le bilan' : 'Thème suivant'}</button>${g.i + 1 < g.total ? '<button class="btn-line" data-a="finishask">Terminer et voir le bilan</button>' : ''}</div>` : `<p class="mut small" style="text-align:center;margin-top:18px">${nm(S.hostId)} lance le thème suivant.</p>`}`;
  }

  function endView() {
    const g = S.game, aw = C.awards(S), hl = C.highlights(g), ps = C.ranking(S), me = C.player(S, myId);
    const names = ids => ids.map(nm).join(', ');
    return `<div class="kicker">Bilan de la partie</div>
      <h1 class="pop" style="font-size:34px;margin:4px 0 4px">Ton bord : ${esc(C.leanLabel(C.lean(me)))}</h1>
      <p class="mut" style="margin:0 0 14px">${me.g || 0} vote${(me.g || 0) > 1 ? 's' : ''} à gauche, ${me.d || 0} à droite, ${me.maj || 0} fois avec la majorité.</p>
      ${aw.length ? `<div class="awards">${aw.map(a => `<div class="aw ${a.k}"><div class="at">${esc(a.t)}</div><b>${names(a.who)}</b><span class="small">${esc(a.v)}</span></div>`).join('')}</div>` : ''}
      ${hl ? `<div class="panel small"><div><b>Le plus clivant :</b> ${esc(hl.split.x)} (${hl.split.g} G / ${hl.split.d} D)</div><div style="margin-top:6px"><b>Le plus consensuel :</b> ${esc(hl.cons.x)} (${hl.cons.g} G / ${hl.cons.d} D)</div></div>` : ''}
      ${g.pts !== false ? `<h2>Le plus dans le moule</h2><p class="mut small" style="margin:-4px 0 6px">Un point à chaque vote avec la majorité.</p>
      ${scoreList({ rank: true, lean: true })}` : `<h2>Le bord de chacun</h2>${scoreList({ lean: true, score: false })}`}
      ${isHost() ? `<div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Changer les réglages</button></div>` : `<p class="mut small" style="text-align:center;margin-top:18px">${nm(S.hostId)} peut relancer une partie.</p>`}`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>De ${C.MINP} à ${C.MAXP} joueurs. Un joueur crée la partie, les autres la rejoignent avec le code ou le QR code. Une télé (menu ⋯ › Écran TV) peut afficher les thèmes et l’hémicycle.</p>
      <p><b>1. Le thème.</b> À chaque manche, un thème du quotidien : « La raclette », « Le télétravail », « Les chaussettes dans les sandales »…</p>
      <p><b>2. Le vote.</b> Chacun vote sur son téléphone : c’est <b style="color:var(--g)">de gauche</b> ou <b style="color:var(--d)">de droite</b> ? Pas de réponse au centre, il faut choisir. On peut changer d’avis tant que le vote est ouvert.</p>
      <p><b>Thème d’un joueur.</b> De temps en temps (réglage du salon), un joueur est désigné pour choisir le thème : il l’écrit ou pioche parmi trois idées. Chacun y passe à tour de rôle.</p>
      <p><b>3. Le dépouillement.</b> Quand tout le monde a voté (ou au bout du temps), on découvre la proportion, le verdict… et, si les votes sont à visage découvert, qui a voté quoi. Place au débat !</p>
      <p><b>Les points.</b> <b>+${C.P.maj}</b> si tu as voté comme la majorité (rien en cas d’égalité). On peut aussi jouer sans points, juste pour le plaisir de débattre (réglage du salon). À la fin, le bilan dit qui est le plus à gauche, le plus à droite, le plus centriste et l’électron libre de la bande.</p>
      <p class="mut small">C’est pour rire : les thèmes sont des sujets du quotidien, aucune bonne réponse.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase === 'vote' ? '<button class="btn-soft" data-a="skip">Changer de thème</button><button class="btn-soft" data-a="customask">Écrire mon propre thème</button><button class="btn-soft" data-a="revealask">Dépouiller sans attendre</button>' : ''}
      ${g && g.phase === 'reveal' ? '<button class="btn-soft" data-a="next">Thème suivant</button>' : ''}
      ${g && g.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour au salon)</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'custom') return `<h2>Ton thème</h2><p class="mut small" style="margin-top:0">Un objet, un plat, une habitude… Les votes repartent de zéro.</p><input id="ct" maxlength="80" placeholder="ex. Le ketchup sur les pâtes"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="custom">Soumettre au vote</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Gauche ou Droite ?', text: 'Rejoins la partie ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename', ct: 'custom', pk: 'choose' }[e.target.id];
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
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la partie ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit((s, n) => C.removePlayer(s, myId, n)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Ses points sont perdus.', () => commit((s, n) => C.removePlayer(s, id, n)), 'Retirer'); break; }
      case 'fam': case 't': case 'n': case 'anon': case 'pts': case 'pick': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      case 'vote': { const v = el.dataset.v; vib(25); if (S.game.votes[myId] === v) return; commit((s, n) => C.vote(s, myId, v, n)); break; }
      case 'choose': { const x = val('pk').trim(); if (x.length < 2) return toast('Écris un thème.'); vib(25); commit((s, n) => C.choose(s, myId, x, n)); break; }
      case 'choosesug': { const x = el.dataset.v; vib(25); commit((s, n) => C.choose(s, myId, x, n)); break; }
      case 'pickrandomask': confirmThen('Tirer au sort ?', 'Un thème est tiré au hasard à la place de ' + C.nameOf(S, S.game.picker) + '.', () => commit((s, n) => { if (!s.game || s.game.phase !== 'pick') return false; C.pickRandom(s, n); }), 'Tirer au sort'); break;
      case 'skip': ui.sheet = null; commit((s, n) => C.skipTheme(s, n)); break;
      case 'customask': ui.sheet = { k: 'custom' }; render(); break;
      case 'custom': { const x = val('ct').trim(); if (x.length < 2) return toast('Écris un thème.'); ui.sheet = null; commit((s, n) => C.customTheme(s, x, n)); break; }
      case 'revealask': confirmThen('Dépouiller maintenant ?', 'On compte les votes déjà envoyés.', () => commit((s, n) => { if (!s.game || s.game.phase !== 'vote') return false; C.reveal(s, n); }), 'Dépouiller'); break;
      case 'next': ui.sheet = null; commit((s, n) => C.next(s, n)); break;
      case 'finishask': confirmThen('Terminer la partie ?', 'On passe directement au bilan.', () => commit(s => C.finish(s)), 'Voir le bilan'); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour au salon : les scores de cette partie sont perdus.', () => commit(s => { C.toLobby(s); s.players.forEach(p => { p.score = 0; }); }), 'Arrêter'); break;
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
  window.__gd = { get state() { return S; }, myId, ui };
}
