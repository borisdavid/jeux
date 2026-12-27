/* Listen Hit — l'atelier : choisir un extrait (YouTube, chanson Deezer, fichier) et le découper.
   Atelier.open({ x, slot, room, save(x, son), close() }) : fenêtre plein écran, gérée hors du rendu de l'appli
   (le lecteur YouTube ne doit pas être recréé quand la partie se synchronise). son = { r, n, b } pour un fichier. */
(function (root) {
  const N = root.Sons;
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = s => { s = Math.max(0, Math.round(s * 10) / 10); const m = Math.floor(s / 60), r = s - m * 60, d = Math.round((r % 1) * 10); return m + ':' + String(Math.floor(r + 1e-6)).padStart(2, '0') + (d && d < 10 ? ',' + d : ''); };
  const MAX = { yt: 90, dz: 30, it: 30, f: 40 };
  let el = null, o = null, c = null, M = null, timer = 0, tab = 'yt', seq = 0;
  const $ = s => el.querySelector(s);
  const toast = m => (root.lhToast || console.log)(m);

  function open(opt) {
    close(true); o = opt; c = null;
    el = document.createElement('div'); el.id = 'ed'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Choisir un extrait');
    document.body.appendChild(el); document.body.style.overflow = 'hidden';
    el.addEventListener('click', click); el.addEventListener('input', input); el.addEventListener('change', change);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'edq') { e.preventDefault(); doSearch(); } if (e.key === 'Enter' && e.target.id === 'edu') { e.preventDefault(); link(e.target.value, true); } });
    if (o.x) { c = Object.assign({}, o.x); tab = c.k === 'yt' ? 'yt' : c.k === 'f' ? 'f' : 'dz'; cutter(); } else pick();
  }
  function close(silent) {
    clearInterval(timer); seq++; if (M) { M.kill(); M = null; }
    if (el) { el.remove(); el = null; document.body.style.overflow = ''; if (!silent && o && o.close) o.close(); }
  }
  const head = (t, back) => `<div class="ed-top"><button class="ico" data-e="${back ? 'pick' : 'close'}" aria-label="${back ? 'Changer de son' : 'Fermer'}">${back ? '←' : '×'}</button><b>${t}</b><span class="tag">Extrait ${o.slot + 1} · ${4 - o.slot} pt${o.slot < 3 ? 's' : ''}</span></div>`;

  /* ---------- 1. Choisir la source ---------- */
  function pick() {
    clearInterval(timer); seq++; if (M) { M.kill(); M = null; } c = null;
    const t = (k, l) => `<button class="chip ${tab === k ? 'on' : ''}" data-e="tab" data-v="${k}">${l}</button>`;
    let h = head('Choisis un son') + `<div class="ed-in"><div class="chips three">${t('yt', '▶ YouTube')}${t('dz', '♫ Chanson')}${t('f', '📁 Fichier')}</div>`;
    if (tab === 'yt') h += `<label for="edu">Lien de la vidéo</label><div class="row"><input id="edu" inputmode="url" autocomplete="off" placeholder="https://youtu.be/…"><button class="btn-main fit" data-e="paste">Coller</button></div>
        <div class="or">ou cherche-la</div>
        <div class="row"><input id="eds" autocomplete="off" placeholder="ex. bruit de train"><a class="btn btn-soft fit" id="edsl" target="_blank" rel="noopener" href="https://www.youtube.com/">Chercher</a></div>
        <p class="mut small">La recherche s’ouvre dans YouTube. Sur la vidéo choisie : <b>Partager</b>, <b>Copier le lien</b>, puis reviens ici et touche <b>Coller</b>. Tu découperas le passage juste après.</p>`;
    if (tab === 'dz') h += `<label for="edq">Titre ou artiste</label><div class="row"><input id="edq" autocomplete="off" placeholder="ex. Umbrella Rihanna"><button class="btn-main fit" data-e="search">Chercher</button></div><div id="edr"><p class="mut small">On a droit à 30 secondes de chaque chanson, choisies par Deezer. Pour un passage précis, passe plutôt par YouTube.</p></div>`;
    if (tab === 'f') h += `<label class="drop"><input type="file" id="edf" accept="audio/*,video/*"><b>Choisir un fichier</b><span>Son, note vocale ou vidéo de ton téléphone. Seul le passage découpé est envoyé (40 s au plus).</span></label><div id="edr"></div>`;
    el.innerHTML = h + '</div>';
    const i = $('#edu') || $('#edq'); if (i && root.Clavier && Clavier.on()) i.focus();
  }
  function link(raw, strict) {
    const id = N.ytId(raw);
    if (!id) { if (strict) toast(raw ? 'Ce n’est pas le lien d’une vidéo YouTube.' : 'Colle le lien d’une vidéo YouTube.'); return; }
    c = { k: 'yt', ref: id, start: N.ytTime(raw), dur: 20, t: '', a: '' }; cutter();
  }
  let results = [];
  function doSearch() {
    const q = $('#edq').value.trim(); if (!q) return toast('Écris un titre ou un artiste.');
    const k = ++seq; $('#edr').innerHTML = '<p class="mut">Recherche…</p>';
    N.search(q).then(r => { if (k !== seq || !el) return; results = r;
      $('#edr').innerHTML = r.length ? `<ul class="list res">${r.map((x, i) => `<li><button data-e="song" data-i="${i}">${x.img ? `<img src="${esc(x.img)}" alt="">` : '<span class="noimg">♪</span>'}<span><b>${esc(x.t)}</b><small>${esc(x.a)}</small></span></button></li>`).join('')}</ul>` : '<p class="mut">Rien trouvé. Essaie avec moins de mots.</p>';
    }, () => { if (k === seq && el) $('#edr').innerHTML = '<p class="mut">La recherche ne répond pas. Vérifie ta connexion et réessaie.</p>'; });
  }
  async function file(f) {
    if (!f) return;
    if (f.size > 150e6) return toast('Fichier trop lourd (150 Mo au plus).');
    const k = ++seq; $('#edr').innerHTML = '<p class="mut">Lecture du fichier…</p>';
    try {
      const buf = await decode(await f.arrayBuffer());
      if (k !== seq || !el) return;
      c = { k: 'f', ref: 'neuf', start: 0, dur: Math.min(20, buf.duration), t: '', a: '', buf, url: URL.createObjectURL(f) };
      cutter();
    } catch (e) { if (k === seq && el) $('#edr').innerHTML = '<p class="mut">Ce fichier n’a pas de son lisible par le navigateur. Essaie en MP3, M4A, WAV ou MP4.</p>'; }
  }
  function decode(ab) {
    const AC = root.AudioContext || root.webkitAudioContext, ac = new AC();
    return new Promise((res, rej) => { const p = ac.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }).finally(() => { try { ac.close(); } catch (e) {} });
  }

  /* ---------- 2. Découper ---------- */
  function cutter() {
    clearInterval(timer); if (M) { M.kill(); M = null; }
    const k = ++seq, yt = c.k === 'yt', max = MAX[c.k];
    c.D = c.D || (c.buf ? c.buf.duration : 0); c.W = 60; c.w0 = 0; c.prev = false; c.touched = !!o.x || c.start > 0;
    el.innerHTML = head('Découpe l’extrait', true) + `<div class="ed-in">
      ${yt ? '<div class="ytbox" id="edv"></div>' : `<div class="song">${c.img ? `<img src="${esc(c.img)}" alt="">` : '<span class="noimg">♪</span>'}<div class="grow"><b>${esc(c.t || (c.k === 'f' ? 'Son importé' : ''))}</b><small>${esc(c.a)}</small></div><button class="btn-soft fit" data-e="full">▶ Tout</button></div>`}
      <p class="warn hidden" id="ederr"></p>
      <div class="two"><button class="btn-mark" data-e="in"><b>Début ici</b><small id="edcur">à 0:00</small></button><button class="btn-mark" data-e="out"><b>Fin ici</b><small>${yt ? 'pendant la lecture' : 'pendant l’écoute'}</small></button></div>
      <canvas id="edmap" height="22" aria-hidden="true"></canvas>
      <canvas id="edbar" height="92" role="slider" tabindex="0" aria-label="Passage choisi : glisser pour le déplacer" aria-valuemin="0" aria-valuenow="0"></canvas>
      <p class="mut small mid">Fais glisser la zone rouge pour la déplacer, ses bords pour la rallonger.</p>
      <div class="nudge"><button data-e="nud" data-v="-1">−1 s</button><button data-e="nud" data-v="-0.2">−0,2</button><span><small>Début</small><b id="edst"></b></span><button data-e="nud" data-v="0.2">+0,2</button><button data-e="nud" data-v="1">+1 s</button></div>
      <div class="chips dur">${[5, 10, 15, 20, 30, 45, 60].filter(d => d <= max).map(d => `<button class="chip" data-e="dur" data-v="${d}">${d} s</button>`).join('')}</div>
      <button class="btn-dark" data-e="play" id="edplay">▶ Écouter l’extrait</button>
      <div class="ed-ref"><div class="kicker">L’indice</div><p class="mut small">C’est ce que verra une équipe qui demande l’indice.</p>
      <label for="edt">Titre ou référence</label><input id="edt" maxlength="90" autocomplete="off" value="${esc(c.t)}" placeholder="titre de la chanson, du film, du mème…">
      <label for="eda">Auteur</label><input id="eda" maxlength="70" autocomplete="off" value="${esc(c.a)}" placeholder="chanteur, émission, réalisateur…"></div>
    </div><div class="ed-foot"><button class="btn-main" data-e="save" id="edsave">Garder cet extrait</button></div>`;
    bar();
    (yt ? ytMedia() : sound()).then(m => {
      if (k !== seq || !el) { m.kill(); return; }
      M = m;
    }, e => { if (k === seq && el) fail(e.message); });
    timer = setInterval(loop, 100); center(); draw();
  }
  function fail(m) { const w = $('#ederr'); if (w) { w.textContent = m; w.classList.remove('hidden'); } }

  function ytMedia() {
    let st = -1, dead = false;
    return N.ytPlayer($('#edv'), { controls: 1, start: Math.floor(c.start), fs: 0 }, { onStateChange: e => { st = e.data; }, onError: e => { if (!dead) fail(N.ytErr(e.data) + ' Choisis une autre vidéo.'); } }).then(p => {
      p.cueVideoById({ videoId: c.ref, startSeconds: c.start });
      return { cur: () => (p.getCurrentTime && p.getCurrentTime()) || 0, dur: () => (p.getDuration && p.getDuration()) || 0, on: () => st === 1, busy: () => st === 3,
        meta: () => { const d = p.getVideoData && p.getVideoData(); return d && d.title && d.video_id === c.ref ? N.ytTitle(d.title, d.author) : null; },
        play: t => { p.seekTo(t, true); p.playVideo(); }, pause: () => p.pauseVideo(), kill: () => { dead = true; try { p.destroy(); } catch (e) {} } };
    });
  }
  async function sound() {
    let url = c.url || c.u;
    if (!url) url = await N.urlOf(c, o.room).catch(() => { throw new Error('Ce son est introuvable. Choisis-en un autre.'); });
    if (c.k === 'f' && !c.buf) { try { c.buf = await decode(await (await fetch(url)).arrayBuffer()); c.D = c.buf.duration; peaks(); } catch (e) {} }
    const a = new Audio(url); a.preload = 'auto';
    a.onerror = () => fail('Ce son ne veut pas se lire. Choisis-en un autre.');
    return { cur: () => a.currentTime, dur: () => isFinite(a.duration) ? a.duration : 0, on: () => !a.paused, busy: () => !a.paused && a.readyState < 3, meta: () => null,
      play: t => { a.currentTime = t; const p = a.play(); if (p) p.catch(() => {}); }, pause: () => a.pause(), kill: () => { a.pause(); a.onerror = null; a.src = ''; if (c && c.url && c.url !== url) URL.revokeObjectURL(c.url); } };
  }
  function peaks() {
    if (!c.buf) return; const d = c.buf.getChannelData(0), n = Math.min(4000, Math.ceil(c.buf.duration * 20)), st = d.length / n; c.pk = [];
    for (let i = 0; i < n; i++) { let m = 0; for (let j = Math.floor(i * st); j < (i + 1) * st; j += 7) m = Math.max(m, Math.abs(d[j] || 0)); c.pk.push(m); }
  }

  const lim = () => c.D || Math.max(600, c.start + c.dur + 60);
  // garde start et dur dans les limites de la vidéo
  function fix() {
    const D = lim(); c.dur = Math.max(2, Math.min(MAX[c.k], c.dur, D)); c.start = Math.max(0, Math.min(D - c.dur, c.start));
    c.start = Math.round(c.start * 10) / 10; c.dur = Math.round(c.dur * 10) / 10;
  }
  function center() { fix(); const D = lim(); c.W = Math.min(D, Math.max(40, c.dur * 2.5)); if (c.start < c.w0 + c.W * .05 || c.start + c.dur > c.w0 + c.W * .95 || c.w0 + c.W > D) c.w0 = c.start + c.dur / 2 - c.W / 2; c.w0 = Math.max(0, Math.min(D - c.W, c.w0)); }

  function loop() {
    if (!el || !c || !M) return;
    const d = M.dur();
    if (d && Math.abs(d - (c.D || 0)) > .5) { c.D = d; center(); draw(); }
    if (!c.t && !c.a && !c.named) { const m = M.meta(); if (m) { c.named = true; c.t = m.t.slice(0, 90); c.a = m.a.slice(0, 70); $('#edt').value = c.t; $('#eda').value = c.a; } }
    const t = M.cur();
    if (c.prev === 'wait' && M.on() && t >= c.start - .8 && t < c.start + c.dur) c.prev = 'on';
    if (c.prev === 'on' && t >= c.start + c.dur) { M.pause(); c.prev = false; }
    if (c.prev === 'on' && !M.on() && !M.busy()) c.prev = false;
    $('#edcur').textContent = 'à ' + fmt(t);
    $('#edplay').textContent = c.prev ? '⏸ Arrêter' : '▶ Écouter l’extrait';
    draw(t);
  }
  function preview() { if (!M) return toast('Le lecteur se prépare…'); c.prev = 'wait'; M.play(c.start); }

  function draw(t) {
    const cv = $('#edbar'), mp = $('#edmap'); if (!cv || !c) return;
    const dpr = root.devicePixelRatio || 1, W = cv.clientWidth, H = 92, D = lim();
    for (const [e, h] of [[cv, H], [mp, 22]]) if (e.width !== Math.round(W * dpr)) { e.width = Math.round(W * dpr); e.height = Math.round(h * dpr); }
    let g = mp.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, 22);
    g.fillStyle = '#d9caa6'; g.beginPath(); g.roundRect ? g.roundRect(0, 7, W, 8, 4) : g.rect(0, 7, W, 8); g.fill();
    g.fillStyle = 'rgba(33,26,20,.22)'; g.fillRect(W * c.w0 / D, 3, Math.max(4, W * c.W / D), 16);
    g.fillStyle = '#e5432b'; g.fillRect(W * c.start / D, 3, Math.max(3, W * c.dur / D), 16);
    if (t != null) { g.fillStyle = '#211a14'; g.fillRect(W * t / D - 1, 0, 2, 22); }
    g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const X = s => (s - c.w0) / c.W * W;
    g.fillStyle = '#e7dabb'; g.fillRect(0, 0, W, 70);
    if (c.buf && !c.pk) peaks();
    const x0 = X(c.start), x1 = X(c.start + c.dur);
    g.fillStyle = '#e5432b'; g.fillRect(x0, 0, x1 - x0, 70);
    for (let x = 2; x < W; x += 5) { // forme d'onde (vraie pour un fichier, régulière sinon)
      const s = c.w0 + x / W * c.W; if (s > D) break;
      const v = c.pk ? c.pk[Math.min(c.pk.length - 1, Math.floor(s / D * c.pk.length))] : .2 + .12 * Math.sin(s * 2.1) * Math.sin(s * .7);
      const h = Math.max(3, v * 60); g.fillStyle = x >= x0 && x <= x1 ? '#fbf3e0' : '#a8946a'; g.fillRect(x, 35 - h / 2, 2.5, h);
    }
    g.fillStyle = '#211a14'; for (const x of [x0, x1]) { g.fillRect(x - 3, 0, 6, 70); }
    if (t != null && t >= c.w0 && t <= c.w0 + c.W) { g.fillStyle = '#1f7a74'; g.fillRect(X(t) - 1.5, 0, 3, 74); }
    g.fillStyle = '#6f5f48'; g.font = '12px Figtree,system-ui,sans-serif'; g.textAlign = 'center';
    const st = [1, 2, 5, 10, 15, 30, 60].find(s => c.W / s <= 7) || 60;
    for (let s = Math.ceil(c.w0 / st) * st; s <= c.w0 + c.W; s += st) { const x = X(s); if (x > 14 && x < W - 14) g.fillText(fmt(s), x, 87); }
    $('#edst').textContent = fmt(c.start); cv.setAttribute('aria-valuenow', c.start); cv.setAttribute('aria-valuetext', fmt(c.start) + ', ' + c.dur + ' secondes');
    el.querySelectorAll('[data-e="dur"]').forEach(b => b.classList.toggle('on', +b.dataset.v === c.dur));
    $('#edsave').textContent = 'Garder ' + fmt(c.start) + ' → ' + fmt(c.start + c.dur) + ' (' + String(c.dur).replace('.', ',') + ' s)';
  }
  function bar() {
    const cv = $('#edbar'), mp = $('#edmap'); let d = null;
    const at = (e, k) => { const r = k.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); cv.setPointerCapture(e.pointerId);
      const s = c.w0 + at(e, cv) * c.W, tol = 16 / cv.clientWidth * c.W, a = Math.abs(s - c.start), b = Math.abs(s - c.start - c.dur);
      const m = b < tol && b <= a ? 'r' : a < tol ? 'l' : s > c.start && s < c.start + c.dur ? 'm' : 'w';
      d = { m, s, start: c.start, dur: c.dur, w0: c.w0, x: e.clientX, moved: false };
    });
    cv.addEventListener('pointermove', e => {
      if (!d) return; const dx = (e.clientX - d.x) / cv.clientWidth * c.W, D = lim(), end = d.start + d.dur;
      if (Math.abs(e.clientX - d.x) > 3) d.moved = true;
      if (!d.moved) return;
      if (d.m === 'm') c.start = d.start + dx;
      else if (d.m === 'l') { c.start = Math.max(0, end - MAX[c.k], Math.min(end - 2, d.start + dx)); c.dur = end - c.start; }
      else if (d.m === 'r') c.dur = Math.max(2, Math.min(MAX[c.k], D - d.start, d.dur + dx));
      else c.w0 = Math.max(0, Math.min(D - c.W, d.w0 - dx));
      if (d.m !== 'w') { fix(); c.touched = true; } draw(M && M.cur());
    });
    const up = () => {
      if (!d) return; const m = d; d = null;
      if (!m.moved && m.m === 'w') { c.start = m.s; c.touched = true; } // toucher ailleurs : l'extrait commence là
      if (m.m !== 'w' || !m.moved) { center(); if (m.m !== 'r') { if (M && (m.moved || m.m === 'w')) preview(); } }
      draw(M && M.cur());
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { d = null; });
    cv.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); c.start += k * (e.shiftKey ? .2 : 1); c.touched = true; center(); draw(); } if (e.key === ' ') { e.preventDefault(); toggle(); } });
    mp.addEventListener('pointerdown', e => { c.start = at(e, mp) * lim() - c.dur / 2; c.touched = true; center(); draw(); if (M) preview(); });
  }
  function toggle() { if (c.prev) { M.pause(); c.prev = false; } else preview(); }

  /* ---------- Événements ---------- */
  function input(e) {
    const id = e.target.id;
    if (id === 'edu') link(e.target.value);
    if (id === 'eds') { const v = e.target.value.trim(); if (N.ytId(v)) return link(v); $('#edsl').href = v ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(v) : 'https://www.youtube.com/'; }
    if (id === 'edt') { c.t = e.target.value; c.named = true; } if (id === 'eda') { c.a = e.target.value; c.named = true; }
  }
  function change(e) { if (e.target.id === 'edf') file(e.target.files[0]); }
  function click(e) {
    const b = e.target.closest('[data-e]'); if (!b) return;
    const v = b.dataset.v;
    switch (b.dataset.e) {
      case 'close': close(); break;
      case 'pick': pick(); break;
      case 'tab': tab = v; pick(); break;
      case 'paste': (navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText() : Promise.reject()).then(t => { if (!el || !$('#edu')) return; $('#edu').value = t; link(t, true); }, () => { const i = $('#edu'); if (i) i.focus(); toast('Appui long dans le champ, puis « Coller ».'); }); break;
      case 'search': doSearch(); break;
      case 'song': { const x = results[+b.dataset.i]; c = { k: x.k, ref: x.ref, start: 0, dur: 20, t: x.t, a: x.a, img: x.img, u: x.u }; cutter(); break; }
      case 'full': if (M) { if (M.on()) M.pause(); else { c.prev = false; M.play(0); } } break;
      case 'in': { if (!M) break; const end = c.start + c.dur; c.start = M.cur(); if (c.touched && end - c.start > 2 && end - c.start <= MAX[c.k] && c.outSet) c.dur = end - c.start; c.touched = true; center(); draw(M.cur()); toast('L’extrait commence à ' + fmt(c.start)); break; }
      case 'out': { if (!M) break; const t = M.cur(); if (t - c.start < 2) { toast('La fin doit être après le début (2 s au moins).'); break; } if (t - c.start > MAX[c.k]) { toast('Un extrait dure ' + MAX[c.k] + ' s au plus.'); break; } c.dur = t - c.start; c.outSet = true; if (c.prev) c.prev = false; M.pause(); center(); draw(t); toast('L’extrait finit à ' + fmt(t)); break; }
      case 'nud': c.start += +v; c.touched = true; center(); draw(); if (M) preview(); break;
      case 'dur': c.dur = +v; center(); draw(); break;
      case 'play': if (M) toggle(); else toast('Le lecteur se prépare…'); break;
      case 'save': save(b); break;
    }
  }
  async function save(b) {
    fix(); const x = { k: c.k, ref: c.ref, start: c.start, dur: c.dur, t: c.t.trim(), a: c.a.trim(), img: c.img };
    if (!x.t && !x.a) { toast('Écris au moins le titre ou la référence : c’est l’indice des équipes.'); $('#edt').focus(); return; }
    let son = null;
    if (c.k === 'f') {
      const same = o.x && o.x.ref === c.ref && o.x.start === c.start && o.x.dur === c.dur;
      if (!same) {
        if (!c.buf) return toast('Le son se prépare, réessaie dans un instant.');
        b.disabled = true; b.textContent = 'Compression…'; await new Promise(r => setTimeout(r, 30));
        const ch = []; for (let i = 0; i < Math.min(2, c.buf.numberOfChannels); i++) ch.push(c.buf.getChannelData(i));
        son = N.pack(ch, c.buf.sampleRate, c.start, c.dur); x.ref = 's-' + Math.random().toString(36).slice(2, 12); x.start = 0; x.dur = Math.floor(son.n / son.r * 10) / 10;
      }
    }
    b.disabled = true; b.textContent = 'Enregistrement…';
    const ok = await o.save(x, son);
    if (ok) close(true); else if (el) { b.disabled = false; draw(); }
  }
  root.Atelier = { open, close, get isOpen() { return !!el; }, get state() { return c; }, fmt };
})(window);
