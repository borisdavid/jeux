/* Listen Hit — les sons : recherche Deezer / iTunes, vidéos YouTube, fichiers importés, lecture synchronisée.
   Un extrait = { k, ref, start, dur, t, a } :
   - k 'yt' : vidéo YouTube (ref = identifiant), lue par le lecteur YouTube intégré ;
   - k 'dz' : morceau Deezer (ref = numéro ; l'adresse de l'extrait de 30 s expire, on la redemande à chaque fois) ;
   - k 'it' : extrait iTunes (ref = adresse) ;
   - k 'f'  : son importé (ref = canal « s-ID » de la salle, découpé et compressé dans le téléphone). */
(function (root) {
  /* ---------- Deezer / iTunes (JSONP, sans clé) ---------- */
  let n = 0;
  function jsonp(url, cb, ms) {
    return new Promise((res, rej) => {
      const name = '__lh' + Date.now().toString(36) + (n++), s = document.createElement('script');
      const t = setTimeout(() => { done(); rej(new Error('délai dépassé')); }, ms || 8000);
      function done() { clearTimeout(t); root[name] = () => {}; s.remove(); }
      root[name] = d => { done(); res(d); };
      s.onerror = () => { done(); rej(new Error('réseau')); };
      s.src = url + (url.includes('?') ? '&' : '?') + cb + '=' + name;
      document.head.appendChild(s);
    });
  }
  const dz = path => jsonp('https://api.deezer.com/' + path + (path.includes('?') ? '&' : '?') + 'output=jsonp', 'callback');
  async function search(q) {
    try {
      const r = await dz('search?q=' + encodeURIComponent(q) + '&limit=20');
      const l = ((r && r.data) || []).filter(x => x.preview).map(x => ({ k: 'dz', ref: String(x.id), t: x.title_short || x.title, a: x.artist ? x.artist.name : '', img: (x.album && (x.album.cover_medium || x.album.cover)) || '', u: x.preview }));
      if (l.length) return l;
    } catch (e) {}
    const r = await jsonp('https://itunes.apple.com/search?media=music&entity=song&limit=20&country=FR&term=' + encodeURIComponent(q), 'callback');
    return ((r && r.results) || []).filter(x => x.previewUrl).map(x => ({ k: 'it', ref: x.previewUrl, t: x.trackName, a: x.artistName, img: x.artworkUrl100 || '', u: x.previewUrl }));
  }

  /* ---------- YouTube ---------- */
  function ytId(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/i);
    return m ? m[1] : /^[\w-]{11}$/.test(s) && /[\d_-]|[a-z][A-Z]/.test(s) ? s : null;
  }
  // moment indiqué dans le lien (« t=83 », « t=1m23s », « start=83 »)
  function ytTime(raw) {
    const m = String(raw || '').match(/[?&#](?:t|start)=([\dhms]+)/i); if (!m) return 0;
    if (/^\d+$/.test(m[1])) return +m[1];
    const p = m[1].match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i); return p ? (+p[1] || 0) * 3600 + (+p[2] || 0) * 60 + (+p[3] || 0) : 0;
  }
  let apiP = null;
  function ytApi() {
    if (root.YT && root.YT.Player) return Promise.resolve(root.YT);
    if (!apiP) apiP = new Promise((res, rej) => {
      const prev = root.onYouTubeIframeAPIReady;
      root.onYouTubeIframeAPIReady = () => { if (prev) try { prev(); } catch (e) {} res(root.YT); };
      const fail = () => { apiP = null; rej(new Error('YouTube ne répond pas')); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = fail;
      document.head.appendChild(s); setTimeout(fail, 15000);
    });
    return apiP;
  }
  // lecteur dans l'élément donné. vars : options du lecteur (controls…)
  function ytPlayer(box, vars, events) {
    return ytApi().then(YT => new Promise(res => {
      const d = document.createElement('div'); box.appendChild(d);
      const p = new YT.Player(d, { width: '100%', height: '100%', playerVars: Object.assign({ playsinline: 1, rel: 0, iv_load_policy: 3, origin: location.origin }, vars), events: Object.assign({}, events, { onReady: () => res(p) }) });
    }));
  }
  const ytErr = c => c === 101 || c === 150 ? 'Cette vidéo refuse d’être lue ailleurs que sur YouTube.' : c === 100 ? 'Cette vidéo est introuvable ou privée.' : 'YouTube n’arrive pas à lire cette vidéo.';
  // « Artiste - Titre (Clip officiel) » → { t, a } (simple suggestion, l'animateur corrige)
  function ytTitle(title, author) {
    const x = String(title || '').replace(/[([【][^)\]】]*(?:official|officiel|clip|video|vidéo|audio|lyrics?|paroles|hd|4k|remaster)[^)\]】]*[)\]】]/ig, ' ').replace(/\s+/g, ' ').trim();
    const p = x.split(/\s+[-–—]\s+/);
    if (p.length >= 2) return { a: p[0].trim(), t: p.slice(1).join(' - ').trim() };
    return { t: x, a: String(author || '').replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '').trim() };
  }

  /* ---------- Fichiers : découpe, compression IMA ADPCM (4 bits), relecture en WAV ---------- */
  const RATE = 32000;
  const IDX = [-1, -1, -1, -1, 2, 4, 6, 8];
  const STEP = []; for (let i = 0, v = 7; i < 89; i++) { STEP.push(Math.min(32767, Math.floor(v))); v = v * 1.1; }
  function adpcm(pcm, decode, len) {
    let pred = 0, idx = 0; const N = decode ? len : pcm.length;
    const out = decode ? new Int16Array(N) : new Uint8Array(Math.ceil(N / 2));
    for (let i = 0; i < N; i++) {
      const st = STEP[idx]; let c;
      if (decode) c = (pcm[i >> 1] >> ((i & 1) * 4)) & 15;
      else {
        let d = pcm[i] - pred; c = 0; if (d < 0) { c = 8; d = -d; }
        if (d >= st) { c |= 4; d -= st; } if (d >= st >> 1) { c |= 2; d -= st >> 1; } if (d >= st >> 2) c |= 1;
        out[i >> 1] |= c << ((i & 1) * 4);
      }
      let df = st >> 3; if (c & 4) df += st; if (c & 2) df += st >> 1; if (c & 1) df += st >> 2;
      pred = Math.max(-32768, Math.min(32767, c & 8 ? pred - df : pred + df));
      idx = Math.max(0, Math.min(88, idx + IDX[c & 7]));
      if (decode) out[i] = pred;
    }
    return out;
  }
  // tableau de canaux (Float32Array) → morceau mono compressé { r, n, b }
  function pack(chans, rate, start, dur) {
    const from = Math.max(0, Math.floor(start * rate)), to = Math.min(chans[0].length, Math.floor((start + dur) * rate));
    const r = Math.min(RATE, rate), N = Math.max(1, Math.floor((to - from) * r / rate)), f = new Float32Array(N); let peak = 0;
    for (let i = 0; i < N; i++) {
      const p = from + i * rate / r, a = Math.floor(p), w = p - a; let v = 0;
      for (const c of chans) v += (c[a] || 0) * (1 - w) + (c[Math.min(a + 1, c.length - 1)] || 0) * w;
      f[i] = v / chans.length; peak = Math.max(peak, Math.abs(f[i]));
    }
    const g = peak > .001 ? Math.min(8, .92 / peak) : 1, pcm = new Int16Array(N);
    for (let i = 0; i < N; i++) pcm[i] = Math.round(f[i] * g * 32767);
    const u = adpcm(pcm); let s = '';
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return { r: Math.round(r), n: N, b: btoa(s) };
  }
  function unpack(o) { const s = atob(o.b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return adpcm(u, true, o.n); }
  function wav(pcm, rate) {
    const b = new DataView(new ArrayBuffer(44 + pcm.length * 2)), w = (o, s) => { for (let i = 0; i < s.length; i++) b.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); b.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); w(36, 'data'); b.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) b.setInt16(44 + i * 2, pcm[i], true);
    return new Blob([b], { type: 'audio/wav' });
  }
  // La base refuse plus de 400 000 caractères par entrée : un son est rangé en morceaux « s-ID », « s-ID-1 »…
  const PART = 380000, MAXPART = 4;
  async function publish(room, ref, son) {
    const n = Math.ceil(son.b.length / PART); if (n > MAXPART) return false;
    for (let i = n - 1; i >= 0; i--) { // le premier morceau en dernier : s'il est là, tout y est
      const o = { b: son.b.slice(i * PART, (i + 1) * PART) }; if (!i) Object.assign(o, { r: son.r, n: son.n, p: n });
      if (!await room.pub(ref + (i ? '-' + i : ''), o)) return false;
    }
    return true;
  }
  function drop(room, ref) { for (let i = 0; i < MAXPART; i++) room.pub(ref + (i ? '-' + i : ''), null); }
  function part(room, ch) {
    return new Promise((res, rej) => {
      let off = () => {}; const t = setTimeout(() => { off(); rej(new Error('son introuvable')); }, 20000);
      off = room.sub(ch, o => { if (!o || !o.b) return; clearTimeout(t); setTimeout(() => off(), 0); res(o); });
    });
  }
  async function fetchSon(room, ref) {
    const o = await part(room, ref), rest = await Promise.all(Array.from({ length: Math.min(MAXPART, o.p || 1) - 1 }, (_, i) => part(room, ref + '-' + (i + 1))));
    return { r: o.r, n: o.n, b: o.b + rest.map(x => x.b).join('') };
  }
  const packs = {}; // canal → promesse de l'adresse du son
  function fileUrl(room, ref) {
    if (!packs[ref]) packs[ref] = fetchSon(room, ref).then(o => URL.createObjectURL(wav(unpack(o), o.r))).catch(e => { delete packs[ref]; throw e; });
    return packs[ref];
  }
  const dzUrls = {};
  // adresse jouable d'un extrait (hors YouTube)
  function urlOf(x, room) {
    if (x.k === 'it') return Promise.resolve(x.ref);
    if (x.k === 'f') return fileUrl(room, x.ref);
    const c = dzUrls[x.ref];
    if (c && Date.now() - c.at < 6e5) return c.p;
    const p = dz('track/' + x.ref).then(t => { if (!t || !t.preview) throw new Error('extrait introuvable'); return t.preview; });
    dzUrls[x.ref] = { at: Date.now(), p }; p.catch(() => { delete dzUrls[x.ref]; });
    return p;
  }

  /* ---------- Lecteur de la partie : sync() à appeler souvent (5 fois par seconde) ----------
     au = { n, j, t0 } : ordre de lecture ; x = l'extrait. Chaque ordre est joué une fois, du début, sur sa durée.
     strict : plusieurs appareils jouent ensemble, on se recale sur l'heure commune. */
  function Player(opt) {
    opt = opt || {};
    const VK = 'listenhit.volume', a = new Audio(); a.preload = 'auto';
    let vol = .9; try { const v = parseFloat(localStorage.getItem(VK)); if (v >= 0 && v <= 1) vol = v; } catch (e) {}
    let muted = false, ok = false, err = '', order = null, began = false, done = true, beganAt = 0, loaded = null, seekAt = 0, reqAt = 0, wait = false;
    let yp = null, ypL = false, yst = -1, yv = null;
    // Le navigateur affiche ce qui joue (notification, écran verrouillé) : YouTube y mettrait le titre et l'artiste de l'extrait.
    // Un son inaudible joué par notre page passe devant celui du lecteur YouTube, avec un titre neutre.
    // Pas sur iPhone : lancer deux sons à la fois peut y couper l'extrait.
    let mask = null; const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: 'Listen Hit', artist: 'Extrait mystère' }); } catch (e) {}
    function hide() {
      if (ios) return;
      if (!mask) { mask = new Audio(URL.createObjectURL(wav(Int16Array.from({ length: 80000 }, (_, i) => i >> 3 & 1), 8000))); mask.loop = true; }
      if (mask.paused) { const p = mask.play(); if (p) p.catch(() => {}); }
    }
    a.onerror = () => { if (loaded && a.src && !a.src.startsWith('data:')) err = 'Cet extrait ne veut pas se lire.'; };
    function ensureYt() {
      if (yp || ypL) return; ypL = true;
      ytPlayer(opt.box, { controls: opt.controls ? 1 : 0, disablekb: 1, fs: 0 }, { onStateChange: e => { yst = e.data; }, onError: e => { err = ytErr(e.data); } })
        .then(p => { yp = p; if (ok && !yv) try { p.mute(); } catch (e) {} }, e => { err = e.message; }).then(() => { ypL = false; });
    }
    const id = x => x.k + ':' + x.ref + ':' + x.start;
    function load(x, room) {
      if (x.k === 'yt') { ensureYt(); if (yp && yv !== id(x)) { yv = id(x); yst = -1; try { yp.cueVideoById({ videoId: x.ref, startSeconds: x.start }); } catch (e) {} } return; }
      if (loaded === id(x)) return;
      loaded = id(x); const k = loaded; wait = true;
      urlOf(x, room).then(u => { if (loaded !== k) return; wait = false; a.src = u; try { a.load(); } catch (e) {} }, e => { if (loaded === k) { wait = false; loaded = null; err = e.message === 'réseau' ? 'Pas de connexion au service de musique.' : 'Cet extrait est introuvable.'; } });
    }
    const quiet = () => { if (!a.paused) a.pause(); if (yp && (yst === 1 || yst === 3)) try { yp.pauseVideo(); } catch (e) {} };
    const halt = () => { order = null; done = true; began = false; err = ''; quiet(); };
    const self = {
      get volume() { return vol; }, get muted() { return muted; }, get ok() { return ok; }, get error() { return err; },
      get playing() { return began && !done; }, get blocked() { return !!order && !done && ok && !err && reqAt && Date.now() - reqAt > 4000 && !began; },
      setVolume(v) { vol = Math.max(0, Math.min(1, +v || 0)); muted = false; try { localStorage.setItem(VK, String(vol)); } catch (e) {} },
      mute() { muted = !muted; },
      // pendant un geste (exigence des navigateurs)
      unlock() {
        if (ok) return; ok = true;
        try { if (!a.src) a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; const p = a.play(); if (p) p.then(() => { if (!began) a.pause(); }).catch(() => {}); hide(); } catch (e) {}
      },
      prep(x, room) { if (x && !err && (!order || done)) load(x, room); },
      stop() { halt(); if (mask) mask.pause(); },
      sync(au, x, now, room, strict) {
        if (ok) hide(); // pendant toute la partie : s'il s'arrêtait avant YouTube, le titre réapparaîtrait
        if (!au || !x) { if (order) halt(); return; }
        const pos = (now - au.t0) / 1000;
        if (order !== au.n) { quiet(); order = au.n; began = false; done = pos > x.dur; beganAt = pos > 2.5 ? pos : 0; if (err) { loaded = null; yv = null; err = ''; } reqAt = 0; }
        if (done) { quiet(); return; }
        if (err) return;
        load(x, room);
        if (pos < 0 || !ok) return;
        const isY = x.k === 'yt', from = strict ? Math.min(pos, x.dur) : beganAt;
        if (isY ? !yp : wait) return;
        if (!reqAt) reqAt = Date.now();
        let t, live;
        if (isY) { t = yp.getCurrentTime ? yp.getCurrentTime() || 0 : 0; live = yst === 1; } else { t = a.currentTime; live = !a.paused && a.readyState > 2; }
        const el = t - x.start;
        if (!began) {
          if (live && el >= -1 && el < x.dur) began = true;
          else if (isY) { if (yst !== 3 || Date.now() - seekAt > 5000) { seekAt = Date.now(); try { yp.unMute(); if (Math.abs(t - x.start - from) > .7) yp.seekTo(x.start + from, true); yp.playVideo(); } catch (e) {} } }
          else { try { if (Math.abs(el - from) > .3) a.currentTime = x.start + from; } catch (e) {} const p = a.play(); if (p) p.catch(() => {}); }
        }
        if (began) {
          if (strict && live && Math.abs(el - pos) > .45 && Date.now() - seekAt > 1500) { seekAt = Date.now(); if (isY) try { yp.seekTo(x.start + pos, true); } catch (e) {} else try { a.currentTime = x.start + pos; } catch (e) {} }
          if (el >= x.dur || (strict && pos >= x.dur) || a.ended && !isY || isY && yst === 0) { done = true; quiet(); return; }
        }
        const v = muted ? 0 : vol * Math.max(0, Math.min(1, (x.dur - el) / .8)); // fondu de sortie
        if (isY) try { yp.setVolume(Math.round(v * 100)); } catch (e) {} else a.volume = Math.min(1, v);
      }
    };
    return self;
  }

  const Sons = { search, urlOf, ytId, ytTime, ytApi, ytPlayer, ytErr, ytTitle, pack, unpack, wav, adpcm, publish, drop, fetchSon, Player };
  root.Sons = Sons;
  if (typeof module !== 'undefined') module.exports = Sons;
})(typeof window !== 'undefined' ? window : globalThis);
