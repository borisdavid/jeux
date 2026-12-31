/* Meurtre au Château de Brume-Verre — interface téléphone (invités et animateur). État synchronisé par sync.js. */
{
  const C = window.Chateau, H = window.CHATEAU;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('brume.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('brume.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myDev = qs.get('id') || store.get('id', null);
  if (!myDev) { myDev = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myDev); }

  // bulle de discussion juste au-dessus des onglets, là où elle ne cache aucun bouton
  try { if (!localStorage.getItem('jeux.chat.pos.chateau')) localStorage.setItem('jeux.chat.pos.chateau', '{"x":0.86,"y":0.84}'); } catch (e) {}

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, tab: 'soir', open: false, pref: store.get('pref', '') };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const now = () => Sync.now();
  const me = () => S && C.byDev(S, myDev);
  const isHost = () => S && S.hostId === myDev;
  const isMJ = () => S && C.isMJ(S, myDev);
  const P = id => C.perso(S, id) || H.PERSOS[0];
  const nm = id => esc(C.nameOf(S, id));
  const first = id => { const p = C.player(S, id); return p ? p.name : '?'; };
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const lower = s => s[0].toLowerCase() + s.slice(1);
  const traits = c => ['Aile ' + (c.a ? 'Ouest' : 'Est'), c.m ? 'Gants' : 'Mains nues', c.b ? 'Bottes' : 'Souliers'];
  const phaseKey = () => S && S.game ? S.game.phase + S.game.act : '';
  const PHASE = { fiches: 'Prologue', soiree: 'Soirée', conseil: 'Conseil', vote: 'Vote', verdict: 'Verdict', final: 'Dernière accusation', epilogue: 'Épilogue' };

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3500);
  }
  const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- Carnet personnel (reste sur ce téléphone) ---------- */
  const notesKey = () => 'notes.' + code + '.' + (S ? S.parties : 0);
  const notes = () => store.get(notesKey(), {});
  function setNote(id, v) { const n = notes(); if (n[id] === v || !v) delete n[id]; else n[id] = v; store.set(notesKey(), n); }

  /* ---------- Synchronisation ---------- */
  function onState(s) {
    if (!s || !s.code) {
      if (S) { toast('La partie a été fermée.'); leave(); return; }
      if (pendingCreate) { const c = pendingCreate; pendingCreate = null; room.set(c); return; }
      toast('Partie introuvable : vérifie le code.'); leave(); return;
    }
    if (pendingCreate) {
      if (s.hostId !== myDev) { const n = pendingCreate.hostName; pendingCreate = null; createRoom(n); return; }
      pendingCreate = null;
    }
    const old = S; S = s;
    if (window.Chat) Chat.me(me() ? me().id : myDev);
    effects(old, S);
    if (pendingName && !me() && !isHost()) {
      const n = pendingName; pendingName = null;
      commit(st => { C.join(st, myDev, n, ui.pref, now()); }).then(ok => { if (!ok) render(); });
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
  function createRoom(name) { const c = newCode(); enterRoom(c, null, C.newRoom(c, myDev, name, Date.now())); }
  function enterRoom(c, asName, create) {
    if (room) room.close();
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null; connected = false;
    ui.tab = 'soir'; ui.open = false; ui.sheet = null;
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
    S = null; code = null; connected = false; ui.sheet = null; pendingCreate = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    render();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (code && room) room.reconnect(); }
    else if (ui.open) { ui.open = false; render(); } // la fiche se recachette quand on range le téléphone
  });

  function effects(a, b) {
    const ga = a && a.game, gb = b && b.game, m = me();
    if (!gb) { ui.open = false; return; }
    if (!ga || ga.phase !== gb.phase || ga.act !== gb.act) {
      ui.open = false; ui.sheet = null; ui.pick = {}; if (a) vib([60, 40, 60]);
      ui.tab = 'soir'; ui.top = true;
    }
    if (!ga || !m) return;
    if (gb.claims.some(c => c.to === m.id) && !ga.claims.some(c => c.to === m.id)) { vib(80); }
    if (gb.dead[m.id] && !ga.dead[m.id]) vib([200, 100, 200, 100, 400]);
    if (gb.ann && gb.ann.t !== (ga.ann && ga.ann.t)) vib(120);
    if (ui.open && C.isWolf(gb, m.id) && gb.den.length && (!ga.den.length || ga.den[ga.den.length - 1].t !== gb.den[gb.den.length - 1].t)) vib(40);
  }

  /* ---------- Horloge : chrono affiché, billets mortels à remettre ---------- */
  let tickAt = 0;
  function updClock(t) {
    document.querySelectorAll('[data-until]').forEach(el => {
      const left = +el.dataset.until - t;
      el.textContent = left > 0 ? mmss(left) : (el.dataset.late || '0:00');
      if (el.classList.contains('clock')) el.classList.toggle('late', left <= 0);
    });
  }
  setInterval(() => {
    if (!S || !S.game) return;
    const t = now();
    updClock(t);
    if (C.due(S, isHost() ? t : t - 2000 - Math.random() * 3000) && t - tickAt > 4000) { tickAt = t; commit((s, n) => s.game && C.deliver(s, n) ? undefined : false); }
  }, 500);

  /* ---------- Rendu : on ne touche au DOM que s'il change, jamais sous un doigt, et on garde la saisie en cours ---------- */
  let lastHtml = '', pressing = 0, waiting = false;
  addEventListener('pointerdown', () => { pressing = Date.now(); }, true);
  ['pointerup', 'pointercancel'].forEach(e => addEventListener(e, () => setTimeout(() => { pressing = 0; if (waiting) { waiting = false; render(); } }, 60), true));
  function render() {
    if (pressing && Date.now() - pressing < 1500) { waiting = true; return; }
    let h;
    if (!code) h = home();
    else if (!S) h = `${topbar()}<div class="wrap"><p class="mut ctr" style="margin-top:60px">La brume se lève sur ${esc(code)}…</p></div>`;
    else if (!me() && !isHost()) h = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else if (!S.game) h = topbar() + `<div class="wrap">${lobby()}</div>`;
    else h = topbar() + `<div class="wrap tabbed">${gameView()}</div>${tabs()}${deathView()}`;
    if (ui.sheet) h += `<div class="sheet-bg" data-a="close"><div class="sheet" role="dialog" aria-modal="true">${sheet()}</div></div>`;
    h = h.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
    if (h === lastHtml) return;
    const keep = {}; $app.querySelectorAll('input,textarea').forEach(i => { if (i.id && i.type !== 'hidden') keep[i.id] = i.value; });
    const f = document.activeElement, fid = f && $app.contains(f) && f.id, sel = fid && f.selectionStart;
    const sh = $app.querySelector('.sheet'), st = sh ? sh.scrollTop : 0, y = scrollY;
    const same = !!sh && !!ui.sheet && ui.sheetK === ui.sheet.k;
    ui.sheetK = ui.sheet && ui.sheet.k;
    lastHtml = h; $app.innerHTML = h;
    for (const id in keep) { const i = document.getElementById(id); if (i && !i.dataset.fresh) i.value = keep[id]; }
    if (fid) { const i = document.getElementById(fid); if (i) { i.focus({ preventScroll: true }); try { i.setSelectionRange(sel, sel); } catch (e) {} } }
    const s2 = $app.querySelector('.sheet'); if (s2 && same) s2.scrollTop = st;
    if (ui.top) { ui.top = false; scrollTo(0, 0); } else if (scrollY !== y) scrollTo(0, y);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    updClock(now());
  }
  const clearInput = id => { const i = document.getElementById(id); if (i) i.value = ''; };

  function topbar() {
    const g = S && S.game;
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${g ? `<span class="pill">${g.act && g.phase !== 'epilogue' && g.phase !== 'final' ? 'Acte ' + g.act + '/' + g.acts + ' · ' : ''}${PHASE[g.phase]}</span>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }
  const who = (id, o) => { // une ligne d'invité
    o = o || {}; const p = C.player(S, id), c = P(id), g = S.game, dead = g && g.dead[id];
    return `<button class="who ${o.on ? 'on' : ''} ${dead && !o.live ? 'dead' : ''}" data-a="${o.a || 'who'}" data-id="${id}" ${o.d ? `data-d="${o.d}"` : ''} ${o.on != null ? `aria-pressed="${!!o.on}"` : ''}>${portrait(p.c)}<span class="grow"><b>${esc(c.n)}</b><span class="mut">${esc(p.name)}${me() && me().id === id ? ' (toi)' : ''}${o.sub ? ' · ' + o.sub : ''}</span></span>${o.end || ''}</button>`;
  };

  /* ---------- Accueil et salon ---------- */
  const prefChips = () => `<div class="lab">Tu préfères un personnage…</div><div class="chips">${[['f', 'Féminin'], ['m', 'Masculin'], ['', 'Peu importe']].map(([v, l]) => `<button class="chip ${ui.pref === v ? 'on' : ''}" aria-pressed="${ui.pref === v}" data-a="pref" data-v="${v}">${l}</button>`).join('')}</div>`;
  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase(), inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Meurtre au Château de Brume-Verre</h1><p>Le commissaire-priseur est mort empoisonné. Des loups-garous sont parmi vous, et tout le monde cache quelque chose.</p></div>
      ${inv ? `<div class="panel invite"><div class="mut">Tu es invité·e au château</div><div class="bigcode">${esc(inv)}</div>
        <label for="nm">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille" data-enter="join"><input id="jc" type="hidden" value="${esc(inv)}">${prefChips()}
        <button class="btn-main" data-a="join" style="margin-top:16px">Rejoindre la soirée</button></div>
      <button class="linkish" data-a="create">Pas invité·e ? Créer une nouvelle soirée</button>` : `
      <div class="panel"><label for="nm" style="margin-top:0">Ton prénom</label><input id="nm" maxlength="18" autocomplete="given-name" value="${esc(name)}" placeholder="ex. Camille"></div>
      <div class="panel"><div class="opt-t">Rejoindre des amis</div><p class="opt-d">Entre le code de leur soirée, ou ouvre le lien reçu.</p><div class="row"><input id="jc" aria-label="Code de la soirée" maxlength="6" autocapitalize="characters" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:.14em;font-weight:700"><button class="btn-main" data-a="join" style="flex:none;width:auto">Rejoindre</button></div></div>
      <div class="or">ou</div>
      <div class="panel"><div class="opt-t">Nouvelle soirée</div><p class="opt-d">Tu l’organises, puis tu invites les autres avec le lien ou le QR code.</p><button class="btn-main" data-a="create">Organiser une soirée</button></div>`}
      <button class="btn-line" data-a="rules">Comment ça se joue ?</button>
      <p class="mut small ctr">De ${C.MINP} à ${C.MAXP} invités, idéal autour de 20. Compter 1 h 30 à 2 h 30.</p></div>`;
  }
  function joinForm() {
    return `<div class="panel" style="margin-top:24px"><h2>Entrer au château</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">${prefChips()}
      <button class="btn-main" data-a="joinname" style="margin-top:16px">Entrer</button>
      <p class="mut small">${plural(S.players.length, 'invité')} déjà là. ${S.game ? 'La soirée a commencé : tu arriveras en retard, avec un personnage innocent.' : ''}</p></div>
      ${S.players.length ? '<button class="btn-line" data-a="reclaimask">J’étais déjà là : reprendre ma place</button>' : ''}
      <button class="linkish" data-a="takehostask">Reprendre l’animation de la soirée</button>`;
  }
  function lobby() {
    const n = S.players.length, m = me(), st = C.cfg(S);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" aria-pressed="${String(cur) === String(v)}" data-a="set" data-k="${a}" data-v="${v}">${label}</button>`;
    const pc = C.PACE[st.pace], mins = pc.s ? Math.round((pc.s + pc.c + 5) * st.acts / 10) * 10 + 10 : 0;
    let h = '';
    if (m) { const c = P(m.id);
      h += `<div class="panel ctr"><div class="sc">Tu incarneras</div>${portrait(m.c, 'big')}<h2 style="margin-top:12px">${esc(c.n)}</h2><p class="tale">${esc(c.t)}</p><p><b>Costume (facultatif) :</b> ${esc(c.cos)}</p>
        <button class="btn-line" data-a="persos">Choisir un autre personnage</button><p class="mut small">Ton rôle secret arrive quand la soirée commence.</p></div>`; }
    h += `<div class="panel ctr"><div class="sc">L’invitation</div><p class="disp" style="font-size:30px;margin:4px 0">Code ${esc(S.code)}</p><img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div>
        <p class="mut small">Envoie le lien quelques jours avant : chacun découvre son personnage et peut préparer son costume.</p></div>
      <h2>Les invités (${n})</h2>${S.players.map(p => who(p.id)).join('') || '<p class="mut">Personne pour l’instant. La brume, sans doute.</p>'}`;
    if (isHost()) h += `<h2>Organisation</h2><div class="panel">
        <div class="lab" style="margin-top:0">Toi</div><div class="chips"><button class="chip ${m ? '' : 'on'}" aria-pressed="${!m}" data-a="mj" data-v="1">J’anime sans jouer</button><button class="chip ${m ? 'on' : ''}" aria-pressed="${!!m}" data-a="mj" data-v="0">J’anime et je joue</button></div>
        <p class="mut small">${m ? 'Tu fais avancer la soirée sans rien voir des rôles.' : 'Tu connais tous les rôles, tu lis les textes et tu donnes le rythme.'}</p>
        <div class="lab">Nombre d’actes (un vote par acte)</div><div class="chips">${C.ACTS.map(v => chip('acts', v, st.acts, v)).join('')}</div>
        <div class="lab">Rythme</div><div class="chips">${Object.keys(C.PACE).map(v => chip('pace', v, st.pace, C.PACE[v].n)).join('')}</div>
        <p class="mut small">${pc.s ? pc.s + ' min de soirée puis ' + pc.c + ' min de conseil par acte, soit environ ' + (mins >= 60 ? Math.floor(mins / 60) + ' h ' + (mins % 60 ? mins % 60 : '') : mins + ' min') + ' en tout. Rien n’avance tout seul : c’est toi qui passes à la suite.' : 'Tu passes à la suite quand tu le sens.'}</p>
        <div class="lab">Loups-garous</div><div class="chips">${C.WOLVES.map(v => chip('wolves', v, st.wolves, v || 'Auto' + (n >= C.MINP ? ' (' + C.nbWolves({ settings: { wolves: 0 } }, n) + ')' : ''))).join('')}</div></div>
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? 'Distribuer les rôles' : 'Il faut au moins ' + C.MINP + ' invités'}</button>`;
    else h += `<p class="mut ctr" style="margin-top:20px">${esc(S.hostName)} lancera la soirée.</p>`;
    return h;
  }

  /* ---------- En jeu ---------- */
  function tabs() {
    const g = S.game; if (g.phase === 'epilogue') return '';
    const m = me(), t = (k, l, n) => `<button class="${ui.tab === k ? 'on' : ''}" ${ui.tab === k ? 'aria-current="page"' : ''} data-a="tab" data-v="${k}">${l}${n ? '<span class="n" aria-label="nouveau"></span>' : ''}</button>`;
    return `<nav class="tabs"><div>${t('soir', isMJ() ? 'Pupitre' : 'Soirée', m && ui.tab !== 'soir' && g.claims.some(c => c.to === m.id))}${t('fiche', m ? 'Ma fiche' : 'Dossier')}${t('gens', 'Invités')}${t('ind', 'Indices', g.ind.length > (ui.seen || 0) && ui.tab !== 'ind')}</div></nav>`;
  }
  function gameView() {
    const g = S.game;
    if (g.phase === 'epilogue') return epilogue();
    if (ui.tab === 'fiche') return me() ? fiche() : dossier();
    if (ui.tab === 'gens') return people();
    if (ui.tab === 'ind') { ui.seen = g.ind.length; return clues(); }
    return evening();
  }
  const clueCard = c => { const x = C.clue(S, c); return `<div class="clue pop"><div class="sc">${esc(x.t)}</div><p class="tale">${esc(x.x)}</p><strong>${esc(x.s)}</strong></div>`; };
  const timer = g => { const d = C.span(g); return d ? `<div class="clock" data-until="${g.t0 + d}" data-late="C’est l’heure"></div>` : ''; };

  function deathsOf(act) { const g = S.game; return Object.keys(g.dead).filter(id => g.dead[id].act === act && g.dead[id].how !== 'vote'); }
  function gazette(g) {
    const d = deathsOf(g.act), L = g.log.filter(l => l.act === g.act); let h = '';
    d.forEach(id => { h += `<div class="alert"><b>${nm(id)}</b> ${g.dead[id].how === 'depart' ? 'a quitté le château' + (C.isWolf(g, id) ? '. C’était un loup-garou.' : '. C’était un invité innocent.') : 'a été dévoré·e par la meute. Son innocence ne fait plus aucun doute.'}</div>`; });
    if (!d.length) h += '<div class="good">Personne n’est mort pendant cet acte. C’en est presque suspect.</div>';
    if (L.length) h += `<div class="panel"><div class="sc">La gazette du château</div>${L.map(l => `<p>${l.k === 'vol' ? 'On a dérobé <b>' + esc(P(l.x).o) + '</b> à ' + nm(l.x) + '.' : 'Quelqu’un connaît le secret de <b>' + nm(l.x) + '</b> et compte s’en servir.'}</p>`).join('')}</div>`;
    return h;
  }
  function hostBox() {
    if (!isHost()) return '';
    const g = S.game, k = Object.keys(g.ready).length, nv = Object.keys(g.votes).length, na = C.alive(S).length;
    const L = {
      fiches: ['Ouvrir la soirée', 'Quand tout le monde a lu sa fiche (' + k + '/' + S.players.length + ').'],
      soiree: ['Réunir le conseil', 'Fait venir tout le monde, annonce les morts et dévoile deux indices.'],
      conseil: ['Passer au vote', 'Quand le débat s’essouffle.'],
      vote: ['Dépouiller maintenant', nv + ' votes sur ' + na + '. Le dépouillement est automatique quand tout le monde a voté.'],
      verdict: g.outcome || g.act >= g.acts ? ['Dernière accusation', 'Toute la soirée se joue là.'] : ['Ouvrir l’acte ' + (g.act + 1), 'La soirée reprend.'],
      final: ['Révéler la vérité', finalCount() + '. Laisse à chacun le temps de répondre.']
    }[g.phase];
    return `<div class="host"><div class="sc">${isMJ() ? 'À toi, maître de cérémonie' : 'Tu animes'}</div><p class="mut">${L[1]}</p><button class="btn-main" data-a="nextask">${L[0]}</button>
      ${['soiree', 'conseil', 'verdict'].includes(g.phase) ? '<button class="linkish" data-a="annask">Faire une annonce à tout le monde</button>' : ''}</div>`;
  }
  const finalCount = () => { const g = S.game, all = Object.keys(g.roles).filter(id => !(g.dead[id] && (g.dead[id].how === 'depart' || g.dead[id].left))); return all.filter(id => g.fin.acc[id] && g.fin.rp[id]).length + ' réponses sur ' + all.length; };

  function evening() {
    const g = S.game, m = me(), dead = m && g.dead[m.id]; let h = '';
    if (g.ann && g.ann.t >= g.t0 && now() - g.ann.t < 600000) h += `<div class="panel"><div class="sc">Annonce</div><p class="disp" style="font-size:22px">${esc(g.ann.x)}</p></div>`;
    if (m) g.claims.filter(c => c.to === m.id).forEach(c => { h += `<div class="panel"><p><b>${esc(H.SCENES[c.i][1].replace('{moi}', C.nameOf(S, c.from)))}</b></p><div class="row"><button class="btn-soft" data-a="ans" data-id="${c.from}" data-v="1">Oui, c’est vrai</button><button class="btn-soft" data-a="ans" data-id="${c.from}" data-v="0">Non</button></div></div>`; });
    if (m) g.log.filter(l => l.x === m.id && l.act === g.act).forEach(l => { h += `<div class="alert">${l.k === 'vol' ? 'On t’a volé <b>' + esc(P(m.id).o) + '</b> ! Fais un scandale, c’est de circonstance.' : 'Quelqu’un connaît ton secret et te fait chanter. À toi de découvrir qui.'}</div>`; });
    if (dead) h += `<div class="panel"><div class="sc">Tu es un fantôme</div><p>Tu ne votes plus et tu gardes pour toi ce que tu sais. Mais tu peux encore finir ton objectif, errer, soupirer, et parier sur l’Empoisonneur à la fin.</p></div>`;
    if (g.phase === 'fiches') {
      h += `<h1 style="font-size:36px;margin:10px 0">Une vente, un verre, un mort</h1><p class="tale">${esc(H.PROLOGUE)}</p>`;
      if (m) h += g.ready[m.id] ? '<p class="mut ctr">Tu es prêt·e. Entre dans la peau de ton personnage en attendant.</p>' : `<button class="btn-main" data-a="gofiche">Lire ma fiche secrète</button>`;
      return h + hostBox();
    }
    if (g.phase === 'soiree') {
      h += timer(g) + `<p class="tale ctr">${esc(H.NARR.soiree[Math.min(g.act, 5) - 1])}</p>`;
      const D = deathsOf(g.act).filter(id => g.dead[id].how === 'loup');
      if (D.length) h += `<div class="alert">${D.map(id => `<b>${nm(id)}</b>`).join(', ')} : retrouvé·e sans vie.</div>`;
      if (m && !dead) h += `<div class="panel"><div class="sc">Pendant la soirée</div><p>Présente-toi avec le nom de ton personnage et compare les alibis : qui était où, qui buvait quoi ?</p><p>Travaille à ton objectif personnel, il est sur ta fiche.</p><p>Regarde ton téléphone de temps en temps : un billet peut t’attendre.</p></div>`;
      return h + hostBox();
    }
    if (g.phase === 'conseil') {
      ui.seen = g.ind.length;
      h += `<h1 style="font-size:36px;margin:10px 0">Le conseil</h1><p class="tale">${esc(H.NARR.conseil)}</p>${gazette(g)}<h2>Les indices de l’acte ${g.act}</h2>${g.ind.filter(c => c.act === g.act).map(clueCard).join('')}${timer(g)}`;
      return h + hostBox();
    }
    if (g.phase === 'vote') {
      h += `<h1 style="font-size:36px;margin:10px 0">Qui enfermer dans la tour ?</h1>`;
      if (!m) h += `<p class="tale">${esc(H.NARR.vote)}</p>`;
      else if (dead) h += '<p class="mut">Les fantômes regardent. Les vivants votent.</p>';
      else {
        const v = g.votes[m.id];
        h += `<p class="mut">Touche un nom. Tu peux changer d’avis tant que tout le monde n’a pas voté. En cas d’égalité, personne n’est enfermé.</p>${C.alive(S).filter(id => id !== m.id).map(id => who(id, { a: 'vote', on: v === id, sub: noteTag(id) })).join('')}
          <button class="btn-line" style="margin-top:10px;${v === '-' ? 'background:var(--flame);color:#2a1c00' : ''}" aria-pressed="${v === '-'}" data-a="vote" data-id="-">Voter blanc</button>`;
      }
      h += `<p class="mut ctr">${Object.keys(g.votes).length} votes sur ${C.alive(S).length}</p>`;
      return h + hostBox();
    }
    if (g.phase === 'verdict') return h + verdict(g) + hostBox();
    return h + finalView(g) + hostBox();
  }
  function verdict(g) {
    const R = g.hist[g.hist.length - 1]; if (!R) return '';
    let h = R.out ? `<div class="${R.wolf ? 'good' : 'alert'} pop ctr">${portrait(C.player(S, R.out).c, 'big')}<h1 style="font-size:34px;margin:12px 0 6px">${nm(R.out)}</h1><p class="disp" style="font-size:22px">${R.wolf ? 'Loup-garou ! La meute perd un croc.' : 'Innocent·e. La meute rit sous cape.'}</p></div>`
      : `<div class="panel ctr"><h1 style="font-size:34px">Personne dans la tour</h1><p>${R.tie ? 'Égalité des voix : le château n’a pas su choisir.' : 'Aucune voix exprimée.'}</p></div>`;
    const ids = Object.keys(R.count).sort((a, b) => R.count[b] - R.count[a]);
    h += `<h2>Qui a voté contre qui</h2>${ids.map(id => `<div class="clue"><strong>${nm(id)} : ${R.count[id]} voix</strong><span class="mut">${Object.keys(R.votes).filter(v => R.votes[v] === id).map(v => esc(first(v))).join(', ')}</span></div>`).join('') || '<p class="mut">Rien à déclarer.</p>'}`;
    if (!g.outcome) h += `<p class="mut ctr">${plural(C.alive(S).length, 'survivant')}. ${g.act >= g.acts ? 'C’était le dernier vote.' : ''}</p>`;
    return h;
  }
  function finalView(g) {
    const m = me(), o = g.outcome;
    let h = `<h1 style="font-size:36px;margin:10px 0">L’aube se lève</h1>`;
    if (o) h += `<div class="${o.camp === 'invites' ? 'good' : 'alert'}"><b>${o.camp === 'invites' ? 'Toute la meute est hors d’état de nuire : les invités ont gagné.' : 'Les loups sont aussi nombreux que les invités : la meute a gagné.'}</b> Reste à désigner l’Empoisonneur et à élire le meilleur rôle.</div>`;
    else h += `<p class="tale">${esc(H.NARR.final)}</p>`;
    if (!m) return h + `<p class="mut">${finalCount()}.</p>`;
    const a = g.fin.acc[m.id], r = g.fin.rp[m.id], ids = Object.keys(g.roles).filter(id => id !== m.id && C.player(S, id));
    const step = (k, title, txt, v) => ui.pick && ui.pick[k] || !v
      ? `<h2>${title}</h2><p class="mut">${txt}</p>${ids.map(id => who(id, { a: 'fin', d: k, on: v === id, live: k === 'rp', sub: k === 'acc' ? noteTag(id) : '' })).join('')}`
      : `<h2>${title}</h2>${who(v, { a: 'finedit', d: k, on: true, live: true, end: '<span>Changer</span>' })}`;
    h += step('acc', 'Qui a versé le poison ?', g.dead[m.id] ? 'Ton pari de fantôme ne compte que pour ton score.' : 'La réponse majoritaire des vivants sera l’accusation du château. Les morts et les prisonniers peuvent être coupables.', a);
    if (a) h += step('rp', 'Qui a le mieux joué son personnage ?', 'Costume, accent, mauvaise foi : récompense le talent.', r);
    if (a && r) h += `<p class="mut ctr">C’est noté. ${finalCount()}.</p>`;
    return h;
  }

  /* ---------- La fiche secrète ---------- */
  function fiche() {
    const g = S.game, m = me(), r = g.roles[m.id], c = P(m.id);
    if (!ui.open) return `<button class="seal" data-a="open" style="margin-top:12px"><i>B</i><span>Briser le sceau</span><small>Personne ne doit lire par-dessus ton épaule</small></button><p class="mut ctr small">La fiche se recachette toute seule quand tu ranges ton téléphone.</p>`;
    const mates = C.wolves(S).filter(x => x !== m.id), psn = g.poison === m.id;
    let h = `<div class="paper pop" style="margin-top:12px">${portrait(m.c, 'big')}<h2 class="ctr" style="margin:12px 0 4px">${esc(c.n)}</h2><p class="ctr">${esc(c.t)}</p><div class="traits" style="justify-content:center">${traits(c).map(t => `<span class="tag">${t}</span>`).join('')}</div>`;
    h += `<section><div class="sc">Ton camp</div>${r.w ? `<h3>${psn ? 'Loup-garou, et c’est toi l’Empoisonneur' : 'Loup-garou'}</h3><p>${psn ? 'Tu as versé le poison. Si le château te nomme à l’aube, la meute risque de tout perdre.' : mates.length ? 'L’Empoisonneur de la meute est ' + nm(g.poison) + '. Protège-le.' : ''}</p>${mates.length ? `<p>Ta meute : ${mates.map(x => '<b>' + nm(x) + '</b>' + (g.dead[x] ? ' (hors jeu)' : '')).join(', ')}.</p>` : '<p>Tu chasses en solitaire.</p>'}`
      : `<h3>Invité innocent</h3><p>Aide le château à démasquer ${C.need(g) > 1 ? C.need(g) + ' loups-garous sur ' + g.nw : 'le loup-garou'}, ou à nommer l’Empoisonneur à l’aube.</p>`}</section>`;
    h += `<section><div class="sc">Ton alibi${r.w ? ' (faux)' : ''}</div>`;
    if (r.w) h += `<p>À 22 h 15 tu étais près du pupitre, mais tu diras que tu étais <b>${H.LIEUX[r.lieu]}</b>. Attention, de vrais témoins y étaient peut-être.</p><p>Tu buvais <b>${H.BOISSONS[r.bois]}</b>.${psn ? ' Un indice pourrait en parler.' : ''} Tu peux prétendre que c’était <b>${H.BOISSONS[r.cov]}</b>, si personne ne t’a vu·e.</p>`;
    else if (r.lieu < 0) h += `<p>Tu es arrivé·e après le meurtre, ta voiture perdue dans la brume. Tu buvais <b>${H.BOISSONS[r.bois]}</b> au goulot pour te réchauffer.</p>`;
    else h += `<p>À 22 h 15, tu étais <b>${H.LIEUX[r.lieu]}</b> et tu buvais <b>${H.BOISSONS[r.bois]}</b>. Ne mens pas là-dessus : c’est ta meilleure défense.</p>`;
    h += '</section>';
    h += `<section><div class="sc">Ce que tu sais</div><p>${r.w ? 'Tu n’as rien vu d’utile, évidemment. Invente un témoignage crédible.' : { vu: () => `<b>${nm(r.tem.x)}</b> était avec toi ${H.LIEUX[r.lieu]} au moment du meurtre. C’est un·e innocent·e, tu en es certain·e.`, boit: () => `Tu as vu <b>${nm(r.tem.x)}</b> boire <b>${H.BOISSONS[r.tem.b]}</b> juste avant le meurtre. Vérifie que cette personne dit la même chose.`, rien: () => esc(H.RIENS[r.tem.i]), retard: () => 'Rien, justement. Mais personne ne peut t’accuser, et ça, ça vaut de l’or.' }[r.tem.k]()}</p></section>`;
    h += `<section><div class="sc">Ton secret</div><p><b>${esc(c.s)}.</b></p><p class="mut small">Si on t’interroge dessus en tête à tête, tu dois lâcher un indice vrai, aussi vague que tu veux.</p></section>`;
    h += `<section><div class="sc">Ton bien le plus précieux</div><p>${esc(c.o[0].toUpperCase() + c.o.slice(1))}. Code : <span class="codev">${r.code}</span></p><p class="mut small">Écris le nom de ton personnage sur un post-it et ce code au dos, puis colle-le sur toi, bien visible. Qui lit ce code peut te voler.${g.log.some(l => l.k === 'vol' && l.x === m.id) ? ' <b>Trop tard, c’est fait.</b>' : ''}</p></section>`;
    h += `<section><div class="sc">Ton objectif personnel ${goalTag(m.id)}</div>${goal(g, m.id)}</section>`;
    if (r.w && !g.dead[m.id]) h += den(g, m.id);
    if (g.phase === 'fiches') h += `<button class="btn-wax" style="margin-top:14px" data-a="ready">${g.ready[m.id] ? 'Recacheter ma fiche' : 'J’ai tout lu, je suis prêt·e'}</button>`;
    else h += '<button style="margin-top:14px;width:100%" data-a="open">Recacheter ma fiche</button>';
    return h + '</div>';
  }
  function goalTag(id) {
    const g = S.game, o = g.roles[id].obj; if (!o) return '';
    if (o.k === 'protege') return g.dead[o.x] ? '<span class="tag red">Échoué</span>' : '<span class="tag">En cours</span>';
    if (o.k === 'perte') return C.goalDone(S, id) ? '<span class="tag ok">Accompli</span>' : '<span class="tag">En cours</span>';
    return o.done ? '<span class="tag ok">Accompli</span>' : '<span class="tag">En cours</span>';
  }
  const goalText = id => { const g = S.game, o = g.roles[id].obj; if (!o) return 'Aucun.'; const x = '<b>' + nm(o.x) + '</b>'; return {
    vol: () => `Vole <b>${esc(P(o.x).o)}</b> à ${x}.`, chantage: () => `Fais chanter ${x} : découvre son secret.`, protege: () => `Tu as une dette envers ${x} : cette personne doit être encore en jeu à l’aube.`,
    perte: () => `${x} t’a humilié·e autrefois. Débrouille-toi pour que cette personne soit éliminée avant l’aube, peu importe comment.`, scene: () => esc(H.SCENES[o.i][0]).replace('{x}', x) }[o.k](); };
  // la même chose à l'infinitif, pour parler de quelqu'un d'autre (dossier, épilogue)
  const goalShort = id => { const o = S.game.roles[id].obj; if (!o) return ''; const x = '<b>' + nm(o.x) + '</b>'; return {
    vol: () => `Voler <b>${esc(P(o.x).o)}</b> à ${x}.`, chantage: () => `Découvrir le secret de ${x}.`, protege: () => `Garder ${x} en jeu jusqu’à l’aube.`, perte: () => `Voir ${x} hors jeu avant l’aube.`,
    scene: () => 'Défi : ' + esc(lower(H.SCENES[o.i][0])).replace('{x}', x) }[o.k](); };
  function goal(g, id) {
    const o = g.roles[id].obj; if (!o) return '<p>Aucun.</p>';
    let h = `<p style="font-size:19px">${goalText(id)}</p>`;
    if (o.done || o.k === 'protege' || o.k === 'perte') return h;
    const on = ['soiree', 'conseil', 'verdict'].includes(g.phase);
    if (o.k === 'vol') {
      const left = o.ta === g.act ? C.TRIES - o.tn : C.TRIES;
      h += `<p class="mut small">Le code à 3 chiffres est au dos de son post-it : lis-le sans te faire prendre, ou négocie. ${plural(left, 'essai')} pour cet acte.</p>`;
      if (on) h += `<div class="row"><input id="vc" aria-label="Code à 3 chiffres" inputmode="numeric" maxlength="3" placeholder="000" data-enter="steal" style="letter-spacing:.2em;font-weight:800"><button data-a="steal" ${left ? '' : 'disabled'}>Voler</button></div>`;
    } else if (o.k === 'chantage') {
      const used = o.ta === g.act;
      h += `<p class="mut small">Interroge cette personne et son entourage, puis choisis le bon secret. ${used ? 'Raté pour cet acte : nouvelle tentative au prochain.' : 'Une seule tentative par acte.'}</p>`;
      if (on && !used) h += C.secretChoices(S, id).map(c => `<button class="opt" data-a="black" data-id="${c}">${esc(H.PERSOS[c].s)}</button>`).join('');
    } else {
      const sent = g.claims.some(c => c.from === id);
      h += `<p class="mut small">Quand c’est fait, l’appli demandera confirmation à cette personne. Ne lui dis pas que c’est ton objectif.${o.no && !sent ? ' <b>Elle a répondu non la dernière fois.</b>' : ''}</p>`;
      if (on) h += `<button style="width:100%" data-a="claim" ${sent ? 'disabled' : ''}>${sent ? 'Confirmation demandée…' : 'C’est fait'}</button>`;
    }
    return h;
  }
  function den(g, id) {
    const left = C.bitesLeft(S);
    let h = `<div class="den"><div class="sc">La tanière</div>`;
    if (g.phase === 'soiree') h += left ? `<p>La meute peut encore faire <b>${plural(left, 'victime')}</b> pendant cet acte.</p><button class="btn-wax" data-a="biteask">Éliminer quelqu’un</button>` : '<p>La meute est repue jusqu’au prochain acte.</p>';
    else h += '<p>On ne chasse que pendant la soirée, quand tout le monde circule.</p>';
    const pend = g.pend.filter(x => !g.dead[x.v]); if (pend.length) h += `<p>Billet en route pour ${pend.map(x => nm(x.v)).join(', ')}.</p>`;
    if (g.nw > 1) h += `${g.den.length ? '<p class="mut small" style="margin-top:12px">Messages de la meute</p>' : ''}${g.den.map(x => `<p class="msg"><b>${esc(first(x.p))} :</b> ${esc(x.x)}</p>`).join('')}<div class="row" style="margin-top:8px"><input id="hw" aria-label="Message à la meute" maxlength="160" placeholder="Écrire à la meute" data-enter="howl" autocomplete="off"><button data-a="howl">Hurler</button></div>`;
    return h + '</div>';
  }

  /* ---------- Invités, indices, dossier ---------- */
  function noteTag(id) { const n = notes()[id]; return n === 's' ? '<b>suspect</b>' : n === 'i' ? 'innocenté' : ''; }
  function status(id) {
    const g = S.game, d = g.dead[id]; if (!d) return '';
    const w = C.isWolf(g, id);
    return `<span class="tag ${w ? 'red' : ''}">${w ? 'Loup' : 'Innocent'}</span>`;
  }
  function people() {
    const g = S.game, A = S.players.filter(p => !g.dead[p.id]), D = S.players.filter(p => g.dead[p.id]);
    const line = p => who(p.id, { sub: traits(P(p.id)).join(', ') + (noteTag(p.id) ? ' · ' + noteTag(p.id) : ''), end: status(p.id) });
    return `<h2>Encore en jeu (${A.length})</h2><p class="mut">Touche quelqu’un pour lire sa présentation et prendre des notes. Tes notes restent sur ton téléphone.</p>${A.map(line).join('')}${D.length ? `<h2>Hors jeu (${D.length})</h2>${D.map(line).join('')}` : ''}`;
  }
  function clues() {
    const g = S.game; if (!g.ind.length) return '<h2>Les indices</h2><p class="mut">Rien encore. Deux indices seront dévoilés à chaque conseil.</p>';
    let h = ''; for (let a = g.act; a >= 1; a--) { const L = g.ind.filter(c => c.act === a); if (L.length) h += `<h2>Acte ${a}</h2>` + L.map(clueCard).join(''); }
    return h;
  }
  function dossier() {
    const g = S.game;
    const line = id => { const r = g.roles[id]; return `<div class="clue"><div class="row" style="align-items:flex-start">${portrait(C.player(S, id).c)}<div class="grow"><h3>${nm(id)} ${g.dead[id] ? '<span class="tag">hors jeu</span>' : ''}</h3><p>${r.w ? `<span class="tag red">${g.poison === id ? 'Empoisonneur' : 'Loup'}</span> ` : ''}${goalShort(id)} ${goalTag(id)}</p><p class="mut small">${r.lieu < 0 ? 'Retardataire' : (r.w ? 'Prétend être ' : 'Était ') + H.LIEUX[r.lieu]}, buvait ${H.BOISSONS[r.bois]}. Secret : ${esc(lower(P(id).s))}.</p></div></div></div>`; };
    const W = C.wolves(S);
    return `<h2>Dossier confidentiel</h2><p class="mut">Toi seul·e vois cette page. Ne la laisse pas traîner.</p><h2>La meute</h2>${W.map(line).join('')}
      <div class="panel"><p>Victimes possibles pour cet acte : ${C.bitesLeft(S)}. ${g.pend.length ? 'Billet en route pour ' + g.pend.map(x => nm(x.v)).join(', ') + '.' : ''}</p></div>
      <h2>Les invités</h2>${S.players.filter(p => g.roles[p.id] && !g.roles[p.id].w).map(p => line(p.id)).join('')}`;
  }

  /* ---------- La mort, plein écran ---------- */
  function deathView() {
    const g = S.game, m = me(), d = m && g.dead[m.id];
    if (!d || d.how !== 'loup' || d.ack || g.phase === 'epilogue') return '';
    return `<div class="death" role="alertdialog" aria-label="Tu es mort"><p class="disp" style="font-size:22px">${d.mode === 'clin' ? 'Ce clin d’œil n’avait rien d’amical.' : 'Un billet glissé dans ta poche : « Ce soir, c’est toi. »'}</p><h1>Tu es mort·e</h1>
      <p>Finis ta phrase, puis effondre-toi de la façon la plus théâtrale possible. Ne révèle à personne qui t’a tué·e, même si tu le sais.</p>
      ${d.mode === 'clin' ? `<p><b>As-tu vraiment vu le clin d’œil ?</b> Le loup gagne un point s’il a pris ce risque.</p><button class="btn-main" data-a="ack" data-v="1">Oui, je l’ai vu</button><button class="btn-soft" data-a="ack" data-v="0">Non, rien vu</button>` : '<button class="btn-main" data-a="ack">Je m’effondre</button>'}</div>`;
  }

  /* ---------- Épilogue ---------- */
  function epilogue() {
    const g = S.game, R = g.res, m = me(), win = R.camp === 'invites', W = C.wolves(S);
    const why = { meute: 'Toute la meute a été mise hors d’état de nuire.', nombre: 'Les loups étaient aussi nombreux que les invités : le château est à eux.', objectifs: win ? 'Les invités ont ' + [R.a && 'démasqué plus de la moitié de la meute', R.b && 'nommé l’Empoisonneur'].filter(Boolean).join(' et ') + '.' : 'Ni l’Empoisonneur nommé, ni assez de loups démasqués : les invités étaient plus nombreux, mais ils ont échoué.' }[R.why];
    const D = { camp: 'camp vainqueur', obj: 'objectif', alive: 'en vie', vote: 'votes justes', poison: 'Empoisonneur trouvé', wink: 'clins d’œil', role: 'voix pour le rôle' };
    let h = `<div class="${win ? 'good' : 'alert'} ctr pop"><div class="sc">Épilogue</div><h1 style="font-size:40px">${win ? 'Le château est sauvé' : 'La meute triomphe'}</h1><p>${why}</p></div>
      <h2>L’Empoisonneur</h2>${who(g.poison, { live: true, end: '<span class="tag red">Coupable</span>' })}<p class="mut">${R.accused ? (R.b ? 'Le château a vu juste.' : 'Le château a accusé à tort ' + nm(R.accused) + '.') : 'Le château n’a pas su se mettre d’accord sur un nom.'}</p>
      ${W.length > 1 ? `<h2>Le reste de la meute</h2>${W.filter(x => x !== g.poison).map(x => who(x, { live: true, sub: g.dead[x] ? 'hors jeu à l’acte ' + g.dead[x].act : 'jamais démasqué' })).join('')}` : ''}
      <h2>${R.title.length > 1 ? 'Les plus fidèles à leur rôle' : 'Le plus fidèle à son rôle'}</h2><div class="panel ctr pop">${R.title.map(id => `${portrait(C.player(S, id).c, 'big')}<h2 style="margin:10px 0 0">${nm(id)}</h2><p>${plural(R.pts[id], 'point')}${R.role[id] ? ', ' + R.role[id] + ' voix pour son interprétation' : ''}</p>`).join('')}</div>
      <h2>Tous les comptes</h2>${R.order.map((id, i) => `<div class="clue"><strong>${i + 1}. ${nm(id)} : ${plural(R.pts[id], 'point')}</strong><span class="mut">${Object.keys(R.det[id]).map(k => D[k] + ' +' + R.det[id][k]).join(', ') || 'Rien, avec panache'}</span><p style="margin-bottom:0">${goalShort(id)} ${C.goalDone(S, id) ? '<span class="tag ok">Accompli</span>' : '<span class="tag">Manqué</span>'}</p><p class="mut small" style="margin:4px 0 0">Secret : ${esc(lower(P(id).s))}.</p></div>`).join('')}`;
    if (isHost()) h += `<button class="btn-main" style="margin-top:16px" data-a="lobby">Préparer une autre soirée</button>`;
    return h;
  }

  /* ---------- Panneaux ---------- */
  const RULES = () => `<h2>Comment ça se joue</h2>
    <p><b>L’histoire.</b> Pendant une vente aux enchères secrète, le commissaire-priseur a été empoisonné. Des loups-garous (3 pour une vingtaine d’invités) se cachent parmi vous. L’un d’eux est l’Empoisonneur.</p>
    <p><b>Ta fiche.</b> Elle contient ton camp, ton alibi, ce que tu as vu, ton secret et un objectif personnel : voler un objet, faire chanter quelqu’un, obtenir une danse… Garde-la pour toi.</p>
    <p><b>Le post-it.</b> Écris devant le nom de ton personnage, au dos le code de ton objet, et porte-le sur toi, visible, toute la soirée. Pour voler quelqu’un, il faut lire le dos du sien sans se faire prendre.</p>
    <p><b>La soirée.</b> On discute, on boit, on enquête, dans la peau de son personnage. Les loups éliminent discrètement quelqu’un, d’un vrai clin d’œil ou d’un billet envoyé par l’appli. La victime l’apprend sur son téléphone et s’effondre.</p>
    <p><b>Le conseil.</b> Tout le monde se réunit. Les morts sont annoncées, deux indices sont dévoilés, on débat.</p>
    <p><b>Le vote.</b> Chacun désigne en secret une personne à enfermer. Son camp est révélé, puis la soirée reprend.</p>
    <p><b>Mentir ?</b> Les loups mentent autant qu’ils veulent. Les invités disent la vérité sur leur alibi et leur boisson, mais peuvent refuser de répondre. Sur ton secret, si on t’interroge en tête à tête, tu dois lâcher un indice vrai, même très vague. Personne ne montre sa fiche.</p>
    <p><b>Les fantômes</b> ne votent plus et ne disent pas ce qu’ils savent. Ils peuvent encore remplir leur objectif.</p>
    <p><b>Qui gagne ?</b> Si toute la meute est éliminée, les invités gagnent aussitôt. Si les loups deviennent aussi nombreux que les invités, la meute gagne. Sinon, à l’aube, les invités l’emportent s’ils ont rempli au moins un de leurs deux objectifs : avoir démasqué plus de la moitié de la meute, ou nommer l’Empoisonneur.</p>
    <p><b>Le plus fidèle à son rôle.</b> À la fin, chacun vote pour la meilleure interprétation (+${C.PTS.role} par voix). S’ajoutent : camp vainqueur +${C.PTS.camp}, objectif personnel +${C.PTS.obj}, Empoisonneur trouvé +${C.PTS.poison}, survie +${C.PTS.alive}, chaque vote contre un loup +${C.PTS.vote}, chaque vrai clin d’œil +${C.PTS.wink}. Le meilleur total remporte le titre.</p>
    <button class="btn-soft" data-a="close">Compris</button>`;
  function sheet() {
    const s = ui.sheet, g = S && S.game, m = me();
    if (s.k === 'rules') return RULES();
    if (s.k === 'menu') return `<h2>Soirée ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la soirée</button><button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${isHost() && g && g.phase !== 'epilogue' ? '<button class="btn-soft" data-a="annask">Faire une annonce</button><button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour au salon)</button>' : ''}
      ${!isHost() ? '<button class="btn-soft" data-a="takehostask">Reprendre l’animation de la soirée</button>' : ''}
      ${m && (!g || g.phase !== 'epilogue') ? '<button class="btn-soft" data-a="quit">Quitter la partie pour de bon</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'who') {
      const p = C.player(S, s.id); if (!p) return '<p>Cette personne est partie.</p>'; const c = P(s.id), n = notes()[s.id], d = g && g.dead[s.id], self = m && m.id === s.id;
      return `<div class="ctr">${portrait(p.c, 'big')}<h2 style="margin:12px 0 0">${esc(c.n)}</h2><p class="mut">joué·e par ${esc(p.name)}</p><p class="tale">${esc(c.t)}</p><div class="traits" style="justify-content:center">${traits(c).map(t => `<span class="tag">${t}</span>`).join('')}${status0(s.id, g)}</div></div>
        ${d ? `<p class="ctr">${{ loup: 'Dévoré·e à l’acte ' + d.act + '.', vote: 'Enfermé·e dans la tour à l’acte ' + d.act + '.', depart: 'A quitté le château.' }[d.how]}</p>` : ''}
        ${g && g.hist.length ? `<h3 style="margin-top:16px">Ses votes</h3><p>${g.hist.map(x => 'Acte ' + x.act + ' : ' + (x.votes[s.id] ? x.votes[s.id] === '-' ? 'blanc' : esc(first(x.votes[s.id])) : 'aucun')).join('<br>')}</p>` : ''}
        ${g && !self && m ? `<div class="lab">Dans ton carnet</div><div class="chips"><button class="chip ${n === 's' ? 'on' : ''}" aria-pressed="${n === 's'}" data-a="note" data-v="s">Suspect</button><button class="chip ${n === 'i' ? 'on' : ''}" aria-pressed="${n === 'i'}" data-a="note" data-v="i">Innocenté</button></div>` : ''}
        <div class="stack" style="margin-top:18px">${isHost() && !self && !(d && (d.left || d.how === 'depart')) && !(g && g.phase === 'epilogue') ? `<button class="btn-line" data-a="kick" data-id="${s.id}">${g ? 'Cette personne a quitté la soirée' : 'Retirer de la liste'}</button>` : ''}<button class="btn-soft" data-a="close">Fermer</button></div>`;
    }
    if (s.k === 'persos') return `<h2>Choisis ton personnage</h2>${C.freePersos(S).map(i => { const c = H.PERSOS[i]; return `<button class="who" data-a="perso" data-id="${i}">${portrait(i)}<span class="grow"><b>${esc(c.n)}</b><span class="mut">${esc(c.t)}</span></span></button>`; }).join('')}<button class="btn-line" data-a="close" style="margin-top:12px">Garder le mien</button>`;
    if (s.k === 'reclaim') return `<h2>Qui es-tu ?</h2><p class="mut">Pour retrouver ta place après un changement de téléphone ou de navigateur.</p>${S.players.map(p => who(p.id, { a: 'reclaim', live: true })).join('')}<button class="btn-line" data-a="close" style="margin-top:12px">Annuler</button>`;
    if (s.k === 'bite') {
      if (!s.v) return `<h2>Qui va disparaître ?</h2>${C.alive(S).filter(id => !C.isWolf(g, id) && !g.pend.some(x => x.v === id)).map(id => who(id, { a: 'bitev' })).join('')}<button class="btn-line" data-a="close" style="margin-top:12px">Renoncer</button>`;
      return `<h2>${nm(s.v)}</h2><p><b>Le clin d’œil.</b> Fais-lui d’abord un vrai clin d’œil, discrètement, puis touche ce bouton : la mort est immédiate. Tu gagnes un point si la victime confirme l’avoir vu.</p><button class="btn-wax" data-a="bite" data-v="clin">Je lui ai fait un clin d’œil</button>
        <p style="margin-top:18px"><b>Le billet.</b> L’appli lui annonce sa mort dans une à deux minutes, le temps de ranger ton téléphone et de t’éloigner.</p><button class="btn-wax" data-a="bite" data-v="billet">Glisser un billet mortel</button><button class="btn-line" data-a="close" style="margin-top:12px">Renoncer</button>`;
    }
    if (s.k === 'ann') return `<h2>Faire une annonce</h2><p class="mut">Elle s’affiche sur tous les téléphones et sur la TV.</p><textarea id="an" aria-label="Texte de l’annonce" maxlength="240" placeholder="ex. Le dessert est servi au grand salon."></textarea><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="ann">Annoncer</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }
  const status0 = (id, g) => g ? status(id) : '';

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Meurtre au Château de Brume-Verre', text: 'Tu es convié·e au Château de Brume-Verre. Découvre ton personnage et prépare ton costume.', url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); return; }
    if (e.key !== 'Enter' || e.isComposing) return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
  });
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    if (el.classList.contains('sheet-bg') && e.target !== el) return;
    act(el.dataset.a, el);
  });

  function act(a, el) {
    pressing = 0;
    const val = id => (document.getElementById(id) || {}).value || '', d = el.dataset, m = me();
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit((s, t) => { C.join(s, myDev, n, ui.pref, t); }); break; }
      case 'pref': ui.pref = d.v; store.set('pref', d.v); render(); break;
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': case 'menu': case 'persos': ui.sheet = { k: a }; render(); break;
      case 'reclaimask': ui.sheet = { k: 'reclaim' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter pour de bon ?', S.game ? 'Ton personnage quitte le château et son camp est révélé.' : 'Tu seras retiré·e de la liste des invités.', () => commit((s, n) => { C.removePlayer(s, m.id, n); }).then(ok => { if (ok && !isHost()) leave(); }), 'Quitter'); break;
      case 'kick': { const id = d.id; confirmThen(first(id) + ' s’en va ?', S.game ? 'Son personnage est mis hors jeu et son camp est révélé à tous.' : 'Son personnage redevient libre.', () => commit((s, n) => { C.removePlayer(s, id, n); }), 'Confirmer'); break; }
      case 'reclaim': { const id = d.id; confirmThen('Tu es ' + first(id) + ' ?', 'L’ancien téléphone perdra l’accès à cette fiche.', () => commit(s => { C.reclaim(s, myDev, id); }), 'Oui, c’est moi'); break; }
      case 'takehostask': confirmThen('Reprendre l’animation ?', 'C’est toi qui feras avancer la soirée à la place de ' + S.hostName + '.' + (m ? '' : ' Tu verras tous les rôles.'), () => commit(s => { C.takeHost(s, myDev, store.get('name', '') || 'Animateur'); }), 'Prendre la main'); break;
      // salon
      case 'perso': ui.sheet = null; commit(s => { C.setPerso(s, C.byDev(s, myDev).id, d.id); }); break;
      case 'mj': if (d.v === '1' ? !m : m) break; commit((s, n) => { if (s.game) return false; if (d.v === '1') C.removePlayer(s, C.byDev(s, myDev).id, n); else C.join(s, myDev, s.hostName, ui.pref, n); }); break;
      case 'set': commit(s => { C.setSettings(s, { [d.k]: d.v }); }); break;
      case 'start': confirmThen('Distribuer les rôles ?', 'Les personnages sont figés. Les retardataires pourront encore arriver, mais toujours innocents.', () => commit((s, n) => { if (s.game) return false; C.start(s, n); }), 'Distribuer'); break;
      // navigation
      case 'tab': ui.tab = d.v; ui.open = false; ui.top = true; render(); break;
      case 'gofiche': ui.tab = 'fiche'; ui.top = true; render(); break;
      case 'open': ui.open = !ui.open; ui.top = true; render(); break;
      case 'ready': ui.open = false; ui.tab = 'soir'; ui.top = true; if (S.game.ready[m.id]) render(); else commit(s => { C.setReady(s, m.id); }); break;
      case 'who': ui.sheet = { k: 'who', id: d.id }; render(); break;
      case 'note': setNote(ui.sheet.id, d.v); render(); break;
      // objectifs
      case 'steal': { let ok = false; const v = val('vc'); if (!/^\d{3}$/.test(v.trim())) return toast('Il faut un code à 3 chiffres.'); clearInput('vc'); commit((s, n) => { ok = C.steal(s, m.id, v, n); }).then(r => { if (r) { toast(ok ? 'Volé ! Fais comme si de rien n’était.' : 'Mauvais code.'); vib(ok ? [40, 40, 40] : 200); } }); break; }
      case 'black': { let ok = false; const id = d.id; confirmThen('C’est bien ce secret ?', H.PERSOS[id].s + '. Une seule tentative par acte.', () => commit((s, n) => { ok = C.blackmail(s, m.id, id, n); }).then(r => { if (r) toast(ok ? 'Touché ! Cette personne est à ta merci.' : 'Ce n’est pas son secret.'); }), 'J’en suis sûr·e'); break; }
      case 'claim': commit(s => { C.claim(s, m.id); }); break;
      case 'ans': commit(s => C.answer(s, m.id, d.id, d.v === '1')); break;
      // meute
      case 'biteask': ui.sheet = { k: 'bite' }; render(); break;
      case 'bitev': ui.sheet = { k: 'bite', v: d.id }; ui.sheetK = ''; render(); break;
      case 'bite': { const v = ui.sheet.v; ui.sheet = null; render(); commit((s, n) => { C.bite(s, m.id, v, d.v, n); }).then(ok => { if (ok) toast(d.v === 'clin' ? 'C’est fait. Regarde ailleurs.' : 'Billet glissé. Éloigne-toi.'); }); break; }
      case 'howl': { const t = val('hw'); if (!t.trim()) break; clearInput('hw'); commit((s, n) => C.howl(s, m.id, t, n)); break; }
      case 'ack': commit(s => { C.ackDeath(s, m.id, d.v == null ? null : d.v === '1'); }); break;
      // votes
      case 'vote': vib(20); commit((s, n) => C.vote(s, m.id, d.id, n)); break;
      case 'fin': vib(20); if (ui.pick) ui.pick[d.d] = false; commit(s => C.finalVote(s, m.id, d.d, d.id)).then(() => render()); break;
      case 'finedit': ui.pick = Object.assign({}, ui.pick, { [d.d]: true }); render(); break;
      // animation
      case 'nextask': { const from = phaseKey(), g = S.game, go = () => commit((s, n) => C.next(s, n, from));
        const T = { fiches: ['Ouvrir la soirée ?', Object.keys(g.ready).length < S.players.length ? 'Tout le monde n’a pas encore lu sa fiche.' : 'Tout le monde est prêt.'], soiree: ['Réunir le conseil ?', 'Les loups ne pourront plus frapper avant le prochain acte.'], conseil: ['Passer au vote ?', 'Le débat s’arrête là.'], vote: ['Dépouiller maintenant ?', 'Les votes manquants compteront comme blancs.'], final: ['Révéler la vérité ?', finalCount() + '. C’est la fin de la partie.'] }[g.phase];
        if (T) confirmThen(T[0], T[1], go, 'Oui, on y va'); else go(); break; }
      case 'annask': ui.sheet = { k: 'ann' }; render(); break;
      case 'ann': { const t = val('an'); if (!t.trim()) return toast('Écris d’abord ton annonce.'); clearInput('an'); ui.sheet = null; render(); commit((s, n) => { if (!s.game) return false; C.announce(s, t, n); }); break; }
      case 'lobby': commit(s => { C.toLobby(s); }); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour au salon : la partie en cours est perdue, les personnages sont gardés.', () => commit(s => { C.toLobby(s); }), 'Arrêter'); break;
    }
  }

  // démarrage : lien #CODE ou dernière soirée
  const h = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, ''), last = store.get('room', null);
  if (h.length >= 4 && h.length <= 6) {
    if (last === h || store.get('name', '')) enterRoom(h, last === h ? null : store.get('name', '') || null);
    else render();
  } else if (last) enterRoom(last, null);
  else render();
  window.__brume = { get state() { return S; }, myDev, ui };
}
