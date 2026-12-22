/* Portraits en camée : un buste ivoire sur médaillon coloré, dessiné d'après les mots-clés « p » du personnage. */
(function (root) {
  const TONES = ['#2f6f73', '#7a3346', '#39598a', '#6b5a2a', '#4f7046', '#6a4380', '#8a4f32', '#2d5f56'];
  const HAIR = '#cbbd9c', IV = '#efe6d2', CUT = '#5b5142';
  const PARTS = {
    // derrière la tête
    long: '<path d="M27 50Q24 18 50 17T73 50L77 88H23z" fill="H"/>', carre: '<path d="M28 48Q26 18 50 18T72 48V66H28z" fill="H"/>',
    boucle: '<g fill="H"><circle cx="31" cy="42" r="11"/><circle cx="69" cy="42" r="11"/><circle cx="29" cy="58" r="10"/><circle cx="71" cy="58" r="10"/><circle cx="38" cy="26" r="12"/><circle cx="62" cy="26" r="12"/><circle cx="50" cy="21" r="12"/></g>',
    tresse: '<path d="M30 46Q28 19 50 19T70 46V54H30z" fill="H"/><path d="M68 50q10 6 5 14t4 14-3 14-7-12 2-14-5-12z" fill="H"/>',
    chignon: '<circle cx="50" cy="14" r="10" fill="H"/><path d="M30 46Q28 20 50 20T70 46V52H30z" fill="H"/>',
    voile: '<path d="M50 12Q24 14 25 50L16 100H84L75 50Q76 14 50 12z" fill="H"/>'
  };
  const FRONT = {
    court: '<path d="M32 42Q29 21 50 20T68 42Q62 31 50 32T32 42z" fill="H"/>', chauve: '<path d="M31 50q-3-10 2-16 0 9 1 15zM69 50q3-10-2-16 0 9-1 15z" fill="H"/>',
    long: '<path d="M31 46Q30 22 50 22T69 46Q62 28 50 27 38 34 31 46z" fill="H"/>', carre: '<path d="M31 44Q32 22 50 22T69 44V36H31z" fill="H"/>',
    tresse: '<path d="M31 44Q34 24 50 23T69 44Q60 32 31 44z" fill="H"/>', chignon: '<path d="M31 44Q33 24 50 24T69 44Q58 30 31 44z" fill="H"/>', boucle: '<path d="M32 40Q36 24 50 24T68 40Q58 32 32 40z" fill="H"/>',
    voile: '<path d="M31 44Q32 24 50 24T69 44Q60 34 50 34T31 44z" fill="#fff"/>',
    haut: '<path d="M35 6h30l-2 24H37z" fill="C"/><rect x="26" y="28" width="48" height="5" rx="2.5" fill="C"/><path d="M37 23h26v4H37z" fill="T"/>',
    large: '<path d="M34 28Q36 12 50 12T66 28z" fill="C"/><ellipse cx="50" cy="30" rx="32" ry="5.5" fill="C"/><path d="M34 24h32v4H34z" fill="T"/>',
    turban: '<path d="M28 36Q24 12 50 11T72 36Q60 26 50 28T28 36z" fill="H"/><path d="M34 31Q48 14 68 24" stroke="C" stroke-width="2" fill="none"/><circle cx="50" cy="24" r="4" fill="T"/>',
    tiare: '<path d="M30 42Q31 22 50 22T70 42Q62 29 50 29T30 42z" fill="H"/><path d="M34 27l4-13 6 8 6-13 6 13 6-8 4 13Q50 20 34 27z" fill="#f0c36a"/>',
    beret: '<path d="M27 32Q24 14 52 13T75 27Q62 26 27 32z" fill="C"/><path d="M52 14l3-6" stroke="C" stroke-width="3"/>',
    casquette: '<path d="M30 32Q29 14 50 14T70 32z" fill="C"/><path d="M28 31h46q6 4 4 7-16-6-50-2z" fill="C"/><path d="M31 27h38v4H31z" fill="T"/>',
    plume: '<path d="M33 30Q36 14 52 15T67 30z" fill="C"/><path d="M27 31h47l-3 4H29z" fill="C"/><path d="M62 28Q66 8 82 3 82 20 66 30z" fill="#f0c36a"/>',
    toque: '<path d="M35 32V22q-9-3-5-11t13-4q7-8 14 0 10-4 13 4t-5 11v10z" fill="#fff"/><path d="M35 27h30" stroke="H" stroke-width="1.5"/>',
    plumet: '<path d="M60 22Q62 4 76 2 78 16 66 26z" fill="#d8566a"/>',
    moustache: '<path d="M50 57q-5-4-9 0-4 3-7 0 3 7 9 5 5-1 7-4 2 3 7 4 6 2 9-5-3 3-7 0-4-4-9 0z" fill="C"/>', barbe: '<path d="M32 50q1 26 18 26t18-26q-4 9-10 9H42q-6 0-10-9z" fill="H"/><path d="M44 63h12" stroke="C" stroke-width="2"/>',
    lunettes: '<g fill="none" stroke="C" stroke-width="2"><circle cx="42" cy="46" r="6"/><circle cx="58" cy="46" r="6"/><path d="M48 46h4"/></g>', monocle: '<g fill="none" stroke="C" stroke-width="2"><circle cx="58" cy="46" r="6.5"/><path d="M64 49q4 14 0 30"/></g>',
    collier: '<g fill="#fff"><circle cx="38" cy="85" r="3"/><circle cx="44" cy="89" r="3"/><circle cx="50" cy="91" r="3.6"/><circle cx="56" cy="89" r="3"/><circle cx="62" cy="85" r="3"/></g>',
    noeud: '<path d="M50 86l-12-6v13zM50 86l12-6v13z" fill="C"/><circle cx="50" cy="86.5" r="3" fill="C"/>', cravate: '<path d="M46 82h8l-2 6 5 20-7 8-7-8 5-20z" fill="C"/>', col: '<path d="M39 79h22l-3 8H42z" fill="#fff"/>', epaulettes: '<g fill="#f0c36a"><rect x="14" y="90" width="17" height="6" rx="3"/><rect x="69" y="90" width="17" height="6" rx="3"/><circle cx="37" cy="103" r="3.5"/></g>'
  };
  function portrait(i, cls) {
    const c = root.CHATEAU.PERSOS[i]; if (!c) return '';
    const k = c.p.split(' '), T = TONES[i % TONES.length];
    const col = s => s.replace(/"H"/g, '"' + HAIR + '"').replace(/"C"/g, '"' + CUT + '"').replace(/"T"/g, '"' + T + '"');
    // sous un chapeau, un peu de cheveux
    const hat = k.some(x => /^(haut|large|casquette|beret|plume|toque)$/.test(x)) && !k.some(x => PARTS[x]);
    return `<svg class="pt ${cls || ''}" viewBox="0 0 100 120" aria-hidden="true"><clipPath id="ov"><ellipse cx="50" cy="60" rx="47" ry="57"/></clipPath><g clip-path="url(#ov)"><rect width="100" height="120" fill="${T}"/><circle cx="50" cy="46" r="44" fill="#fff" opacity=".07"/>${k.map(x => col(PARTS[x] || '')).join('')}${hat ? col('<path d="M31 32h38v20H31z" fill="H"/>') : ''}<path d="M42 62h16v18q26 5 30 42H12Q16 85 42 80z" fill="${IV}"/><path d="M42 70q8 8 16 0v5q-8 8-16 0z" fill="#d8cbb0"/><ellipse cx="50" cy="47" rx="18" ry="22" fill="${IV}"/><g fill="${CUT}"><circle cx="42.5" cy="46" r="1.8"/><circle cx="57.5" cy="46" r="1.8"/><path d="M45 60q5 2.6 10 0" stroke="${CUT}" stroke-width="1.6" fill="none"/><path d="M50 47l-2 7h3" stroke="#cbbd9c" stroke-width="1.4" fill="none"/></g>${k.map(x => col(FRONT[x] || '')).join('')}</g><ellipse cx="50" cy="60" rx="47" ry="57" fill="none" stroke="#d9c48f" stroke-width="3"/></svg>`;
  }
  root.portrait = portrait;
})(typeof window !== 'undefined' ? window : globalThis);
