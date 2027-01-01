/* Qui est l’espion ? — mode « un seul téléphone » : on se passe le téléphone pour découvrir son mot,
   les indices se disent à voix haute et la table désigne ensemble le joueur éliminé.
   Même moteur que le mode en ligne (jeu.js), état gardé dans le téléphone (localStorage). */
(function (root) {
  const J = root.Jeu;
  let H = null; // fonctions fournies par app.js : esc, av, toast, render, fix, confirmThen
  const KEY = 'fauxsemblant.solo';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  let D = load() || { on: false, names: [], settings: { sosies: null, fantome: null, cats: null, tours: 1 }, G: null, d: 0, peek: false, again: null };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));

  const Solo = {
    init(h) { H = h; },
    get on() { return !!D.on; },
    html, act,
    setName(i, v) { D.names[i] = v; save(); }
  };

  function err(m) { H.toast(m); return true; }
  const nm = id => H.esc(D.G ? J.nameOf(D.G, id) : '?');

  // applique une action du moteur sur une copie ; en cas de refus, rien ne change
  function run(fn) {
    try { const g = clone(D.G); fn(g); D.G = g; save(); H.render(); return true; }
    catch (e) { H.toast(e.user ? e.message : 'Erreur : ' + e.message); return false; }
  }

  function buildGame() {
    const names = D.names.map(n => n.trim()).filter(Boolean);
    if (names.length < 3) throw J.err('Il faut au moins 3 joueurs.');
    const low = names.map(n => n.toLowerCase());
    if (new Set(low).size !== low.length) throw J.err('Deux joueurs ont le même prénom.');
    const old = D.G ? D.G.players : [];
    const g = J.newRoom('SOLO', 'p0', names[0], Date.now());
    names.slice(1).forEach((n, i) => J.join(g, 'p' + (i + 1), n));
    g.players.forEach(p => { const o = old.find(x => x.name.toLowerCase() === p.name.toLowerCase()); if (o) p.score = o.score; });
    g.settings = Object.assign({}, D.settings);
    g.used = D.G ? D.G.used || [] : [];
    g.manches = D.G ? D.G.manches || 0 : 0;
    return g;
  }

  function startRound() {
    try {
      const g = D.G && D.G.round && !D.edit ? clone(D.G) : buildGame();
      g.settings = Object.assign({}, D.settings);
      J.startRound(g, null, H.fix());
      D.G = g; D.edit = false; D.d = 0; D.peek = false; D.again = null; save(); H.render();
    } catch (e) { H.toast(e.user ? e.message : 'Erreur : ' + e.message); }
  }

  /* ---------- écrans ---------- */
  function top() {
    return `<div class="top"><span class="code" style="letter-spacing:.02em;font-size:18px">📱 Un seul téléphone</span><span class="grow"></span>
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="smenu" aria-label="Menu">⋯</button></div>`;
  }

  function chip(a, v, cur, label) { return `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`; }

  function setup() {
    const st = D.settings, esc = H.esc;
    if (!D.names.length) D.names = ['', '', ''];
    const n = D.names.filter(x => x.trim()).length;
    const c = J.compo({ players: Array(Math.max(n, 3)).fill(0), settings: st }, Math.max(n, 3));
    const so = st.sosies == null ? 'auto' : st.sosies, fa = st.fantome == null ? 'auto' : st.fantome ? 'oui' : 'non';
    const cats = st.cats || [], per = {};
    J.pairs(H.fix(), null).forEach(p => { per[p.cat] = (per[p.cat] || 0) + 1; });
    return `<div class="panel"><div class="phase">Les joueurs</div><p class="mut small" style="margin:4px 0 10px">Dans l’ordre où vous êtes assis : le téléphone passera de main en main.</p>
        ${D.names.map((x, i) => `<div class="row" style="margin-bottom:8px"><input id="sn${i}" data-i="${i}" class="sname" maxlength="18" placeholder="Joueur ${i + 1}" value="${esc(x)}"><button class="ico" data-a="sdel" data-i="${i}" aria-label="Retirer" style="flex:none">×</button></div>`).join('')}
        <button class="btn-line" data-a="sadd">+ Ajouter un joueur</button></div>
      <div class="panel"><div class="phase">Réglages</div>
        <label>Sosies (mot proche)</label><div class="chips">${chip('sso', 'auto', so, 'Auto')}${[1, 2, 3, 4].map(k => chip('sso', k, so, k)).join('')}</div>
        <label>Fantôme (aucun mot)</label><div class="chips">${chip('sfa', 'auto', fa, 'Auto')}${chip('sfa', 'oui', fa, 'Oui')}${chip('sfa', 'non', fa, 'Non')}</div>
        <label>Tours d’indices avant chaque vote</label><div class="chips">${[1, 2, 3].map(k => chip('stours', k, st.tours || 1, k === 1 ? '1 tour' : k + ' tours')).join('')}</div>
        <label>Mots à chaque vote</label><div class="chips">${chip('snw', 0, st.newword ? 1 : 0, 'Même paire')}${chip('snw', 1, st.newword ? 1 : 0, 'Nouvelle paire (mêmes rôles)')}</div>
        <p class="small" style="margin:14px 0 0">Avec ${Math.max(n, 3)} joueurs : <b>${c.init} Initiés</b>, <b>${c.sosies} Sosie${c.sosies > 1 ? 's' : ''}</b>${c.fantome ? ', <b>1 Fantôme</b>' : ''}.</p></div>
      <div class="panel"><div class="phase">Catégorie de mots</div>
        <div class="chips" style="margin-top:8px">${Object.keys(Mots.GROUPES).map(g => { const ks = Mots.GROUPES[g].filter(k => Mots.CATS.includes(k)), on = ks.every(k => cats.includes(k)); return `<button class="chip ${on ? 'on' : ''}" data-a="scatg" data-v="${esc(g)}">★ ${esc(g)}</button>`; }).join('')}</div>
        <div class="chips" style="margin-top:8px"><button class="chip ${cats.length ? '' : 'on'}" data-a="scat" data-v="">Toutes</button>${Mots.CATS.map(k => `<button class="chip ${cats.includes(k) ? 'on' : ''}" data-a="scat" data-v="${esc(k)}">${esc(k)} <span style="opacity:.6">${per[k] || 0}</span></button>`).join('')}</div></div>
      <button class="btn-main" data-a="sstart" ${n < 3 ? 'disabled' : ''}>${n < 3 ? 'Il faut au moins 3 joueurs' : 'Distribuer les mots'}</button>
      ${D.G && D.G.players.some(p => p.score) ? '<button class="btn-line" data-a="sreset" style="margin-top:10px">Remettre les scores à zéro</button>' : ''}`;
  }

  function card(id) {
    const sc = J.secret(D.G, id);
    const inner = sc.r === 'fantome'
      ? `<div class="lbl">Tu n’as pas de mot</div><div class="word">Fantôme</div><div class="hint">Écoute les indices, devine le mot et fonds-toi dans la masse.</div>`
      : `<div class="lbl">Ton mot</div><div class="word">${H.esc(sc.w)}</div><div class="hint">Les autres ont-ils le même ? Pas sûr…</div>`;
    return `<div class="secret pop" style="cursor:default"><div>${inner}</div></div>`;
  }

  // écran « passe le téléphone à X » puis carte secrète
  function handoff(id, doneAct, doneLabel) {
    if (!D.peek) return `<div class="panel" style="text-align:center;padding:30px 16px"><div class="phase">Chut…</div>
        <p class="big" style="font-size:32px">Passe le téléphone à<br><b>${nm(id)}</b></p>
        <p class="mut">Les autres ne regardent pas l’écran.</p>
        <button class="btn-main" data-a="speek">Je suis ${nm(id)} : voir mon mot</button></div>`;
    return card(id) + `<button class="btn-main" data-a="${doneAct}">${doneLabel}</button>`;
  }

  function roundView() {
    const G = D.G, r = G.round;
    let h = `<div class="phase">Manche ${r.n}${r.phase !== 'end' && r.phase !== 'reveal' ? ' · vote n°' + r.lap : ''} · ${H.esc(r.cat)}</div>`;

    if (D.again) return h + handoff(D.again, 'sagaindone', 'J’ai revu mon mot, je cache');

    if (r.phase === 'reveal') {
      const id = r.alive.find(x => !r.seen[x]);
      h += `<p class="mut small">${r.alive.filter(x => r.seen[x]).length}/${r.alive.length} joueurs ont vu leur mot</p>`;
      return h + handoff(id, 'sseen', 'J’ai retenu, je cache et je passe');
    }

    if (r.phase === 'clues') {
      const cur = r.order[r.turn];
      if ((r.tours || 1) > 1) h += `<p class="small mut" style="margin:0 0 8px">Tour d’indices ${r.pass || 1} sur ${r.tours}, puis vote</p>`;
      h += `<div class="panel speaker"><p class="big" style="margin:0">À <b>${nm(cur)}</b> de donner un indice</p><p class="mut small">À voix haute : un mot ou une courte phrase qui évoque son mot, sans le dire.</p>
        <button class="btn-main" data-a="snext">Indice donné, au suivant</button></div>`;
      h += `<ul class="list">${r.order.map((id, i) => `<li style="${i === r.turn ? 'font-weight:700' : i > r.turn ? 'opacity:.55' : ''}">${H.av(id, J.nameOf(G, id))}<span class="grow">${nm(id)}</span>${i < r.turn ? '<span class="tag init">✓</span>' : i === r.turn ? '<span class="tag fantome">parle</span>' : ''}</li>`).join('')}</ul>`;
      h += `<div class="row" style="margin-top:12px"><button class="btn-line btn-small" data-a="stovote">Passer au vote</button><button class="btn-line btn-small" data-a="sagain">Revoir son mot</button></div>
        <button class="btn-line btn-small" data-a="sreword" style="margin-top:8px">Mot inconnu ? Changer de mot (mêmes rôles)</button>`;
      h += outList(r);
    }

    if (r.phase === 'vote') {
      h += `<p class="big">Qui fait semblant ?</p><p class="mut">Discutez, votez à main levée, puis touchez le joueur éliminé.</p>`;
      h += r.alive.map(id => `<button class="vote" data-a="spick" data-id="${id}">${H.av(id, J.nameOf(G, id))}<span>${nm(id)}</span></button>`).join('');
      h += `<div class="row" style="margin-top:6px"><button class="btn-line btn-small" data-a="spick" data-id="">Égalité : personne ne sort</button><button class="btn-line btn-small" data-a="sagain">Revoir son mot</button></div>
        <button class="btn-line btn-small" data-a="sreword" style="margin-top:8px">Mot inconnu ? Changer de mot (mêmes rôles)</button>`;
      h += outList(r);
    }

    if (r.phase === 'result' || r.phase === 'guess') {
      const L = r.last;
      if (!L || !L.id) h += `<div class="banner pop"><div class="win">Égalité</div><p>Personne ne sort ce tour-ci.</p></div>`;
      else h += `<div class="banner pop"><div class="mut small">Éliminé·e</div><div class="win">${nm(L.id)}</div><p style="font-size:18px">était ${L.role ? J.ROLES[L.role].art : '?'} ${tag(L.role)}</p>${r.guess && r.guess.id === L.id ? `<p><b>${r.guess.ok ? 'Le Fantôme a trouvé le mot !' : r.guess.skip ? 'Le Fantôme a passé son tour.' : 'Le Fantôme n’a pas trouvé le mot.'}</b></p>` : ''}</div>`;
    }
    if (r.phase === 'guess') {
      const id = r.last.id;
      if (!D.peek) h += `<div class="panel" style="text-align:center;margin-top:14px"><p class="big">Dernière chance pour le Fantôme</p><p class="mut">Passe le téléphone à <b>${nm(id)}</b> : s’il devine le mot des Initiés, il gagne seul.</p><button class="btn-main" data-a="speek">Je suis ${nm(id)}</button><button class="btn-line btn-small" data-a="sskipguess" style="margin-top:10px">Le Fantôme passe son tour</button></div>`;
      else h += `<div class="panel speaker" style="margin-top:14px"><p class="big" style="margin:0">Devine le mot des Initiés</p><input id="sgs" maxlength="40" placeholder="Le mot des Initiés" style="margin-top:10px"><div style="margin-top:10px"><button class="btn-main" data-a="sguess">Valider</button></div></div>`;
    }
    if (r.phase === 'result') h += `<button class="btn-main" data-a="slap" style="margin-top:14px">Nouveau tour d’indices</button>` + outList(r);

    if (r.phase === 'end') {
      const W = { init: 'Les Initiés gagnent !', imp: 'Les imposteurs gagnent !', fantome: 'Le Fantôme a deviné !' }, w = r.wordsOpen || {};
      h += `<div class="banner pop" style="margin-bottom:14px"><div class="win">${W[r.winner].replace(' !', '&nbsp;!')}</div>
        <div class="words"><div><span class="small mut">Mot des Initiés</span><b>${H.esc(w.init)}</b></div><div><span class="small mut">Mot des Sosies</span><b>${H.esc(w.sosie)}</b></div></div></div>`;
      h += `<h2>Les rôles</h2><ul class="list">${Object.keys(r.reveal || {}).map(id => `<li>${H.av(id, J.nameOf(G, id))}<span class="grow">${nm(id)} ${tag(r.reveal[id].r)}${!r.alive.includes(id) ? ' <span class="mut small">éliminé·e</span>' : ''}</span>${r.gains[id] ? `<span class="pts">+${r.gains[id]}</span>` : ''}</li>`).join('')}</ul>`;
      h += `<h2>Scores</h2><ul class="list">${G.players.slice().sort((a, b) => b.score - a.score).map(p => `<li>${H.av(p.id, p.name)}<span class="grow">${H.esc(p.name)}</span><span class="pts">${p.score} pt${p.score > 1 ? 's' : ''}</span></li>`).join('')}</ul>`;
      h += `<div class="stack" style="margin-top:16px"><button class="btn-main" data-a="sstart">Manche suivante</button><button class="btn-line" data-a="ssetup">Modifier les joueurs ou les réglages</button>${w.key ? `<button class="btn-line" data-a="wedit" data-k="${H.esc(w.key)}">Une erreur dans cette paire ? Corriger ou supprimer</button>` : ''}</div>`;
    }
    return h;
  }

  const tag = role => role ? `<span class="tag ${role}">${J.ROLES[role].nom}</span>` : '';
  function outList(r) {
    if (!r.out.length) return '';
    return `<h2>Éliminés</h2><ul class="list">${r.out.map(o => `<li style="opacity:.6">${H.av(o.id, J.nameOf(D.G, o.id))}<span class="grow">${nm(o.id)}</span>${tag(o.role)}</li>`).join('')}</ul>`;
  }

  function html() {
    const body = D.G && D.G.round && !D.edit ? roundView() : setup();
    return top() + `<div class="wrap">${body}</div>`;
  }

  function sheet() {
    if (D.sheet === 'again') return `<h2>Qui veut revoir son mot ?</h2><div class="stack">${D.G.round.alive.map(id => `<button class="btn-soft" data-a="sagainpick" data-id="${id}">${nm(id)}</button>`).join('')}<button class="btn-line" data-a="close">Annuler</button></div>`;
    return `<h2>Un seul téléphone</h2><div class="stack">
      ${D.G && D.G.round && D.G.round.phase !== 'end' ? '<button class="btn-soft" data-a="sstop">Arrêter la manche</button>' : ''}
      <button class="btn-soft" data-a="words">Corriger ou ajouter des paires de mots</button>
      <button class="btn-line" data-a="squit">Revenir à l’accueil</button></div>`;
  }
  Solo.sheet = () => D.sheet ? sheet() : null;

  function act(a, el) {
    const G = D.G, r = G && G.round;
    const names = () => { document.querySelectorAll('.sname').forEach(i => { D.names[+i.dataset.i] = i.value; }); };
    switch (a) {
      case 'solo': D.on = true; D.sheet = null; if (!D.names.some(x => x.trim())) { const me = (localStorage.getItem('fauxsemblant.name') || '').replace(/"/g, ''); D.names = [me, '', '']; } save(); H.render(); return true;
      case 'smenu': D.sheet = 'menu'; H.render(); return true;
      case 'close': if (D.sheet) { D.sheet = null; H.render(); return true; } return false;
      case 'squit': D.on = false; D.sheet = null; save(); H.render(); return true;
      case 'sstop': D.sheet = null; H.confirmThen('Arrêter la manche ?', 'Personne ne marque de points.', () => { D.G.round = null; D.edit = true; save(); H.render(); }, 'Arrêter'); return true;
      case 'sadd': names(); if (D.names.length >= 20) return err('20 joueurs au maximum.'); D.names.push(''); save(); H.render(); setTimeout(() => { const i = document.getElementById('sn' + (D.names.length - 1)); if (i) i.focus(); }, 0); return true;
      case 'sdel': names(); D.names.splice(+el.dataset.i, 1); save(); H.render(); return true;
      case 'sso': names(); D.settings.sosies = el.dataset.v === 'auto' ? null : +el.dataset.v; save(); H.render(); return true;
      case 'sfa': names(); D.settings.fantome = el.dataset.v === 'auto' ? null : el.dataset.v === 'oui'; save(); H.render(); return true;
      case 'snw': names(); D.settings.newword = el.dataset.v === '1'; save(); H.render(); return true;
      case 'stours': names(); D.settings.tours = +el.dataset.v; save(); H.render(); return true;
      case 'scatg': { names(); const ks = Mots.GROUPES[el.dataset.v].filter(k => Mots.CATS.includes(k)); let c = (D.settings.cats || []).slice(); const on = ks.every(k => c.includes(k)); c = on ? c.filter(k => !ks.includes(k)) : c.concat(ks.filter(k => !c.includes(k))); D.settings.cats = c.length ? c : null; save(); H.render(); return true; }
      case 'scat': { names(); const v = el.dataset.v; let c = (D.settings.cats || []).slice(); if (!v) c = []; else { const i = c.indexOf(v); if (i >= 0) c.splice(i, 1); else c.push(v); } D.settings.cats = c.length ? c : null; save(); H.render(); return true; }
      case 'sstart': if (!D.G || !D.G.round) names(); startRound(); return true;
      case 'ssetup': D.edit = true; D.names = G.players.map(p => p.name); save(); H.render(); return true;
      case 'sreset': H.confirmThen('Remettre les scores à zéro ?', '', () => { if (D.G) D.G.players.forEach(p => { p.score = 0; }); save(); H.render(); }, 'Remettre à zéro'); return true;
      case 'speek': D.peek = true; save(); H.render(); return true;
      case 'sseen': { const id = r.alive.find(x => !r.seen[x]); D.peek = false; run(g => J.seen(g, id)); return true; }
      case 'sagain': D.sheet = 'again'; H.render(); return true;
      case 'sagainpick': D.sheet = null; D.again = el.dataset.id; D.peek = false; save(); H.render(); return true;
      case 'sagaindone': D.again = null; D.peek = false; save(); H.render(); return true;
      case 'snext': run(g => J.clue(g, g.round.order[g.round.turn], '', true)); return true;
      case 'stovote': H.confirmThen('Passer au vote ?', 'Les joueurs qui n’ont pas encore parlé ne donneront pas d’indice ce tour-ci.', () => run(g => J.toVote(g)), 'Voter'); return true;
      case 'spick': { const id = el.dataset.id || null; H.confirmThen(id ? 'Éliminer ' + J.nameOf(G, id) + ' ?' : 'Personne ne sort ?', id ? 'Son rôle sera révélé.' : 'On repart pour un tour d’indices.', () => { D.peek = false; run(g => J.pick(g, id)); }, id ? 'Éliminer' : 'Confirmer'); return true; }
      case 'sguess': { const t = (document.getElementById('sgs') || {}).value || ''; if (!t.trim()) return err('Écris un mot.'); D.peek = false; run(g => J.guess(g, g.round.last.id, t)); return true; }
      case 'sskipguess': H.confirmThen('Le Fantôme passe son tour ?', '', () => { D.peek = false; run(g => J.guess(g, null, '', true)); }, 'Passer'); return true;
      case 'sreword': H.confirmThen('Changer de mot ?', 'Votez à main levée. Si la majorité est d’accord : nouvelle paire, chacun garde son rôle, et le téléphone refait le tour.', () => { D.peek = false; D.again = null; run(g => J.reword(g, null, H.fix())); }, 'Changer de mot'); return true;
      case 'slap': D.peek = false; D.again = null; run(g => J.nextLap(g, null, H.fix())); return true;
    }
    return false;
  }

  root.Solo = Solo;
})(this);
