/* Cartes virtuelles : jeu de 52 cartes, mélange sûr, évaluation des mains,
   et chiffrement des cartes pour que chaque téléphone ne puisse lire que les siennes.
   Une carte = 2 caractères : valeur (23456789TJQKA) + couleur (s ♠, h ♥, d ♦, c ♣). */
(function (root) {
  const C = {};
  const RANKS = '23456789TJQKA', SUITS = 'shdc';
  const SYM = { s: '♠', h: '♥', d: '♦', c: '♣' };
  const RNAME = { T: '10', J: 'V', Q: 'D', K: 'R', A: 'A' };
  const RFULL = ['', '', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Valets', 'Dames', 'Rois', 'As'];
  const SING = ['', '', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'valet', 'dame', 'roi', 'as'];
  const PL = r => SING[r];

  C.deck = () => { const d = []; for (const s of SUITS) for (const r of RANKS) d.push(r + s); return d; };
  C.label = c => (RNAME[c[0]] || c[0]);
  C.sym = c => SYM[c[1]];
  C.red = c => c[1] === 'h' || c[1] === 'd';
  C.html = (c, cls) => c ? `<span class="pc ${C.red(c) ? 'red' : ''} ${cls || ''}"><b>${C.label(c)}</b><i>${C.sym(c)}</i></span>` : `<span class="pc back ${cls || ''}"></span>`;
  C.text = c => C.label(c) + C.sym(c);

  // mélange de Fisher-Yates avec un aléa cryptographique
  C.shuffle = function (d) {
    d = d.slice();
    for (let i = d.length - 1; i > 0; i--) {
      const lim = Math.floor(4294967296 / (i + 1)) * (i + 1); let x;
      do { x = crypto.getRandomValues(new Uint32Array(1))[0]; } while (x >= lim);
      const j = x % (i + 1); const t = d[i]; d[i] = d[j]; d[j] = t;
    }
    return d;
  };

  /* ---------- Évaluation : meilleure main de 5 cartes parmi 5 à 7 ---------- */
  const rv = c => RANKS.indexOf(c[0]) + 2;
  function eval5(cs) {
    const r = cs.map(rv).sort((a, b) => b - a);
    const flush = cs.every(c => c[1] === cs[0][1]);
    const uniq = [...new Set(r)];
    let straight = 0;
    if (uniq.length === 5) {
      if (r[0] - r[4] === 4) straight = r[0];
      else if (r.join() === '14,5,4,3,2') straight = 5;
    }
    const cnt = {}; r.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
    const groups = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a] || b - a);
    const shape = groups.map(g => cnt[g]).join('');
    if (straight && flush) return [8, straight];
    if (shape === '41') return [7, ...groups];
    if (shape === '32') return [6, ...groups];
    if (flush) return [5, ...r];
    if (straight) return [4, straight];
    if (shape === '311') return [3, ...groups];
    if (shape === '221') return [2, ...groups];
    if (shape === '2111') return [1, ...groups];
    return [0, ...r];
  }
  C.cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
  C.best = function (cards) {
    let best = null;
    const n = cards.length;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
      const sc = eval5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
      if (!best || C.cmp(sc, best) > 0) best = sc;
    }
    return best;
  };
  C.name = function (sc) {
    if (!sc) return '';
    const [k, a, b] = sc;
    const n = r => RFULL[r];
    switch (k) {
      case 8: return a === 14 ? 'Quinte flush royale' : 'Quinte flush hauteur ' + PL(a);
      case 7: return 'Carré de ' + n(a).toLowerCase();
      case 6: return 'Full aux ' + n(a).toLowerCase() + ' par les ' + n(b).toLowerCase();
      case 5: return 'Couleur hauteur ' + PL(a);
      case 4: return 'Quinte hauteur ' + PL(a);
      case 3: return 'Brelan de ' + n(a).toLowerCase();
      case 2: return 'Double paire ' + n(a).toLowerCase() + ' et ' + n(b).toLowerCase();
      case 1: return 'Paire de ' + n(a).toLowerCase();
      default: return 'Hauteur ' + PL(a);
    }
  };

  /* ---------- Chiffrement (ECDH P-256 + AES-GCM) ---------- */
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
  const EC = { name: 'ECDH', namedCurve: 'P-256' };
  let mine = null;
  // clé personnelle de ce téléphone, gardée dans le navigateur
  C.myKeys = function () {
    if (mine) return mine;
    mine = (async () => {
      let saved = null; try { saved = JSON.parse(localStorage.getItem('tapis.ecdh') || 'null'); } catch (e) {}
      if (saved && saved.priv && saved.pub) {
        try {
          const priv = await crypto.subtle.importKey('jwk', saved.priv, EC, false, ['deriveKey']);
          return { priv, pub: saved.pub };
        } catch (e) {}
      }
      const kp = await crypto.subtle.generateKey(EC, true, ['deriveKey']);
      const priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
      const pubJ = await crypto.subtle.exportKey('jwk', kp.publicKey);
      const pub = pubJ.x + '.' + pubJ.y;
      try { localStorage.setItem('tapis.ecdh', JSON.stringify({ priv, pub })); } catch (e) {}
      return { priv: kp.privateKey, pub };
    })();
    return mine;
  };
  const pubKey = p => { const [x, y] = String(p).split('.'); return crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y, ext: true }, EC, false, []); };
  const aes = (priv, pub) => crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  async function seal(ephPriv, pubStr, data) {
    const k = await aes(ephPriv, await pubKey(pubStr));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(data)));
    return b64(iv) + '.' + b64(ct);
  }
  C.open = async function (ephPub, box) {
    const { priv } = await C.myKeys();
    const [iv, ct] = box.split('.');
    const k = await aes(priv, await pubKey(ephPub));
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, k, unb64(ct));
    return JSON.parse(new TextDecoder().decode(pt));
  };

  // Distribue : 2 cartes par joueur et 5 cartes de tableau, chaque part chiffrée pour un seul téléphone.
  // players : [{ id, pub }] dans l'ordre des sièges. Le tableau est chiffré pour chaque joueur de la main
  // afin que n'importe lequel puisse le révéler au bon moment ; l'appli ne l'affiche qu'à ce moment-là.
  C.deal = async function (players) {
    const d = C.shuffle(C.deck());
    const eph = await crypto.subtle.generateKey(EC, true, ['deriveKey']);
    const ej = await crypto.subtle.exportKey('jwk', eph.publicKey);
    const hole = {}, board = {};
    const boardCards = [];
    players.forEach((p, i) => { hole[p.id] = [d[i], d[i + players.length]]; });
    let k = players.length * 2;
    // brûlage avant flop, turn et river, comme à une vraie table
    k++; boardCards.push(d[k++], d[k++], d[k++]); k++; boardCards.push(d[k++]); k++; boardCards.push(d[k++]);
    const out = { eph: ej.x + '.' + ej.y, hole: {}, board: {} };
    for (const p of players) {
      out.hole[p.id] = await seal(eph.privateKey, p.pub, hole[p.id]);
      out.board[p.id] = await seal(eph.privateKey, p.pub, boardCards);
    }
    return out;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.Cards = C;
})(this);
