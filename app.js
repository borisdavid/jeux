/* Tapis — interface et synchronisation temps réel (MQTT sur WebSocket, message retenu = état de la table) */
{
  const E = window.Engine;
  const qs = new URLSearchParams(location.search);
  const BROKERS = {
    emqx: 'wss://broker.emqx.io:8084/mqtt',
    hivemq: 'wss://broker.hivemq.com:8884/mqtt'
  };
  const BROKER = qs.get('broker') || BROKERS[qs.get('b')] || BROKERS.emqx;
  const NS = 'tapis-poker-v1/';
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const store = {
    get(k, d) { try { const v = localStorage.getItem('tapis.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('tapis.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }

  let S = null;            // état de la table
  let code = null, client = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { raise: false, raiseTo: 0, actFor: null, sheet: null, winners: {}, notFoundTimer: null };
  let lastTurnKey = '';

  const $app = document.getElementById('app');
  const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = n => Number(n || 0).toLocaleString('fr-FR');

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3200);
  }

  /* ---------- Synchronisation ---------- */
  function topic() { return NS + code + '/state'; }

  function connect() {
    if (client) { try { client.end(true); } catch (e) {} }
    if (!window.mqtt) { toast('Impossible de charger le module réseau.'); return; }
    client = mqtt.connect(BROKER, {
      clientId: 'tp_' + myId + '_' + Math.random().toString(36).slice(2, 6),
      clean: true, keepalive: 30, reconnectPeriod: 2000, connectTimeout: 10000
    });
    client.on('connect', () => {
      connected = true; render();
      client.subscribe(topic(), { qos: 1 }, () => {
        if (pendingCreate) { const s = pendingCreate; pendingCreate = null; publish(s); }
        else if (!S) {
          clearTimeout(ui.notFoundTimer);
          ui.notFoundTimer = setTimeout(() => { if (!S && code) { toast('Partie introuvable : vérifie le code.'); leave(); } }, 7000);
        }
      });
    });
    client.on('close', () => { connected = false; render(); });
    client.on('offline', () => { connected = false; render(); });
    client.on('error', () => {});
    client.on('message', (t, buf) => {
      if (t !== topic()) return;
      const txt = new TextDecoder().decode(buf);
      let s = null; if (txt) { try { s = JSON.parse(txt); } catch (e) { return; } }
      if (!s || !s.code) { if (S) { toast('La partie a été fermée.'); leave(); } return; }
      if (S && s.v < S.v) return;
      S = s; clearTimeout(ui.notFoundTimer);
      if (pendingName && !E.player(S, myId)) { const n = pendingName; pendingName = null; commit(st => E.addPlayer(st, myId, n)); return; }
      pendingName = null;
      render();
    });
  }

  function publish(s) {
    S = s; render();
    if (client) client.publish(topic(), JSON.stringify(s), { qos: 1, retain: true });
  }

  // Applique une modification à une copie de l'état puis la diffuse à toute la table
  function commit(fn, opts) {
    if (!S) return;
    if (!connected) { toast('Hors ligne, reconnexion en cours…'); return; }
    const base = JSON.parse(JSON.stringify(S));
    delete base.prev;
    const next = JSON.parse(JSON.stringify(base));
    try { fn(next); } catch (e) { toast(e.user ? e.message : 'Erreur : ' + e.message); console.error(e); return; }
    if (!(opts && opts.noUndo)) next.prev = JSON.stringify(base);
    next.v = S.v + 1; next.ts = Date.now();
    ui.raise = false; ui.winners = {};
    publish(next);
  }

  function undo() {
    if (!S || !S.prev) return toast('Rien à annuler.');
    const p = JSON.parse(S.prev);
    p.v = S.v + 1; p.ts = Date.now(); p.log.unshift('↶ Dernière action annulée');
    if (p.log.length > 40) p.log.length = 40;
    ui.sheet = null; publish(p);
  }

  function enterRoom(c, asName, create) {
    code = c; S = null; pendingName = asName || null; pendingCreate = create || null;
    store.set('room', { code: c });
    if (location.hash !== '#' + c) history.replaceState(null, '', '#' + c);
    document.body.classList.remove('home');
    connect(); render(); keepAwake();
  }

  function leave() {
    if (client) { try { client.end(true); } catch (e) {} client = null; }
    S = null; code = null; connected = false; ui.sheet = null;
    store.set('room', null);
    history.replaceState(null, '', location.pathname + location.search);
    renderHome();
  }

  let wake = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && code) { keepAwake(); if (client && !client.connected) client.reconnect(); }
  });

  /* ---------- Accueil ---------- */
  function renderHome() {
    document.body.classList.add('home');
    const nm = store.get('name', '');
    const hashCode = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    $app.innerHTML = `
    <div class="wrap">
      <div class="hero">
        <div class="chips" aria-hidden="true"><span class="chip" style="background:#c43b35"></span><span class="chip" style="background:#1f5fa8"></span><span class="chip" style="background:#1d1d1d"></span></div>
        <h1>Tapis</h1>
        <p>Les cartes sur la table, les jetons dans le téléphone. Chacun rejoint la partie et joue ses mises depuis son écran.</p>
      </div>
      <form class="panel" id="fJoin" ${hashCode ? '' : 'style="order:2"'}>
        <h2>Rejoindre une partie</h2>
        <label for="jc">Code de la table</label>
        <input id="jc" autocomplete="off" autocapitalize="characters" maxlength="6" placeholder="Ex. K7QF" value="${esc(hashCode)}">
        <label for="jn">Ton prénom</label>
        <input id="jn" maxlength="16" autocomplete="nickname" value="${esc(nm)}">
        <button class="primary mt big">Rejoindre</button>
      </form>
      <form class="panel" id="fNew">
        <h2>Nouvelle partie</h2>
        <label for="nn">Ton prénom</label>
        <input id="nn" maxlength="16" autocomplete="nickname" value="${esc(nm)}">
        <div class="g3">
          <div><label for="ns">Tapis de départ</label><input id="ns" type="number" inputmode="numeric" min="1" value="1000"></div>
          <div><label for="nsb">Petite blinde</label><input id="nsb" type="number" inputmode="numeric" min="0" value="5"></div>
          <div><label for="nbb">Grosse blinde</label><input id="nbb" type="number" inputmode="numeric" min="1" value="10"></div>
        </div>
        <button class="primary mt big">Créer la table</button>
      </form>
      <p class="note">Texas Hold’em No Limit · cartes physiques, jetons virtuels</p>
    </div>`;
    const join = document.getElementById('fJoin'), nw = document.getElementById('fNew');
    if (!hashCode) join.parentNode.insertBefore(nw, join);
    join.addEventListener('submit', e => {
      e.preventDefault();
      const c = document.getElementById('jc').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const n = document.getElementById('jn').value.trim();
      if (c.length < 4) return toast('Entre le code de la table.');
      if (!n) return toast('Entre ton prénom.');
      store.set('name', n); enterRoom(c, n);
    });
    nw.addEventListener('submit', e => {
      e.preventDefault();
      const n = document.getElementById('nn').value.trim();
      if (!n) return toast('Entre ton prénom.');
      store.set('name', n);
      const c = Array.from({ length: 4 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join('');
      const s = E.newRoom(c, myId, { stack: +document.getElementById('ns').value || 1000, sb: +document.getElementById('nsb').value || 0, bb: +document.getElementById('nbb').value || 10 });
      try { E.setSettings(s, s.settings); } catch (er) { return toast(er.message); }
      s.log = []; E.addPlayer(s, myId, n); s.v = 1; s.ts = Date.now();
      enterRoom(c, null, s);
    });
  }

  /* ---------- Table ---------- */
  function render() {
    if (!code) return;
    if (!S) {
      $app.innerHTML = `<div class="top"><button class="code" data-a="menu">${esc(code)}</button><span class="dot ${connected ? 'on' : ''}"></span><span class="grow"></span><button class="ico" data-a="leave" aria-label="Quitter">✕</button></div>
        <p class="note" style="margin-top:30vh">${connected ? 'Recherche de la table…' : 'Connexion…'}</p>`;
      return;
    }
    const h = S.hand, me = E.player(S, myId);
    const pot = E.pot(S);
    const street = h ? h.street : null;
    const nCards = h ? E.BOARD_CARDS[street] : 0;
    let status = '';
    if (!h) status = S.players.length < 2 ? 'En attente des joueurs…' : 'Prêt pour la main n°' + (S.handNo + 1);
    else if (street === 'showdown') status = 'Abattage : qui gagne ?';
    else { const tp = E.player(S, h.toAct); status = h.toAct === myId ? 'À toi de jouer' : 'À ' + (tp ? tp.name : '?') + ' de jouer'; }

    // vibre quand c'est mon tour
    const tk = h ? S.handNo + ':' + street + ':' + h.toAct + ':' + h.cur : '';
    if (h && h.toAct === myId && tk !== lastTurnKey && navigator.vibrate) { try { navigator.vibrate([120, 60, 120]); } catch (e) {} }
    lastTurnKey = tk;

    let side = '';
    if (h) {
      const pots = h.pots || E.computePots(S);
      if (pots.length > 1) side = pots.map((p, i) => (i ? 'Pot annexe ' + i : 'Pot principal') + ' ' + fmt(p.amount)).join(' · ');
    }

    const rows = S.players.map(p => {
      const inH = h && h.order.includes(p.id);
      const folded = inH && h.folded[p.id];
      const tags = [];
      if (p.id === myId) tags.push('<span class="tag me">toi</span>');
      if (h && h.dealer === p.id || !h && S.dealer === p.id) tags.push('<span class="tag d">D</span>');
      if (h && h.sb === p.id) tags.push('<span class="tag">PB</span>');
      if (h && h.bb === p.id) tags.push('<span class="tag">GB</span>');
      if (inH && h.allin[p.id] && !folded) tags.push('<span class="tag ai">tapis</span>');
      let sub = '';
      if (folded) sub = 'couché';
      else if (p.out) sub = 'absent';
      else if (!inH && h) sub = 'main suivante';
      else if (!h && p.stack === 0) sub = 'plus de jetons';
      else if (inH && h.street !== 'showdown' && h.acted[p.id] && (h.bet[p.id] || 0) === 0) sub = 'check';
      const bet = inH && h.bet[p.id] ? 'mise ' + fmt(h.bet[p.id]) : '';
      return `<li class="pl ${h && h.toAct === p.id ? 'turn' : ''} ${folded ? 'fold' : ''}" data-a="player" data-id="${esc(p.id)}">
        <div class="nm">${esc(p.name)} ${tags.join('')}</div><div class="st">${fmt(p.stack)}</div>
        <div class="sub">${esc(sub)}</div><div class="bt">${bet}</div></li>`;
    }).join('');

    let banner = '';
    if (!h && S.last) {
      const parts = Object.keys(S.last.pay).map(id => { const p = E.player(S, id); return esc(p ? p.name : '?') + ' remporte ' + fmt(S.last.pay[id]); });
      banner = `<div class="banner"><b>Main n°${S.last.handNo}</b> : ${parts.join(', ')}</div>`;
    }

    $app.innerHTML = `
      <div class="top">
        <button class="code" data-a="share" aria-label="Partager le code">${esc(S.code)} <span style="font-size:14px;color:var(--mut);letter-spacing:0">partager</span></button>
        <span class="dot ${connected ? 'on' : ''}" title="${connected ? 'Connecté' : 'Hors ligne'}"></span>
        <span class="grow"></span>
        <button class="ico" data-a="menu" aria-label="Menu">☰</button>
      </div>
      <div class="wrap">
        <div class="felt">
          <div class="street">${h ? E.STREET_LABEL[street] + ' · main n°' + S.handNo + ' · ' : ''}${S.hostId === myId ? `<button class="blinds" data-a="settings">Blindes ${fmt(S.settings.sb)} / ${fmt(S.settings.bb)} ✎</button>` : 'Blindes ' + fmt(S.settings.sb) + ' / ' + fmt(S.settings.bb)}</div>
          <div class="cards" aria-label="${nCards} cartes au tableau">${[0, 1, 2, 3, 4].map(i => `<i class="${i < nCards ? 'on' : ''}"></i>`).join('')}</div>
          <div class="pot">${fmt(pot)}<small>POT</small></div>
          ${side ? `<div class="side">${side}</div>` : ''}
          <div class="status">${esc(status)}</div>
        </div>
        ${banner}
        <ul class="players">${rows}</ul>
        <p class="note">Touchez un joueur pour gérer son tapis.</p>
      </div>
      <div class="dock"><div class="in">${dock(me)}</div></div>
      ${ui.sheet ? sheet() : ''}`;
    const r = document.getElementById('rg');
    if (r) r.addEventListener('input', () => { ui.raiseTo = +r.value; document.getElementById('ra').textContent = fmt(ui.raiseTo); });
  }

  function dock(me) {
    const h = S.hand;
    const meLine = me ? `<div class="me"><span>Ton tapis</span><b>${fmt(me.stack)}</b></div>`
      : `<button class="primary big" data-a="sit">M’asseoir à la table</button>`;
    if (!h) {
      const ok = S.players.filter(p => !p.out && p.stack > 0).length >= 2;
      const rb = me && me.stack === 0 ? `<button class="ghost big mt" style="width:100%;margin:0 0 8px" data-a="myrebuy">Recaver (+${fmt(S.settings.stack)})</button>` : '';
      return `${meLine}${rb}<button class="primary big" data-a="start" ${ok ? '' : 'disabled'}>Distribuer la main n°${S.handNo + 1}</button>
        <p class="note">${ok ? 'Le donneur appuie, puis distribue les cartes.' : 'Partage le code pour que les autres rejoignent.'}</p>`;
    }
    if (h.street === 'showdown') {
      const pots = h.pots;
      const blocks = pots.map((p, i) => {
        if (p.winners) return '';
        const sel = ui.winners[i] || [];
        return `<div><b>${pots.length > 1 ? (i ? 'Pot annexe ' + i : 'Pot principal') + ' · ' : 'Pot · '}${fmt(p.amount)}</b>
          <div class="pick">${p.elig.map(id => { const pl = E.player(S, id); return `<button data-a="win" data-i="${i}" data-id="${esc(id)}" class="${sel.includes(id) ? 'sel' : ''}">${esc(pl ? pl.name : '?')}</button>`; }).join('')}</div></div>`;
      }).join('');
      return `<div class="me"><span>Qui a la meilleure main ? (plusieurs = partage)</span></div>${blocks}<button class="primary big" data-a="award">Donner le pot</button>`;
    }
    const actor = ui.actFor && ui.actFor === h.toAct ? ui.actFor : myId;
    if (h.toAct !== actor) {
      const tp = E.player(S, h.toAct);
      return `${meLine}<p class="note">En attente de <b>${esc(tp ? tp.name : '?')}</b>.</p>
        <button class="ghost mt" style="width:100%" data-a="actfor">Jouer à la place de ${esc(tp ? tp.name : '?')}</button>`;
    }
    const p = E.player(S, actor), toCall = E.toCall(S, actor), bet = h.bet[actor] || 0;
    const maxTo = bet + p.stack, minTo = Math.min(E.minRaiseTo(S), maxTo);
    const who = actor === myId ? '' : `<p class="note" style="color:var(--brass);margin:0 0 8px">Tu joues pour ${esc(p.name)}</p>`;
    const head = `${who}<div class="me"><span>${toCall > 0 ? 'À suivre : <b style="font-size:18px">' + fmt(Math.min(toCall, p.stack)) + '</b>' : 'Personne n’a misé'}</span><span>Tapis <b>${fmt(p.stack)}</b></span></div>`;
    if (ui.raise) {
      if (!ui.raiseTo || ui.raiseTo < minTo || ui.raiseTo > maxTo) ui.raiseTo = minTo;
      const pot = E.pot(S), potTo = h.cur + pot + toCall;
      const q = [['Min', minTo], ['½ pot', Math.floor(h.cur + (pot + toCall) / 2)], ['Pot', potTo], ['Tapis', maxTo]]
        .map(([l, v]) => `<button data-a="rq" data-v="${Math.max(minTo, Math.min(maxTo, v))}">${l}</button>`).join('');
      return `${head}<div class="amt"><span id="ra">${fmt(ui.raiseTo)}</span></div>
        <input id="rg" type="range" min="${minTo}" max="${maxTo}" step="${Math.max(1, Math.min(S.settings.sb || 1, S.settings.bb))}" value="${ui.raiseTo}" aria-label="Montant">
        <div class="quick">${q}</div>
        <div class="row"><button class="ghost big" data-a="rcancel">Retour</button><button class="raise big" data-a="rok">${h.cur ? 'Relancer à' : 'Miser'} ${fmt(ui.raiseTo)}</button></div>`;
    }
    const canRaise = maxTo > h.cur;
    return `${head}<div class="row">
      <button class="fold big" data-a="act" data-t="fold">Coucher</button>
      ${toCall > 0 ? `<button class="call big" data-a="act" data-t="call">${toCall >= p.stack ? 'Tapis ' + fmt(p.stack) : 'Suivre ' + fmt(toCall)}</button>`
        : `<button class="chk big" data-a="act" data-t="check">Check</button>`}
      </div>
      <div class="row mt">
        ${canRaise && maxTo > minTo ? `<button class="raise big" data-a="raise">${h.cur ? 'Relancer' : 'Miser'}</button>` : ''}
        ${canRaise ? `<button class="allin big" data-a="act" data-t="allin">Tapis (${fmt(p.stack)})</button>` : ''}
      </div>`;
  }

  function sheet() {
    const sh = ui.sheet;
    let body = '';
    if (sh.k === 'menu') {
      const host = S.hostId === myId;
      body = `<h3>Table ${esc(S.code)}</h3><div class="list">
        <button data-a="share">Inviter des joueurs (lien)</button>
        <button data-a="undo" ${S.prev ? '' : 'disabled'}>Annuler la dernière action</button>
        ${host ? '<button data-a="settings">Modifier les blindes et le tapis de recave</button>' : ''}
        <a class="lnk" href="spectateur.html${esc(location.search)}#${esc(S.code)}" target="_blank" rel="noopener">Écran spectateur (à ouvrir sur une TV ou un ordi)</a>
        <button data-a="history">Historique</button>
        ${S.hand ? '<button data-a="cancelhand">Annuler la main en cours (rendre les mises)</button>' : ''}
        <button data-a="leave">Quitter la table sur ce téléphone</button>
        ${host ? '<button data-a="close" style="color:#ffb3ad">Fermer la partie pour tout le monde</button>' : ''}
        <button class="ghost" data-a="x">Fermer</button></div>`;
    } else if (sh.k === 'history') {
      body = `<h3>Historique</h3><ul class="log">${S.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul><button class="ghost mt" style="width:100%" data-a="x">Fermer</button>`;
    } else if (sh.k === 'settings') {
      body = `<h3>Réglages</h3><form id="fs"><div class="g3">
        <div><label for="ss">Tapis / recave</label><input id="ss" type="number" inputmode="numeric" value="${S.settings.stack}"></div>
        <div><label for="ssb">Petite blinde</label><input id="ssb" type="number" inputmode="numeric" value="${S.settings.sb}"></div>
        <div><label for="sbb">Grosse blinde</label><input id="sbb" type="number" inputmode="numeric" value="${S.settings.bb}"></div></div>
        <p class="note">${S.hand ? 'Une main est en cours : les nouvelles blindes s’appliqueront dès la main suivante.' : 'Les nouvelles blindes s’appliquent dès la prochaine main.'}</p>
        <div class="row mt"><button type="button" class="ghost" data-a="x">Annuler</button><button class="primary">Enregistrer</button></div></form>`;
    } else if (sh.k === 'player') {
      const p = E.player(S, sh.id);
      if (!p) { ui.sheet = null; return ''; }
      const busy = !!(S.hand && S.hand.order.includes(p.id));
      body = `<h3>${esc(p.name)} · ${fmt(p.stack)}</h3>
        ${busy ? '<p class="note" style="text-align:left">Joue la main en cours : tapis modifiable après la main.</p>' : ''}
        <form id="fp"><label for="pst">Tapis</label><div class="row"><input id="pst" type="number" inputmode="numeric" value="${p.stack}" ${busy ? 'disabled' : ''}><button class="primary" ${busy ? 'disabled' : ''}>Valider</button></div></form>
        <div class="list mt">
        <button data-a="rebuy" ${busy ? 'disabled' : ''}>Recaver (+${fmt(S.settings.stack)})</button>
        <button data-a="out">${p.out ? 'Revenir en jeu' : 'S’absenter (ne reçoit pas de cartes)'}</button>
        <button data-a="up">Monter d’une place</button><button data-a="down">Descendre d’une place</button>
        ${p.id === myId ? '<button data-a="rename">Changer de prénom</button>' : ''}
        <button data-a="kick" ${busy ? 'disabled' : ''} style="color:#ffb3ad">Retirer de la table</button>
        <button class="ghost" data-a="x">Fermer</button></div>`;
    } else if (sh.k === 'confirm') {
      body = `<h3>${esc(sh.title)}</h3><p>${esc(sh.text)}</p><div class="row"><button class="ghost" data-a="x">Non</button><button class="allin" data-a="yes">Oui</button></div>`;
    } else if (sh.k === 'rename') {
      body = `<h3>Ton prénom</h3><form id="fr"><input id="rn" maxlength="16" value="${esc((E.player(S, myId) || {}).name || '')}"><button class="primary mt">Valider</button></form>`;
    } else if (sh.k === 'share') {
      const url = location.origin + location.pathname + location.search + '#' + S.code;
      body = `<h3>Inviter des joueurs</h3><p>Code de la table : <b style="font-size:24px;letter-spacing:.08em">${esc(S.code)}</b></p>
        <input readonly value="${esc(url)}" id="surl"><div class="row mt"><button class="primary" data-a="copy">Copier le lien</button>${navigator.share ? '<button data-a="nshare">Envoyer…</button>' : ''}</div>
        <button class="ghost mt" style="width:100%" data-a="x">Fermer</button>`;
    }
    return `<div class="sheet" data-a="bg"><div class="box">${body}</div></div>`;
  }

  function confirmThen(title, text, fn) { ui.sheet = { k: 'confirm', title, text, fn }; render(); }

  /* ---------- Événements ---------- */
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el) return;
    const a = el.dataset.a;
    if (a === 'bg') { if (e.target === el) { ui.sheet = null; render(); } return; }
    const h = S && S.hand;
    switch (a) {
      case 'x': ui.sheet = null; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'share': ui.sheet = { k: 'share' }; render(); break;
      case 'history': ui.sheet = { k: 'history' }; render(); break;
      case 'settings': if (S.hostId !== myId) { toast('Seul le créateur de la table peut changer les blindes.'); break; } ui.sheet = { k: 'settings' }; render(); break;
      case 'leave': leave(); break;
      case 'copy': {
        const u = document.getElementById('surl').value;
        (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('Lien copié !'), () => { const i = document.getElementById('surl'); i.select(); toast('Sélectionne et copie le lien.'); });
        break;
      }
      case 'nshare': navigator.share({ title: 'Table de poker ' + S.code, text: 'Rejoins la table ' + S.code, url: document.getElementById('surl').value }).catch(() => {}); break;
      case 'undo': undo(); break;
      case 'cancelhand': confirmThen('Annuler la main ?', 'Toutes les mises de cette main sont rendues aux joueurs.', () => commit(s => E.cancelHand(s))); break;
      case 'close': confirmThen('Fermer la partie ?', 'La table sera supprimée pour tous les joueurs.', () => { if (client) client.publish(topic(), '', { qos: 1, retain: true }); setTimeout(leave, 300); }); break;
      case 'yes': { const fn = ui.sheet && ui.sheet.fn; ui.sheet = null; if (fn) fn(); render(); break; }
      case 'sit': commit(s => E.addPlayer(s, myId, store.get('name', 'Joueur'))); break;
      case 'start': ui.actFor = null; commit(s => E.startHand(s)); break;
      case 'actfor': ui.actFor = h && h.toAct; render(); break;
      case 'act': { const actor = ui.actFor && h && ui.actFor === h.toAct ? ui.actFor : myId; commit(s => E.act(s, actor, el.dataset.t)); break; }
      case 'raise': ui.raise = true; ui.raiseTo = 0; render(); break;
      case 'rcancel': ui.raise = false; render(); break;
      case 'rq': ui.raiseTo = +el.dataset.v; render(); break;
      case 'rok': { const actor = ui.actFor && h && ui.actFor === h.toAct ? ui.actFor : myId; const v = ui.raiseTo; commit(s => E.act(s, actor, 'raise', v)); break; }
      case 'win': {
        const i = +el.dataset.i, id = el.dataset.id, cur = ui.winners[i] || [];
        ui.winners[i] = cur.includes(id) ? cur.filter(x => x !== id) : cur.concat(id); render(); break;
      }
      case 'award': { const w = h.pots.map((p, i) => ui.winners[i] || []); commit(s => E.award(s, w)); break; }
      case 'player': ui.sheet = { k: 'player', id: el.dataset.id }; render(); break;
      case 'myrebuy': commit(s => E.rebuy(s, myId)); break;
      case 'rebuy': { const id = ui.sheet.id; ui.sheet = null; commit(s => E.rebuy(s, id)); break; }
      case 'out': { const id = ui.sheet.id; ui.sheet = null; commit(s => E.toggleOut(s, id)); break; }
      case 'up': case 'down': { const id = ui.sheet.id; commit(s => E.movePlayer(s, id, a === 'up' ? -1 : 1), { noUndo: false }); ui.sheet = { k: 'player', id }; render(); break; }
      case 'rename': ui.sheet = { k: 'rename' }; render(); break;
      case 'kick': { const id = ui.sheet.id, p = E.player(S, id); confirmThen('Retirer ' + (p ? p.name : '') + ' ?', 'Ses jetons quittent la table.', () => commit(s => E.removePlayer(s, id))); break; }
    }
  });

  $app.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    if (f.id === 'fs') {
      const st = { stack: document.getElementById('ss').value, sb: document.getElementById('ssb').value, bb: document.getElementById('sbb').value };
      ui.sheet = null; commit(s => E.setSettings(s, st));
    } else if (f.id === 'fp') {
      const id = ui.sheet.id, v = document.getElementById('pst').value; ui.sheet = null; commit(s => E.setStack(s, id, v));
    } else if (f.id === 'fr') {
      const n = document.getElementById('rn').value.trim(); if (!n) return; store.set('name', n); ui.sheet = null; commit(s => E.addPlayer(s, myId, n));
    }
  });

  window.addEventListener('hashchange', () => {
    const c = (location.hash || '').replace('#', '').toUpperCase();
    if (!code && c) renderHome();
  });

  /* ---------- Démarrage ---------- */
  const saved = store.get('room', null);
  const hc = (location.hash || '').replace('#', '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (saved && saved.code && (!hc || hc === saved.code)) enterRoom(saved.code, store.get('name', null));
  else renderHome();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__tapis = { get state() { return S; }, myId };
}
