// Configuration de la synchronisation (Firebase Realtime Database du projet tapis-poker).
// Mettre firebase: null pour revenir au serveur MQTT public de secours.
window.TAPIS_CONFIG = {
  firebase: {
    projectId: 'tapis-poker',
    databaseURL: 'https://tapis-poker-default-rtdb.europe-west1.firebasedatabase.app'
  }
};

/* Appli Android (dossier android/) : la WebView ne connaît ni le partage, ni l'écran toujours allumé, ni la
   reconnaissance vocale. On les rebranche ici, avant le code des jeux. Sans effet dans un navigateur. */
(function () {
  if (typeof window === 'undefined' || !window.AppliJeux) return;
  const A = window.AppliJeux;
  const set = (o, k, v) => { try { Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); } catch (e) {} };

  set(navigator, 'share', d => { A.partager(String((d && d.title) || ''), [d && d.text, d && d.url].filter(Boolean).join('\n')); return Promise.resolve(); });
  if (navigator.clipboard) set(navigator.clipboard, 'writeText', t => { A.copier(String(t)); return Promise.resolve(); });

  set(navigator, 'wakeLock', { request: () => {
    A.eveil(true);
    const w = new EventTarget();
    w.released = false; w.type = 'screen';
    w.release = () => { if (!w.released) { w.released = true; A.eveil(false); w.dispatchEvent(new Event('release')); } return Promise.resolve(); };
    return Promise.resolve(w);
  } });
  addEventListener('pagehide', () => A.eveil(false));

  // enregistrer une image (<a download href="data:image/png…">)
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest && e.target.closest('a[download]');
    const m = a && /^data:image\/png;base64,(.+)$/.exec(a.href);
    if (m) { e.preventDefault(); A.enregistrerPng(a.download || 'image.png', m[1]); }
  }, true);

  let rec = null; // écoute en cours
  const envoie = (k, ev) => { if (rec && typeof rec[k] === 'function') rec[k](ev); };
  window.__appli = {
    texte: (t, fini) => { const r = [{ transcript: t, confidence: 1 }]; r.isFinal = !!fini; envoie('onresult', { resultIndex: 0, results: [r] }); },
    fin: err => { if (err) envoie('onerror', { error: err }); const r = rec; rec = null; if (r && typeof r.onend === 'function') r.onend({}); }
  };
  class Voix {
    start() { if (rec) throw new Error('déjà en écoute'); rec = this; A.voixDebut(); }
    stop() { if (rec === this) { A.voixArret(); setTimeout(() => { if (rec === this) window.__appli.fin(null); }, 0); } }
    abort() { this.stop(); }
  }
  const dispo = A.voixDispo() ? Voix : undefined;
  set(window, 'SpeechRecognition', dispo);
  set(window, 'webkitSpeechRecognition', dispo);
})();
