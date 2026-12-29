/* Listen Hit : notes partagées d'une équipe pendant une manche.
   Canal « n-ÉQUIPE » : { k: manche, x: texte, v: numéro }. Chacun tape dans son champ ; les changements des autres
   y sont fusionnés sans déplacer le curseur. Le champ vit hors du rendu de l'appli, pour ne pas gêner le clavier. */
(function (root) {
  const MAX = 2000;
  // ce qui change de a à b : à partir de p, del caractères remplacés par ins
  function diff(a, b) {
    let p = 0; const n = Math.min(a.length, b.length);
    while (p < n && a[p] === b[p]) p++;
    let q = 0; while (q < n - p && a[a.length - 1 - q] === b[b.length - 1 - q]) q++;
    return { p, end: a.length - q, ins: b.slice(p, b.length - q) };
  }
  // deux versions parties du même texte : on garde les ajouts des deux
  function merge(base, mine, theirs) {
    if (mine === base || mine === theirs) return theirs;
    if (theirs === base) return mine;
    const m = diff(base, mine), t = diff(base, theirs);
    if (m.end <= t.p && m.p < t.p) return base.slice(0, m.p) + m.ins + base.slice(m.end, t.p) + t.ins + base.slice(t.end);
    if (t.end <= m.p && t.p < m.p) return base.slice(0, t.p) + t.ins + base.slice(t.end, m.p) + m.ins + base.slice(m.end);
    return base.slice(0, Math.min(m.p, t.p)) + t.ins + m.ins + base.slice(Math.max(m.end, t.end));
  }
  // position du curseur après le passage du texte a au texte b
  function caret(a, b, c) { const d = diff(a, b); return c <= d.p ? c : c >= d.end ? c + b.length - a.length : d.p + d.ins.length; }

  function Notes(box, ta, status) {
    let room = null, ch = null, key = null, off = null, base = '', seen = 0, last = null, busy = false, timer = 0, gen = 0;
    const text = o => o && o.k === key ? String(o.x || '') : '';
    const say = s => { status.textContent = s; };
    function show(x) {
      const old = ta.value; if (x === old) return;
      const on = document.activeElement === ta, a = ta.selectionStart, b = ta.selectionEnd, sc = ta.scrollTop;
      ta.value = x; ta.scrollTop = sc;
      if (on) try { ta.setSelectionRange(caret(old, x, a), caret(old, x, b)); } catch (e) {}
    }
    function take(o) { // valeur reçue d'un équipier
      last = o; if (busy) return;
      const v = (o && o.v) || 0; if (o && v <= seen) return;
      seen = v; const r = text(o); show(merge(base, ta.value, r)); base = r;
      if (ta.value !== base) soon();
    }
    function soon() { clearTimeout(timer); timer = setTimeout(save, 400); }
    async function save() {
      clearTimeout(timer); if (busy || !ch || ta.value === base) return;
      busy = true; const g = gen, k = key, b = base, mine = ta.value;
      const res = await room.edit(ch, cur => ({ k, x: merge(b, mine, cur && cur.k === k ? String(cur.x || '') : '').slice(0, MAX), v: ((cur && cur.v) || 0) + 1 }));
      if (g !== gen) return;
      busy = false;
      if (!res) { say('Pas encore partagé, nouvel essai…'); timer = setTimeout(save, 2500); return; }
      say(''); seen = res.v; show(merge(mine, ta.value, res.x)); base = res.x;
      if (last && last.v > seen) take(last);
      if (ta.value !== base) soon();
    }
    ta.addEventListener('input', soon); ta.addEventListener('blur', save);
    // à appeler à chaque rendu : c = canal de l'équipe (null = pas de notes), k = manche
    function sync(r, c, k) {
      box.classList.toggle('hidden', !c);
      if (r === room && c === ch && k === key) return;
      gen++; busy = false; clearTimeout(timer); say(''); base = ''; ta.value = ''; // autre manche ou autre équipe : page blanche
      const same = r === room && c === ch; room = r; ch = c; key = k;
      if (same) { base = text(last); ta.value = base; return; }
      if (off) off(); off = null; seen = 0; last = null;
      if (c) off = r.sub(c, take);
    }
    return { sync, save };
  }
  const api = { Notes, merge, caret, diff };
  root.TeamNotes = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
