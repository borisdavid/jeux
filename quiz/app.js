/* Ça Buzze ! — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const Q = window.Quiz, B = window.Questions;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const LET = ['A', 'B', 'C', 'D'];
  const store = {
    get(k, d) { try { const v = localStorage.getItem('cabuzze.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('cabuzze.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  let ui = { sheet: null, est: '', lb: '', busy: false };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#ff8a9b', '#4be08a', '#ffd23f', '#7fd3ff', '#b9a2ff', '#ffb3d1', '#c2ef7a', '#ffc58a', '#8fe3ee', '#e0c3a0'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name) => `<span class="av" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? Q.nameOf(S, id) : '?');
  const fmt = n => (Math.round(n * 100) / 100).toLocaleString('fr-FR');
  const pts = n => (n > 0 ? '+' : '') + n.toLocaleString('fr-FR');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };

  function toast(msg) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 3000);
  }
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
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
    if (pendingName && !Q.player(S, myId)) {
      const n = pendingName; pendingName = null;
      commit(st => Q.join(st, myId, n)).then(ok => { if (!ok) render(); });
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
  function createRoom(name) { const c = newCode(); enterRoom(c, null, Q.newRoom(c, myId, name, Date.now())); }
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
    if (!ga || ga.i !== gb.i || ga.n !== gb.n) { ui.est = ''; ui.lb = ''; }
    if (ga && ga.phase === 'question' && gb.phase === 'reveal' && ga.i === gb.i) { const g = gb.gain[myId]; buzz(g > 0 ? [60, 40, 60] : g < 0 ? 300 : 40); }
    if (gb.buzz && (!ga || !ga.buzz) && gb.buzz.id === myId) buzz(120);
  }

  /* ---------- Chrono : mise à jour légère + avancement de la partie ---------- */
  let stageKey = '', tickKey = '', tickAt = 0;
  function stage() {
    const g = S && S.game; if (!g) return '';
    return [g.n, g.i, g.phase, g.phase === 'question' && now() < g.t0 ? 'pre' : 'go', g.buzz ? g.buzz.id : '', g.out.length].join('|');
  }
  setInterval(() => {
    if (!S || !S.game) return;
    const g = S.game, t = now();
    const k = stage(); if (k !== stageKey) { stageKey = k; render(); return; }
    document.querySelectorAll('[data-until]').forEach(el => {
      const until = +el.dataset.until, span = +el.dataset.span, left = Math.max(0, until - t);
      if (el.tagName === 'I') { el.style.width = (100 * left / span) + '%'; el.parentNode.classList.toggle('low', left < 5000); }
      else el.textContent = Math.ceil(left / 1000);
    });
    // l'hôte fait avancer la partie à l'heure ; les autres (et la TV) prennent le relais s'il ne répond plus
    if (Q.due(S, isHost() ? t : t - 1500)) {
      const tk = k + '|' + (g.buzz ? g.buzz.until : g.end) + '|' + g.nextAt;
      if (tk !== tickKey || t - tickAt > 2500) { tickKey = tk; tickAt = t; commit((s, n) => Q.tick(s, B, n)); }
    }
  }, 250);

  /* ---------- Écrans ---------- */
  function render() {
    stageKey = stage();
    const active = document.activeElement && document.activeElement.id;
    const sel = active && document.activeElement.selectionStart;
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!Q.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game ? gameView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    if (active) { const el = document.getElementById(active); if (el) { el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch (e) {} } }
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
  }

  function topbar() {
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${S && S.game && Q.player(S, myId) ? `<span class="pts">${Q.player(S, myId).score.toLocaleString('fr-FR')} pts</span>` : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button></div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Ça Buzze !</h1><p>Le quiz de soirée : les questions sur la télé,<br>les réponses au bout des doigts.</p></div>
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
      <p class="mut small" style="text-align:center;margin-top:22px">${B.ids().length} questions · ${B.CATS.length} catégories · 1 à 30 joueurs · un écran TV conseillé</p></div>`;
  }

  function joinForm() {
    return `<div class="panel" style="margin-top:30px"><h2 style="margin-top:0">Rejoindre la partie</h2>
      <label for="jn">Ton prénom</label><input id="jn" maxlength="18" value="${esc(store.get('name', ''))}" placeholder="ex. Camille">
      <div style="margin-top:14px"><button class="btn-main" data-a="joinname">Entrer</button></div>
      <p class="mut small">${S.players.length} joueur${S.players.length > 1 ? 's' : ''} déjà là : ${S.players.map(p => esc(p.name)).join(', ')}</p></div>`;
  }

  function scoreList(opts) {
    opts = opts || {};
    const ps = Q.ranking(S), g = S.game;
    return `<ul class="list">${ps.map((p, i) => `<li>${opts.rank ? `<span class="mut" style="width:20px;text-align:right">${i + 1}</span>` : ''}${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${opts.ok ? ` <span class="mut small">· ${p.ok || 0} bonne${(p.ok || 0) > 1 ? 's' : ''} réponse${(p.ok || 0) > 1 ? 's' : ''}</span>` : ''}</span>
      ${opts.gain && g && g.gain[p.id] ? `<span class="small" style="color:${g.gain[p.id] > 0 ? 'var(--ok)' : 'var(--ko)'};font-weight:700">${pts(g.gain[p.id])}</span>` : ''}
      ${opts.score !== false ? `<span class="pts">${p.score.toLocaleString('fr-FR')}</span>` : ''}
      ${opts.kick ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }

  function settingsBlock() {
    const st = Object.assign({}, Q.DEF, S.settings);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    const cats = st.cats || [];
    const libre = st.mode === 'libre';
    const count = B.ids(cats, st.niv === 4 ? 0 : st.niv, libre).length;
    return `<div class="panel"><div class="kicker">Mode de jeu</div>
      <div class="chips">${Object.keys(Q.MODES).map(m => chip('mode', m, st.mode, Q.MODES[m].nom)).join('')}</div>
      <p class="mut small" style="margin:8px 0 0">${Q.MODES[st.mode].desc}</p>
      <label>Nombre de questions</label><div class="chips">${[10, 15, 20, 30].map(n => chip('n', n, st.n, n)).join('')}</div>
      <label>Temps pour répondre</label><div class="chips">${[10, 15, 20, 30].map(n => chip('dur', n, st.dur, n + ' s')).join('')}${chip('dur', 0, st.dur, 'Sans chrono')}</div>
      <label>Difficulté</label><div class="chips">${[4, 1, 2, 3, 0].map(n => chip('niv', n, st.niv, Q.NIV[n])).join('')}</div>
      ${st.mode !== 'buzzer' ? `<label>Questions d’estimation (le plus proche gagne)</label><div class="chips">${chip('estset', 1, st.est ? 1 : 0, 'Oui')}${chip('estset', 0, st.est ? 1 : 0, 'Non')}</div>` : ''}
      <label>Enchaînement des questions</label><div class="chips">${chip('auto', 1, st.auto ? 1 : 0, 'Automatique')}${chip('auto', 0, st.auto ? 1 : 0, 'L’hôte passe à la suite')}</div></div>
      <div class="panel"><div class="kicker">Catégories</div>
      <div class="chips"><button class="chip ${cats.length ? '' : 'on'}" data-a="cat" data-v="">Toutes</button>${B.CATS.map(c => `<button class="chip ${cats.includes(c.k) ? 'on' : ''}" data-a="cat" data-v="${c.k}">${c.e} ${esc(c.nom)}</button>`).join('')}</div>
      <p class="small" style="margin:12px 0 0">${count} questions${st.niv === 4 || st.niv === 0 ? '' : ' (' + Q.NIV[st.niv].toLowerCase() + ')'}${libre ? ' jouables sans propositions' : ''}${st.mode !== 'buzzer' && st.est ? ' + ' + B.nEst + ' estimations' : ''}</p></div>`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0;
    return `<div class="panel" style="text-align:center"><div class="kicker">Le salon</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.14em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Joueurs (${n})</h2>${scoreList({ score: ended, kick: true })}
      ${settingsBlock()}
      <button class="btn-main" data-a="start">${ended ? 'Lancer une nouvelle partie' : 'Lancer la partie'}</button>
      <p class="mut small" style="text-align:center">Astuce : ouvre l’écran TV sur une télé ou un ordinateur, tout le monde y voit les questions.</p>`;
  }

  function header(g, q) {
    return `<div class="kicker">Question ${g.i + 1}/${g.list.length} · ${q.e} ${esc(q.cat)}${q.lvl ? ' · ' + Q.NIV[q.lvl] : ''}</div>`;
  }
  // chrono de la question ; sans chrono, l'hôte a un bouton pour passer à la réponse
  const qtimer = g => g.end ? timer(g.end, g.dur * 1000) : `<p class="mut small" style="text-align:center;margin:0 0 8px">⏳ Sans chrono : on attend que tout le monde réponde</p>${isHost() ? '<button class="btn-soft" data-a="skipask" style="margin-bottom:10px">Afficher la réponse</button>' : ''}`;
  const timer = (until, span) => `<div class="bar"><i data-until="${until}" data-span="${span}" style="width:${Math.max(0, 100 * (until - now()) / span)}%"></i></div>`;

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    const q = Q.current(S, B);
    let h = header(g, q) + `<p class="q pop">${esc(q.q)}</p>`;
    if (g.phase === 'question') h += questionView(g, q);
    else h += revealView(g, q);
    return h;
  }

  function options(g, q, cls) {
    return `<div class="ans">${[0, 1, 2, 3].map(k => { const o = Q.orig(S, k); return `<button class="opt o${k} ${cls ? cls(o) : ''}" data-a="ans" data-o="${o}"><b>${LET[k]}</b><span>${esc(q.a[o])}</span></button>`; }).join('')}</div>`;
  }

  function questionView(g, q) {
    const t = now(), mine = g.ans[myId];
    if (t < g.t0) return `<div class="count" data-until="${g.t0}" data-span="1">${Math.ceil((g.t0 - t) / 1000)}</div><p class="mut" style="text-align:center">Prêts ?</p>`;
    const nAns = Object.keys(g.ans).length, n = S.players.length;
    if (g.mode === 'buzzer') {
      if (g.buzz) {
        if (g.buzz.id === myId) return `<div class="banner pop"><div class="big">À toi !</div><p style="margin:6px 0 0">Choisis la bonne réponse</p></div>${timer(g.buzz.until, Q.BUZZ_MS)}${options(g, q)}`;
        return `${timer(g.buzz.until, Q.BUZZ_MS)}<div class="banner pop"><div class="mut small">On a buzzé !</div><div class="big">${nm(g.buzz.id)}</div><p class="mut" style="margin:6px 0 0">répond…</p></div>`;
      }
      const out = g.out.includes(myId);
      return `${qtimer(g)}${g.out.length ? `<p class="small mut" style="text-align:center">Déjà raté : ${g.out.map(nm).join(', ')}</p>` : ''}
        ${out ? `<div class="banner ko"><div class="big">Raté !</div><p style="margin:6px 0 0">Les autres peuvent encore buzzer.</p></div>` : `<button class="buzz" data-a="buzz">BUZZ</button><p class="kbd mut small" style="text-align:center">ou appuie sur <kbd>Espace</kbd></p>`}`;
    }
    if (q.t === 'est') {
      if (mine) return `${qtimer(g)}<div class="banner"><div class="mut small">Ta réponse</div><div class="big">${fmt(mine.c)} ${esc(q.u)}</div></div><p class="mut small" style="text-align:center">${nAns}/${n} ont répondu</p>`;
      return `${qtimer(g)}<p class="mut small" style="margin-top:-6px">Estimation : le plus proche gagne.</p>
        <div class="est"><input id="es" inputmode="decimal" autocomplete="off" placeholder="Ton estimation" value="${esc(ui.est)}"><span class="mut" style="flex:none">${esc(q.u)}</span></div>
        <div style="margin-top:12px"><button class="btn-main" data-a="est">Valider</button></div>`;
    }
    if (g.mode === 'libre') {
      if (mine) return `${qtimer(g)}<div class="banner"><div class="mut small">Ta réponse</div><div class="big" style="font-size:30px;word-break:break-word">${esc(mine.c)}</div></div><p class="mut small" style="text-align:center">${nAns}/${n} ont répondu</p>`;
      return `${qtimer(g)}<p class="mut small" style="margin-top:-6px">Pas de propositions : tape ta réponse. Les petites fautes sont pardonnées.</p>
        <input id="lb" autocomplete="off" autocapitalize="sentences" maxlength="60" placeholder="Ta réponse" value="${esc(ui.lb)}">
        <div style="margin-top:12px"><button class="btn-main" data-a="lb">Valider</button></div>`;
    }
    return `${qtimer(g)}${options(g, q, mine ? o => o === mine.c ? 'pick' : 'dim' : null)}
      <p class="mut small" style="text-align:center;margin-top:12px">${mine ? 'Réponse enregistrée · ' : ''}${nAns}/${n} ont répondu</p>`;
  }

  function nextBar(g) {
    if (g.nextAt) return `<div class="row" style="margin-top:14px"><span class="mut small grow">Question suivante dans <b data-until="${g.nextAt}" data-span="1">${Math.ceil((g.nextAt - now()) / 1000)}</b> s</span><button class="btn-small" data-a="pause">Pause</button><button class="btn-small" data-a="next" style="background:var(--y);color:#241c00">Suivante</button></div>`;
    if (isHost()) return `<button class="btn-main" data-a="next" style="margin-top:14px">${g.i + 1 >= g.list.length ? 'Voir le classement final' : 'Question suivante'}</button>`;
    return `<p class="mut small" style="text-align:center;margin-top:14px">${nm(S.hostId)} lance la question suivante.</p>`;
  }

  function revealView(g, q) {
    const mine = g.ans[myId], gain = g.gain[myId] || 0;
    let h = '';
    if (q.t === 'est') {
      const r = (g.rank || []).indexOf(myId);
      h += `<div class="banner pop ${gain > 0 ? 'ok' : ''}"><div class="mut small">La réponse</div><div class="big">${fmt(q.n)} ${esc(q.u)}</div>
        <p style="margin:8px 0 0">${mine ? `Toi : ${fmt(mine.c)} ${esc(q.u)} · ${r >= 0 ? (r + 1) + (r ? 'e' : 'er') : ''}${gain ? ' · <b>' + pts(gain) + '</b>' : ''}` : 'Tu n’as pas répondu.'}</p></div>`;
      h += `<ul class="list">${(g.rank || []).slice(0, 5).map((id, i) => `<li><span class="mut" style="width:20px;text-align:right">${i + 1}</span>${av(id, Q.nameOf(S, id))}<span class="grow">${nm(id)}</span><span>${fmt(g.ans[id].c)}</span>${g.gain[id] ? `<span class="pts">${pts(g.gain[id])}</span>` : ''}</li>`).join('')}</ul>`;
    } else if (g.mode === 'libre') {
      const ok = mine && mine.ok;
      h += `<div class="banner pop ${ok ? 'ok' : mine ? 'ko' : ''}"><div class="mut small">${ok ? 'Bonne réponse !' : mine ? 'Raté !' : 'Trop tard !'}${gain ? ' · <b>' + pts(gain) + '</b>' : ''}</div><div class="big" style="font-size:32px">${esc(q.a[0])}</div></div>`;
      const ids = S.players.map(p => p.id).filter(id => g.ans[id]);
      h += `<ul class="list">${ids.map(id => { const a = g.ans[id]; return `<li>${av(id, Q.nameOf(S, id))}<span class="grow">${nm(id)} <span class="mut">· ${esc(a.c)}</span></span>
        ${isHost() ? `<button class="btn-small" data-a="fix" data-id="${id}" data-v="${a.ok ? 0 : 1}" style="background:${a.ok ? 'var(--ok)' : 'var(--card)'};color:${a.ok ? '#0f1226' : 'inherit'}" aria-label="${a.ok ? 'Refuser' : 'Accepter'} la réponse de ${nm(id)}">${a.ok ? '✓' : '✗'}</button>` : `<span style="color:${a.ok ? 'var(--ok)' : 'var(--ko)'};font-weight:700">${a.ok ? '✓' : '✗'}</span>`}</li>`; }).join('') || '<li class="mut">Personne n’a répondu.</li>'}</ul>
        ${isHost() && ids.length ? '<p class="mut small" style="margin:6px 0 0">Touche ✓ ou ✗ pour corriger une réponse mal jugée.</p>' : ''}`;
    } else {
      const ok = mine && mine.c === 0;
      if (g.mode === 'buzzer') {
        const w = Object.keys(g.gain).find(id => g.gain[id] > 0);
        h += `<div class="banner pop ${ok ? 'ok' : gain < 0 ? 'ko' : ''}"><div class="big">${ok ? 'Bravo !' : w ? nm(w) + ' a trouvé' : 'Personne n’a trouvé'}</div>${gain ? `<p style="margin:6px 0 0"><b>${pts(gain)}</b></p>` : ''}</div>`;
      } else {
        h += `<div class="banner pop ${ok ? 'ok' : mine ? 'ko' : ''}"><div class="big">${ok ? 'Bonne réponse !' : mine ? 'Raté !' : 'Trop tard !'}</div>${gain ? `<p style="margin:6px 0 0"><b>${pts(gain)}</b> points</p>` : ''}</div>`;
      }
      const cnt = [0, 0, 0, 0]; Object.values(g.ans).forEach(a => { if (a.c >= 0) cnt[a.c]++; });
      h += `<div class="ans">${[0, 1, 2, 3].map(k => { const o = Q.orig(S, k); return `<div class="opt o${k} ${o === 0 ? 'good' : 'dim'} ${mine && mine.c === o ? 'pick' : ''}"><b>${o === 0 ? '✓' : LET[k]}</b><span>${esc(q.a[o])}</span>${g.mode !== 'buzzer' ? `<span class="n">${cnt[o]}</span>` : ''}</div>`; }).join('')}</div>`;
    }
    h += nextBar(g);
    h += `<h2>Classement</h2>${scoreList({ rank: true, gain: true })}`;
    return h;
  }

  function endView() {
    const ps = Q.ranking(S), me = ps.findIndex(p => p.id === myId);
    const pod = [1, 0, 2].map(i => ps[i] ? `<div class="p${i + 1}"><div style="font-size:26px">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(ps[i].name)}</b><span class="small">${ps[i].score.toLocaleString('fr-FR')} pts</span></div>` : '<div style="visibility:hidden"></div>').join('');
    return `<div class="kicker">Partie terminée</div><h1 class="pop" style="font-size:40px;margin:4px 0 6px">${me === 0 ? 'Tu as gagné !' : esc(ps[0].name) + ' gagne !'}</h1>
      ${me > 0 ? `<p class="mut" style="margin:0">Tu finis ${me + 1}e sur ${ps.length}.</p>` : ''}
      <div class="pod">${pod}</div>
      ${scoreList({ rank: true, ok: true })}
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer (nouvelles questions)</button><button class="btn-line" data-a="lobby">Changer les réglages</button></div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Un joueur crée la partie, les autres la rejoignent avec le code ou le QR code. Si vous avez une télé ou un ordinateur, ouvrez l’<b>écran TV</b> (menu ⋯) : tout le monde y voit les questions et le classement.</p>
      <p><b>Mode classique.</b> Chaque question s’affiche, puis les quatre réponses. Tout le monde répond sur son téléphone. Une bonne réponse rapporte de ${Q.P.min} à ${Q.P.max} points : plus tu es rapide, plus tu marques.</p>
      <p><b>Estimations.</b> De temps en temps, il faut deviner un nombre. Le plus proche gagne ${Q.P.est[0]} points, le 2e ${Q.P.est[1]}, le 3e ${Q.P.est[2]}. Pile la bonne valeur : +${Q.P.exact} de bonus.</p>
      <p><b>Réponse libre.</b> Pas de propositions : on tape sa réponse. Les accents, majuscules, articles et petites fautes sont pardonnés ; pour une personne, le nom de famille suffit. L’hôte peut corriger un jugement à la main pendant la correction.</p>
      <p><b>Difficulté.</b> Facile, Moyen, Difficile, tout mélangé, ou « De plus en plus dur » : un tiers de questions faciles, puis moyennes, puis difficiles.</p>
      <p><b>Sans chrono.</b> Dans les réglages, « Sans chrono » laisse le temps de réfléchir : la réponse s’affiche quand tout le monde a répondu, ou quand l’hôte appuie sur « Afficher la réponse ». Répondre vite rapporte quand même plus.</p>
      <p><b>Mode buzzer.</b> Personne ne voit les réponses au départ. Le premier qui buzze a ${Q.BUZZ_MS / 1000} secondes pour choisir : juste, +${Q.P.buzzOk} ; faux ou trop lent, −${Q.P.buzzKo} et les autres peuvent buzzer à leur tour.</p>
      <p>Le classement s’affiche après chaque question. À la fin : podium, et on peut rejouer avec de nouvelles questions.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${S && Q.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${S && S.game && S.game.phase === 'question' ? '<button class="btn-soft" data-a="skipask">Passer cette question</button>' : ''}
      ${S && S.game && S.game.phase === 'reveal' && !S.game.nextAt ? '<button class="btn-soft" data-a="next">Question suivante</button>' : ''}
      ${S && S.game && S.game.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour au salon)</button>' : ''}
      ${S && Q.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(Q.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Ça Buzze !', text: 'Rejoins le quiz ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Actions ---------- */
  $app.addEventListener('input', e => { if (e.target.id === 'es') ui.est = e.target.value; if (e.target.id === 'lb') ui.lb = e.target.value; });
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', es: 'est', lb: 'lb', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); }
  });
  // au clavier (ordinateur) : Espace ou Entrée pour buzzer, 1-4 ou A-D pour répondre
  document.addEventListener('keydown', e => {
    if (e.repeat || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target.tagName) || document.querySelector('.sheet-bg')) return;
    let el = null;
    if (e.key === ' ' || e.key === 'Enter') el = $app.querySelector('[data-a="buzz"]');
    else { const k = '1234'.indexOf(e.key) >= 0 ? '1234'.indexOf(e.key) : 'abcd'.indexOf(e.key.toLowerCase()); if (k >= 0 && e.key.length === 1) el = $app.querySelectorAll('button[data-a="ans"]')[k]; }
    if (!el || el.disabled) return;
    e.preventDefault(); act(el.dataset.a, el);
  });
  // pointerdown pour le buzzer et les réponses : chaque milliseconde compte
  $app.addEventListener('pointerdown', e => {
    const el = e.target.closest('[data-a="buzz"],button[data-a="ans"]');
    if (!el || el.disabled) return;
    e.preventDefault(); act(el.dataset.a, el);
  });
  $app.addEventListener('click', e => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    if (el.classList.contains('sheet-bg') && e.target !== el) return;
    if (el.dataset.a === 'buzz' || (el.dataset.a === 'ans' && el.tagName === 'BUTTON')) { if (e.detail === 0) act(el.dataset.a, el); return; }
    act(el.dataset.a, el);
  });

  function act(a, el) {
    const val = id => (document.getElementById(id) || {}).value || '';
    switch (a) {
      case 'create': { const n = val('nm').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); createRoom(n); break; }
      case 'join': { const c = val('jc').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 4) return toast('Le code fait 4 caractères.'); const n = val('nm').trim(); if (n) store.set('name', n); enterRoom(c, n || null); break; }
      case 'joinname': { const n = val('jn').trim(); if (!n) return toast('Entre ton prénom.'); store.set('name', n); commit(s => Q.join(s, myId, n)); break; }
      case 'share': ui.sheet = null; share(); render(); break;
      case 'tv': ui.sheet = null; window.open(tvUrl(), '_blank'); render(); break;
      case 'rules': ui.sheet = { k: 'rules' }; render(); break;
      case 'menu': ui.sheet = { k: 'menu' }; render(); break;
      case 'close': ui.sheet = null; render(); break;
      case 'yes': { const f = ui.confirmFn; ui.sheet = null; ui.confirmFn = null; render(); if (f) f(); break; }
      case 'leave': leave(); break;
      case 'quit': confirmThen('Quitter la partie ?', 'Tu seras retiré·e de la liste des joueurs.', () => commit(s => Q.removePlayer(s, myId)).then(ok => { if (ok) leave(); }), 'Quitter'); break;
      case 'renameask': ui.sheet = { k: 'rename' }; render(); break;
      case 'rename': { const n = val('rn').trim(); ui.sheet = null; store.set('name', n); commit(s => Q.rename(s, myId, n)); break; }
      case 'kick': { const id = el.dataset.id; if (id === myId) return act('quit'); confirmThen('Retirer ' + Q.nameOf(S, id) + ' ?', 'Ses points sont perdus.', () => commit(s => Q.removePlayer(s, id)), 'Retirer'); break; }
      case 'lb': { const t = ui.lb.trim(); if (!t) return toast('Écris une réponse.'); commit((s, n) => Q.answer(s, B, myId, t, n)); break; }
      case 'fix': { const id = el.dataset.id, v = el.dataset.v === '1'; commit(s => Q.setOk(s, id, v)); break; }
      case 'mode': case 'n': case 'dur': case 'niv': { const v = el.dataset.v; commit(s => Q.setSettings(s, { [a]: v })); break; }
      case 'estset': { const v = el.dataset.v === '1'; commit(s => Q.setSettings(s, { est: v })); break; }
      case 'est': { const t = ui.est.trim(); if (!t) return toast('Entre un nombre.'); commit((s, n) => Q.answer(s, B, myId, t, n)); break; }
      case 'auto': { const v = el.dataset.v === '1'; commit(s => Q.setSettings(s, { auto: v })); break; }
      case 'cat': { const v = el.dataset.v; commit(s => { const c = ((s.settings && s.settings.cats) || []).slice(); if (!v) return Q.setSettings(s, { cats: null }); const i = c.indexOf(v); if (i >= 0) c.splice(i, 1); else c.push(v); Q.setSettings(s, { cats: c }); }); break; }
      case 'start': commit((s, n) => Q.start(s, B, n)); break;
      case 'ans': {
        const o = +el.dataset.o, g = S.game;
        if (!g || g.phase !== 'question' || ui.busy) return;
        if (g.mode === 'buzzer') { if (!g.buzz || g.buzz.id !== myId) return; ui.busy = true; commit((s, n) => Q.buzzAnswer(s, B, myId, o, n)).then(() => { ui.busy = false; }); }
        else { if (g.ans[myId]) return; ui.busy = true; commit((s, n) => Q.answer(s, B, myId, o, n)).then(() => { ui.busy = false; }); }
        break;
      }
      case 'buzz': if (ui.busy) return; ui.busy = true; buzz(30); commit((s, n) => Q.buzz(s, myId, n)).then(() => { ui.busy = false; }); break;
      case 'pause': commit(s => Q.pause(s)); break;
      case 'next': ui.sheet = null; commit((s, n) => { if (!s.game || s.game.phase !== 'reveal') return false; Q.next(s, n); }); break;
      case 'skipask': confirmThen('Passer cette question ?', 'On affiche la réponse tout de suite.', () => commit((s, n) => Q.skip(s, B, n)), 'Passer'); break;
      case 'lobby': commit(s => Q.toLobby(s)); break;
      case 'lobbyask': confirmThen('Arrêter la partie ?', 'Retour au salon : les scores de cette partie sont perdus.', () => commit(s => { Q.toLobby(s); s.players.forEach(p => { p.score = 0; p.ok = 0; }); }), 'Arrêter'); break;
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
  window.__cb = { get state() { return S; }, myId };
}
