/* Tac au Bac ! — interface téléphone. L'état de la partie est synchronisé par sync.js (Firebase, sinon MQTT). */
{
  const C = window.Bac;
  const qs = new URLSearchParams(location.search);
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('bac.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('bac.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  let myId = qs.get('id') || store.get('id', null);
  if (!myId) { myId = Array.from({ length: 12 }, () => ALPHA[Math.random() * ALPHA.length | 0]).join(''); store.set('id', myId); }
  if (window.Chat) Chat.me(myId);

  let S = null, room = null, code = null, connected = false, pendingCreate = null, pendingName = null;
  const ui = { sheet: null, rk: '', draft: [], sent: '', saveT: 0, flushed: false };
  const $app = document.getElementById('app');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const COLORS = ['#ffdf4a', '#7fd3ff', '#ff8a7a', '#8ee6b4', '#c9a6ff', '#ffb3c7', '#e8e08a', '#8fe3ee', '#ffc58a', '#b8c4ff'];
  const color = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const av = (id, name, cls) => `<span class="av ${cls || ''}" style="background:${color(id)}">${esc((name || '?').slice(0, 1).toUpperCase())}</span>`;
  const nm = id => esc(S ? C.nameOf(S, id) : '?');
  const now = () => Sync.now();
  const isHost = () => S && S.hostId === myId;
  const SILENT = { silent: true };
  const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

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
    if (!soft()) render();
  }

  // fn(copie, heure serveur) modifie la copie ; renvoyer false annule sans message. quiet : pas de rendu complet après.
  function commit(fn, quiet) {
    if (!S || !room) return Promise.resolve(false);
    return room.commit(cur => {
      const next = clone(cur);
      if (fn(next, now()) === false) throw SILENT;
      next.v = cur.v + 1; next.ts = Date.now();
      return next;
    }).then(r => {
      if (!r.ok) { if (r.error && !r.error.silent) toast(r.error.user ? r.error.message : 'Erreur : ' + (r.error.message || r.error)); return false; }
      if (quiet) { if (!soft()) render(); } else render();
      return true;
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
      onState, onConn: on => { connected = on; const d = document.querySelector('.top .dot'); if (d) d.classList.toggle('on', on); else render(); },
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
    if (ga && ga.phase === gb.phase && gb.phase === 'write' && !ga.stopBy && gb.stopBy && gb.stopBy !== myId) { vib([80, 60, 80]); toast(C.nameOf(b, gb.stopBy) + ' crie « Stop ! »'); }
    if (ga && ga.phase !== gb.phase && ['check', 'reveal'].includes(gb.phase)) vib(gb.phase === 'reveal' ? [60, 40, 60] : 50);
  }

  // grille remise à zéro à chaque nouvelle manche
  const roundKey = g => g ? [g.n, g.i, g.letter, g.list.join('§')].join('|') : '';
  function resetInput() {
    const g = S && S.game;
    const k = g && g.phase === 'write' ? roundKey(g) : ui.rk;
    if (k === ui.rk) return;
    ui.rk = k; ui.flushed = false; clearTimeout(ui.saveT);
    const mine = g.ans[myId] || [];
    ui.draft = g.list.map((_, i) => mine[i] || '');
    ui.sent = JSON.stringify(ui.draft.map(C.tidy));
  }

  /* ---------- Enregistrement de la grille (sans redessiner) ---------- */
  const dirty = () => JSON.stringify(ui.draft.map(C.tidy)) !== ui.sent;
  function save() {
    clearTimeout(ui.saveT);
    const g = S && S.game;
    if (!g || g.phase !== 'write' || roundKey(g) !== ui.rk || !dirty()) return Promise.resolve(true);
    const arr = ui.draft.slice(), k = JSON.stringify(arr.map(C.tidy));
    return commit((s, n) => { if (!s.game || roundKey(s.game) !== ui.rk) return false; C.write(s, myId, arr, n); }, true).then(ok => { if (ok) ui.sent = k; return ok; });
  }
  const later = () => { clearTimeout(ui.saveT); ui.saveT = setTimeout(save, 900); };

  // pendant l'écriture, un changement d'état ne redessine pas les cases (on garderait le clavier ouvert)
  function soft() {
    const g = S && S.game;
    if (!g || g.phase !== 'write' || ui.sheet || stage() !== stageKey || !document.querySelector('[data-form]')) return false;
    const p = document.querySelector('[data-prog]'); if (p) p.innerHTML = progress(g);
    const b = document.querySelector('[data-stopban]'); if (b) b.outerHTML = stopBanner(g);
    document.querySelectorAll('[data-until]').forEach(el => { el.dataset.until = g.end; });
    updStop();
    return true;
  }

  /* ---------- Chrono : mise à jour légère + avancement de la partie ---------- */
  let stageKey = '', tickKey = '', tickAt = 0;
  function stage() {
    const g = S && S.game; if (!g) return '';
    const t = now();
    return [g.n, g.i, g.phase, g.letter, g.phase === 'write' && t >= g.start, g.phase === 'write' && t >= g.end].join('|');
  }
  setInterval(() => {
    if (!S || !S.game) return;
    const g = S.game, t = now();
    // stylos levés : on envoie tout de suite ce qui reste
    if (g.phase === 'write' && t >= g.end && !ui.flushed && roundKey(g) === ui.rk) { ui.flushed = true; save(); }
    const k = stage(); if (k !== stageKey) { if (g.phase === 'write' && t >= g.start && t < g.start + 1500) vib(80); render(); return; }
    updTimers(t);
    // l'hôte fait avancer la partie à l'heure ; les autres (et la TV) prennent le relais s'il ne répond plus
    if (C.due(S, isHost() ? t : t - 1500)) {
      const tk = k + '|' + g.end;
      if (tk !== tickKey || t - tickAt > 2500) { tickKey = tk; tickAt = t; commit((s, n) => C.tick(s, n) ? undefined : false); }
    }
  }, 250);
  function updTimers(t) {
    document.querySelectorAll('[data-until]').forEach(el => {
      const until = +el.dataset.until, span = +el.dataset.span, left = Math.max(0, until - t);
      if (el.tagName === 'I') { el.style.width = Math.min(100, 100 * left / span) + '%'; el.parentNode.classList.toggle('low', left < 15000); }
      else { el.textContent = el.dataset.fmt === 'mm' ? mmss(left) : Math.max(1, Math.ceil(left / 1000)); if (el.classList.contains('tclock')) el.classList.toggle('low', left < 15000); }
    });
  }

  /* ---------- Écrans ---------- */
  function render() {
    stageKey = stage();
    resetInput();
    const f = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.ci : null;
    if (!code) $app.innerHTML = home();
    else if (!S) $app.innerHTML = `${topbar()}<div class="wrap"><p class="mut" style="text-align:center;margin-top:60px">Connexion à la partie ${esc(code)}…</p></div>`;
    else if (!C.player(S, myId)) $app.innerHTML = topbar() + `<div class="wrap">${joinForm()}</div>`;
    else $app.innerHTML = topbar() + `<div class="wrap">${S.game ? gameView() : lobby()}</div>`;
    if (ui.sheet) $app.insertAdjacentHTML('beforeend', `<div class="sheet-bg" data-a="close"><div class="sheet" data-stop>${sheet()}</div></div>`);
    const q = document.getElementById('qrimg'); if (q) drawQR(q);
    if (f != null && !ui.sheet) { const el = document.querySelector(`[data-ci="${f}"]`); if (el && !el.disabled) el.focus({ preventScroll: true }); }
    updStop();
  }

  const live = () => { const g = S && S.game, t = now(); return !!g && g.phase === 'write' && t >= g.start && t < g.end; };
  function topbar() {
    const me = S && C.player(S, myId);
    return `<div class="top"><button class="code" data-a="share" aria-label="Partager la partie"><span class="dot ${connected ? 'on' : ''}"></span>${esc(code)}</button><span class="grow"></span>
      ${S && S.game && me ? (live() ? `<span class="mini">${esc(S.game.letter)}</span><span class="tclock" data-until="${S.game.end}" data-fmt="mm">${mmss(S.game.end - now())}</span>` : `<span class="pts">${me.score} pts</span>`) : ''}
      <button class="ico" data-a="rules" aria-label="Règles">?</button><button class="ico" data-a="menu" aria-label="Menu">⋯</button>
      ${live() ? `<div class="tbar"><i data-until="${S.game.end}" data-span="${S.game.t * 1000}" style="width:${Math.max(0, Math.min(100, 100 * (S.game.end - now()) / (S.game.t * 1000)))}%"></i></div>` : ''}</div>`;
  }

  function home() {
    const name = store.get('name', '');
    const h = (location.hash || '').replace('#', '').toUpperCase();
    const inv = /^[A-Z0-9]{4,6}$/.test(h) ? h : '';
    const n = C.pool('tout').length;
    return `<div class="wrap${inv ? ' inv' : ''}"><div class="hero"><img src="icon.svg" alt=""><h1>Tac au <em>Bac</em> !</h1><p>Le petit bac éclair : une lettre, des catégories,<br>le premier qui a tout rempli crie « Stop ! »</p></div>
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
      <p class="mut small" style="text-align:center;margin-top:22px">${C.MINP} à ${C.MAXP} joueurs · ${n} catégories · écran TV facultatif</p></div>`;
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
    return `<ul class="list">${C.ranking(S).map((p, i) => `<li>${opts.rank ? `<span class="mut" style="width:20px;text-align:right">${i + 1}</span>` : ''}${av(p.id, p.name)}<span class="grow">${esc(p.name)}${p.id === myId ? ' <span class="mut small">(toi)</span>' : ''}${p.id === S.hostId ? ' <span class="tag">hôte</span>' : ''}${opts.stats ? `<br><span class="mut small">${plural(p.found || 0, 'bonne réponse')} · ${plural(p.stops || 0, 'Stop')}</span>` : ''}</span>
      ${opts.gain && g && g.res && g.res.pts[p.id] ? `<span class="small" style="color:var(--ok);font-weight:700">+${g.res.pts[p.id]}</span>` : ''}
      ${opts.score !== false ? `<span class="pts">${p.score}</span>` : ''}
      ${opts.kick ? `<button class="btn-small ico" data-a="kick" data-id="${p.id}" aria-label="Retirer ${esc(p.name)}" style="background:none;color:var(--mut)">×</button>` : ''}</li>`).join('')}</ul>`;
  }

  function settingsBlock() {
    const st = Object.assign({}, C.DEF, S.settings);
    const chip = (a, v, cur, label) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="${a}" data-v="${v}">${label}</button>`;
    return `<div class="panel"><div class="kicker">Réglages</div>
      <label>Catégories</label><div class="chips">${Object.keys(C.CATS).map(k => chip('cats', k, st.cats, C.CATS[k])).join('')}</div>
      <label>Catégories par manche</label><div class="chips">${C.KS.map(n => chip('k', n, st.k, n)).join('')}</div>
      <label>Temps par manche</label><div class="chips">${C.TIMES.map(n => chip('t', n, st.t, n < 120 ? n + ' s' : n / 60 + ' min')).join('')}</div>
      <label>Nombre de manches</label><div class="chips">${C.NS.map(n => chip('n', n, st.n, n)).join('')}</div>
      <label>Bonus si tu es seul·e à trouver dans une catégorie</label><div class="chips">${chip('alone', true, st.alone !== false, '15 points')}${chip('alone', false, st.alone !== false, 'Non, 10 comme une réponse unique')}</div>
      <label>Lettres</label><div class="chips">${chip('hard', false, st.hard, 'Sans K Q W X Y Z')}${chip('hard', true, st.hard, 'Toutes')}</div></div>`;
  }

  function lobby() {
    const n = S.players.length, ended = S.parties > 0;
    return `<div class="panel" style="text-align:center"><div class="kicker">Le salon</div>
        <p class="disp" style="font-size:28px;margin:4px 0">Code <span style="letter-spacing:.1em">${esc(S.code)}</span></p>
        <p class="mut small" style="margin:0">Les autres scannent le QR code ou tapent le code sur la même page.</p>
        <img id="qrimg" class="qr" alt="QR code pour rejoindre">
        <div class="row"><button class="btn-soft" data-a="share">Partager le lien</button><button class="btn-soft" data-a="tv">Écran TV</button></div></div>
      <h2>Joueurs (${n})</h2>${scoreList({ score: ended, kick: true })}
      ${settingsBlock()}
      <button class="btn-main" data-a="start" ${n >= C.MINP ? '' : 'disabled'}>${n >= C.MINP ? (ended ? 'Lancer une nouvelle partie' : 'Lancer la partie') : 'Il faut au moins ' + C.MINP + ' joueurs'}</button>
      <p class="mut small" style="text-align:center">Chacun écrit sur son téléphone, puis on corrige ensemble à voix haute.</p>`;
  }

  const timer = (until, span) => `<div class="bar"><i data-until="${until}" data-span="${span}" style="width:${Math.max(0, Math.min(100, 100 * (until - now()) / span))}%"></i></div>`;
  const header = g => `<div class="kicker">Manche ${g.i + 1}/${g.total}</div>`;

  function gameView() {
    const g = S.game;
    if (g.phase === 'end') return endView();
    if (g.phase === 'write') return header(g) + writeView(g);
    if (g.phase === 'check') return header(g) + checkView(g);
    return header(g) + revealView(g);
  }

  const progress = g => `<div class="who">${S.players.map(p => { const k = C.filled(g, p.id); return `<span title="${esc(p.name)} : ${k}/${g.list.length}" style="opacity:${k ? .35 + .65 * k / g.list.length : .25}">${av(p.id, p.name, 's')}</span>`; }).join('')}</div>`;
  const stopBanner = g => g.stopBy ? `<div class="stopban fade" data-stopban>${g.stopBy === myId ? 'Tu as crié « Stop ! »' : nm(g.stopBy) + ' a crié « Stop ! »'} · plus que <span data-until="${g.end}">${Math.max(1, Math.ceil((g.end - now()) / 1000))}</span> s</div>` : '<div data-stopban></div>';
  const hint = (g, v) => v && !C.fits(g.letter, v) ? `ne commence pas par ${g.letter}` : '';

  function writeView(g) {
    const t = now(), before = t < g.start, over = t >= g.end;
    let h = '';
    if (before) h += `<div class="count"><div><div class="mut">La lettre est…</div><div class="letter pop" style="margin-top:14px">${esc(g.letter)}</div><div class="n" data-until="${g.start}">${Math.ceil((g.start - t) / 1000)}</div><div class="mut">${g.list.length} catégories · ${g.t} s</div></div></div>`;
    h += `<div class="head"><div class="letter">${esc(g.letter)}</div><div class="grow">${over ? '<div class="clock" style="color:var(--red)">Stylos levés !</div><div class="mut small">On ramasse les copies…</div>' : `<div class="clock" data-until="${g.end}" data-fmt="mm">${mmss(g.end - t)}</div><div class="mut small">Tout doit commencer par <b>${esc(g.letter)}</b></div>`}</div></div>`;
    if (!over) h += timer(g.end, g.t * 1000);
    h += stopBanner(g);
    h += `<div class="sheetp" data-form>${g.list.map((c, i) => `<label class="field"><span class="cat">${esc(c)}<span class="bad" data-hint="${i}">${hint(g, ui.draft[i])}</span></span>
      <input data-ci="${i}" value="${esc(ui.draft[i])}" maxlength="${C.MAXLEN}" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="${i + 1 < g.list.length ? 'next' : 'done'}" placeholder="${esc(g.letter)}…" ${before || over ? 'disabled' : ''}></label>`).join('')}</div>`;
    h += `<div class="stopdock"><button class="btn-stop" data-a="stop" ${over || before ? 'disabled' : ''}>Stop !</button></div>`;
    h += `<div class="mut small" style="text-align:center;margin-top:10px" data-prog>${progress(g)}</div>`;
    return h;
  }
  // le bouton Stop ne s'allume que si tout est rempli
  function updStop() {
    const b = document.querySelector('[data-a="stop"]'), g = S && S.game;
    if (!b || !g || g.phase !== 'write') return;
    const t = now(), full = ui.draft.every(v => C.tidy(v));
    const can = full && t >= g.start && t < g.end && !g.stopBy;
    b.disabled = !can;
    b.textContent = g.stopBy ? '« Stop ! » crié' : full ? 'Stop !' : 'Stop ! (remplis tout)';
  }

  // une case de correction
  function cell(g, ci, id, mode, grp) {
    const w = g.ans[id] && g.ans[id][ci]; let who = `<small>${nm(id)}${id === myId ? ' (toi)' : ''}</small>`;
    if (mode === 'reveal') {
      const c = g.res.cells[ci + '|' + id], why = { empty: '', letter: 'mauvaise lettre', rej: 'refusé', alone: 'seul·e à trouver', shared: 'même réponse', unique: '' }[c.st];
      return `<div class="ans ${c.st === 'empty' ? 'none' : ['letter', 'rej'].includes(c.st) ? 'x' : ''}">${av(id, C.nameOf(S, id), 's')}<div class="w">${c.w ? esc(c.w) : '—'}${who.replace('</small>', why ? ' · ' + why + '</small>' : '</small>')}</div><span class="score p${c.pts}">${c.pts ? '+' + c.pts : '0'}</span></div>`;
    }
    if (!w) return `<div class="ans none">${av(id, C.nameOf(S, id), 's')}<div class="w">—${who}</div></div>`;
    if (!C.fits(g.letter, w)) return `<div class="ans x">${av(id, C.nameOf(S, id), 's')}<div class="w">${esc(w)}${who.replace('</small>', ' · mauvaise lettre</small>')}</div></div>`;
    const by = g.rej[ci + '|' + id] || [], x = C.refused(S, ci, id), n = by.length, tw = (grp && grp.map[id]) || [];
    const dup = !x && grp && grp.ids.length > 1 ? `<button class="nope dupb ${tw.length ? 'on2' : ''}" data-a="dupask" data-c="${ci}" data-id="${id}" aria-label="Indiquer un doublon">≈</button>` : '';
    if (tw.length) who = who.replace('</small>', ' · = ' + tw.map(nm).join(', ') + '</small>');
    const btn = dup + (id === myId ? `<span class="mine">${n ? n + ' refus' : 'ta réponse'}</span>`
      : `<button class="nope ${by.includes(myId) ? 'on' : ''}" data-a="nope" data-c="${ci}" data-id="${id}" aria-pressed="${by.includes(myId)}">${by.includes(myId) ? '✗ Refusé' : 'Refuser'}${n ? ' · ' + n : ''}</button>`);
    return `<div class="ans ${x ? 'x' : ''}">${av(id, C.nameOf(S, id), 's')}<div class="w">${esc(w)}${who}</div>${btn}</div>`;
  }

  const grpOf = ci => { const ids = C.valid(S, ci); return { ids, map: C.groups(S, ci, ids) }; };
  function checkView(g) {
    const n = S.players.length, k = Object.keys(g.ok).length, mine = !!g.ok[myId];
    let h = `<div class="head"><div class="letter">${esc(g.letter)}</div><div class="grow"><div class="disp" style="font-size:28px;line-height:1">Correction</div><div class="mut small">Refuse les réponses douteuses (refusée si la majorité des autres la refusent). Touche <b>≈</b> pour lier deux réponses identiques à une faute près.</div></div></div>`;
    h += g.list.map((c, ci) => `<div class="ccat"><h3>${esc(c)}</h3>${(grp => S.players.map(p => cell(g, ci, p.id, null, grp)).join(''))(grpOf(ci))}</div>`).join('');
    h += `<div class="stack" style="margin-top:16px"><button class="${mine ? 'btn-line' : 'btn-main'}" data-a="done">${mine ? 'Finalement, je relis encore' : 'J’ai fini de corriger'} (${k}/${n})</button>
      ${isHost() ? '<button class="btn-line" data-a="countask">Compter les points maintenant</button>' : ''}</div>
      <div class="who" style="margin-top:12px">${S.players.map(p => `<span title="${esc(p.name)}" style="opacity:${g.ok[p.id] ? 1 : .3}">${av(p.id, p.name, 's')}</span>`).join('')}</div>`;
    return h;
  }

  function revealView(g) {
    const R = g.res, mine = R.pts[myId] || 0;
    const top = Math.max(...Object.values(R.pts)), best = S.players.filter(p => R.pts[p.id] === top && top > 0);
    let h = `<div class="banner fade"><div class="mut small">Lettre ${esc(g.letter)} · ${best.length ? 'meilleure copie' : 'personne ne marque'}</div><div class="bigname">${best.map(p => esc(p.name)).join(' et ') || '…'}</div>${top ? `<div class="mut">${top} points</div>` : ''}
      <p style="margin:8px 0 0">${mine ? `<b style="color:var(--ok)">+${mine} pour toi</b>` : '<span class="mut">0 point pour toi</span>'}</p></div>`;
    h += `<div class="legend">${g.alone !== false ? '<span><b style="color:#e0b81f">15</b> seul·e à trouver</span>' : ''}<span><b style="color:var(--ok)">10</b> réponse unique</span><span><b style="color:#7fa2ff">5</b> même réponse</span></div>`;
    h += g.list.map((c, ci) => `<div class="ccat"><h3>${esc(c)}</h3>${S.players.map(p => cell(g, ci, p.id, 'reveal')).join('')}</div>`).join('');
    h += isHost() ? `<button class="btn-main" data-a="next" style="margin-top:14px">${g.i + 1 >= g.total ? 'Voir le classement final' : 'Manche suivante'}</button>`
      : `<p class="mut small" style="text-align:center;margin-top:14px">${nm(S.hostId)} lance la manche suivante.</p>`;
    h += `<h2>Classement</h2>${scoreList({ rank: true, gain: true })}`;
    return h;
  }

  function endView() {
    const ps = C.ranking(S), me = ps.findIndex(p => p.id === myId);
    const pod = [1, 0, 2].map(i => ps[i] ? `<div class="p${i + 1}"><div style="font-size:26px">${['🥇', '🥈', '🥉'][i]}</div><b>${esc(ps[i].name)}</b><span class="small">${ps[i].score} pts</span></div>` : '<div style="visibility:hidden"></div>').join('');
    return `<div class="kicker">Partie terminée</div><h1 class="fade" style="font-size:40px;margin:4px 0 6px">${me === 0 ? 'Tu as gagné !' : esc(ps[0].name) + ' gagne !'}</h1>
      ${me > 0 ? `<p class="mut" style="margin:0">Tu finis ${me + 1}e sur ${ps.length}.</p>` : ''}
      <div class="pod">${pod}</div>
      ${scoreList({ rank: true, stats: true })}
      <div class="stack" style="margin-top:16px"><button class="btn-main" data-a="start">Rejouer</button><button class="btn-line" data-a="lobby">Changer les réglages</button></div>`;
  }

  function sheet() {
    const s = ui.sheet;
    if (s.k === 'rules') return `<h2>Comment on joue</h2><div class="rules">
      <p>Le petit bac, version éclair, de ${C.MINP} à ${C.MAXP} joueurs. Un joueur crée la partie, les autres la rejoignent avec le code ou le QR code. Une télé (menu ⋯ › Écran TV) peut afficher la lettre, le chrono et les copies.</p>
      <p><b>1. La lettre.</b> Chaque manche tire une lettre et quelques catégories (Pays, Animal, Chose qui pique…). Après 3 secondes, à vos stylos !</p>
      <p><b>2. Écrire.</b> Trouve un mot qui commence par la lettre pour chaque catégorie (« le », « la », « un »… devant sont acceptés). Ta copie s’enregistre toute seule.</p>
      <p><b>3. Stop !</b> Le premier qui a tout rempli peut crier « Stop ! » : il ne reste que ${C.STOP_MS / 1000} secondes aux autres. Sinon, la manche s’arrête à la fin du chrono.</p>
      <p><b>4. La correction.</b> Toutes les copies s’affichent. Chacun peut refuser les réponses douteuses des autres ; une réponse est refusée si plus de la moitié des autres joueurs la refusent. Les mots qui ne commencent pas par la bonne lettre sont refusés d’office.</p>
      <p><b>Les points.</b> Réponse acceptée et unique : <b>${C.P.unique}</b>. Même réponse qu’un autre joueur : <b>${C.P.shared}</b> chacun. Bonus (réglable dans le salon) : seul·e à avoir une réponse acceptée dans la catégorie, <b>${C.P.alone}</b>. Les accents, majuscules, articles et pluriels ne comptent pas pour comparer ; pour une faute d’orthographe, le bouton <b>≈</b> permet d’indiquer à la main que deux réponses sont les mêmes.</p></div>
      <button class="btn-soft" data-a="close" style="width:100%;margin-top:10px">Compris</button>`;
    const g = S && S.game;
    if (s.k === 'menu') return `<h2>Partie ${esc(code)}</h2><div class="stack">
      <button class="btn-soft" data-a="share">Partager le lien de la partie</button>
      <button class="btn-soft" data-a="tv">Ouvrir l’écran TV</button>
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="renameask">Changer de prénom</button>' : ''}
      ${g && g.phase === 'write' ? '<button class="btn-soft" data-a="rerollask">Relancer la manche (autre lettre)</button><button class="btn-soft" data-a="endask">Arrêter le chrono maintenant</button>' : ''}
      ${g && g.phase === 'check' ? '<button class="btn-soft" data-a="countask">Compter les points maintenant</button>' : ''}
      ${g && g.phase === 'reveal' ? '<button class="btn-soft" data-a="next">Manche suivante</button>' : ''}
      ${g && g.phase !== 'end' ? '<button class="btn-soft" data-a="lobbyask">Arrêter la partie (retour au salon)</button>' : ''}
      ${S && C.player(S, myId) ? '<button class="btn-soft" data-a="quit">Quitter la partie</button>' : ''}
      <button class="btn-line" data-a="leave">Revenir à l’accueil</button></div>`;
    if (s.k === 'confirm') return `<h2>${esc(s.title)}</h2><p class="mut">${esc(s.text || '')}</p><div class="stack"><button class="btn-main" data-a="yes">${esc(s.ok || 'Confirmer')}</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    if (s.k === 'dup') {
      const ci = s.ci, id = s.id, gm = S.game;
      if (!gm || gm.phase !== 'check' || !(gm.ans[id] && gm.ans[id][ci])) return '<p class="mut">La correction est terminée.</p><button class="btn-line" data-a="close">Fermer</button>';
      const others = C.valid(S, ci).filter(x => x !== id), k0 = C.key(gm.ans[id][ci]);
      return `<h2>Même réponse ?</h2><p class="mut" style="margin-top:0">${esc(gm.list[ci])} · « ${esc(gm.ans[id][ci])} » de ${nm(id)}. Touche les réponses qui veulent dire la même chose (faute d’orthographe, autre écriture…) : elles ne vaudront que ${C.P.shared} points chacune.</p>
        <div class="stack">${others.length ? others.map(o => { const auto = C.key(gm.ans[o][ci]) === k0, on = auto || C.linked(gm, ci, id, o);
          return `<button class="dupl ${on ? 'on' : ''}" data-a="link" data-c="${ci}" data-id="${id}" data-o="${o}" ${auto ? 'disabled' : ''}>${av(o, C.nameOf(S, o), 's')}<span class="grow"><b class="hand">${esc(gm.ans[o][ci])}</b><br><span class="small">${nm(o)}${auto ? ' · identique' : ''}</span></span><span>${on ? '= pareil' : 'différent'}</span></button>`; }).join('') : '<p class="mut">Aucune autre réponse valable dans cette catégorie.</p>'}
        <button class="btn-main" data-a="close">OK</button></div>`;
    }
    if (s.k === 'rename') return `<h2>Ton prénom</h2><input id="rn" maxlength="18" value="${esc(C.nameOf(S, myId))}"><div class="stack" style="margin-top:12px"><button class="btn-main" data-a="rename">Valider</button><button class="btn-line" data-a="close">Annuler</button></div>`;
    return '';
  }

  /* ---------- QR et partage ---------- */
  function joinUrl() { return location.origin + location.pathname + '#' + code; }
  function tvUrl() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'tv.html' + location.search + '#' + code; }
  function drawQR(img) { try { const q = qrcode(0, 'M'); q.addData(joinUrl()); q.make(); img.src = q.createDataURL(6, 2); } catch (e) { img.classList.add('hidden'); } }
  async function share() {
    const url = joinUrl();
    try { if (navigator.share) { await navigator.share({ title: 'Tac au Bac !', text: 'Rejoins la partie ' + code, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Lien copié !'); } catch (e) { toast(url); }
  }
  function confirmThen(title, text, fn, ok) { ui.sheet = { k: 'confirm', title, text, ok }; ui.confirmFn = fn; render(); }

  /* ---------- Saisie ---------- */
  $app.addEventListener('input', e => {
    const ci = e.target.dataset.ci; if (ci == null || !S || !S.game || S.game.phase !== 'write') return;
    ui.draft[+ci] = e.target.value;
    const hEl = document.querySelector(`[data-hint="${ci}"]`); if (hEl) hEl.textContent = hint(S.game, C.tidy(e.target.value));
    updStop(); later();
  });
  $app.addEventListener('focusout', e => { if (e.target.dataset && e.target.dataset.ci != null) later(); });

  /* ---------- Actions ---------- */
  $app.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const m = e.target.dataset.enter || { nm: 'create', jc: 'join', jn: 'joinname', rn: 'rename' }[e.target.id];
    if (m) { e.preventDefault(); act(m, e.target); return; }
    const ci = e.target.dataset.ci;
    if (ci != null) { e.preventDefault(); const nx = document.querySelector(`[data-ci="${+ci + 1}"]`); if (nx) nx.focus(); else { e.target.blur(); save(); } }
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
      case 't': case 'k': case 'n': case 'cats': case 'hard': case 'alone': { const v = el.dataset.v; commit(s => C.setSettings(s, { [a]: v })); break; }
      case 'start': commit((s, n) => C.start(s, n)); break;
      // écriture
      case 'stop': {
        const arr = ui.draft.slice(); clearTimeout(ui.saveT); vib(40);
        commit((s, n) => C.stop(s, myId, arr, n), true).then(ok => { if (ok) ui.sent = JSON.stringify(arr.map(C.tidy)); });
        break;
      }
      case 'rerollask': confirmThen('Relancer la manche ?', 'Nouvelle lettre, nouvelles catégories : ce qui a été écrit est effacé.', () => commit((s, n) => C.reroll(s, n)), 'Relancer'); break;
      case 'endask': confirmThen('Arrêter le chrono ?', 'Stylos levés pour tout le monde dans 3 secondes.', () => commit((s, n) => { const g = s.game; if (!g || g.phase !== 'write') return false; g.end = Math.min(g.end, n + 3000); }), 'Arrêter'); break;
      // correction
      case 'dupask': ui.sheet = { k: 'dup', ci: +el.dataset.c, id: el.dataset.id }; render(); break;
      case 'link': { const ci = +el.dataset.c, a2 = el.dataset.id, o = el.dataset.o; vib(15); commit(s => C.link(s, myId, ci, a2, o, !C.linked(s.game, ci, a2, o))); break; }
      case 'nope': { const ci = +el.dataset.c, id = el.dataset.id, on = !(S.game.rej[ci + '|' + id] || []).includes(myId); vib(15); commit(s => C.reject(s, myId, ci, id, on)); break; }
      case 'done': commit((s, n) => C.done(s, myId, !s.game.ok[myId], n)); break;
      case 'countask': confirmThen('Compter les points ?', 'On arrête la correction avec les refus déjà donnés.', () => commit((s, n) => { if (!s.game || s.game.phase !== 'check') return false; C.reveal(s, n); }), 'Compter'); break;
      // déroulé
      case 'next': ui.sheet = null; commit((s, n) => C.next(s, n)); break;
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
  window.__bac = { get state() { return S; }, myId, ui };
}
