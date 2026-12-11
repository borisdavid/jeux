/* Ordinateur ou téléphone ?
   Ajoute la classe « kb » sur <html> quand on joue au clavier / à la souris (ordinateur),
   l'enlève dès qu'on touche l'écran. Les aides s'écrivent en double :
   <span class="tch">aide tactile</span><span class="kbd">aide clavier</span> */
(function () {
  const root = document.documentElement;
  const fine = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) && !navigator.maxTouchPoints;
  const set = v => root.classList.toggle('kb', !!v);
  set(fine);
  const st = document.createElement('style');
  st.textContent = 'html:not(.kb) .kbd{display:none!important}html.kb .tch{display:none!important}' +
    '.kbd kbd{display:inline-block;min-width:1.5em;padding:0 .35em;margin:0 1px;border:1px solid currentColor;border-bottom-width:2px;border-radius:5px;font:inherit;font-size:.92em;line-height:1.35;text-align:center;opacity:.95}';
  document.head.appendChild(st);
  addEventListener('keydown', e => { if (!e.target || e.target.tagName !== 'INPUT') set(true); }, true);
  addEventListener('pointerdown', e => set(e.pointerType === 'mouse'), true);
  window.Clavier = { on: () => root.classList.contains('kb') };
})();
