/* Discussion commune à toutes les apps : messages texte + réactions rapides (smileys).
   À charger juste après le sync.js de l'app (<script src="../chat.js"></script>).
   - Se branche tout seul sur la partie : chaque Sync.open(CODE) d'une vraie partie ouvre aussi la salle « CODE-chat »
     avec la même synchro (Firebase, sinon MQTT), donc rooms/<préfixe de l'app>CODE-chat dans Firebase.
   - Téléphone : bouton 💬 déplaçable (glisser), panneau de discussion, réactions, bulles d'aperçu.
   - Écran TV (tv.html, spectateur.html) : pas de bouton, les messages et réactions s'affichent par-dessus.
   - L'app appelle Chat.me(myId) pour que le prénom soit repris de la partie (players[] ou people{}).
   État de la salle : { v, ts, m: [{ i, t, id, n, x }  (message)  |  { i, t, id, n, r }  (réaction)] }, 60 derniers. */
(function (root) {
  if (!root.Sync || root.Chat) return;
  const TV = /(?:^|\/)(tv|spectateur)\.html$/.test(location.pathname);
  const EMOJIS = ['😂', '👏', '🔥', '😱', '😡', '😭', '🤔', '😏', '❤️', '👍', '🎉', '💩'];
  const KEEP = 60, MAXLEN = 200, OLD = 6 * 3600e3;
  const APP = location.pathname.replace(/\/[^/]*$/, '').split('/').pop() || 'jeux';
  const ls = {
    get(k, d) { try { const v = localStorage.getItem('jeux.chat.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('jeux.chat.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const uid = () => Math.random().toString(36).slice(2, 10);
  let myId = ls.get('id', null); if (!myId) { myId = 'c' + uid(); ls.set('id', myId); }
  let game = null;      // dernier état de la partie (pour retrouver le prénom)
  let gameHandle = null, chat = null, loaded = false, msgs = [], seen = new Set(), unread = 0, queue = [], lastReact = 0;
  let ui = null;

  // ---------- branchement sur la synchro de l'app ----------
  const KEY = /^[A-Z0-9]{4,6}(~[a-f0-9]{16})?$/;
  const open = root.Sync.open;
  root.Sync.open = function (key, cb) {
    if (!KEY.test(String(key)) || !cb) return open.apply(this, arguments);
    const wrapped = Object.assign({}, cb, { onState: function (s) { game = s; return cb.onState.apply(this, arguments); } });
    const h = open.call(this, key, wrapped);
    attach(key, h);
    const close = h.close;
    h.close = function () { if (gameHandle === h) detach(); return close.apply(this, arguments); };
    return h;
  };

  function attach(key, h) {
    detach();
    gameHandle = h; loaded = false; msgs = []; seen = new Set(); unread = 0; queue = [];
    chat = open.call(root.Sync, key + '-chat', {
      onState: s => {
        const first = !loaded; loaded = true;
        const list = (s && Array.isArray(s.m) ? s.m : []).filter(m => m && m.i && m.t > Date.now() - OLD);
        const fresh = list.filter(m => !seen.has(m.i));
        list.forEach(m => seen.add(m.i));
        msgs = list.filter(m => m.x != null);
        if (!first) fresh.forEach(show); else unread = 0;
        flush(); render();
      },
      onError: () => {}
    });
    render();
  }
  function detach() {
    if (chat) { try { chat.close(); } catch (e) {} }
    chat = null; gameHandle = null; game = null; msgs = []; loaded = false;
    render();
  }

  // ---------- envoi ----------
  function myName() {
    const g = game;
    if (g) {
      const p = Array.isArray(g.players) && g.players.find(p => p && p.id === myId);
      if (p && p.name) return p.name;
      if (g.people && g.people[myId] && g.people[myId].name) return g.people[myId].name;
    }
    return ls.get('name', '') || '';
  }
  function send(o) {
    const n = myName();
    if (!n) { askName(() => send(o)); return; }
    queue.push(Object.assign({ i: uid() + uid(), t: Date.now(), id: myId, n: String(n).slice(0, 24) }, o));
    flush();
  }
  let flushing = false;
  function flush() {
    if (!chat || !loaded || !queue.length || flushing) return;
    const batch = queue.splice(0);
    const build = cur => ({ v: ((cur && cur.v) || 0) + 1, ts: Date.now(), m: ((cur && Array.isArray(cur.m)) ? cur.m : []).concat(batch).slice(-KEEP) });
    flushing = true;
    const c = chat;
    const p = c.state ? c.commit(build) : c.set(build(null)).then(() => ({ ok: true }));
    Promise.resolve(p).then(r => {
      flushing = false;
      if (r && r.ok === false && c === chat) { queue = batch.concat(queue); setTimeout(flush, 800); }
      else if (queue.length) flush();
    }, () => { flushing = false; if (c === chat) { queue = batch.concat(queue); setTimeout(flush, 1500); } });
    // affichage immédiat chez soi
    batch.forEach(m => { if (!seen.has(m.i)) { seen.add(m.i); if (m.x != null) msgs = msgs.concat(m).slice(-KEEP); show(m, true); } });
    render();
  }
  function sendText(txt) {
    txt = String(txt || '').replace(/\s+/g, ' ').trim().slice(0, MAXLEN);
    if (txt) send({ x: txt });
  }
  function react(e) {
    const t = Date.now(); if (t - lastReact < 350) return; lastReact = t;
    send({ r: e });
    if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) {}
  }

  // ---------- affichage ----------
  const css = `
#jc-btn{position:fixed;z-index:9000;width:48px;height:48px;border-radius:50%;border:0;background:#6c5ce7;color:#fff;font-size:22px;
  box-shadow:0 4px 16px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none;opacity:.92;padding:0;cursor:pointer}
#jc-btn .b{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:#ff4d6d;color:#fff;font:700 12px/20px system-ui,sans-serif;padding:0 5px}
#jc-sheet{position:fixed;inset:0;z-index:9500;display:flex;flex-direction:column;justify-content:flex-end;background:rgba(0,0,0,.45);font-family:system-ui,-apple-system,sans-serif}
#jc-sheet .p{background:#1b1d33;color:#f1f1f8;border-radius:18px 18px 0 0;max-height:78vh;height:78vh;display:flex;flex-direction:column;padding:12px 12px calc(12px + env(safe-area-inset-bottom));box-shadow:0 -8px 30px rgba(0,0,0,.5)}
#jc-sheet .h{display:flex;align-items:center;justify-content:space-between;font-weight:700;font-size:17px;padding:2px 4px 8px}
#jc-sheet .h button{background:#2c2f4f;color:#fff;border:0;border-radius:10px;width:36px;height:36px;font-size:18px}
#jc-sheet .e{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-bottom:8px}
#jc-sheet .e button{font-size:26px;height:46px;border:0;border-radius:12px;background:#2c2f4f;padding:0}
#jc-sheet .e button:active{transform:scale(.88);background:#3d4170}
#jc-sheet .l{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:4px 2px 8px}
#jc-sheet .l .z{color:#8d90b3;text-align:center;margin:auto;font-size:14px}
#jc-sheet .m{max-width:82%;align-self:flex-start;background:#2c2f4f;border-radius:14px 14px 14px 4px;padding:6px 10px;font-size:15px;line-height:1.3;word-wrap:break-word;overflow-wrap:anywhere}
#jc-sheet .m.me{align-self:flex-end;background:#6c5ce7;border-radius:14px 14px 4px 14px}
#jc-sheet .m b{display:block;font-size:12px;opacity:.75;margin-bottom:1px}
#jc-sheet form{display:flex;gap:8px}
#jc-sheet input{flex:1;min-width:0;font-size:16px;border-radius:12px;border:1px solid #3d4170;background:#11122a;color:#fff;padding:11px 12px;outline:none}
#jc-sheet form button{border:0;border-radius:12px;background:#6c5ce7;color:#fff;font-weight:700;font-size:15px;padding:0 16px}
#jc-toasts{position:fixed;z-index:9200;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none;width:min(92vw,520px);font-family:system-ui,-apple-system,sans-serif}
#jc-toasts div{background:rgba(27,29,51,.96);color:#fff;border:1px solid #6c5ce7;border-radius:14px;padding:8px 12px;font-size:15px;box-shadow:0 6px 20px rgba(0,0,0,.45);max-width:100%;overflow-wrap:anywhere;animation:jc-in .25s ease-out;pointer-events:auto}
#jc-toasts b{color:#b9a2ff}
.jc-fly{position:fixed;z-index:9300;bottom:6vh;pointer-events:none;display:flex;flex-direction:column;align-items:center;animation:jc-up 2.8s ease-out forwards;font-family:system-ui,-apple-system,sans-serif}
.jc-fly span{font-size:44px;line-height:1;filter:drop-shadow(0 3px 6px rgba(0,0,0,.4))}
.jc-fly i{font-style:normal;font-size:12px;font-weight:700;color:#fff;background:rgba(0,0,0,.55);border-radius:8px;padding:1px 6px;margin-top:2px;white-space:nowrap}
#jc-tv{position:fixed;z-index:9200;left:1.2vw;bottom:1.5vh;display:flex;flex-direction:column;gap:.6vh;align-items:flex-start;pointer-events:none;max-width:34vw;font-family:system-ui,-apple-system,sans-serif}
#jc-tv div{background:rgba(20,22,42,.9);color:#fff;border-left:5px solid #6c5ce7;border-radius:1vh;padding:.8vh 1.2vw;font-size:2.4vh;box-shadow:0 .6vh 2vh rgba(0,0,0,.5);overflow-wrap:anywhere;animation:jc-in .3s ease-out;transition:opacity .6s}
#jc-tv b{color:#b9a2ff;margin-right:.5vw}
.jc-tvfly span{font-size:9vh}.jc-tvfly i{font-size:2.2vh;padding:.2vh .8vw}
@keyframes jc-up{0%{transform:translateY(0) scale(.6);opacity:0}12%{transform:translateY(-4vh) scale(1.15);opacity:1}70%{opacity:1}100%{transform:translateY(-62vh) scale(1);opacity:0}}
@keyframes jc-in{from{transform:translateY(-8px);opacity:0}to{transform:none;opacity:1}}`;

  const el = (tag, attrs, txt) => { const e = document.createElement(tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (txt != null) e.textContent = txt; return e; };
  function setup() {
    if (ui) return ui;
    if (!document.body) return null;
    document.head.appendChild(el('style', null, css));
    ui = {};
    if (TV) { ui.tv = el('div', { id: 'jc-tv' }); document.body.appendChild(ui.tv); return ui; }
    ui.toasts = el('div', { id: 'jc-toasts' }); document.body.appendChild(ui.toasts);
    const b = ui.btn = el('button', { id: 'jc-btn', type: 'button', 'aria-label': 'Discussion' }, '💬');
    ui.badge = el('span', { class: 'b' }); b.appendChild(ui.badge);
    document.body.appendChild(b);
    place(ls.get('pos.' + APP, null));
    // glisser pour déplacer, toucher pour ouvrir
    let st = null;
    b.addEventListener('pointerdown', e => { st = { x: e.clientX, y: e.clientY, r: b.getBoundingClientRect(), drag: false }; try { b.setPointerCapture(e.pointerId); } catch (er) {} });
    b.addEventListener('pointermove', e => {
      if (!st) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.drag && Math.hypot(dx, dy) > 8) st.drag = true;
      if (st.drag) place({ x: (st.r.left + dx) / innerWidth, y: (st.r.top + dy) / innerHeight });
    });
    b.addEventListener('pointerup', () => {
      if (!st) return; const d = st.drag; st = null;
      if (d) { const r = b.getBoundingClientRect(); ls.set('pos.' + APP, { x: r.left / innerWidth, y: r.top / innerHeight }); }
      else openSheet();
    });
    b.addEventListener('pointercancel', () => { st = null; });
    addEventListener('resize', () => place(ls.get('pos.' + APP, null)));
    return ui;
  }
  function place(p) {
    const b = ui && ui.btn; if (!b) return;
    const w = innerWidth, h = innerHeight;
    let x = p ? p.x * w : w - 58, y = p ? p.y * h : h * 0.58;
    x = Math.max(4, Math.min(w - 52, x)); y = Math.max(4, Math.min(h - 52, y));
    b.style.left = x + 'px'; b.style.top = y + 'px';
  }

  function render() {
    if (!setup()) return;
    if (TV) return;
    const on = !!chat;
    ui.btn.style.display = on ? 'flex' : 'none';
    if (!on) closeSheet();
    ui.badge.style.display = unread ? 'block' : 'none';
    ui.badge.textContent = unread > 9 ? '9+' : String(unread);
    if (ui.sheet) renderList();
  }
  function renderList() {
    const l = ui.list; if (!l) return;
    const atEnd = l.scrollHeight - l.scrollTop - l.clientHeight < 40;
    l.textContent = '';
    if (!msgs.length) l.appendChild(el('div', { class: 'z' }, loaded ? 'Aucun message pour l’instant. Dis bonjour ! 👋' : 'Connexion…'));
    msgs.forEach(m => {
      const d = el('div', { class: 'm' + (m.id === myId ? ' me' : '') });
      if (m.id !== myId) d.appendChild(el('b', null, m.n));
      d.appendChild(document.createTextNode(m.x));
      l.appendChild(d);
    });
    if (atEnd || ui.stick) { l.scrollTop = l.scrollHeight; ui.stick = false; }
  }
  function openSheet() {
    if (ui.sheet) return;
    const s = ui.sheet = el('div', { id: 'jc-sheet' });
    const p = el('div', { class: 'p' });
    const h = el('div', { class: 'h' }); h.appendChild(el('span', null, '💬 Discussion'));
    const x = el('button', { type: 'button', 'aria-label': 'Fermer' }, '✕'); x.onclick = closeSheet; h.appendChild(x);
    const e = el('div', { class: 'e' });
    EMOJIS.forEach(em => { const b = el('button', { type: 'button' }, em); b.onclick = () => react(em); e.appendChild(b); });
    ui.list = el('div', { class: 'l' });
    const f = el('form');
    const i = ui.input = el('input', { type: 'text', maxlength: String(MAXLEN), placeholder: 'Écris un message…', enterkeyhint: 'send', autocomplete: 'off' });
    f.appendChild(i); f.appendChild(el('button', { type: 'submit' }, 'Envoyer'));
    f.onsubmit = ev => { ev.preventDefault(); sendText(i.value); i.value = ''; ui.stick = true; };
    p.appendChild(h); p.appendChild(e); p.appendChild(ui.list); p.appendChild(f); s.appendChild(p);
    s.addEventListener('click', ev => { if (ev.target === s) closeSheet(); });
    document.body.appendChild(s);
    unread = 0; ui.stick = true; render();
  }
  function closeSheet() {
    if (!ui || !ui.sheet) return;
    ui.sheet.remove(); ui.sheet = null; ui.list = null; ui.input = null;
  }

  function show(m, mine) {
    if (!setup()) return;
    if (m.r) return fly(m);
    if (m.x == null) return;
    if (TV) {
      const d = el('div'); d.appendChild(el('b', null, m.n)); d.appendChild(document.createTextNode(m.x));
      ui.tv.appendChild(d);
      while (ui.tv.children.length > 5) ui.tv.firstChild.remove();
      setTimeout(() => { d.style.opacity = '0'; setTimeout(() => d.remove(), 700); }, 12000);
      return;
    }
    if (mine || m.id === myId) return;
    if (ui.sheet) return;
    unread++;
    const d = el('div'); d.appendChild(el('b', null, m.n + ' : ')); d.appendChild(document.createTextNode(m.x));
    d.onclick = () => { d.remove(); openSheet(); };
    ui.toasts.appendChild(d);
    while (ui.toasts.children.length > 3) ui.toasts.firstChild.remove();
    setTimeout(() => d.remove(), 5000);
    if (navigator.vibrate) try { navigator.vibrate(30); } catch (er) {}
  }
  function fly(m) {
    const d = el('div', { class: 'jc-fly' + (TV ? ' jc-tvfly' : '') });
    d.appendChild(el('span', null, m.r)); d.appendChild(el('i', null, m.n));
    d.style.left = (8 + Math.random() * 78) + 'vw';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 3000);
  }

  function askName(then) {
    const n = (root.prompt && root.prompt('Ton prénom pour la discussion ?', '')) || '';
    const c = n.replace(/\s+/g, ' ').trim().slice(0, 24);
    if (c) { ls.set('name', c); then(); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render); else render();

  root.Chat = {
    me(id) { if (id) myId = String(id); },
    open() { if (chat && setup() && !TV) openSheet(); },
    react, send: sendText,
    get active() { return !!chat; }
  };
})(this);
