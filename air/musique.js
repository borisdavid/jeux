/* Air Connu ! — recherche des extraits (30 s) et lecture synchronisée.
   Extraits : API publique Deezer (JSONP, sans clé), sinon iTunes Search (JSONP). Rien n'est hébergé ici.
   Musique.find(chanson) → { u: url mp3/m4a, img: pochette }   (ou null)
   Musique.playlists(texte), Musique.playlist(id) → playlists Deezer
   Musique.ytList(lien) → morceaux d'une playlist YouTube publique (via le lecteur YouTube intégré, sans clé)
   Musique.Player : <audio> (ou lecteur YouTube caché pour une playlist YouTube) calé sur la position de la partie (Air.posAt). */
(function (root) {
  let n = 0;
  function jsonp(url, cbParam, ms) {
    return new Promise((res, rej) => {
      const name = '__air' + Date.now().toString(36) + (n++);
      const s = document.createElement('script');
      const t = setTimeout(() => { done(); rej(new Error('délai dépassé')); }, ms || 8000);
      function done() { clearTimeout(t); try { delete root[name]; } catch (e) { root[name] = undefined; } s.remove(); }
      root[name] = d => { done(); res(d); };
      s.onerror = () => { done(); rej(new Error('réseau')); };
      s.src = url + (url.includes('?') ? '&' : '?') + cbParam + '=' + name;
      document.head.appendChild(s);
    });
  }
  const DZ = 'https://api.deezer.com/';
  const dz = path => jsonp(DZ + path + (path.includes('?') ? '&' : '?') + 'output=jsonp', 'callback');
  const it = q => jsonp('https://itunes.apple.com/search?media=music&entity=song&limit=10&country=FR&term=' + encodeURIComponent(q), 'callback');

  const FR = ['dis', 'fil', 'ser'];
  const N = x => root.Air ? root.Air.norm(x) : String(x).toLowerCase();
  const sameArtist = (want, got) => { const a = N(want), b = N(got); return !!a && !!b && (b.includes(a) || a.includes(b)); };
  const sameTitle = (want, got) => { const a = N(want), b = N(got); return !!a && !!b && (b.includes(a) || a.includes(b)); };

  // extrait Deezer → { u, img, src (lien Deezer), nom (« titre — artiste » tel que Deezer le donne) }
  const dzInfo = x => ({ u: x.preview, img: x.album && (x.album.cover_big || x.album.cover_medium), src: x.id ? 'https://www.deezer.com/track/' + x.id : '', nom: (x.title || '') + (x.artist && x.artist.name ? ' — ' + x.artist.name : '') });
  async function fromDeezer(song) {
    if (song.yt) return { u: 'yt:' + song.yt, img: 'https://i.ytimg.com/vi/' + song.yt + '/hqdefault.jpg', src: 'https://www.youtube.com/watch?v=' + song.yt, nom: song.yo || '' };
    if (song.dz) {
      const t = await dz('track/' + song.dz);
      if (t && t.preview) return dzInfo(t);
    }
    const tries = [
      'search?q=' + encodeURIComponent('artist:"' + song.a + '" track:"' + song.t + '"') + '&limit=10',
      'search?q=' + encodeURIComponent(song.t + ' ' + song.a) + '&limit=15'
    ].concat((song.aa || []).slice(0, 1).map(a => 'search?q=' + encodeURIComponent(song.t + ' ' + a) + '&limit=15'))
     .concat((song.ta || []).slice(0, 1).map(t => 'search?q=' + encodeURIComponent(t + ' ' + song.a) + '&limit=15'));
    const arts = [song.a].concat(song.aa || []), tits = [song.t].concat(song.ta || []);
    // dessins animés, films, séries : « artiste » = le film. On veut la version française (bande originale française)
    const fr = FR.includes(song.c);
    if (fr) tries.unshift('search?q=' + encodeURIComponent('album:"' + song.a + '" track:"' + song.t + '"') + '&limit=15');
    const alb = x => (x.album && x.album.title) || '';
    const frMark = x => /fran[cç]ais|version fr|\bvf\b/i.test(alb(x));
    const enMark = x => /original (motion picture |broadway |television )?soundtrack|motion picture|\bost\b|songs from|english version|music from/i.test(alb(x));
    // version française : album marqué « français », ou album au nom (français) du film sans mention anglaise
    const isFr = x => frMark(x) || (!enMark(x) && arts.some(a => { const n = N(a); return n.length > 2 && N(alb(x)).includes(n); }));
    const isEn = x => enMark(x) && !frMark(x);
    let spare = null, enSpare = null; // enSpare : version anglaise, en dernier recours
    for (const q of tries) {
      let r; try { r = await dz(q); } catch (e) { continue; }
      const list = (r && r.data || []).filter(x => x.preview);
      if (!list.length) continue;
      const okT = x => tits.some(t => sameTitle(t, x.title_short || x.title));
      const okA = x => arts.some(a => sameArtist(a, x.artist && x.artist.name));
      if (fr) {
        const f = list.find(x => okT(x) && frMark(x)) || list.find(x => okT(x) && isFr(x));
        if (f) return dzInfo(f);
        spare = spare || list.find(x => okT(x) && okA(x) && !isEn(x)) || list.find(x => okT(x) && !isEn(x)) || null;
        enSpare = enSpare || list.find(okT) || null;
        continue;
      }
      const good = list.find(x => okT(x) && okA(x)) || list.find(okT);
      if (good) return dzInfo(good);
    }
    spare = spare || enSpare;
    if (spare) return dzInfo(spare);
    return null;
  }
  async function fromItunes(song) {
    const tits = [song.t].concat(song.ta || []), arts = [song.a].concat(song.aa || []);
    for (const q of [song.t + ' ' + song.a].concat((song.aa || []).slice(0, 1).map(a => song.t + ' ' + a))) {
      let r; try { r = await it(q); } catch (e) { continue; }
      const list = (r && r.results || []).filter(x => x.previewUrl);
      const good = list.find(x => tits.some(t => sameTitle(t, x.trackName)) && arts.some(a => sameArtist(a, x.artistName)))
        || list.find(x => tits.some(t => sameTitle(t, x.trackName)));
      if (good) return { u: good.previewUrl, img: (good.artworkUrl100 || '').replace('100x100', '600x600'), src: good.trackViewUrl || '', nom: (good.trackName || '') + ' — ' + (good.artistName || '') };
    }
    return null;
  }
  const cache = {};
  function find(song) {
    if (song.yt) return Promise.resolve({ u: 'yt:' + song.yt, img: 'https://i.ytimg.com/vi/' + song.yt + '/hqdefault.jpg', src: 'https://www.youtube.com/watch?v=' + song.yt, nom: song.yo || '' });
    const k = song.dz ? 'dz' + song.dz : song.t + '|' + song.a;
    if (!cache[k]) cache[k] = (async () => {
      try { const r = await fromDeezer(song); if (r) return r; } catch (e) {}
      try { const r = await fromItunes(song); if (r) return r; } catch (e) {}
      return null;
    })().then(r => { if (!r) delete cache[k]; return r; });
    return cache[k];
  }

  async function playlists(q) {
    q = String(q || '').trim();
    const m = q.match(/playlist\/(\d+)/) || q.match(/^(\d{4,})$/);
    if (m) { const p = await dz('playlist/' + m[1]); return p && p.id ? [pl(p)] : []; }
    const r = await dz('search/playlist?q=' + encodeURIComponent(q) + '&limit=20');
    return (r && r.data || []).filter(p => p.nb_tracks >= 5).map(pl);
  }
  const pl = p => ({ id: p.id, nom: p.title, n: p.nb_tracks, img: p.picture_medium || p.picture_small || '', par: p.user ? p.user.name : (p.creator ? p.creator.name : '') });
  // morceaux d'une playlist Deezer (titres simplifiés : sans « (Remastered) », « - Radio Edit »…)
  async function playlist(id) {
    const out = [];
    for (let i = 0; i < 3 && out.length < 300; i++) {
      const r = await dz('playlist/' + id + '/tracks?limit=100&index=' + (i * 100));
      const d = (r && r.data) || [];
      d.forEach(x => { if (x.readable !== false && x.title) { const o = { dz: x.id, t: cleanTitle(x.title_short || x.title), a: x.artist ? x.artist.name : '?' }; const ft = feats(x.title); if (ft.length) o.ft = ft; out.push(o); } });
      if (d.length < 100) break;
    }
    return out;
  }
  // artistes invités lus dans un titre : « Titre (feat. A & B) », « Titre ft. A, B »
  function feats(t) {
    const m = String(t || '').match(/[([]\s*(?:feat\.?|ft\.?|featuring|avec)\s+([^)\]]+)/i) || String(t || '').match(/(?:^|\s)(?:feat\.?|ft\.|featuring)\s+([^)\]]+)/i);
    return m ? m[1].split(/\s*(?:,|&|\bet\b|\band\b|\bx\b)\s*/i).map(x => x.replace(/[-–—].*$/, '').trim()).filter(x => x && x.length < 40).slice(0, 4) : [];
  }
  const cleanTitle = t => String(t).replace(/\s*[([].*?(remaster|version|edit|mix|live|feat|ft\.|bande originale|from|mono|stereo).*?[)\]]/ig, '').replace(/\s+-\s+.*(remaster|version|edit|mix|live).*$/i, '').trim().slice(0, 80);


  /* ---------- YouTube : API du lecteur intégré (sans clé) ---------- */
  let ytP = null;
  function ytApi() {
    if (root.YT && root.YT.Player) return Promise.resolve(root.YT);
    if (!ytP) ytP = new Promise((res, rej) => {
      const prev = root.onYouTubeIframeAPIReady;
      root.onYouTubeIframeAPIReady = () => { if (prev) try { prev(); } catch (e) {} res(root.YT); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytP = null; rej(new Error('YouTube ne répond pas')); };
      document.head.appendChild(s);
      setTimeout(() => rej(new Error('YouTube ne répond pas')), 15000);
    });
    return ytP;
  }
  // lecteur caché (hors écran : la vidéo ne doit pas montrer le titre)
  function ytPlayer(events) {
    return ytApi().then(YT => new Promise(res => {
      const d = document.createElement('div');
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:-480px;top:0;width:320px;height:180px;opacity:0;pointer-events:none;overflow:hidden';
      box.setAttribute('aria-hidden', 'true'); box.appendChild(d); document.body.appendChild(box);
      const p = new YT.Player(d, { width: 320, height: 180, playerVars: { controls: 0, disablekb: 1, playsinline: 1, rel: 0, fs: 0, iv_load_policy: 3 },
        events: Object.assign({}, events, { onReady: () => res(p) }) });
      p.__box = box;
    }));
  }
  const ytId = s => { const m = String(s || '').match(/[?&]list=([\w-]{10,})/) || String(s || '').trim().match(/^((?:PL|OL|RD|UU|FL|LL)[\w-]{8,})$/); return m ? m[1] : null; };
  // « Artiste - Titre (Clip officiel) » → { t, a }
  function ytTitle(title, author) {
    let x = String(title || '');
    if (!/\s[-–—]\s/.test(x)) x = x.replace(/\s[|｜]\s/, ' - ');
    x = x.replace(/[([【][^)\]】]*[)\]】]/g, ' ').replace(/\s[|｜].*$/, '')
      .replace(/\b(official|officiel|officielle|clip|video|vidéo|audio|lyrics?|paroles|hd|4k|remaster(ed)?|visualizer)\b/ig, ' ')
      .replace(/\s+/g, ' ').trim();
    const cut = v => String(v || '').replace(/["“”«»]/g, '').replace(/[\s\-–—:]+$/, '').trim();
    const parts = x.split(/\s+[-–—~]\s+|\s*[-–—]\s+|\s+[-–—]\s*/).filter(Boolean);
    let a, t;
    if (parts.length >= 2) { a = parts[0]; t = parts.slice(1).join(' - '); }
    else { t = x; a = String(author || '').replace(/\s*-\s*topic$/i, '').replace(/vevo$/i, '').replace(/\s*(official|officiel)\s*$/i, '').trim(); }
    // invités : dans le titre (« feat. … ») ou après le premier artiste (« A, B - Titre », « A x B - Titre »)
    const ft = feats(t).concat(feats(' ft. ' + (String(a).split(/\s*(?:,|&|\bx\b|\bfeat\.?|\bft\.?|\bfeaturing)\s*/i).slice(1).join(', ')) ));
    t = String(t).replace(/\s+(feat\.?|ft\.?|featuring)\s.*$/i, '');
    a = String(a).split(/\s*(?:,|&|\bx\b|\bfeat\.?|\bft\.?|\bfeaturing)\s*/i)[0];
    const o = { t: cut(t).slice(0, 80) || String(title).slice(0, 80), a: cut(a).slice(0, 60) || '?' };
    const fu = [...new Set(ft.map(cut).filter(Boolean))].slice(0, 4); if (fu.length) o.ft = fu;
    return o;
  }
  // morceaux d'une playlist YouTube publique : identifiants via le lecteur (200 max), titres via les données de chaque vidéo
  async function ytList(link, prog) {
    const list = ytId(link);
    if (!list) throw new Error('lien');
    let p; const st = {};
    p = await ytPlayer({ onStateChange: e => { st.s = e.data; }, onError: e => { st.err = e.data; } });
    try {
      p.cuePlaylist({ listType: 'playlist', list });
      let ids = [];
      for (let i = 0; i < 60 && !ids.length; i++) { await new Promise(r => setTimeout(r, 250)); ids = (p.getPlaylist && p.getPlaylist()) || []; }
      if (!ids.length) throw new Error('vide');
      ids = ids.slice(0, 200);
      const out = [];
      for (let i = 0; i < ids.length; i++) {
        if (prog) prog(i, ids.length);
        st.err = null; st.s = null;
        p.cueVideoById(ids[i]);
        let d = null;
        for (let k = 0; k < 40; k++) { await new Promise(r => setTimeout(r, 75)); if (st.err) break; d = p.getVideoData && p.getVideoData(); if (d && d.video_id === ids[i] && d.title) break; d = null; }
        if (d && d.title) { const x = ytTitle(d.title, d.author); const o = { yt: ids[i], t: x.t, a: x.a, yo: String(d.title).slice(0, 140) }; if (x.ft) o.ft = x.ft; out.push(o); }
      }
      return { id: list, tr: out };
    } finally { try { p.destroy(); p.__box.remove(); } catch (e) {} }
  }

  /* Lecteur : suit la partie. sync(g, now) à appeler souvent (4 fois par seconde). */
  function Player() {
    const a = new Audio(); a.preload = 'auto';
    let url = null, unlocked = false, err = false;
    // lecteur YouTube (playlist YouTube) : créé au premier besoin
    let yp = null, ypLoading = false, ypVid = null, ypStart = null, ypSeek = 0, ypState = -1;
    function ensureYp() {
      if (yp || ypLoading) return;
      ypLoading = true;
      ytPlayer({ onStateChange: e => { ypState = e.data; }, onError: () => { err = true; } }).then(p => { yp = p; }).catch(() => { err = true; }).then(() => { ypLoading = false; });
    }
    function ytSync(g, now, pos) {
      ensureYp();
      if (!yp) return;
      const id = g.url.slice(3);
      if (id !== ypVid) { ypVid = id; ypStart = null; ypState = -1; try { yp.cueVideoById(id); } catch (e) {} }
      try { yp.setVolume(Math.round(vol * 100)); if (a.muted) yp.mute(); else yp.unMute(); } catch (e) {}
      const playing = g.phase === 'reveal' || (g.play && now >= g.t0);
      if (ypStart === null) {
        const d = Math.floor((yp.getDuration && yp.getDuration()) || 0);
        if (!d) { if (playing && unlocked && ypState !== 1 && ypState !== 3) { try { yp.mute(); yp.playVideo(); } catch (e) {} } return; }
        // même début sur tous les appareils : 30 % de la vidéo (60 s max), en gardant de quoi jouer l'extrait
        ypStart = Math.max(0, Math.min(60, Math.floor(d * .3), d - (g.dur || 30) - 2));
      }
      const want = ypStart + pos / 1000;
      const cur = yp.getCurrentTime ? yp.getCurrentTime() : 0;
      if (!playing || !unlocked) { if (ypState === 1 || ypState === 3) try { yp.pauseVideo(); } catch (e) {} return; }
      if (g.phase === 'play' && Math.abs(cur - want) > (g.son === 'tous' ? .5 : 1) && now - ypSeek > 1500) { ypSeek = now; try { yp.seekTo(want, true); } catch (e) {} }
      if (ypState !== 1 && ypState !== 3) try { yp.playVideo(); } catch (e) {}
    }
    function ytStop() { if (yp && (ypState === 1 || ypState === 3)) try { yp.pauseVideo(); } catch (e) {} }
    const VK = 'airconnu.volume';
    let vol = 0.8; try { const v = parseFloat(localStorage.getItem(VK)); if (v >= 0 && v <= 1) vol = v; } catch (e) {}
    a.volume = vol;
    const self = {
      el: a,
      get volume() { return vol; },
      // volume de 0 à 1, gardé sur cet appareil (sur iPhone, seuls les boutons du téléphone changent le volume)
      setVolume(v) { vol = Math.max(0, Math.min(1, +v || 0)); a.volume = vol; a.muted = false; try { localStorage.setItem(VK, String(vol)); } catch (e) {} },
      get error() { return err; },
      get ok() { return unlocked; },
      // à appeler pendant un clic (exigence des navigateurs pour le son)
      unlock() {
        if (unlocked) return;
        unlocked = true;
        ensureYp(); if (yp) try { yp.playVideo(); yp.pauseVideo(); } catch (e) {}
        try { if (!a.src) { a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; } const p = a.play(); if (p) p.then(() => { if (!url) a.pause(); }).catch(() => {}); } catch (e) {}
      },
      stop() { try { a.pause(); } catch (e) {} ytStop(); },
      // prépare le lecteur YouTube à l'avance (playlist YouTube choisie)
      prepYt() { ensureYp(); },
      sync(g, now, pos) {
        if (!g || !g.url || g.phase === 'load' || g.phase === 'end') { if (!a.paused) a.pause(); ytStop(); return; }
        if (g.url.startsWith('yt:')) { if (!a.paused) a.pause(); if (g.url !== url) { url = g.url; err = false; } ytSync(g, now, pos); return; }
        ytStop();
        if (g.url !== url) { url = g.url; err = false; a.src = url; a.onerror = () => { err = true; }; try { a.load(); } catch (e) {} }
        if (!unlocked) return;
        const playing = g.phase === 'reveal' || (g.play && now >= g.t0);
        const want = pos / 1000;
        if (!playing) { if (!a.paused) a.pause(); if (g.phase === 'play' && now < g.t0 && Math.abs(a.currentTime - want) > .3) { try { a.currentTime = want; } catch (e) {} } return; }
        if (a.ended) return;
        if (g.phase === 'play' && Math.abs(a.currentTime - want) > (g.son === 'tous' ? .35 : .8) && (!a.duration || want < a.duration)) { try { a.currentTime = want; } catch (e) {} }
        if (a.paused) { const p = a.play(); if (p) p.catch(() => {}); }
      }
    };
    return self;
  }

  root.Musique = { feats, find, playlists, playlist, Player, cleanTitle, ytList, ytId, ytTitle };
})(this);
