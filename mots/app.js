/* Qui est l’espion ? — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const J = window.Jeu;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('fauxsemblant.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('fauxsemblant.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, show: false, clue: '', guess: '' };
  let hideTimer = null;
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#ff8a76', '#6fd8b5', '#f2c063', '#9ec5ff', '#d7a6ff', '#ffb3d1', '#a8e06f', '#ffd08a', '#8fe3ee', '#e0c3a0'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? J.nameOf(S, id) : '?');

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- Corrections partagées de la liste de mots (rooms/mots-CORRECTIONS) ---------- */
  let FIX = null;
  const fixRoom = Sync.open('CORRECTIONS', {
    onState: f => { FIX = f && f.code === 'CORR' ? f : null; if (ui.sheet && /^w/.test(ui.sheet.k) || !S || !S.round) render(); },
    onError: () => {}
  });
  function saveFix(fn, msg, stay) {
    let p;
    try {
      if (FIX) p = fixRoom.commit(cur => { const n = fn(clone(cur)); n.v = cur.v + 1; n.code = 'CORR'; return n; });
      else { const n = fn({ v: 1, code: 'CORR', edit: {}, add: [] }); n.v = 1; p = Promise.resolve(fixRoom.set(n)).then(() => ({ ok: true })); }
    } catch (e) { toast(e.user ? e.message : 'Erreur'); return; }
    p.then(r => {
      if (r && !r.ok) { toast(r.error && r.error.user ? r.error.message : 'Impossible d’enregistrer (connexion ?)'); return; }
      toast(msg); if (!stay) ui.sheet = { k: 'words' }; render();
    });
  }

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
    if (pendingName && !J.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => J.join(st, myId, n)).then(ok => { if (!ok) render(); });
      return;
    }
    pendingName = null;
    render();
  }

  function commit(fn) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = clone(cur); fn(next);
      next.v = cur.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (r.error) toast(r.error.user ? r.error.message : 'Erreur : ' + (r.error.message || r.error)); return false; }
      render(); return true;
    });
  }

  function newCode() { return Array.from({ length: 4 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); }
  function createRoom(name) {
    const c = newCode();
    enterRoom(c, null, J.newRoom(c, myId, name, Date.now()));
  }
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

  // vibrations quand c'est à moi
  function effects(a, b) {
    if (!a || !b || !b.round) return;
    const ra = a.round || {}, rb = b.round;
    if (rb.n !== ra.n || (rb.rew || 0) !== (ra.rew || 0)) { ui.show = false; ui.clue = ''; ui.guess = ''; buzz(80); if (rb.n === ra.n) toast('Nouveau mot ! Les rôles ne changent pas.'); }
    if (rb.skip && !ra.skip && rb.alive.includes(myId)) buzz([60, 40, 60]);
    if (rb.phase === 'clues' && rb.order[rb.turn] === myId && (ra.phase !== 'clues' || ra.order[ra.turn] !== myId || ra.lap !== rb.lap)) buzz([60, 60, 60]);
    if (rb.phase === 'vote' && ra.phase !== 'vote') buzz(120);
    if (rb.phase === 'guess' && rb.last && rb.last.id === myId && ra.phase !== 'guess') buzz([200, 80, 200]);
  }

  /* ---------- Écrans ---------- */
  function render() {
    const active = document.activeElement && document.activeElement.id;
    const sel = active && document.activeElement.selectionStart;
    if (window.Solo && Solo.on) {
      $app.innerHTML = Solo.html();
      const sh = Solo.sheet() || (ui.sheet ? sheet() : null);
      if (sh) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sh}</div></div>`);
      if (active) { const el = document.getElementById(active); if (el) { el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) {} } }
      return;
    }
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!J.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.round ? roundView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    if (active) { const el = document.getElementById(active); if (el) { el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) {} } }
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
  }

  function topbar() {
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><div class="mask">🕵️</div><h1>Qui est l’espion ?</h1><p>Un mot chacun. Quelques Sosies. Un Fantôme sans mot.<br>Trouvez qui fait semblant.</p></div>
      ${inv ? `
      <div class="panel invite"><div class="kick">Tu es invité·e à rejoindre la partie</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">
        <div style="margin-top:14px"><button class="btn-main" data-a="join">Rejoindre la partie</button></div></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle partie</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur partie (ou ouvre le lien qu’ils t’ont envoyé).</p><div class="row"><input id="jc" maxlength="6" autocapitalize="characters" value="${esc(h)}" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle partie</div><p class="opt-d">Tu la crées, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Créer une partie</button></div>`}
      <div class="panel"><div class="opt-t">Un seul téléphone</div><p class="opt-d">Pas assez de téléphones ? On se passe celui-ci pour découvrir son mot, et on vote à main levée.</p><button class="btn-soft" data-a="solo" style="width:100%">Jouer sur ce téléphone</button></div>
      <button class="btn-line" data-a="rules">Comment on joue ?</button>
      <button class="btn-line" data-a="words" style="margin-top:10px">Corriger ou ajouter des paires de mots</button>
      <p class="mut small" style="text-align:center;margin-top:22px">3 à 20 joueurs · un téléphone chacun · un écran TV en option</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la partie</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${S.players.length} joueur${S.players.length > 1 ? 's' : ''} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function scoreList(highlight) {
    const ps = S.players.slice().sort((a, b) => b.score - a.score);
    return `<ul class="list">${ps.map(p => `<li>${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${highlight ? highlight(p) : ''}</span><span class="pts">${p.score} pt${p.score > 1 ? 's' : ''}</span>${!S.round || S.round.phase === 'end' ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }

  function settingsBlock() {
    const st = S.settings || {}, c = J.compo(S);
    const so = st.sosies == null ? 'auto' : st.sosies, fa = st.fantome == null ? 'auto' : st.fantome ? 'oui' : 'non';
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    const cats = st.cats || [];
    return `<div class="panel"><div class="phase">Réglages</div>
      <label>Sosies (mot proche)</label><div class="chips">${chip('so', 'auto', so, 'Auto')}${[1, 2, 3, 4].map(n => chip('so', n, so, n)).join('')}</div>
      <label>Fantôme (aucun mot)</label><div class="chips">${chip('fa', 'auto', fa, 'Auto')}${chip('fa', 'oui', fa, 'Oui')}${chip('fa', 'non', fa, 'Non')}</div>
      <label>Tours d’indices avant chaque vote</label><div class="chips">${[1, 2, 3].map(n => chip('tours', n, J.tours(S), n === 1 ? '1 tour' : n + ' tours')).join('')}</div>
      <label>Mots à chaque vote</label><div class="chips">${chip('nw', 0, st.newword ? 1 : 0, 'Même paire')}${chip('nw', 1, st.newword ? 1 : 0, 'Nouvelle paire (mêmes rôles)')}</div>
      <p class="small" style="margin:14px 0 0">Avec ${c.n} joueur${c.n > 1 ? 's' : ''} : <b>${c.init} Initié${c.init > 1 ? 's' : ''}</b>, <b>${c.sosies} Sosie${c.sosies > 1 ? 's' : ''}</b>${c.fantome ? ', <b>1 Fantôme</b>' : ''}.</p></div>`;
  }

  function catsBlock() {
    const cats = (S.settings && S.settings.cats) || [];
    const all = J.pairs(FIX, null), per = {};
    all.forEach(p => { per[p.cat] = (per[p.cat] || 0) + 1; });
    const count = cats.length ? cats.reduce((a, k) => a + (per[k] || 0), 0) : all.length;
    return `<div class="panel"><div class="phase">Catégorie de mots</div>
      <p class="mut small" style="margin:4px 0 12px">Choisis une ou plusieurs catégories avant de lancer (ou « Toutes » pour piocher partout).</p>
      <label style="margin-top:0">Ensembles de thèmes</label><div class="chips" style="margin-bottom:10px">${Object.keys(Mots.GROUPES).map(g => { const ks = Mots.GROUPES[g].filter(k => Mots.CATS.includes(k)), on = ks.every(k => cats.includes(k)); return `<button class="chip ${on ? 'on' : ''}" data-a="catg" data-v="${esc(g)}">★ ${esc(g)}</button>`; }).join('')}</div>
      <label>Thèmes</label><div class="chips">${`<button class="chip ${cats.length ? '' : 'on'}" data-a="cat" data-v="">Toutes</button>`}${Mots.CATS.map(k => `<button class="chip ${cats.includes(k) ? 'on' : ''}" data-a="cat" data-v="${esc(k)}">${esc(k)} <span style="opacity:.6">${per[k] || 0}</span></button>`).join('')}</div>
      <p class="small" style="margin:12px 0 0">${cats.length ? '<b>' + cats.map(esc).join(', ') + '</b> · ' : ''}${count} paires de mots · <button class="btn-small" data-a="words" style="min-height:32px;background:none;color:var(--gold);padding:0">Corriger la liste</button></p></div>`;
  }

  function lobby() {
    const n = S.players.length;
    return `<div class="panel" style="text-align:center"><div class="phase">Le salon</div>
        <p class="big">Code <span style="font-style:normal;letter-spacing:.14em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Joueurs (${n})</h2>${scoreList()}
      ${settingsBlock()}
      ${catsBlock()}
      <button class="btn-main" data-a="start" ${n < 3 ? 'disabled' : ''}>${n < 3 ? 'Il faut au moins 3 joueurs' : S.manches ? 'Lancer la manche ' + (S.manches + 1) : 'Lancer la partie'}</button>
      ${S.manches && S.players.some(p => p.score) ? '<button class="btn-line" data-a="resetscores" style="margin-top:10px">Remettre les scores à zéro</button>' : ''}`;
  }

  function secretCard(sc) {
    if (!ui.show) return `<button class="secret hidden-card" data-a="reveal"><div><div class="lbl">Ta carte secrète</div><div class="word" style="font-size:30px">Touche pour voir</div><div class="hint">Cache l’écran aux autres</div></div></button>`;
    const w = sc.r === 'fantome'
      ? `<div class="lbl">Tu n’as pas de mot</div><div class="word">Fantôme</div><div class="hint">Écoute les indices, devine le mot et fonds-toi dans la masse.</div>`
      : `<div class="lbl">Ton mot</div><div class="word">${esc(sc.w)}</div><div class="hint">Les autres ont-ils le même ? Pas sûr…</div>`;
    return `<button class="secret pop" data-a="reveal"><div>${w}</div></button>`;
  }

  function roundView() {
    const r = S.round, sc = J.secret(S, myId), mine = !!sc, isAlive = r.alive.includes(myId);
    let h = `<div class="phase">Manche ${r.n}${r.phase !== 'end' && r.phase !== 'reveal' ? ' · vote n°' + r.lap : ''} · ${esc(r.cat)}</div>`;
    if (r.phase === 'clues' && (r.tours || 1) > 1) h += `<p class="small mut" style="margin:0 0 8px">Tour d’indices ${r.pass || 1} sur ${r.tours}, puis vote</p>`;
    if (!mine) h += `<div class="panel"><p class="big">Manche en cours</p><p class="mut">Tu joueras à la prochaine manche. En attendant, observe les indices !</p></div>`;
    else if (r.phase !== 'end') h += secretCard(sc);
    if (mine && !isAlive && r.phase !== 'end' && r.phase !== 'guess') h += `<p class="mut small" style="text-align:center;margin-top:-6px">Tu es éliminé·e : regarde la suite sans rien dévoiler.</p>`;

    h += skipBlock(r, isAlive);
    if (r.phase === 'reveal') {
      const n = r.alive.filter(id => r.seen[id]).length;
      h += `<p class="big">Regarde ton mot en secret.</p><p class="mut">Quand tout le monde l’a vu, on passe aux indices.</p>`;
      h += mine && !r.seen[myId] ? `<button class="btn-main" data-a="seen">J’ai vu mon mot</button>` : `<p class="small mut">${n}/${r.alive.length} prêts.</p>`;
      h += `<ul class="list">${r.alive.map(id => `<li>${av(id, J.nameOf(S, id))}<span class="grow">${nm(id)}</span>${r.seen[id] ? '<span class="tag init">prêt</span>' : '<span class="tag">…</span>'}</li>`).join('')}</ul>`;
      h += `<button class="btn-line" data-a="forceclues" style="margin-top:12px">Tout le monde a vu, on commence</button>`;
    }

    if (r.phase === 'clues') {
      const cur = r.order[r.turn];
      if (cur === myId) h += `<div class="panel speaker"><p class="big" style="margin:0">À toi de parler !</p><p class="mut small">${(r.pass || 1) > 1 ? 'Nouveau tour : donne un autre indice. ' : ''}Dis un mot ou une courte phrase qui évoque ton mot, sans le donner. Tu peux l’écrire pour l’écran TV.</p>
          <input id="cl" maxlength="40" placeholder="Ton indice (facultatif)" value="${esc(ui.clue)}"><div style="margin-top:10px"><button class="btn-main" data-a="clue">J’ai donné mon indice</button></div></div>`;
      else h += `<p class="big">C’est à <b>${nm(cur)}</b> de parler.</p>`;
      h += `<ul class="list">${r.order.map((id, i) => `<li style="${i === r.turn ? 'font-weight:700' : i > r.turn ? 'opacity:.55' : ''}">${av(id, J.nameOf(S, id))}<span class="grow">${nm(id)}${r.clues[id] ? ` <span class="clue">« ${esc(r.clues[id])} »</span>` : i < r.turn ? ' <span class="mut small">a parlé</span>' : ''}</span>${i === r.turn ? '<span class="tag fantome">parle</span>' : ''}</li>`).join('')}</ul>`;
      h += `<div class="row" style="margin-top:12px">${cur !== myId ? `<button class="btn-line btn-small" data-a="skip">${nm(cur)} a parlé</button>` : ''}<button class="btn-line btn-small" data-a="tovote">Passer au vote</button></div>`;
    }

    if (r.phase === 'vote') {
      const pool = r.candidates || r.alive, nv = r.alive.filter(id => r.votes[id]).length;
      h += `<p class="big">${r.candidates ? 'Égalité ! On revote entre ' + r.candidates.map(nm).join(' et ') + '.' : 'Qui fait semblant ?'}</p>`;
      h += `<p class="mut small">${nv}/${r.alive.length} votes. Tu peux changer d’avis tant que tout le monde n’a pas voté.</p>`;
      if (isAlive) h += pool.filter(id => id !== myId).map(id => `<button class="vote ${r.votes[myId] === id ? 'on' : ''}" data-a="vote" data-id="${id}">${av(id, J.nameOf(S, id))}<span>${nm(id)}</span>${r.history.length ? `<span class="mut small clue" style="${r.votes[myId] === id ? 'color:inherit' : ''}">${esc(lastClue(id))}</span>` : ''}<span class="n">${r.votes[myId] === id ? '✓' : ''}</span></button>`).join('');
      else h += `<p class="mut">Tu ne votes plus.</p>`;
      h += `<p class="small mut" style="margin-top:10px">Ont voté : ${r.alive.filter(id => r.votes[id]).map(nm).join(', ') || 'personne'}</p>`;
      h += `<button class="btn-line btn-small" data-a="closevote" style="margin-top:6px">Clore le vote maintenant</button>`;
    }

    if (r.phase === 'result' || r.phase === 'guess') h += lastResult(r);

    if (r.phase === 'guess') {
      if (r.last.id === myId) h += `<div class="panel speaker"><p class="big" style="margin:0">Dernière chance !</p><p class="mut small">Devine le mot des Initiés. Si tu as juste, tu gagnes la manche seul·e.</p>
          <input id="gs" maxlength="40" placeholder="Le mot des Initiés" value="${esc(ui.guess)}"><div style="margin-top:10px"><button class="btn-main" data-a="guess">Valider</button></div></div>`;
      else h += `<div class="panel"><p class="big" style="margin:0">${nm(r.last.id)} tente de deviner le mot…</p><p class="mut small">Pas un mot, pas un geste !</p><button class="btn-line btn-small" data-a="skipguess">Passer (le Fantôme abandonne)</button></div>`;
    }
    if (r.phase === 'result') h += `<button class="btn-main" data-a="nextlap">Nouveau tour d’indices</button>`;
    if (r.phase === 'end') h += endView(r);
    return h;
  }

  // vote « changer de mot » (mêmes rôles, nouvelle paire)
  function skipBlock(r, isAlive) {
    if (!['reveal', 'clues', 'vote', 'result'].includes(r.phase)) return '';
    if (!r.skip) return isAlive ? `<div style="text-align:right;margin:-6px 0 8px"><button class="btn-small" data-a="skipask" style="background:none;color:var(--gold);min-height:34px;padding:0">Mot inconnu ? Proposer de changer de mot</button></div>` : '';
    const y = Object.keys(r.skip.yes).length, n = Object.keys(r.skip.no).length, me = r.skip.yes[myId] ? 'yes' : r.skip.no[myId] ? 'no' : '';
    return `<div class="panel" style="border-color:var(--gold)"><p style="margin:0 0 6px"><b>Changer de mot ?</b> <span class="mut small">Nouvelle paire, mêmes rôles. Il faut la majorité (${Math.floor(r.alive.length / 2) + 1} sur ${r.alive.length}).</span></p>
      <p class="small mut" style="margin:0 0 10px">${y} oui · ${n} non</p>
      ${isAlive ? `<div class="row"><button class="${me === 'yes' ? 'btn-main' : 'btn-soft'}" data-a="skipyes" style="flex:1">Oui, changer</button><button class="${me === 'no' ? 'btn-main' : 'btn-soft'}" data-a="skipno" style="flex:1">Non, on garde</button></div>` : ''}</div>`;
  }

  function lastClue(id) {
    const hs = S.round.history[S.round.history.length - 1]; if (!hs) return '';
    const c = hs.clues.find(x => x[0] === id); return c && c[1] ? '« ' + c[1] + ' »' : '';
  }

  function roleTag(role) { return role ? `<span class="tag ${role}">${J.ROLES[role].nom}</span>` : ''; }

  function lastResult(r) {
    const L = r.last;
    if (!L) return '';
    const t = L.tally || {};
    const detail = Object.keys(t).sort((a, b) => t[b] - t[a]).map(id => `${nm(id)} ${t[id]}`).join(' · ');
    if (!L.id) return `<div class="banner pop"><div class="win">Égalité</div><p>Personne ne sort ce tour-ci.</p><p class="mut small">${detail}</p></div>`;
    let h = `<div class="banner pop"><div class="mut small">Éliminé·e</div><div class="win">${nm(L.id)}</div><p style="font-size:18px">était ${L.role ? J.ROLES[L.role].art : '?'} ${roleTag(L.role)}</p>`;
    h += `<p class="mut small">${detail}</p>`;
    if (r.guess && r.guess.id === L.id) h += `<p><b>${r.guess.ok ? 'Le Fantôme a trouvé le mot !' : r.guess.skip ? 'Le Fantôme a passé son tour.' : 'Le Fantôme n’a pas trouvé le mot.'}</b></p>`;
    return h + `</div>`;
  }

  function endView(r) {
    const W = { init: 'Les Initiés gagnent&nbsp;!', imp: 'Les imposteurs gagnent&nbsp;!', fantome: 'Le Fantôme a deviné&nbsp;!' };
    const w = r.wordsOpen || {};
    let h = `<div class="banner pop" style="margin-bottom:14px"><div class="win">${W[r.winner]}</div>
      <div class="words"><div><span class="small mut">Mot des Initiés</span><b>${esc(w.init)}</b></div><div><span class="small mut">Mot des Sosies</span><b>${esc(w.sosie)}</b></div></div>
      ${r.last && r.last.id ? `<p class="mut small" style="margin-bottom:0">Dernier éliminé : ${nm(r.last.id)} ${roleTag(r.last.role)}</p>` : ''}
      ${r.guess && r.guess.ok ? `<p style="margin-bottom:0">${nm(r.guess.id)} a trouvé le mot des Initiés</p>` : ''}</div>`;
    h += `<h2>Les rôles</h2><ul class="list">${Object.keys(r.reveal || {}).map(id => { const x = r.reveal[id]; const g = r.gains[id]; return `<li>${av(id, J.nameOf(S, id))}<span class="grow">${nm(id)} ${roleTag(x.r)}${!r.alive.includes(id) ? ' <span class="mut small">éliminé·e</span>' : ''}</span>${g ? `<span class="pts">+${g}</span>` : ''}</li>`; }).join('')}</ul>`;
    h += `<h2>Scores</h2>${scoreList()}`;
    h += `<div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Manche suivante</button><button class="btn-line" data-a="lobby">Changer de catégorie ou de réglages</button>${w.key ? `<button class="btn-line" data-a="wedit" data-k="${esc(w.key)}">Une erreur dans cette paire ? Corriger ou supprimer</button>` : ''}</div>`;
    return h;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Chacun reçoit un mot secret sur son téléphone. La plupart des joueurs, les <b>Initiés</b>, ont le même mot. Les <b>Sosies</b> ont un mot proche (ex. « Café » contre « Thé ») et <b>ne savent pas</b> qu’ils sont Sosies. Le <b>Fantôme</b>, lui, n’a aucun mot et le sait.</p>
      <p><b>1. Indices.</b> Chacun son tour, à voix haute, donne un mot ou une courte phrase qui évoque son mot, sans le dire. Assez précis pour prouver qu’on est du bon côté, assez flou pour ne pas aider les imposteurs.</p>
      <p><b>2. Vote.</b> Tout le monde vote sur son téléphone pour éliminer un suspect. En cas d’égalité, on revote entre les ex æquo ; nouvelle égalité, personne ne sort. L’éliminé·e révèle son rôle.</p>
      <p><b>3. Le Fantôme</b> éliminé a une dernière chance : s’il devine le mot des Initiés, il gagne seul.</p>
      <p><b>Fin.</b> Les Initiés gagnent s’ils éliminent tous les Sosies et le Fantôme. Les imposteurs (Sosies et Fantôme) gagnent s’il ne reste plus qu’un seul Initié.</p>
      <p><b>Points.</b> Initiés gagnants : ${J.POINTS.init} pts chacun. Imposteurs gagnants : ${J.POINTS.sosie} pts par Sosie, ${J.POINTS.fantome} pts pour le Fantôme. Fantôme qui devine : ${J.POINTS.devine} pts.</p>
      <p class="mut small">Astuce : on ne montre jamais son écran. Un écran TV peut afficher la partie (menu ⋯).</p></div><button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'words') {
      const q = J.norm(ui.wq || ''), all = J.pairs(FIX, null);
      const list = all.filter(p => (!ui.wc || p.cat === ui.wc) && (!q || J.norm(p.a).includes(q) || J.norm(p.b).includes(q)));
      const del = Object.keys((FIX && FIX.edit) || {}).filter(k => FIX.edit[k] === null);
      const cats = [...new Set(all.map(p => p.cat))];
      return `<h2>Paires de mots</h2><p class="mut small" style="margin-top:-4px">Les corrections valent pour toutes les parties, sur tous les téléphones.</p>
        <div class="row"><input id="wq" placeholder="Chercher un mot" value="${esc(ui.wq || '')}"></div>
        <select id="wc" style="width:100%;min-height:46px;margin-top:8px;border-radius:12px;background:#120c17;color:var(--ink);border:1px solid var(--line);padding:0 10px;font:inherit"><option value="">Toutes les catégories (${all.length})</option>${cats.map(c => `<option ${ui.wc === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <button class="btn-main" data-a="wadd" style="margin:12px 0 4px">Ajouter une paire</button>
        <ul class="list">${list.slice(0, 80).map(p => `<li><span class="grow">${esc(p.a)} <span class="mut">/</span> ${esc(p.b)}<br><span class="mut small">${esc(p.cat)}${p.edited ? ' · corrigée' : ''}${p.added ? ' · ajoutée' : ''}</span></span><button class="btn-small" data-a="wedit" data-k="${esc(p.key)}">Modifier</button></li>`).join('')}</ul>
        ${list.length > 80 ? `<p class="mut small">… et ${list.length - 80} autres : affine la recherche.</p>` : list.length ? '' : '<p class="mut">Aucune paire trouvée.</p>'}
        ${del.length ? `<button class="btn-line btn-small" data-a="wdeleted" style="margin-top:10px">${ui.showDeleted ? 'Masquer' : 'Voir'} les paires supprimées (${del.length})</button>${ui.showDeleted ? `<ul class="list">${del.map(k => `<li><span class="grow mut">${esc(k.split('§')[1].replace('|', ' / '))} <span class="small">(${esc(k.split('§')[0])})</span></span><button class="btn-small" data-a="wrestore" data-k="${esc(k)}">Restaurer</button></li>`).join('')}</ul>` : ''}` : ''}
        <button class="btn-line" data-a="close" style="margin-top:14px">Fermer</button>`;
    }
    if (s.k === 'wedit') {
      const p = J.pairs(FIX, null).find(x => x.key === s.key);
      if (!p) return `<h2>Paire introuvable</h2><p class="mut">Elle a peut-être déjà été supprimée.</p><button class="btn-line" data-a="words">Voir la liste</button>`;
      return `<h2>Corriger la paire</h2><p class="mut small">${esc(p.cat)}${p.edited ? ` · à l’origine : ${esc(p.orig.a)} / ${esc(p.orig.b)}` : ''}</p>
        <label for="wa">Premier mot</label><input id="wa" maxlength="40" value="${esc(p.a)}">
        <label for="wb">Second mot (proche)</label><input id="wb" maxlength="40" value="${esc(p.b)}">
        <div class="stack" style="margin-top:14px"><button class="btn-main" data-a="wsave">Enregistrer</button>
        ${p.edited ? '<button class="btn-soft" data-a="wrestore">Revenir à l’original</button>' : ''}
        <button class="btn-soft" data-a="wdel" style="color:var(--coral)">Supprimer cette paire</button>
        <button class="btn-line" data-a="words">Retour à la liste</button></div>`;
    }
    if (s.k === 'wadd') {
      const cats = [...new Set(J.pairs(FIX, null).map(p => p.cat))];
      return `<h2>Ajouter une paire</h2><p class="mut small">Deux mots proches : l’un ira aux Initiés, l’autre aux Sosies.</p>
        <label for="wcat">Catégorie</label><select id="wcat" style="width:100%;min-height:50px;border-radius:12px;background:#120c17;color:var(--ink);border:1px solid var(--line);padding:0 10px;font:inherit">${cats.map(c => `<option ${ui.wc === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <label for="wa">Premier mot</label><input id="wa" maxlength="40">
        <label for="wb">Second mot (proche)</label><input id="wb" maxlength="40">
        <div class="stack" style="margin-top:14px"><button class="btn-main" data-a="wadded">Ajouter</button><button class="btn-line" data-a="words">Retour à la liste</button></div>`;
    }
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      <button class="btn-soft" data-a="words">Corriger ou ajouter des paires de mots</button>
      ${S && J.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${S && S.round && S.round.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la manche (retour au salon)</button>' : ''}
      ${S && J.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(J.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Qui est l’espion ?', text: 'Rejoins la partie ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }

  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('input', e => { if (e.target.classList.contains('sname') && window.Solo) Solo.setName(+e.target.dataset.i, e.target.value); if (e.target.id === 'wq') { ui.wq = e.target.value; render(); } if (e.target.id === 'cl') ui.clue = e.target.value; if (e.target.id === 'gs') ui.guess = e.target.value; });
  $app.addEventListener('change', e => { if (e.target.id === 'wc') { ui.wc = e.target.value; render(); } });
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', cl: 'clue', gs: 'guess', rn: 'rename' }[e.target.id];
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
    if (window.Solo && (Solo.on || a === 'solo') && Solo.act(a, el)) return;
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => J.join(s, myId, n)); break; }
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la partie ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => J.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => J.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); confirmThen('Retirer ' + J.nameOf(S, id) + ' ?', 'Ses points sont perdus.', () => commit(s => J.removePlayer(s, id)), 'Retirer'); break; }
      case 'tours': commit(s => J.setSettings(s, { tours: +el.dataset.v })); break;
      case 'nw': commit(s => J.setSettings(s, { newword: el.dataset.v === '1' })); break;
      case 'so': commit(s => J.setSettings(s, { sosies: el.dataset.v === 'auto' ? null : +el.dataset.v })); break;
      case 'fa': commit(s => J.setSettings(s, { fantome: el.dataset.v === 'auto' ? null : el.dataset.v === 'oui' })); break;
      case 'cat': { const v = el.dataset.v; commit(s => { const c = (s.settings.cats || []).slice(); if (!v) return J.setSettings(s, { cats: null }); const i = c.indexOf(v); if (i >= 0) c.splice(i, 1); else c.push(v); J.setSettings(s, { cats: c.length ? c : null }); }); break; }
      case 'catg': { const ks = Mots.GROUPES[el.dataset.v].filter(k => Mots.CATS.includes(k)); commit(s => { let c = (s.settings.cats || []).slice(); const on = ks.every(k => c.includes(k)); c = on ? c.filter(k => !ks.includes(k)) : c.concat(ks.filter(k => !c.includes(k))); J.setSettings(s, { cats: c.length ? c : null }); }); break; }
      case 'start': { ui.show = false; const fx = FIX; commit(s => J.startRound(s, null, fx)); break; }
      case 'words': ui.sheet = { k: 'words' }; render(); break;
      case 'wedit': ui.sheet = { k: 'wedit', key: el.dataset.k }; render(); break;
      case 'wadd': ui.sheet = { k: 'wadd' }; render(); break;
      case 'wsave': { const key = ui.sheet.key, a = val('wa'), b = val('wb'); saveFix(f => J.fixEdit(f, key, a, b), 'Paire corrigée pour toutes les parties.'); break; }
      case 'wdel': { const key = ui.sheet.key; confirmThen('Supprimer cette paire ?', 'Elle ne sera plus tirée, dans aucune partie. Tu pourras la restaurer.', () => saveFix(f => J.fixDelete(f, key), 'Paire supprimée.'), 'Supprimer'); break; }
      case 'wrestore': { const key = el.dataset.k || ui.sheet.key; saveFix(f => J.fixRestore(f, key), 'Paire d’origine restaurée.', ui.sheet && ui.sheet.k === 'words'); break; }
      case 'wadded': { const c = val('wcat'), a = val('wa'), b = val('wb'); saveFix(f => J.fixAdd(f, c, a, b), 'Paire ajoutée.'); break; }
      case 'wdeleted': ui.showDeleted = !ui.showDeleted; render(); break;
      case 'resetscores': confirmThen('Remettre les scores à zéro ?', '', () => commit(s => J.resetScores(s)), 'Remettre à zéro'); break;
      case 'reveal':
        ui.show = !ui.show; clearTimeout(hideTimer);
        if (ui.show) hideTimer = setTimeout(() => { ui.show = false; render(); }, 6000);
        render(); break;
      case 'seen': ui.show = false; commit(s => J.seen(s, myId)); break;
      case 'forceclues': confirmThen('Commencer les indices ?', 'Tout le monde a bien vu son mot ?', () => commit(s => J.startClues(s)), 'C’est parti'); break;
      case 'clue': { const t = ui.clue; commit(s => J.clue(s, myId, t)).then(ok => { if (ok) ui.clue = ''; }); break; }
      case 'skip': { const r = S.round, cur = r.order[r.turn]; commit(s => { if (s.round.order[s.round.turn] === cur) J.clue(s, cur, '', true); }); break; }
      case 'tovote': confirmThen('Passer au vote ?', 'Les joueurs qui n’ont pas encore parlé ne donneront pas d’indice ce tour-ci.', () => commit(s => J.toVote(s)), 'Voter'); break;
      case 'vote': commit(s => J.vote(s, myId, el.dataset.id)); break;
      case 'closevote': confirmThen('Clore le vote ?', 'On compte les votes déjà faits.', () => commit(s => J.closeVote(s)), 'Clore'); break;
      case 'guess': { const t = ui.guess.trim(); if (!t) return toast('Écris un mot.'); commit(s => J.guess(s, myId, t)); break; }
      case 'skipguess': confirmThen('Le Fantôme abandonne ?', 'À utiliser si le Fantôme n’a plus son téléphone.', () => commit(s => J.guess(s, null, '', true)), 'Passer'); break;
      case 'skipask': confirmThen('Proposer de changer de mot ?', 'Tout le monde vote. Si la majorité accepte, une nouvelle paire est tirée et chacun garde son rôle.', () => { const fx = FIX; commit(s => J.skipPropose(s, myId, null, fx)); }, 'Proposer'); break;
      case 'skipyes': { const fx = FIX; commit(s => J.skipVote(s, myId, true, null, fx)); break; }
      case 'skipno': commit(s => J.skipVote(s, myId, false)); break;
      case 'nextlap': commit(s => J.nextLap(s, null, FIX)); break;
      case 'lobby': commit(s => J.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la manche ?', 'Personne ne marque de points pour cette manche.', () => commit(s => J.toLobby(s)), 'Arrêter'); break;
    }
  }

  if (window.Solo) Solo.init({ esc, av, toast, render, fix: () => FIX, confirmThen });
  // démarrage : lien #CODE ou dernière partie
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6 && window.Solo && Solo.on) Solo.act('squit');
  if (window.Solo && Solo.on) render();
  else if (h.length >= 4 && h.length <= 6) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__fs = { get state() { return S; }, myId };
}
