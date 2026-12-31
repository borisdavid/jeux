/* Photos des slides : réduites sur l'appareil, rangées chacune dans le canal « p-ID » de la salle (jamais dans le dépôt).
   La base refuse les entrées de plus de 400 000 caractères : on compresse jusqu'à passer dessous. */
(function (root) {
  const MAX = 330000, PIC = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  function image(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej({ user: true, message: 'Cette image ne s’ouvre pas. Essaie en JPEG ou PNG.' }); i.src = src; }); }
  async function shrink(src) { // src : fichier ou data URL
    const url = typeof src === 'string' ? src : URL.createObjectURL(src);
    try {
      const im = await image(url);
      for (const [side, q] of [[1280, .82], [1100, .76], [900, .7], [700, .62], [500, .55]]) {
        const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
        const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height);
        const d = cv.toDataURL('image/jpeg', q); if (d.length < MAX) return d;
      }
      throw { user: true, message: 'Image trop lourde.' };
    } finally { if (typeof src !== 'string') URL.revokeObjectURL(url); }
  }
  // mémoire des photos d'une salle ; changed() est appelé à chaque photo reçue
  function Album(changed) {
    let room = null, mem = {}, wait = {};
    return {
      open(r) { Object.values(wait).forEach(f => f && f()); room = r; mem = {}; wait = {}; },
      get: id => mem[id] || '',
      want(ids) { if (room) ids.forEach(id => { if (id && !mem[id] && !wait[id]) wait[id] = room.sub('p-' + id, o => { if (o && PIC.test(o.d || '')) { mem[id] = o.d; if (wait[id]) wait[id](); wait[id] = null; changed(id); } }); }); },
      async put(id, d) { const ok = await room.pub('p-' + id, { d }); if (ok) mem[id] = d; return ok; },
      drop(id) { delete mem[id]; if (room) room.pub('p-' + id, null); },
      load(ids) { const me = this; me.want(ids); return new Promise(res => { const t0 = Date.now(), k = setInterval(() => { if (ids.every(i => mem[i]) || Date.now() - t0 > 25000) { clearInterval(k); res(ids.filter(i => !mem[i]).length); } }, 150); }); }
    };
  }
  root.Photos = { shrink, Album };
})(window);
