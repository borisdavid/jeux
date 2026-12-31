/* Missions secrètes — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.MS;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('missions.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('missions.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  // lien de reprise (?moi=…#CODE) : ce téléphone prend la place d'un joueur déjà inscrit
  const moi = qs.get('moi');
  if (moi && /^[\w-]{1,20}$/.test(moi)) { store.set('id', moi); store.set('room', (location.hash || '').slice(1).toUpperCase() || null); history.replaceState(null, '', location.pathname + location.hash); }
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  const ui = { sheet: null, open: null, all: false };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#f2b84b', '#7fd3ff', '#ff9c8d', '#9be39b', '#c9a6ff', '#ffb3c7', '#e8e08a', '#8fe3ee', '#ffc58a', '#b8c4ff'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const me = () => S && C.player(S, myId);
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (Math.abs(n) > 1 ? 's' : '');
  const pts = n => plural(n, 'point');
  const signed = n => (n > 0 ? '+' : '−') + Math.abs(n);
  const hm = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const mins = t => Math.max(1, Math.ceil((t - now()) / 60000));
  const chgLabel = n => n ? n + ' min' : 'Sans délai';
  const finLabel = v => !v ? 'Quand on veut' : v === '00:00' ? 'Minuit' : v.replace(/^0/, '').replace(':00', ' h').replace(':', ' h ');

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3500);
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
    if (pendingName && !me()) {
      const n = pendingName; pendingName = null;
      commit((st, t) => C.join(st, myId, n, t)).then(ok => { if (!ok) render(); });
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
    render();
  }
  function leave() {
    if (room) { room.close(); room = null; }
    S = null; code = null; connected = false; ui.sheet = null; ui.open = null; pendingCreate = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  // écran éteint ou autre appli : les enveloppes se referment ; au retour, on se reconnecte
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (room) room.reconnect(); render(); }
    else if (ui.open != null) { ui.open = null; render(); }
  });

  // évènements déjà vus par ce téléphone (numéro du dernier), par partie
  const seenKey = () => S.code + '.' + S.game.n;
  const seen = () => { const v = store.get('seen', null); return v && v.k === seenKey() ? v.i : 0; };

  function effects(a, b) {
    const gb = b.game, ga = a && a.game;
    if (!gb || !a) return;
    if (gb.phase === 'play' && (!ga || ga.n !== gb.n)) { vib([80, 60, 80]); ui.sheet = null; return; }
    if (!ga || ga.n !== gb.n) return;
    if (gb.phase === 'end' && ga.phase === 'play') { vib([100, 60, 100]); ui.sheet = null; ui.open = null; return; }
    const mine = g => g.claims.concat(g.acc || []).filter(c => c.b === myId).length;
    if (mine(gb) > mine(ga) || C.news(b, myId, ga.ev).length) vib([60, 50, 60]);
  }

  /* ---------- Horloge : fin de partie, validations automatiques ---------- */
  let tickAt = 0, renderedAt = 0, closeAt = 0;
  setInterval(() => {
    if (!S || !S.game) return;
    const t = now();
    if (ui.open != null && Date.now() > closeAt) { ui.open = null; render(); }
    if (C.due(S, isHost() ? t : t - 2000 - Math.random() * 3000) && t - tickAt > 4000) { tickAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    if (Date.now() - renderedAt > 20000) render();
  }, 500);

  /* ---------- Écrans ---------- */
  let last = '';
  function render() {
    renderedAt = Date.now();
    let h;
    if (!code) h = home();
    else if (!S) h = `${topbar()}<div class="wrap"><p class="mut c" style="margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!me()) h = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else h = topbar() + `<div class="wrap">${!S.game ? lobby() : S.game.phase === 'end' ? endView() : playView()}</div>`;
    if (ui.sheet) h += `<div class="sheet-bg" data-a="close"><div class="sheet" role="dialog" aria-modal="true">${sheet()}</div></div>`;
    if (h === last) return;
    // les autres joueurs font bouger l'état à tout moment : on garde la saisie, le curseur et le défilement
    const keep = {}, f = document.activeElement, fid = f && f.id, sel = fid && 'selectionStart' in f ? f.selectionStart : null;
    $app.querySelectorAll('input[id],textarea[id]').forEach(i => { keep[i.id] = i.value; });
    const sh = $app.querySelector('.sheet'), top = sh ? sh.scrollTop : 0, kind = sh && sh.dataset.k;
    last = h; $app.innerHTML = h;
    for (const id in keep) { const i = document.getElementById(id); if (i && i.type !== 'hidden') i.value = keep[id]; }
    if (fid) { const i = document.getElementById(fid); if (i) { i.focus({ preventScroll: true }); try { if (sel != null) i.setSelectionRange(sel, sel); } catch (e) {} } }
    const s2 = $app.querySelector('.sheet'); if (s2) { s2.dataset.k = ui.sheet.k; if (kind === ui.sheet.k) s2.scrollTop = top; }
    const q = document.getElementById('qrimg'); if (q) drawQR(q, joinUrl());
    const r = document.getElementById('qrmoi'); if (r) drawQR(r, resumeUrl(ui.sheet.id));
    ui.fresh = false;
  }

  function topbar() {
    const p = me(), g = S && S.game;
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${g && p ? `<span class="pts">${pts(p.score)}</span>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Missions secrètes</h1><p>Trois missions discrètes chacun, toute la soirée. Accomplis-les sans te faire repérer, et démasque les autres.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la partie</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la partie</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle partie</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur partie (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" aria-label="Code de la partie" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle partie</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une partie</button></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <p class="mut small c" style="margin-top:22px">${C.MINP} à ${C.MAXP} joueurs, ${Object.keys(C.catalog()).length} missions, écran TV facultatif</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la partie</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">Déjà là : ${S.players.map(p => esc(p.name)).join(', ')}.</p>
      <p class="mut small">Tu jouais déjà et tu as changé de téléphone ou de navigateur ? Demande à ${nm(S.hostId)} de toucher ton nom dans la liste des joueurs : ton lien de reprise s’affiche.</p></div>`;
  }

  function people(ranked) {
    const ps = ranked ? C.ranking(S) : S.players;
    return `<ul class="list">${ps.map((p, i) => { const tap = isHost(), T = tap ? 'button' : 'div';
      return `<li><${T} class="in" ${tap ? `data-a="player" data-id="${esc(p.id)}"` : ''}>${ranked ? `<span class="rk">${i && ps[i - 1].score === p.score ? '' : i + 1}</span>` : ''}${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}</span>${ranked ? `<span class="pts">${p.score}</span>` : ''}</${T}></li>`; }).join('')}</ul>`;
  }

  function lobby() {
    const n = S.players.length, st = C.cfg(S), F = window.MS_FAMILLES;
    const chip = (k, v, on, label) => `<button class="chip ${on ? 'on' : ''}" aria-pressed="${!!on}" data-a="set" data-k="${k}" data-v="${v}">${label}</button>`;
    const np = (S.perso || []).length;
    return `<div class="panel c"><h1 style="font-size:36px">Recrutement en cours</h1>
        <p class="mut small" style="margin:8px 0 0">On scanne, on tape son prénom, et c’est tout. On peut aussi arriver en cours de soirée.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre"><div style="font-weight:700;font-size:26px;letter-spacing:.14em;margin-bottom:12px">${esc(S.code)}</div>
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <div class="panel"><div class="opt-t">Vos propres missions${np ? ` (${np})` : ''}</div><p class="opt-d">Une blague entre vous, un tic de langage, un dossier : écris une mission, quelqu’un d’autre la recevra.</p><button class="btn-soft" data-a="perso">Écrire une mission</button></div>
      <h2>Agents (${n})</h2>${people()}
      ${isHost() ? `<div class="panel"><div class="opt-t">Réglages</div>
        <label>Missions en plus des classiques</label><div class="chips">${['fete', 'culot'].map(k => chip(k, !st[k], st[k], F[k][1] + ' ' + F[k][0])).join('')}</div>
        <label>Mission réussie</label><div class="chips">${chip('verif', true, st.verif, 'La cible confirme')}${chip('verif', false, !st.verif, 'Sur l’honneur')}</div>
        <label>Pour démasquer quelqu’un</label><div class="chips">${chip('liste', false, !st.liste, 'On écrit sa mission')}${chip('liste', true, st.liste, 'Liste de 12 (plus facile)')}</div>
        <label>Délai entre deux changements de mission</label><div class="chips">${C.CHGS.map(v => chip('chg', v, st.chg === v, chgLabel(v))).join('')}</div>
        <label>Fin de la partie</label><div class="chips">${C.FINS.map(v => chip('fin', v, st.fin === v, finLabel(v))).join('')}</div></div>
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? 'Distribuer les missions' : 'Il faut au moins ' + C.MINP + ' joueurs'}</button>`
      : `<p class="mut c">${nm(S.hostId)} distribuera les missions.</p>`}`;
  }

  const flap = '<svg viewBox="0 0 320 92" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h320L160 54z" fill="#c79a5c"/><path d="M0 0l160 54L320 0" fill="none" stroke="#8d6634" stroke-width="1.5"/></svg>';
  function folder(p, i) {
    const m = p.ms[i], lv = C.SLOTS[i];
    if (ui.open !== i) return `<button class="env" data-a="open" data-i="${i}" aria-label="Ouvrir la mission ${C.LEVELS[lv].toLowerCase()}, ${pts(lv)}">${flap}<span class="seal">+${lv}</span><span class="lb">${C.LEVELS[lv]}</span></button>`;
    const w = C.swapAt(S, p) > now();
    return `<div class="order ${ui.fresh ? 'neu' : ''}"><div class="hd"><span class="lb">${C.LEVELS[lv]}, ${pts(lv)}</span><button class="x" data-a="shut">Refermer</button></div>
      <p>${esc(C.text(S, m))}</p>
      <div class="row"><button class="btn-red" data-a="doneask" data-i="${i}">Réussie !</button><button class="chg" data-a="swapask" data-i="${i}" ${w ? 'disabled' : ''}>${w ? 'Changer (' + mins(C.swapAt(S, p)) + ' min)' : 'Changer'}</button></div></div>`;
  }

  function eventLine(h) {
    const a = `<b>${nm(h.a)}</b>`, b = `<b>${nm(h.b)}</b>`;
    if (h.e === 'ok') return `${a} a réussi : « ${esc(C.text(S, h.m))} » <span class="pts">+${h.p}</span>`;
    if (h.e === 'no') return `${b} ne confirme pas la mission de ${a}.`;
    if (h.e === 'bust') return `${a} a démasqué ${b} : « ${esc(C.text(S, h.m))} » <span class="pts">+${h.p}</span>`;
    return `${a} a accusé ${b} à tort. <span class="mut">${signed(h.p)}</span>`;
  }
  function newsLine(h) {
    const q = h.m ? `« ${esc(C.text(S, h.m))} »` : '';
    if (h.a === myId && h.e === 'bust') return ['🎯', `<b class="g">+${pts(h.p)}. ${nm(h.b)} est démasqué·e !</b> C’était : ${q}`];
    if (h.a === myId && h.e === 'miss') return ['❌', `<b class="r">Raté, ${signed(h.p)} point.</b> ${nm(h.b)} n’avait pas pour mission : « ${esc(h.x)} »`];
    if (h.e === 'ok') return ['✅', `<b class="g">+${pts(h.p)}.</b> ${h.auto ? 'Mission validée d’office' : nm(h.b) + ' a confirmé'} : ${q}`];
    if (h.e === 'no') return ['🤨', `<b class="r">Pas de point.</b> ${nm(h.b)} ne confirme pas : ${q}`];
    if (h.e === 'bust') return ['🚨', `<b class="r">Démasqué·e par ${nm(h.a)} !</b> ${signed(C.P.caught)} point. C’était : ${q}`];
    return ['😅', `<b class="g">${nm(h.a)} t’a accusé·e à tort</b> et perd 1 point. Méfiance quand même.`];
  }

  function playView() {
    const g = S.game, p = me(), t = now();
    const asks = g.claims.filter(c => c.b === myId), wait = g.claims.filter(c => c.a === myId), nw = C.news(S, myId, seen()).slice(-6).reverse();
    const feed = g.hist.slice().reverse(), shown = ui.all ? feed : feed.slice(0, 6);
    const acc = C.accs(S), hits = acc.filter(c => c.b === myId), sent = acc.filter(c => c.a === myId);
    return `${hits.map(c => `<div class="ask"><b>${nm(c.a)} pense avoir trouvé ta mission.</b><p style="margin:6px 0 12px">Tu dois répondre avant de valider ou de changer une mission.</p><button class="btn-red" data-a="judgeask" data-i="${c.i}">Voir et répondre</button></div>`).join('')}
      ${asks.map(c => `<div class="ask"><b>${nm(c.a)} dit avoir réussi sa mission${c.m.c === myId ? ' sur toi' : ' devant toi'} :</b><q>${esc(C.text(S, c.m))}</q>
        <div class="row"><button class="btn-red" data-a="yes1" data-i="${c.i}">C’est vrai</button><button class="btn-soft" data-a="no1" data-i="${c.i}">Pas du tout</button></div></div>`).join('')}
      ${nw.length ? `<div>${nw.map(h => { const [e, x] = newsLine(h); return `<div class="news"><span class="e">${e}</span><span class="grow">${x}</span></div>`; }).join('')}<button class="linkish" data-a="seen">J’ai vu</button></div>` : ''}
      <h1 style="font-size:34px;margin-top:12px">Tes missions</h1>
      <p class="mut small" style="margin:6px 0 0">Touche une enveloppe à l’abri des regards. Elle se referme toute seule.</p>
      ${C.SLOTS.map((_, i) => folder(p, i)).join('')}
      ${wait.map(c => `<p class="mut small" style="margin:8px 0">⏳ ${nm(c.b)} doit confirmer sur son téléphone : « ${esc(C.text(S, c.m))} ». Sans réponse, c’est validé dans ${mins(c.at + C.CLAIM_MS)} min.</p>`).join('')}
      ${sent.map(c => `<p class="mut small" style="margin:8px 0">⏳ ${nm(c.b)} doit répondre à ton accusation : « ${esc(c.x)} »</p>`).join('')}
      <div class="panel"><div class="opt-t">Quelqu’un se comporte bizarrement ?</div><p class="opt-d">${C.cfg(S).liste ? 'Retrouve sa mission dans la liste' : 'Écris ce que tu penses être sa mission'} : ${signed(C.P.bust)} points si tu vois juste, ${signed(C.P.miss)} sinon.</p><button class="btn-main" data-a="accuseask">Démasquer quelqu’un</button></div>
      <h2>Classement</h2>${g.end ? `<p class="mut small" style="margin:-6px 0 4px">Fin de la partie à ${hm(g.end)}.</p>` : ''}${people(true)}
      <h2>Journal de la soirée</h2>
      ${feed.length ? `<ul class="feed">${shown.map(h => `<li><span class="t">${hm(h.t)}</span><span class="grow">${eventLine(h)}</span></li>`).join('')}</ul>${feed.length > 6 ? `<button class="linkish" data-a="all">${ui.all ? 'Réduire' : 'Voir tout le journal'}</button>` : ''}` : '<p class="mut">Rien pour l’instant. Tout le monde a l’air parfaitement normal.</p>'}`;
  }

  function endView() {
    const g = S.game, rk = C.ranking(S), top = rk.filter(p => p.score === rk[0].score), p = me(), aw = C.awards(S);
    const pos = rk.findIndex(q => q.score === p.score) + 1;
    const bad = g.hist.filter(h => h.e === 'miss' && h.x);
    const done = id => g.hist.filter(h => h.a === id && h.e === 'ok');
    return `<div class="c" style="margin:14px 0 20px"><p class="mut" style="margin:0 0 6px">Fin de la partie</p><h1 style="font-size:46px">${C.listNames(top.map(q => esc(q.name)))} ${top.length > 1 ? 'gagnent' : 'gagne'} !</h1>
      <p style="margin:12px 0 0">Tu finis ${pos === 1 ? '1er·ère' : pos + 'e'} avec ${pts(p.score)} et ${plural(p.ok || 0, 'mission')} réussie${(p.ok || 0) > 1 ? 's' : ''}.</p></div>
      ${aw.length ? `<div class="panel">${aw.map(a => `<div class="aw"><div class="mut">${esc(a.t)}</div><div><b>${a.who.slice(0, 4).map(nm).join(', ')}${a.who.length > 4 ? '…' : ''}</b><div class="mut small">${esc(a.v)}</div></div></div>`).join('')}</div>` : ''}
      ${isHost() ? `<div class="stack"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Changer les réglages</button></div>` : ''}
      <h2>Classement</h2>${people(true)}
      <h2>Les dossiers sont ouverts</h2><p class="mut small" style="margin:-6px 0 0">Ce que chacun a fait… et ce qu’il préparait encore.</p>
      ${rk.map(q => `<div class="panel"><div class="row">${av(q.id, q.name)}<b class="grow">${esc(q.name)}</b><span class="pts">${q.score}</span></div>
        <ul class="small" style="margin:10px 0 0;padding-left:20px">${done(q.id).map(h => `<li>${esc(C.text(S, h.m))}</li>`).join('')}${(q.ms || []).map(m => `<li class="mut">Pas faite : ${esc(C.text(S, m))}</li>`).join('')}</ul></div>`).join('')}
      ${bad.length ? `<h2>Accusations ratées</h2><p class="mut small" style="margin:-6px 0 0">Tout le monde a été honnête ? Vérifiez.</p>${bad.map(h => `<div class="panel small"><b>${nm(h.a)}</b> pensait que ${nm(h.b)} devait : « ${esc(h.x)} »<div class="mut" style="margin-top:8px">Ses missions à ce moment-là :</div><ul class="mut" style="margin:2px 0 0;padding-left:20px">${h.ms.map(m => `<li>${esc(C.text(S, m))}</li>`).join('')}</ul></div>`).join('')}` : ''}`;
  }

  const pick = (a, ids, cur) => `<div class="ppl">${ids.map(p => `<button class="${cur === p.id ? 'on' : ''}" data-a="${a}" data-id="${esc(p.id)}">${av(p.id, p.name)}<span>${esc(p.name)}</span></button>`).join('')}</div>`;
  const others = () => S.players.filter(p => p.id !== myId).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const cancel = '<button class="btn-line" data-a="close">Annuler</button>';

  function sheet() {
    const s = ui.sheet, g = S && S.game;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>La partie tourne en fond toute la soirée. On garde son téléphone en poche et on le sort de temps en temps.</p>
      <p><b>Tes missions.</b> Tu en as toujours trois : une facile (1 point), une moyenne (2) et une corsée (3). Beaucoup visent une personne tirée au sort. Fais-les sans que ça se voie.</p>
      <p><b>C’est réussi ?</b> Touche « Réussie ! ». La cible (ou un témoin que tu choisis) confirme sur son téléphone, et tu reçois une nouvelle mission. Sans réponse au bout de 10 minutes, c’est validé.</p>
      <p><b>Démasquer.</b> Quelqu’un est louche ? ${S && C.cfg(S).liste ? 'Retrouve une de ses missions parmi douze : trois sont vraies, neuf sont des leurres.' : 'Écris ce que tu penses être une de ses trois missions. L’idée suffit, pas besoin des mots exacts. L’accusé répond sur son téléphone, et ses vraies missions sont dévoilées à la fin : inutile de mentir.'} Juste : <b>+2</b> pour toi, <b>−1</b> pour l’autre, qui perd sa mission. Faux : <b>−1</b> pour toi. On ne peut accuser la même personne que toutes les 15 minutes.</p>
      <p><b>Trop difficile ?</b> Tu peux changer de mission. ${S ? C.every(S) : 'L’hôte règle le délai entre deux changements (5 minutes au départ).'}</p>
      <p><b>Fair-play.</b> On ne ment pas quand on doit confirmer, on ne force personne, et si quelqu’un n’a pas envie, on change de mission.</p></div>
      <button class="btn-soft" data-a="close">Compris</button>`;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${me() ? '<button class="btn-soft" data-a="perso">Écrire une mission</button><button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${isHost() && g && g.phase === 'play' ? '<button class="btn-soft" data-a="endask">Changer l’heure de fin</button><button class="btn-soft" data-a="chgask">Délai pour changer de mission</button><button class="btn-soft" data-a="finishask">Terminer et voir les résultats</button><button class="btn-soft" data-a="lobbyask">Tout annuler (retour au salon)</button>' : ''}
      ${me() ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button>${cancel}</div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" aria-label="Ton prénom" maxlength="18" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button>${cancel}</div>`;
    if (s.k === 'witness') return `<h2>Qui t’a vu faire ?</h2><p class="mut small" style="margin-top:-4px">Cette personne confirmera sur son téléphone.</p>${pick('witness', others())}<div style="margin-top:12px">${cancel}</div>`;
    if (s.k === 'who') return `<h2>Qui veux-tu démasquer ?</h2>${pick('suspect', others())}<div style="margin-top:12px">${cancel}</div>`;
    if (s.k === 'which') {
      const B = C.player(S, s.id); if (!B) return `<h2>Cette personne est partie</h2>${cancel}`;
      const w = C.accuseAt(me(), s.id);
      if (w > now()) return `<h2>Tu viens d’accuser ${esc(B.name)}</h2><p class="mut">Nouvelle tentative possible dans ${mins(w)} min.</p>${cancel}`;
      if (!C.cfg(S).liste) return `<h2>Quelle est la mission de ${esc(B.name)} ?</h2><p class="mut small" style="margin-top:-4px">Précise ce qu’il faut faire et avec qui. L’idée suffit : ${esc(B.name)} dira si c’est l’une de ses trois missions.</p>
        <textarea id="ax" aria-label="Ce que tu penses être sa mission" maxlength="${C.PERSOLEN}" placeholder="ex. Faire dire « boomerang » à Léa"></textarea>
        <div class="stack" style="margin-top:12px"><button class="btn-red" data-a="guess">Accuser ${esc(B.name)}</button>${cancel}</div>`;
      const os = C.options(S, s.id), ok = os.some(o => o.o === s.o);
      return `<h2>Quelle est la mission de ${esc(B.name)} ?</h2><p class="mut small" style="margin-top:-4px">Trois sont vraies, les autres sont des leurres.</p>
        <ul class="opts">${os.map(o => `<li><button class="${s.o === o.o ? 'on' : ''}" data-a="opt" data-o="${esc(o.o)}">${esc(o.x)}</button></li>`).join('')}</ul>
        <div class="stick stack"><button class="btn-red" data-a="accuse" ${ok ? '' : 'disabled'}>${ok ? 'Accuser ' + esc(B.name) : 'Choisis une mission'}</button>${cancel}</div>`;
    }
    if (s.k === 'judge') {
      const c = C.accs(S).find(c => c.i === s.i); if (!c) return `<h2>C’est déjà réglé</h2>${cancel}`;
      return `<h2>${nm(c.a)} pense que ta mission est :</h2><div class="order"><p style="margin:0">${esc(c.x)}</p></div>
        <p class="mut small">Si l’idée y est, même mal formulée, c’est trouvé. À la fin, tout le monde verra tes vraies missions.</p>
        <ul class="opts">${me().ms.map(m => `<li><button data-a="judge" data-k="${esc(m.k)}"><b>Trouvé, c’était :</b><br>${esc(C.text(S, m))}</button></li>`).join('')}</ul>
        <button class="btn-main" data-a="judge" data-k="">Raté, aucune des trois</button>`;
    }
    if (s.k === 'chg') return `<h2>Délai entre deux changements de mission</h2><div class="chips">${C.CHGS.map(v => `<button class="chip ${C.cfg(S).chg === v ? 'on' : ''}" data-a="setchg" data-v="${v}">${chgLabel(v)}</button>`).join('')}</div><div style="margin-top:14px">${cancel}</div>`;
    if (s.k === 'end') return `<h2>Fin de la partie</h2><div class="chips">${C.FINS.map(v => `<button class="chip" data-a="setend" data-v="${v}">${finLabel(v)}</button>`).join('')}</div><div style="margin-top:14px">${cancel}</div>`;
    if (s.k === 'player') {
      const p = C.player(S, s.id); if (!p) return `<h2>Cette personne est partie</h2>${cancel}`;
      return `<h2>${esc(p.name)}</h2><div class="stack">
        ${g ? `<div class="row"><span class="grow">${pts(p.score)}</span><button class="ico" data-a="adj" data-d="-1" aria-label="Enlever un point">−</button><button class="ico" data-a="adj" data-d="1" aria-label="Ajouter un point">+</button></div>` : ''}
        ${s.id !== myId ? `<div class="panel c" style="background:var(--card)"><b>Lien de reprise</b><p class="small mut" style="margin:4px 0 0">${esc(p.name)} a changé de téléphone ou de navigateur ? En scannant ce code, ses points et ses missions reviennent.</p><img id="qrmoi" class="qr" alt="QR code de reprise"><button class="btn-line" data-a="copymoi">Envoyer le lien</button></div>
        <button class="btn-soft" data-a="kick">Retirer de la partie</button>` : ''}
        <button class="btn-line" data-a="close">Fermer</button></div>`;
    }
    if (s.k === 'perso') {
      const mine = (S.perso || []).filter(q => q.by === myId || isHost());
      return `<h2>Écrire une mission</h2><p class="mut small" style="margin-top:-4px">Tu ne la recevras jamais toi-même. Rien d’humiliant, et on ne fait boire personne.</p>
        <textarea id="px" aria-label="Ta mission" maxlength="${C.PERSOLEN}" placeholder="ex. Fais raconter à {cible} l’histoire du camping"></textarea>
        <div style="margin-top:8px"><button class="chip" data-a="cible">＋ Insérer une cible au hasard</button></div>
        <label>Difficulté</label><div class="chips">${C.SLOTS.map(l => `<button class="chip ${(s.lv || 2) === l ? 'on' : ''}" data-a="plv" data-v="${l}">${C.LEVELS[l]}, ${pts(l)}</button>`).join('')}</div>
        <div class="stack" style="margin-top:14px"><button class="btn-main" data-a="padd">Ajouter la mission</button><button class="btn-line" data-a="close">Fermer</button></div>
        ${mine.length ? `<h2>${isHost() && !s.show ? 'Missions ajoutées' : 'Tes missions'}</h2>${isHost() && !s.show && mine.some(q => q.by !== myId) ? `<p class="mut small">${plural(mine.length, 'mission')} en tout. Les lire toutes te gâche un peu la surprise.</p><button class="btn-soft" data-a="pshow">Les afficher quand même</button>` : `<ul class="list">${mine.map(q => `<li><div class="in"><span class="grow">${esc(q.x.split('{cible}').join('[cible]'))}<br><span class="mut small">${C.LEVELS[q.lv]}, par ${nm(q.by)}</span></span><button class="ico" data-a="pdel" data-i="${q.i}" aria-label="Supprimer">×</button></div></li>`).join('')}</ul>`}` : ''}`;
    }
    return '';
  }

  /* ---------- QR et partage ---------- */
  const joinUrl = () => location.origin + location.pathname + '#' + code;
  const resumeUrl = id => location.origin + location.pathname + '?moi=' + encodeURIComponent(id) + '#' + code;
  const tvUrl = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code;
  function drawQR(img, url) { try { const q = qrcode(0, 'M'); q.addData(url); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share(url, text) {
    try { if (navigator.share) { await navigator.share({ title: 'Missions secrètes', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }
  const show = o => { ui.sheet = o; render(); };

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) show(null); });
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el || (el.classList.contains('sheet-bg') && e.target !== el)) return;
    act(el.dataset.a, el);
  });
  function doClaim(i, key, w) {
    ui.sheet = null; ui.open = null; vib(30);
    commit((s, t) => C.claim(s, myId, i, key, w, t)).then(ok => { if (ok) toast(C.cfg(S).verif ? 'Envoyé ! Une nouvelle mission t’attend.' : 'Bien joué ! Une nouvelle mission t’attend.'); });
  }

  function act(a, el) {
    const val = id => (document.getElementById(id) || {}).value || '', d = el.dataset;
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit((s, t) => C.join(s, myId, n, t)); break; }
      case 'share': show(null); share(joinUrl(), 'Rejoins la partie ' + code); break;
      case 'tv': show(null); window.open(tvUrl(), '_blank'); break;
      case 'rules': case 'menu': case 'perso': show({ k: a }); break;
      case 'close': show(null); break;
      case 'yes': { const f = ui.confirmFn; ui.confirmFn = null; show(null); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la partie ?', 'Tes points et tes missions sont perdus. Pour t’absenter un moment, ferme simplement la page.', () => commit((s, t) => C.removePlayer(s, myId, t)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': show({ k: 'rename' }); break;
      case 'rename': { const n = val('rn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); show(null); commit(s => C.rename(s, myId, n)); break; }
      case 'set': commit(s => C.setSettings(s, { [d.k]: d.v })); break;
      case 'start': { const fin = C.cfg(S).fin; commit((s, t) => C.start(s, t, C.nextAt(fin, t))); break; }
      // missions
      case 'open': ui.open = +d.i; ui.fresh = true; closeAt = Date.now() + 25000; render(); break;
      case 'shut': ui.open = null; render(); break;
      case 'doneask': {
        const i = +d.i, m = me().ms[i];
        if (!C.cfg(S).verif) return confirmThen('Mission réussie ?', C.text(S, m), () => doClaim(i, m.k, null), 'Oui, sur l’honneur');
        if (m.c) return confirmThen('Mission réussie ?', C.nameOf(S, m.c) + ' verra ta mission et devra confirmer sur son téléphone.', () => doClaim(i, m.k, null), 'Oui, demander confirmation');
        show({ k: 'witness', i, key: m.k }); break;
      }
      case 'witness': doClaim(ui.sheet.i, ui.sheet.key, d.id); break;
      case 'swapask': { const i = +d.i, m = me().ms[i]; confirmThen('Changer cette mission ?', 'Tu en reçois une autre du même niveau. ' + C.every(S), () => { closeAt = Date.now() + 25000; commit((s, t) => C.swap(s, myId, i, m.k, t)); }, 'Changer'); break; }
      case 'yes1': case 'no1': { const i = +d.i; vib(25); commit((s, t) => C.answer(s, myId, i, a === 'yes1', t)); break; }
      case 'seen': store.set('seen', { k: seenKey(), i: S.game.ev }); render(); break;
      case 'all': ui.all = !ui.all; render(); break;
      // démasquer
      case 'accuseask': show({ k: 'who' }); break;
      case 'suspect': show({ k: 'which', id: d.id }); break;
      case 'opt': ui.sheet.o = d.o; render(); break;
      case 'accuse': {
        const { id, o } = ui.sheet, n = C.nameOf(S, id), before = me().det || 0; show(null);
        commit((s, t) => C.accuse(s, myId, id, o, t)).then(ok => { if (!ok) return; const win = (me().det || 0) > before; vib(win ? [60, 40, 120] : 250); toast(win ? n + ' est démasqué·e ! +2 points' : 'Raté, ce n’était pas ça. −1 point'); });
        break;
      }
      case 'guess': {
        const id = ui.sheet.id, x = val('ax'); if (x.trim().length < 4) return toast('Écris ce que tu penses être sa mission.');
        show(null); vib(30); commit((s, t) => C.guess(s, myId, id, x, t)).then(ok => { if (ok) toast('Accusation envoyée à ' + C.nameOf(S, id) + '.'); });
        break;
      }
      case 'judgeask': show({ k: 'judge', i: +d.i }); break;
      case 'judge': { const i = ui.sheet.i, k = d.k; show(null); vib(25); commit((s, t) => C.judge(s, myId, i, k, t)); break; }
      // missions maison
      case 'cible': { const t = document.getElementById('px'), at = t.selectionStart == null ? t.value.length : t.selectionStart; t.focus(); t.setRangeText('{cible}', at, t.selectionEnd == null ? at : t.selectionEnd, 'end'); break; }
      case 'plv': ui.sheet.lv = +d.v; render(); break;
      case 'padd': { const x = val('px'), lv = ui.sheet.lv || 2; commit(s => C.addPerso(s, myId, x, lv)).then(ok => { if (ok) { const t = document.getElementById('px'); if (t) t.value = ''; toast('Mission ajoutée !'); } }); break; }
      case 'pdel': { const i = +d.i; commit(s => C.delPerso(s, myId, i)); break; }
      case 'pshow': ui.sheet.show = true; render(); break;
      // hôte
      case 'player': show({ k: 'player', id: d.id }); break;
      case 'adj': { const id = ui.sheet.id, n = +d.d; commit(s => C.adjust(s, id, n)); break; }
      case 'copymoi': share(resumeUrl(ui.sheet.id), 'Reprends ta place dans la partie'); break;
      case 'kick': { const id = ui.sheet.id; confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Ses points sont perdus et les missions qui visaient cette personne sont remplacées.', () => commit((s, t) => C.removePlayer(s, id, t)), 'Retirer'); break; }
      case 'chgask': show({ k: 'chg' }); break;
      case 'setchg': { const v = d.v; show(null); commit(s => C.setSettings(s, { chg: v })).then(ok => { if (ok) toast('Délai : ' + chgLabel(+v).toLowerCase() + '.'); }); break; }
      case 'endask': show({ k: 'end' }); break;
      case 'setend': { const v = d.v; show(null); commit((s, t) => C.setEnd(s, C.nextAt(v, t))).then(ok => { if (ok) toast(S.game.end ? 'Fin à ' + hm(S.game.end) + '.' : 'La partie s’arrêtera quand tu voudras.'); }); break; }
      case 'finishask': confirmThen('Terminer la partie ?', 'Les missions en attente de confirmation sont validées et tous les dossiers sont ouverts.', () => commit((s, t) => C.finish(s, t)), 'Voir les résultats'); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'lobbyask': confirmThen('Tout annuler ?', 'Retour au salon : les points et les missions sont perdus.', () => commit(s => C.toLobby(s)), 'Tout annuler'); break;
    }
  }

  // démarrage : lien #CODE ou dernière partie
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const lastRoom = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) {
    if (lastRoom === h || store.get('name', '')) enterRoom(h, lastRoom === h ? null : store.get('name', '') || null);
    else render();
  } else if (lastRoom) enterRoom(lastRoom, null);
  else render();
  window.__missions = { get state() { return S; }, myId, ui };
}
