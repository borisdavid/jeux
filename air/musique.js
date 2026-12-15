/* Air Connu ! — recherche des extraits (30 s) et lecture synchronisée.
   Extraits : API publique Deezer (JSONP, sans clé), sinon iTunes Search (JSONP). Rien n'est hébergé ici.
   Musique.find(chanson) → { u: url mp3/m4a, img: pochette }   (ou null)
   Musique.playlists(texte), Musique.playlist(id) → playlists Deezer
   Musique.Player : <audio> calé sur la position de la partie (Air.posAt). */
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

  const N = x => root.Air ? root.Air.norm(x) : String(x).toLowerCase();
  const sameArtist = (want, got) => { const a = N(want), b = N(got); return !!a && !!b && (b.includes(a) || a.includes(b)); };
  const sameTitle = (want, got) => { const a = N(want), b = N(got); return !!a && !!b && (b.includes(a) || a.includes(b)); };

  async function fromDeezer(song) {
    if (song.dz) {
      const t = await dz('track/' + song.dz);
      if (t && t.preview) return { u: t.preview, img: t.album && (t.album.cover_big || t.album.cover_medium) };
    }
    const tries = [
      'search?q=' + encodeURIComponent('artist:"' + song.a + '" track:"' + song.t + '"') + '&limit=10',
      'search?q=' + encodeURIComponent(song.t + ' ' + song.a) + '&limit=15'
    ].concat((song.aa || []).slice(0, 1).map(a => 'search?q=' + encodeURIComponent(song.t + ' ' + a) + '&limit=15'))
     .concat((song.ta || []).slice(0, 1).map(t => 'search?q=' + encodeURIComponent(t + ' ' + song.a) + '&limit=15'));
    const arts = [song.a].concat(song.aa || []), tits = [song.t].concat(song.ta || []);
    for (const q of tries) {
      let r; try { r = await dz(q); } catch (e) { continue; }
      const list = (r && r.data || []).filter(x => x.preview);
      if (!list.length) continue;
      const good = list.find(x => tits.some(t => sameTitle(t, x.title_short || x.title)) && arts.some(a => sameArtist(a, x.artist && x.artist.name)))
        || list.find(x => tits.some(t => sameTitle(t, x.title_short || x.title)));
      if (good) return { u: good.preview, img: good.album && (good.album.cover_big || good.album.cover_medium) };
    }
    return null;
  }
  async function fromItunes(song) {
    const tits = [song.t].concat(song.ta || []), arts = [song.a].concat(song.aa || []);
    for (const q of [song.t + ' ' + song.a].concat((song.aa || []).slice(0, 1).map(a => song.t + ' ' + a))) {
      let r; try { r = await it(q); } catch (e) { continue; }
      const list = (r && r.results || []).filter(x => x.previewUrl);
      const good = list.find(x => tits.some(t => sameTitle(t, x.trackName)) && arts.some(a => sameArtist(a, x.artistName)))
        || list.find(x => tits.some(t => sameTitle(t, x.trackName)));
      if (good) return { u: good.previewUrl, img: (good.artworkUrl100 || '').replace('100x100', '600x600') };
    }
    return null;
  }
  const cache = {};
  function find(song) {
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
      d.forEach(x => { if (x.readable !== false && x.title) out.push({ dz: x.id, t: cleanTitle(x.title_short || x.title), a: x.artist ? x.artist.name : '?' }); });
      if (d.length < 100) break;
    }
    return out;
  }
  const cleanTitle = t => String(t).replace(/\s*[([].*?(remaster|version|edit|mix|live|feat|ft\.|bande originale|from|mono|stereo).*?[)\]]/ig, '').replace(/\s+-\s+.*(remaster|version|edit|mix|live).*$/i, '').trim().slice(0, 80);

  /* Lecteur : suit la partie. sync(g, now) à appeler souvent (4 fois par seconde). */
  function Player() {
    const a = new Audio(); a.preload = 'auto';
    let url = null, unlocked = false, err = false;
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
        try { if (!a.src) { a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; } const p = a.play(); if (p) p.then(() => { if (!url) a.pause(); }).catch(() => {}); } catch (e) {}
      },
      stop() { try { a.pause(); } catch (e) {} },
      sync(g, now, pos) {
        if (!g || !g.url || g.phase === 'load' || g.phase === 'end') { if (!a.paused) a.pause(); return; }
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

  root.Musique = { find, playlists, playlist, Player, cleanTitle };
})(this);
