/* Intrigues — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.Intrigues;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('intr.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('intr.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, sel: null, tl: [], guess: null, look: null, hk: '' };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#e0b45a', '#7fd3ff', '#ff8aa8', '#7fe0c0', '#c3a8ff', '#ffb36b', '#e8e08a', '#f0a0d0'];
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
    if (gb.phase === 'play' && gb.turn === myId && (!ga || ga.turn !== myId || ga.n !== gb.n)) vib([40, 60, 40]);
    const x = gb.act;
    if (ga && x && (!ga.act || ga.act.at !== x.at || ga.act.c !== x.c) && x.t === 'play' && x.id !== myId && C.role(x.c) === 'K' && x.got && x.got[myId]) { vib([120, 60, 120]); toast('Le Cardinal : tu as maintenant ' + C.art(x.got[myId]) + '.'); }
    else if (ga && x && (!ga.act || ga.act.at !== x.at || ga.act.c !== x.c) && x.t === 'play' && x.id !== myId && x.tg === myId) {
      vib([120, 60, 120]);
      if (x.assassin) toast('Ton Assassin a retourné le Garde de ' + C.nameOf(S, x.id) + ' !');
      else if (gb.out[myId] && !ga.out[myId]) toast('Aïe ! Tu es hors jeu pour cette manche.');
      else if (C.role(x.c) === 'R') toast('Le Roi ! ' + C.nameOf(S, x.id) + ' t’a pris ta carte : tu as maintenant ' + C.art(x.got[myId]) + '.');
      else if (C.role(x.c) === 'P') toast(C.nameOf(S, x.id) + ' a regardé ta carte.');
      else if (C.role(x.c) === 'N') toast('Le Prince : tu défausses ta carte et en repioches une.');
      else if (C.role(x.c) === 'E' && x.hit) toast('L’Évêque a deviné ta carte !');
    }
  }

  // sélection remise à zéro à chaque changement de tour
  function resetSel() {
    const g = S && S.game;
    const k = g ? [g.p, g.n, g.turn, g.moves, g.phase].join('|') : '';
    if (k === ui.hk) return;
    ui.hk = k; ui.sel = null; ui.tl = []; ui.guess = null; ui.look = null;
  }

  // les robots jouent depuis le téléphone de l'hôte ; les autres prennent le relais s'il ne répond plus
  let botKey = '', botAt = 0;
  setInterval(() => {
    if (!S || !S.game) return;
    const t = now(), g = S.game;
    if (C.player(S, myId) && C.due(S, isHost() ? t : t - 2500)) {
      const bk = g.turn + '|' + g.at + '|' + g.moves + '|' + g.phase;
      if (bk !== botKey || t - botAt > 3000) { botKey = bk; botAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    }
  }, 200);

  /* ---------- Écrans ---------- */
  function render() {
    resetSel();
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game && (S.game.order.includes(myId) || S.game.phase === 'end') ? gameView() : S.game ? watchView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
  }

  function topbar() {
    const me = S && C.player(S, myId), g = S && S.game;
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${g && me && g.order.includes(myId) ? `<button class="pill" data-a="scores" aria-label="Jetons">${tokens(me.tok || 0, g.goal, true)}</button>` : ''}
      <button class="ico" data-a="cards" aria-label="Les cartes">🂠</button><button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }
  // jetons de faveur : ◆ gagnés, ◇ restants
  function tokens(n, goal, short) {
    if (short || goal > 7) return `<span class="tk">◆</span> ${n}/${goal}`;
    return `<span class="tks">${Array.from({ length: goal }, (_, i) => `<i class="${i < n ? 'on' : ''}">◆</i>`).join('')}</span>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Intrigues</h1><p>Une seule carte en main, des alliés qui n’en sont pas.<br>Garde, Baron, Roi, Princesse… à toi de deviner qui tient quoi.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la cour</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la partie</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle partie</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur partie (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle partie</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une partie</button></div>`}
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs · robots pour compléter la table · écran TV facultatif</p></div>`;
  }

  function joinForm() {
    const busy = S.game && S.game.phase !== 'end';
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la partie</h2>
      ${busy ? '<p class="mut">Une partie est en cours : tu pourras jouer à la prochaine.</p>' : ''}
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${plural(S.players.length, 'joueur')} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0, st = C.cfg(S), ext = C.extFor(S);
    const chip = (a, v, cur, label, dis) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}" ${dis ? 'disabled' : ''}>${label}</button>`;
    const auto = C.goalFor(ext, Math.max(n, 2), 0);
    return `<div class="panel" style="text-align:center"><div class="kicker">La cour</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Les joueurs (${n}/${C.MAXP})</h2>
      <ul class="list">${S.players.map((p, i) => `<li><span class="mut" style="width:16px;text-align:right">${i + 1}</span>${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.bot ? ' <span class="tag">🤖 robot</span>' : ''}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}</span>
        ${isHost() && n > 1 ? `<button class="btn-small" data-a="up" data-id="${p.id}" aria-label="Monter ${esc(p.name)}" ${i ? '' : 'disabled'}>↑</button>` : ''}
        ${isHost() || p.id === myId ? `<button class="btn-small" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>
      ${isHost() && n < C.MAXP ? '<button class="btn-line" data-a="bot" style="margin-top:10px">🤖 Ajouter un robot</button>' : ''}
      <p class="mut small">On joue dans l’ordre de la liste${isHost() ? ' (les flèches ↑ changent les places)' : ''}.</p>
      <div class="panel"><div class="kicker">Réglages</div>
        <label>Paquet</label><div class="chips">${chip('ext', 0, ext, 'Classique · 16 cartes', n > 4)}${chip('ext', 1, ext, 'Étendu · 21 cartes', n > 6)}${chip('ext', 2, ext, 'Grande cour · 32 cartes')}</div>
        <p class="mut small" style="margin:6px 0 0">${ext === 2 ? 'Jusqu’à 8 joueurs : Assassin, Fou, Cardinal, Baronne, Courtisans, Comtes, Connétable, Reine mère et Évêque en plus' + (n > 6 ? ' (obligatoire à 7 ou 8).' : '.') + ' Le Garde y nomme un nombre.' : ext ? 'Avec l’Espionne et le Chancelier, jusqu’à 6 joueurs' + (n > 4 ? ' (classique impossible à 5 ou 6).' : '.') : 'Les huit personnages, de 2 à 4 joueurs.'}</p>
        <label>Jetons pour gagner</label><div class="chips">${C.GOALS.map(v => chip('goal', v, st.goal, v === 0 ? 'Normal (' + auto + ')' : v === 1 ? 'Une seule manche' : v + ' jetons')).join('')}</div></div>
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Nouvelle partie' : 'Distribuer les cartes') : 'Ajoute un joueur ou un robot'}</button>`;
  }

  function watchView() {
    return `<div class="panel" style="text-align:center;margin-top:30px"><div class="kicker">Partie en cours</div><p>Tu es inscrit·e : tu joueras à la prochaine partie.</p></div>` + seats(S.game) + board(S.game);
  }

  // une carte de personnage ; big = grande carte avec l'effet
  function card(c, cls, attrs, tag, ext) {
    const r = C.role(c), v = C.val(c, ext);
    tag = tag || 'div';
    return `<${tag} class="cc r${r} v${v} ${cls || ''}" ${attrs || ''} aria-label="${esc(C.cname(c))}, ${v}"><span class="cv">${v}</span><span class="ci">${C.icon(c)}</span><span class="cn">${esc(C.cname(c))}</span><span class="cfx">${esc(C.fx(r, ext))}</span></${tag}>`;
  }
  const mini = (c, ext, cls) => `<span class="mc r${C.role(c)} ${cls || ''}" title="${esc(C.cname(c))}"><b>${C.val(c, ext)}</b>${C.icon(c)}</span>`;

  // les joueurs, leurs jetons, leurs défausses
  function seats(g) {
    return `<div class="seats">${g.order.map(id => {
      const p = C.player(S, id) || {}, out = g.out[id], k = id !== myId && C.known(g, myId, id);
      const st = out ? '<span class="badge out">hors jeu</span>' : g.prot[id] ? '<span class="badge prot">🛡️ protégé·e</span>' : g.turn === id ? '<span class="badge turn">à son tour</span>' : '';
      return `<div class="st ${g.turn === id ? 'turn' : ''} ${out ? 'isout' : ''} ${id === myId ? 'me' : ''}">
        <div class="sh">${av(id, C.nameOf(S, id))}<span class="sn">${id === myId ? 'Toi' : nm(id)}</span>${st}<span class="grow"></span><span class="stok">${tokens(p.tok || 0, g.goal)}</span></div>
        <div class="sd">${g.disc[id].map(c => mini(c, g.ext)).join('') || '<span class="mut small">aucune carte jouée</span>'}${k ? `<span class="know">🔎 tu sais : ${esc(C.cname(k))}</span>` : ''}${g.jest && g.jest[id] ? `<span class="bet">🃏 parie sur ${g.jest[id] === myId ? 'toi' : nm(g.jest[id])}</span>` : ''}${g.syc === id ? '<span class="bet">🎯 imposé·e</span>' : ''}</div></div>`;
    }).join('')}</div>`;
  }

  function board(g) {
    return `<div class="board"><div class="deckbox"><div class="back"><span>${g.deck.length}</span></div><span class="small mut">${plural(g.deck.length, 'carte')} dans la pioche${g.aside ? ' · 1 cachée' : ''}</span></div>
      ${g.faceup && g.faceup.length ? `<div class="faceup"><span class="small mut">Écartées :</span>${g.faceup.map(c => mini(c, g.ext)).join('')}</div>` : ''}</div>
      <p class="actline">${esc(C.actText(S, myId))}</p>`;
  }

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    if (g.phase === 'score') return scoreView();
    const hand = g.hands[myId] || [], mine = g.turn === myId && g.phase === 'play', out = g.out[myId];
    let status = '', act = '';
    if (g.phase === 'chan') {
      if (g.chan.id === myId) {
        status = `<span class="status-big">Chancelier</span><span class="mut small">Garde une carte : les autres retournent sous la pioche.</span>`;
        return `<div class="kicker">Manche ${g.n + 1}</div>${seats(g)}${board(g)}<div class="status">${status}</div>
          <div class="hand three">${hand.map((c, i) => card(c, 'pick', `data-a="keep" data-c="${c}"`, 'button', g.ext)).join('')}</div>
          <p class="mut small" style="text-align:center"><span class="tch">Touche la carte à garder.</span><span class="kbd">Touches <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>.</span></p>`;
      }
      status = `<span class="mut">${nm(g.chan.id)} choisit sa carte (Chancelier)…</span>`;
    } else if (g.phase === 'ev') {
      if (g.ev.tg === myId) {
        status = `<span class="status-big">Évêque</span><span class="mut small">${nm(g.ev.id)} a deviné ta carte. Tu peux la défausser et en repiocher une (tout le monde la connaît maintenant), ou la garder.</span>`;
        act = `<div class="row" style="margin-top:12px"><button class="btn-main" data-a="bishop" data-v="1">Défausser et repiocher</button><button class="btn-soft" data-a="bishop" data-v="0">Garder</button></div>`;
      } else status = `<span class="mut">${nm(g.ev.tg)} choisit de garder sa carte ou d’en changer (Évêque)…</span>`;
    } else if (out) status = `<span class="status-big muted">Hors jeu</span><span class="mut small">Tu attends la fin de la manche.</span>`;
    else if (mine) {
      const L = C.legal(g, myId);
      status = `<span class="status-big">À toi !</span><span class="mut small">${L.length === 1 && hand.length === 2 ? 'Avec le Roi ou un Prince, la Comtesse doit partir.' : '<span class="tch">Choisis la carte à jouer.</span><span class="kbd">Choisis la carte : <kbd>1</kbd> ou <kbd>2</kbd>, puis <kbd>Entrée</kbd>.</span>'}</span>`;
      act = choose(g, L);
    } else status = `<span class="mut">C’est à ${nm(g.turn)}…</span>`;
    const handHtml = out ? '' : `<div class="hand ${hand.length === 2 ? 'two' : ''}">${hand.map(c => {
      const L = mine ? C.legal(g, myId) : [];
      const cls = (ui.sel === c ? 'sel ' : '') + (mine && !L.includes(c) ? 'off ' : '');
      return card(c, cls, mine ? `data-a="card" data-c="${c}"` : '', mine ? 'button' : 'div', g.ext);
    }).join('')}</div>`;
    return `<div class="kicker">Manche ${g.n + 1} · ${g.goal} jeton${g.goal > 1 ? 's' : ''} pour gagner</div>${board(g)}<div class="status">${status}</div>${handHtml}${act}${seats(g)}`;
  }

  // une fois la carte choisie : les joueurs, le personnage ou le nombre nommé, la main regardée, puis Jouer
  const PROMPT = { G: 'Qui soupçonnes-tu ?', P: 'Quelle main regarder ?', B: 'Avec qui comparer ?', M: 'Avec qui comparer ?', R: 'Avec qui échanger ?', N: 'Qui défausse sa main ?',
    F: 'Sur qui paries-tu (qui va gagner la manche) ?', K: 'Quels deux joueurs échangent leurs mains ?', Y: 'Quelles mains regarder (une ou deux) ?', U: 'Qui la prochaine carte devra-t-elle choisir ?', E: 'Qui vises-tu ?' };
  function guessGrid(g, r) {
    if (r === 'G' && g.ext !== 2) return `<label>Quel personnage a-t-il ?</label><div class="roles">${C.roles(g.ext).filter(x => x !== 'G').map(x => `<button class="rb r${x} ${ui.guess === x ? 'on' : ''}" data-a="guess" data-v="${x}"><b>${C.rval(x, g.ext)}</b> ${C.ROLES[x].i} ${C.ROLES[x].n}</button>`).join('')}</div>`;
    return `<label>Quel nombre a sa carte ?</label><div class="roles">${C.numbers(g.ext, r).map(v => { const rs = C.rolesOf(v, g.ext); return `<button class="rb r${rs[0]} ${String(ui.guess) === String(v) ? 'on' : ''}" data-a="guess" data-v="${v}"><b>${v}</b> ${rs.map(x => C.ROLES[x].i + ' ' + C.ROLES[x].n).join(', ')}</button>`; }).join('')}</div>`;
  }
  function choose(g, L) {
    const c = ui.sel && L.includes(ui.sel) ? ui.sel : null;
    if (!c) return '';
    const r = C.role(c), [lo, hi] = C.picks(g, myId, r), CH = C.choosable(g, myId, r), f = C.forced(g, myId, r);
    const tl = ui.tl.filter(x => CH.includes(x));
    let html = '';
    const needGuess = (r === 'G' || r === 'E') && hi;
    const ready = () => (!hi || (tl.length >= lo && (!f || tl.includes(f)))) && (!needGuess || (ui.guess != null && ui.guess !== '')) && (r !== 'K' || !hi || tl.includes(ui.look));
    if (C.NEEDS.includes(r)) {
      const others = g.order.filter(id => id !== myId && !g.out[id]);
      html += `<label>${PROMPT[r]}</label>`;
      if (!hi) html += `<p class="mut small" style="margin:0">Personne ne peut être choisi : la carte sera jouée sans effet.</p>`;
      else {
        if (f) html += `<p class="small" style="margin:0 0 8px;color:var(--gold)">🎯 Courtisan : tu dois choisir ${f === myId ? 'toi-même' : nm(f)}.</p>`;
        html += `<div class="chips">${CH.map(id => `<button class="chip ${tl.includes(id) ? 'on' : ''}" data-a="tg" data-id="${id}">${id === myId ? 'Moi' : nm(id)}</button>`).join('')}${others.filter(id => g.prot[id]).map(id => `<button class="chip" disabled>🛡️ ${nm(id)}</button>`).join('')}</div>`;
        if (needGuess) {
          html += guessGrid(g, r);
          const k = tl[0] && C.known(g, myId, tl[0]);
          if (k) html += `<p class="mut small">🔎 Tu sais qu’il a ${esc(C.art(k))} (${C.val(k, g.ext)}).</p>`;
        }
        if (r === 'K' && tl.length === 2) html += `<label>Ensuite, quelle main regardes-tu ?</label><div class="chips">${tl.map(id => `<button class="chip ${ui.look === id ? 'on' : ''}" data-a="look" data-id="${id}">${id === myId ? 'La mienne' : 'Celle de ' + nm(id)}</button>`).join('')}</div>`;
      }
    }
    return `<div class="choose panel">${html}<button class="btn-main" data-a="play" style="margin-top:14px" ${ready() ? '' : 'disabled'}>Jouer ${esc(C.art(c))}<span class="kbd" style="font-size:13px;font-weight:500"> <kbd>Entrée</kbd></span></button></div>`;
  }

  function resultList(g) {
    const r = g.res;
    return `<ul class="res">${g.order.map(id => {
      const p = C.player(S, id) || {}, h = r.hands[id];
      return `<li>${av(id, p.name)}<span>${esc(p.name || '?')}${id === myId ? ' <span class="mut small">(toi)</span>' : ''}<span class="mini">${h ? 'finit avec ' + esc(C.art(h)) + ' (' + (r.vals ? r.vals[id] : C.val(h, g.ext)) + ')' : 'hors jeu'}${r.spy === id ? ' · 🗝️ seul·e avec une Espionne : +1' : ''}${(r.jest || []).includes(id) ? ' · 🃏 bon pari du Fou : +1' : ''}</span></span>
        <span class="h">${r.w.includes(id) ? '+1' : ''}</span><span class="t">${tokens(p.tok || 0, g.goal, true)}</span></li>`;
    }).join('')}</ul>`;
  }

  function roundTitle(g) {
    const r = g.res, ws = r.w.map(id => id === myId ? 'Tu' : nm(id));
    const verb = r.w.length > 1 ? 'remportent' : r.w[0] === myId ? 'remportes' : 'remporte';
    if (!r.w.length) return 'Jeton décisif en cours de manche';
    return `${ws.join(' et ')} ${verb} la manche`;
  }
  function scoreView() {
    const g = S.game, r = g.res;
    return `<div class="kicker">Fin de la manche ${g.n + 1}</div>
      <div class="banner pop2"><div class="big">${roundTitle(g)}</div><div class="small">${r.why === 'last' ? 'Dernier en jeu.' : 'La pioche est vide : la carte la plus forte l’emporte' + (g.ext === 2 ? ' (+1 par Comte joué).' : '.')}</div></div>
      <div class="panel">${resultList(g)}</div>
      <button class="btn-main" data-a="next">Manche suivante</button>`;
  }

  function endView() {
    const g = S.game, win = C.winners(S);
    return `<div class="kicker">Partie terminée · ${plural(g.hist.length, 'manche')}</div><h1 class="pop2" style="font-size:40px;margin:4px 0 6px">${win.some(p => p.id === myId) ? 'Tu as gagné !' : win.map(p => esc(p.name)).join(' et ') + (win.length > 1 ? ' gagnent !' : ' gagne !')}</h1>
      <p class="mut">${g.res && g.res.w.length ? roundTitle(g) + '. ' : ''}${win.length > 1 ? 'Ils atteignent' : 'Premier à'} ${g.goal} jeton${g.goal > 1 ? 's' : ''}.</p>
      <div class="panel">${resultList(g)}</div>
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Retour à la table (réglages, joueurs)</button></div>`;
  }

  // aide-mémoire : chaque personnage, combien il y en a, combien n'ont pas encore été vus
  function cardsSheet() {
    const g = S && S.game, ext = g ? g.ext : (S ? C.extFor(S) : 0);
    const left = g && g.phase !== 'end' && g.hands ? C.unseen(g, myId) : null;
    return `<h2>Les personnages</h2>${left ? '<p class="mut small">« Pas encore vus » : ni joués, ni écartés, ni dans ta main.</p>' : ''}
      <ul class="ref">${C.roles(ext).map(r => `<li>${mini(r + ':0', ext)}<span><b>${C.ROLES[r].n}</b> <span class="mut small">×${C.count(r, ext)}${left ? ' · pas encore vus : ' + left[r] : ''}</span><span class="mini">${esc(C.fx(r, ext))}</span></span></li>`).join('')}</ul>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Fermer</button>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>De ${C.MINP} à ${C.MAXP} joueurs, chacun sa carte sur son téléphone. Un joueur crée la partie, les autres la rejoignent avec le code ou le QR code. Il manque du monde ? L’hôte ajoute des robots. Une télé peut afficher la table (bouton « Écran TV »).</p>
      <p><b>Le but :</b> être le dernier en jeu, ou tenir la carte la plus forte quand la pioche est vide. Chaque manche gagnée rapporte un jeton ◆ ; le premier à avoir assez de jetons gagne la partie (7 à deux, 5 à trois, 4 à quatre, 3 à cinq ou six).</p>
      <p><b>Au début de la manche</b>, une carte est mise de côté face cachée (à deux, trois autres sont écartées face visible) et chacun reçoit une carte.</p>
      <p><b>À ton tour :</b> tu pioches une carte, puis tu joues une de tes deux cartes et son effet s’applique. Les cartes jouées restent visibles devant chacun.</p>
      <p><b>Hors jeu</b> si l’on te démasque au Garde, si tu perds au Baron, ou si tu défausses la Princesse. Tu reviens à la manche suivante.</p>
      <p><b>Les personnages</b> (de la plus faible à la plus forte) : touche 🂠 en haut pour l’aide-mémoire, avec ce qui n’a pas encore été vu.</p>
      <ul>${C.roles(S && S.game ? S.game.ext : S ? C.extFor(S) : 0).map(r => `<li><b>${C.ROLES[r].i} ${C.ROLES[r].n}</b> : ${esc(C.fx(r, S && S.game ? S.game.ext : 0))}</li>`).join('')}</ul>
      <p><b>Égalité</b> quand la pioche est vide : celui dont les cartes jouées font le plus gros total gagne ; sinon tous les ex aequo marquent.</p>
      <p><b>Paquet étendu</b> (21 cartes, jusqu’à 6) : avec l’Espionne (0) et le Chancelier (6), un Garde de plus ; le Roi vaut 7, la Comtesse 8, la Princesse 9.</p>
      <p><b>Grande cour</b> (32 cartes, jusqu’à 8, obligatoire à 7 ou 8) : le paquet classique, 3 Gardes de plus et l’Assassin (0), le Fou (0), deux Cardinaux (2), deux Baronnes (3), deux Courtisans (4), deux Comtes (5), le Connétable (6), la Reine mère (7) et l’Évêque (9). Le Garde y nomme un nombre (pas 1). On gagne avec 4 jetons à partir de 5 joueurs. Les jetons gagnés en cours de manche (Évêque, Connétable) peuvent finir la partie tout de suite.</p>
      <ul>${C.roles(2).filter(r => !C.ROLES[r].k[0]).map(r => `<li><b>${C.ROLES[r].i} ${C.ROLES[r].n} (${C.rval(r, 2)})</b> : ${esc(C.fx(r, 2))}</li>`).join('')}</ul></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'cards') return cardsSheet();
    const g = S && S.game;
    if (s.k === 'scores') return `<h2>Jetons</h2><ul class="res">${C.ranking(S).filter(p => !g || g.order.includes(p.id)).map(p => `<li>${av(p.id, p.name)}<span>${esc(p.name)}</span><span></span><span class="t">${tokens(p.tok || 0, g ? g.goal : 0, true)}</span></li>`).join('')}</ul>
      ${g && g.hist.length ? `<p class="mut small">Manches : ${g.hist.map((h, i) => (i + 1) + '. ' + h.w.map(nm).join(' et ')).join(' · ')}</p>` : ''}<button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Fermer</button>`;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${g ? '<button class="btn-soft" data-a="scores">Jetons</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour à la table)</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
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
    try { if (navigator.share) { await navigator.share({ title: 'Intrigues', text: 'Viens jouer à Intrigues, partie ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); e.stopPropagation(); act(m, e.target); }
  });
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    if (el.classList.contains('sheet-bg') && e.target !== el) return;
    act(el.dataset.a, el);
  });
  // clavier (ordinateur) : 1 / 2 (/ 3) choisit la carte, Entrée joue, Échap ferme
  document.addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); return; }
    const g = S && S.game;
    if (!g || ui.sheet) return;
    const hand = g.hands[myId] || [], k = +e.key;
    if (g.phase === 'chan' && g.chan.id === myId && k >= 1 && k <= hand.length) { e.preventDefault(); return act('keep', { dataset: { c: hand[k - 1] } }); }
    if (g.phase !== 'play' || g.turn !== myId) return;
    if (k >= 1 && k <= hand.length) { e.preventDefault(); return tapCard(hand[k - 1]); }
    if (e.key === 'Enter') { const b = $app.querySelector('[data-a="play"]'); if (b && !b.disabled) { e.preventDefault(); act('play'); } }
  });

  function tapCard(c) {
    const g = S.game;
    if (g.phase !== 'play') return;
    if (g.turn !== myId) return toast('Patiente, c’est à ' + C.nameOf(S, g.turn) + '.');
    if (!C.legal(g, myId).includes(c)) return toast('Avec le Roi ou un Prince en main, tu dois jouer la Comtesse.');
    if (ui.sel !== c) { ui.sel = c; ui.tl = []; ui.guess = null; ui.look = null; }
    const r = C.role(c), CH = C.choosable(g, myId, r), [lo, hi] = C.picks(g, myId, r), f = C.forced(g, myId, r);
    if (hi && !ui.tl.length) { if (f) ui.tl = [f]; else if (CH.length === lo) ui.tl = CH.slice(); }
    render();
    const ch = $app.querySelector('.choose'); if (ch && ch.scrollIntoView) ch.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function playSel() {
    const c = ui.sel; if (!c) return;
    const g = S.game, ext = g.ext, r = C.role(c);
    const num = ext === 2 || r === 'E';
    const o = { targets: ui.tl.slice(), guess: num && ui.guess != null ? +ui.guess : ui.guess, look: ui.look };
    ui.sel = null; ui.tl = []; ui.guess = null; ui.look = null; vib(15);
    commit((s, n) => { C.play(s, myId, c, o, n); });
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
      case 'cards': ui.sheet = { k: 'cards' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'scores': ui.sheet = { k: 'scores' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la partie ?', S.game && S.game.phase !== 'end' ? 'La partie en cours sera arrêtée pour tout le monde.' : 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => C.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => C.rename(s, myId, n)); break; }
      case 'bot': commit(s => C.addBot(s)); break;
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); if (C.isBot(S, id)) return commit(s => C.removePlayer(s, id)); confirmThen('Retirer ' + C.nameOf(S, id) + ' ?', 'Sa place se libère.', () => commit(s => C.removePlayer(s, id)), 'Retirer'); break; }
      case 'up': commit(s => C.move(s, el.dataset.id, -1)); break;
      case 'ext': case 'goal': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      case 'card': tapCard(el.dataset.c); break;
      case 'tg': {
        const id = el.dataset.id, g = S.game, r = C.role(ui.sel), hi = C.picks(g, myId, r)[1];
        if (hi < 2) ui.tl = [id];
        else if (ui.tl.includes(id)) ui.tl = ui.tl.filter(x => x !== id);
        else ui.tl = ui.tl.concat([id]).slice(-hi);
        if (!ui.tl.includes(ui.look)) ui.look = null;
        if ((r === 'G' || r === 'E') && ui.guess == null && ui.tl[0]) { const k = C.known(g, myId, ui.tl[0]); if (k) { if (g.ext === 2 || r === 'E') { if (r === 'E' || C.val(k, g.ext) !== 1) ui.guess = C.val(k, g.ext); } else if (C.role(k) !== 'G') ui.guess = C.role(k); } }
        render(); break;
      }
      case 'look': ui.look = el.dataset.id; render(); break;
      case 'bishop': { const v = el.dataset.v === '1'; vib(15); commit((s, n) => { C.bishop(s, myId, v, n); }); break; }
      case 'guess': ui.guess = el.dataset.v; render(); break;
      case 'play': playSel(); break;
      case 'keep': { const c = el.dataset.c; vib(15); commit((s, n) => { C.keep(s, myId, c, n); }); break; }
      case 'next': ui.sheet = null; commit((s, n) => C.next(s, n) ? undefined : false); break;
      case 'lobby': commit(s => C.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour à la table : les jetons de cette partie sont perdus.', () => commit(s => { C.toLobby(s); s.players.forEach(p => { p.tok = 0; }); }), 'Arrêter'); break;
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
  window.__intr = { get state() { return S; }, myId, ui };
}
