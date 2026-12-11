/* Pioche ! — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.Pioche;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pioche.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('pioche.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, sel: null, hk: '' };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#f4c534', '#7fd3ff', '#ff8aa8', '#7fe0c0', '#b7aefc', '#ffb36b', '#e8e08a', '#8fe3ee', '#ffc8e0', '#c6f08a'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const SHAPE = { F: '●', C: '▲', M: '■', B: '◆' };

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
    if (!gb || gb.phase !== 'play') return;
    if (gb.turn === myId && (!ga || ga.turn !== myId || ga.n !== gb.n)) vib([40, 60, 40]);
    const act = gb.act;
    if (ga && act && (!ga.act || ga.act.at !== act.at || ga.act.t !== act.t)) {
      if (act.victim === myId && act.n) { vib([120, 60, 120]); toast(act.t === 'counter' ? 'Contré ! Tu n’as pas dit « Dernière ! » : 2 cartes.' : 'Aïe : tu pioches ' + act.n + ' !'); }
      else if (act.victim === myId && act.t === 'play' && C.val(act.c) === 'S') toast('Tu passes ton tour !');
    }
  }

  // sélection remise à zéro à chaque changement de tour
  function resetSel() {
    const g = S && S.game;
    const k = g ? [g.p, g.n, g.turn, g.moves].join('|') : '';
    if (k === ui.hk) return;
    ui.hk = k; ui.sel = null;
    if (ui.sheet && ui.sheet.k === 'color') ui.sheet = null;
  }

  // les robots jouent depuis le téléphone de l'hôte ; les autres prennent le relais s'il ne répond plus
  let botKey = '', botAt = 0, counterKey = '';
  setInterval(() => {
    if (!S || !S.game) return;
    const t = now(), g = S.game;
    // le bouton « Contre ! » apparaît / disparaît
    const ck = C.canCounter(g, myId) ? g.one.id + g.one.at : '';
    if (ck !== counterKey) { counterKey = ck; if (!ui.sheet) render(); }
    if (C.player(S, myId) && C.due(S, isHost() ? t : t - 2500)) {
      const bk = g.turn + '|' + g.at + '|' + g.moves + '|' + (g.one ? g.one.at : '');
      if (bk !== botKey || t - botAt > 3000) { botKey = bk; botAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    }
  }, 200);

  /* ---------- Écrans ---------- */
  function render() {
    resetSel();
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
      ${S && S.game && me && S.game.goal ? `<button class="pill" data-a="scores" aria-label="Scores">${me.score} pts</button>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Pioche !</h1><p>Même couleur ou même valeur… sinon, pioche !<br>Chacun ses cartes sur son téléphone.</p></div>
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
    return `<div class="panel" style="text-align:center"><div class="kicker">La table</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Autour de la table (${n}/${C.MAXP})</h2>
      <ul class="list">${S.players.map((p, i) => `<li><span class="mut" style="width:16px;text-align:right">${i + 1}</span>${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.bot ? ' <span class="tag">🤖 robot</span>' : ''}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}</span>
        ${isHost() && n > 1 ? `<button class="btn-small" data-a="up" data-id="${p.id}" aria-label="Monter ${esc(p.name)}" ${i ? '' : 'disabled'}>↑</button>` : ''}
        ${isHost() || p.id === myId ? `<button class="btn-small" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>
      ${isHost() && n < C.MAXP ? '<button class="btn-line" data-a="bot" style="margin-top:10px">🤖 Ajouter un robot</button>' : ''}
      <p class="mut small">On joue dans l’ordre de la liste : asseyez-vous dans cet ordre ${isHost() ? '(les flèches ↑ changent les places)' : ''}.</p>
      <div class="panel"><div class="kicker">Réglages</div>
        <label>Cartes en main au départ</label><div class="chips">${C.DEALS.map(v => chip('deal', v, st.deal, v + ' cartes')).join('')}</div>
        <label>Fin de partie</label><div class="chips">${C.GOALS.map(v => chip('goal', v, st.goal, v ? v + ' points' : 'Une seule manche')).join('')}</div>
        <label>Cumul des +2 et +4</label><div class="chips">${chip('stack', 0, st.stack, 'Non')}${chip('stack', 1, st.stack, 'Oui, on renchérit')}</div></div>
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Nouvelle partie' : 'Distribuer les cartes') : 'Ajoute un joueur ou un robot'}</button>`;
  }

  function watchView() {
    return `<div class="panel" style="text-align:center;margin-top:30px"><div class="kicker">Partie en cours</div><p>Tu es inscrit·e : tu joueras à la prochaine partie.</p></div>` + board(S.game);
  }

  // une carte ; attrs pour la main
  function card(c, cls, attrs, tag) {
    const k = C.col(c), v = C.val(c), lb = C.label(c);
    tag = tag || 'button';
    const wild = k === 'X';
    return `<${tag} class="c k${k} ${cls || ''}" ${attrs || ''} aria-label="${esc(C.longName(c))}"><span class="cr">${lb}</span>${wild ? '<span class="wheel"></span>' : `<span class="sh">${SHAPE[k]}</span>`}<span class="mid ${lb.length > 1 ? 'two' : ''}">${lb}</span><span class="cr b">${lb}</span></${tag}>`;
  }

  // les joueurs dans l'ordre, avec le sens du jeu
  function seats(g) {
    const arrow = `<span class="dir" aria-label="Sens du jeu">${g.dir > 0 ? '›' : '‹'}</span>`;
    return `<div class="seats">${g.order.map(id => {
      const n = (g.hands[id] || []).length, one = n === 1;
      const safe = one && !(g.one && g.one.id === id && !g.one.called);
      return `<div class="st ${g.turn === id ? 'turn' : ''} ${id === myId ? 'me' : ''}">${av(id, C.nameOf(S, id))}<span class="sn">${id === myId ? 'Toi' : nm(id)}</span><span class="cnt">${n}</span>${one ? `<span class="last ${safe ? '' : 'warn'}">${safe ? 'Dernière !' : '1 carte'}</span>` : ''}</div>`;
    }).join(arrow)}</div>`;
  }

  function board(g) {
    const t = C.top(g), col = g.color;
    return `${seats(g)}<div class="board">
      <div class="pilebox"><button class="c back deck" data-a="draw" aria-label="Pioche (${g.deck.length} cartes)"><span class="mid">P!</span></button><span class="small mut">${g.deck.length}</span></div>
      <div class="pilebox">${card(t, 'top pop2', 'tabindex="-1"', 'div')}<span class="curcol k${col}"><i>${SHAPE[col]}</i> ${C.CNAME[col]}</span></div>
      ${g.pending ? `<div class="pend">+${g.pending}<span>à piocher</span></div>` : ''}</div>
      <p class="actline">${esc(C.actText(S, myId))}</p>`;
  }

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    if (g.phase === 'score') return scoreView();
    const hand = g.hands[myId] || [], mine = g.turn === myId;
    const L = mine ? C.legal(g, myId) : [];
    let status = '', btns = '';
    // contrer quelqu'un qui n'a pas annoncé
    const counter = C.canCounter(g, myId) ? `<button class="btn-counter pulse" data-a="counter" data-id="${g.one.id}">Contre ! ${nm(g.one.id)} n’a pas dit « Dernière ! »</button>` : '';
    // annoncer « Dernière ! »
    const mustCall = g.one && g.one.id === myId && !g.one.called;
    const canPre = mine && hand.length === 2 && !g.drawn && !g.pending;
    let call = '';
    if (mustCall) call = `<button class="btn-call pulse" data-a="call">Dernière !</button>`;
    else if (canPre) call = g.pre === myId ? `<button class="btn-call done" disabled>✓ « Dernière ! » annoncée</button>` : `<button class="btn-call" data-a="call">Dernière ! <span class="small">(à annoncer avant de poser)</span></button>`;
    if (mine) {
      status = `<span class="status me">À toi !</span>`;
      if (g.drawn) status += `<span class="mut small">Tu as pioché ${esc(C.longName(g.drawn))} : pose-la ou garde-la.</span>`;
      else if (g.pending) status += `<span class="mut small">${L.length ? 'Renchéris avec un +' + (C.val(C.top(g)) === 'P' ? '4' : '2 ou un +4') + ', ou pioche ' + g.pending + '.' : 'Pas de quoi renchérir : pioche ' + g.pending + '.'}</span>`;
      else if (!L.length) status += `<span class="mut small">Aucune carte ne va : pioche.</span>`;
      const sel = ui.sel && hand.includes(ui.sel) && L.includes(ui.sel) ? ui.sel : null;
      btns = `<div class="row">${sel ? `<button class="btn-main" data-a="play">Poser ${esc(C.longName(sel))}</button>` : ''}
        ${g.drawn ? '<button class="btn-soft" data-a="pass" style="flex:none;width:auto">Garder</button>' : `<button class="${L.length ? 'btn-soft' : 'btn-main'}" data-a="draw" style="${sel ? 'flex:none;width:auto' : ''}">${g.pending ? 'Piocher ' + g.pending : 'Piocher'}</button>`}</div>`;
    } else status = `<span class="mut">C’est à ${nm(g.turn)}…</span>`;
    const handHtml = `<div class="hand ${hand.length > 14 ? 'many' : ''}">${hand.map(c => {
      const cls = (ui.sel === c ? 'sel ' : '') + (mine && !L.includes(c) ? 'off ' : '') + (g.drawn === c ? 'new ' : '');
      return card(c, cls, `data-a="card" data-c="${c}"`);
    }).join('')}</div>`;
    return `<div class="kicker">Manche ${g.n + 1}${g.goal ? ' · objectif ' + g.goal + ' pts' : ''}</div>${board(g)}${counter}
      <div class="status">${status}</div><div class="mut small" style="text-align:center">Ta main : ${plural(hand.length, 'carte')}</div>${handHtml}<div class="act">${call}${btns}</div>`;
  }

  function resultList(g) {
    const r = g.res;
    return `<ul class="res">${C.ranking(S).filter(p => g.order.includes(p.id)).map(p => {
      const left = r ? r.left[p.id] : 0, n = (g.hands[p.id] || []).length;
      return `<li>${av(p.id, p.name)}<span>${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${r ? `<span class="mini">${p.id === r.w ? 'plus de cartes !' : plural(n, 'carte') + ' · ' + left + ' pts en main'}</span>` : ''}</span>
        ${r ? `<span class="h ${p.id === r.w ? 'z' : ''}">${p.id === r.w ? '+' + r.tot : ''}</span>` : '<span></span>'}<span class="t">${g.goal ? p.score : (p.id === r.w ? '🏆' : '')}</span></li>`;
    }).join('')}</ul>`;
  }

  function scoreView() {
    const g = S.game, r = g.res;
    return `<div class="kicker">Fin de la manche ${g.n + 1}</div>
      <div class="banner pop2"><div>${r.w === myId ? 'Plus de cartes !' : nm(r.w) + ' n’a plus de cartes'}</div><div class="big">${r.w === myId ? '+' + r.tot + ' pts' : '+' + r.tot + ' pour ' + nm(r.w)}</div><div class="small">Il marque les points des cartes restées en main. Premier à ${g.goal} points.</div></div>
      <div class="panel">${resultList(g)}</div>
      <button class="btn-main" data-a="next">Manche suivante</button>`;
  }

  function endView() {
    const g = S.game, ps = C.ranking(S).filter(p => g.order.includes(p.id)), win = g.goal ? C.winners(S) : [C.player(S, g.res.w)].filter(Boolean);
    const pod = g.goal ? `<div class="pod">${[1, 0, 2].map(i => ps[i] ? `<div class="p${i + 1}"><div style="font-size:26px">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(ps[i].name)}</b><span class="small">${ps[i].score} pts</span></div>` : '<div style="visibility:hidden"></div>').join('')}</div>` : '';
    return `<div class="kicker">Partie terminée${g.goal ? ' · ' + plural(g.hist.length, 'manche') : ''}</div><h1 class="pop2" style="font-size:40px;margin:4px 0 6px">${win.some(p => p.id === myId) ? 'Tu as gagné !' : win.map(p => esc(p.name)).join(' et ') + (win.length > 1 ? ' gagnent !' : ' gagne !')}</h1>
      ${pod}<div class="panel">${resultList(g)}</div>
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Retour à la table (réglages, joueurs)</button></div>`;
  }

  function histTable() {
    const g = S.game; if (!g || !g.hist.length) return '<p class="mut">Pas encore de manche terminée.</p>';
    return `<table class="hist"><tr><th>Manche</th><th>Gagnant</th><th>Points</th></tr>
      ${g.hist.map((h, i) => `<tr><td>${i + 1}</td><td>${nm(h.w)}</td><td>+${h.tot}</td></tr>`).join('')}</table>
      <ul class="res" style="margin-top:10px">${C.ranking(S).filter(p => g.order.includes(p.id)).map(p => `<li>${av(p.id, p.name)}<span>${esc(p.name)}<span class="mini">${plural(p.wins || 0, 'manche')} gagnée${(p.wins || 0) > 1 ? 's' : ''}</span></span><span></span><span class="t">${p.score}</span></li>`).join('')}</ul>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>De ${C.MINP} à ${C.MAXP} joueurs, chacun ses cartes sur son téléphone. Un joueur crée la table, les autres la rejoignent avec le code ou le QR code. Il manque du monde ? L’hôte ajoute des robots. Une télé peut afficher la partie (bouton « Écran TV »).</p>
      <p><b>Le but :</b> être le premier à ne plus avoir de cartes.</p>
      <p><b>À ton tour :</b> pose une carte de la <b>même couleur</b> ou de la <b>même valeur</b> que celle du dessus. Sinon (ou si tu préfères), <b>pioche</b> une carte : si elle va, tu peux la poser tout de suite, sinon tu passes.</p>
      <p><b>Les cartes spéciales :</b></p>
      <ul><li><b>⊘ Saute</b> : le suivant passe son tour.</li><li><b>⇄ Demi-tour</b> : on change de sens (à deux, tu rejoues).</li><li><b>+2</b> : le suivant pioche 2 cartes et passe son tour.</li><li><b>★ Caméléon</b> : se pose sur n’importe quoi, tu choisis la couleur.</li><li><b>+4 Caméléon</b> : pareil, et le suivant pioche 4 cartes et passe son tour.</li></ul>
      <p><b>« Dernière ! »</b> Quand tu poses ton avant-dernière carte, touche le bouton « Dernière ! » (avant, ou juste après). Si tu oublies, les autres voient un bouton « Contre ! » : le premier qui le touche te fait piocher 2 cartes. Trop tard dès que le joueur suivant a joué.</p>
      <p><b>Les points :</b> le gagnant de la manche marque les cartes restées dans les mains des autres : chiffres = leur valeur, Saute / Demi-tour / +2 = 20, Caméléons = 50. Premier à 200 points (ou 500, ou une seule manche, au choix).</p>
      <p><b>Option cumul :</b> sur un +2 on peut poser un +2 ou un +4, sur un +4 un autre +4 ; le premier qui ne peut pas (ou ne veut pas) pioche le total.</p>
      <p>La pioche vide ? La défausse est remélangée toute seule. Les cartes qu’on ne peut pas poser sont grisées : touche une carte pour la choisir, puis le bouton (ou la carte à nouveau) pour la poser.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'color') return `<h2>Quelle couleur ?</h2><p class="mut">${esc(C.longName(s.c))} : choisis la couleur qu’on devra suivre.</p>
      <div class="colors">${C.COLS.map(k => `<button class="colbtn k${k}" data-a="color" data-v="${k}"><i>${SHAPE[k]}</i>${C.CNAME[k]}<span class="small">${(g.hands[myId] || []).filter(c => C.col(c) === k).length} en main</span></button>`).join('')}</div>
      <button class="btn-line" data-a="close" style="margin-top:12px">Annuler</button>`;
    if (s.k === 'scores') return `<h2>Scores</h2>${histTable()}<button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Fermer</button>`;
    if (s.k === 'menu') return `<h2>Table ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la table</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${g ? '<button class="btn-soft" data-a="scores">Scores</button>' : ''}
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
    try { if (navigator.share) { await navigator.share({ title: 'Pioche !', text: 'Viens à la table ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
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

  function playCard(c, colr) {
    if (C.isWild(c) && !colr) { ui.sheet = { k: 'color', c }; render(); return; }
    ui.sel = null; ui.sheet = null; vib(15);
    commit((s, n) => { C.play(s, myId, c, colr || null, n); });
  }
  function tapCard(c) {
    const g = S.game;
    if (g.phase !== 'play') return;
    if (g.turn !== myId) return toast('Patiente, c’est à ' + C.nameOf(S, g.turn) + '.');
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
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la table ?', S.game && S.game.phase !== 'end' ? 'La partie en cours sera arrêtée pour tout le monde.' : 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => C.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'bot': commit(s => C.addBot(s)); break;
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); if (C.isBot(S, id)) return commit(s => C.removePlayer(s, id)); confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Sa place se libère.', () => commit(s => C.removePlayer(s, id)), 'Retirer'); break; }
      case 'up': commit(s => C.move(s, el.dataset.id, -1)); break;
      case 'deal': case 'goal': case 'stack': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      case 'card': tapCard(el.dataset.c); break;
      case 'play': if (ui.sel) playCard(ui.sel); break;
      case 'color': { const c = ui.sheet && ui.sheet.c; if (c) playCard(c, el.dataset.v); break; }
      case 'draw': {
        const g = S.game;
        if (!g || g.phase !== 'play') return;
        if (g.turn !== myId) return toast('Patiente, c’est à ' + C.nameOf(S, g.turn) + '.');
        if (g.drawn) return toast('Tu as déjà pioché : pose la carte ou garde-la.');
        ui.sel = null; vib(15); commit((s, n) => { C.draw(s, myId, n); }); break;
      }
      case 'pass': commit((s, n) => { C.pass(s, myId, n); }); break;
      case 'call': vib(30); commit((s, n) => { C.announce(s, myId, n); }); break;
      case 'counter': { const id = el.dataset.id; vib([30, 30, 30]); commit((s, n) => { C.counter(s, myId, id, n); }).then(ok => { if (ok) toast('Contré ! ' + C.nameOf(S, id) + ' pioche 2 cartes.'); }); break; }
      case 'next': ui.sheet = null; commit((s, n) => C.next(s, n) ? undefined : false); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour à la table : les scores de cette partie sont perdus.', () => commit(s => { C.toLobby(s); s.players.forEach(p => { p.score = 0; p.wins = 0; }); }), 'Arrêter'); break;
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
  window.__pioche = { get state() { return S; }, myId, ui };
}
