/* Au Micro ! : notation de la voix au micro du téléphone (mode points).
   Sans partition de référence, on note ce qu'on peut mesurer sur la voix seule :
   - Justesse : chaque note chantée tombe-t-elle bien sur un demi-ton (et pas entre deux) ?
   - Tenue : part du chant passée sur des notes tenues et stables (au moins une demi-seconde).
   - Présence : part de la chanson où l'on chante vraiment (la moitié du temps suffit pour le maximum).
   Score = 10 000 × présence × (60 % justesse + 40 % tenue).
   Les fonctions de calcul sont pures (testées par tests/karaoke.test.js) ; Micro gère le micro du navigateur. */
(function (root) {
  const NOTES = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  const FMIN = 75, FMAX = 1100;   // voix humaines, de la basse au sifflet
  const HOLD = 0.5;               // s : une note tenue au moins aussi longtemps compte dans la tenue
  const FRAME = 0.05;             // s entre deux mesures

  // hauteur (Hz) d'un extrait par autocorrélation normalisée ; renvoie { f, clarity, rms }
  function detectPitch(buf, sr) {
    if (sr > 30000) { // on divise la fréquence d'échantillonnage par 2 : 4 fois moins de calcul
      const h = new Float32Array(buf.length >> 1);
      for (let i = 0; i < h.length; i++) h[i] = (buf[2 * i] + buf[2 * i + 1]) / 2;
      buf = h; sr /= 2;
    }
    const n = buf.length;
    let rms = 0;
    for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / n);
    if (rms < 0.004) return { f: 0, clarity: 0, rms };
    const minLag = Math.floor(sr / FMAX), maxLag = Math.min(Math.floor(sr / FMIN), n >> 1);
    const w = n - maxLag;
    let best = -1, bestLag = 0;
    const r = new Float32Array(maxLag + 2);
    for (let lag = minLag; lag <= maxLag + 1; lag++) {
      let c = 0, e1 = 0, e2 = 0;
      for (let i = 0; i < w; i++) { const a = buf[i], b = buf[i + lag]; c += a * b; e1 += a * a; e2 += b * b; }
      r[lag] = c / (Math.sqrt(e1 * e2) || 1);
    }
    // premier pic assez proche du maximum (évite de prendre l'octave du dessous)
    let max = 0;
    for (let lag = minLag; lag <= maxLag; lag++) if (r[lag] > max) max = r[lag];
    for (let lag = minLag + 1; lag <= maxLag; lag++) {
      if (r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1] && r[lag] > 0.9 * max) { best = r[lag]; bestLag = lag; break; }
    }
    if (!bestLag) return { f: 0, clarity: 0, rms };
    // interpolation parabolique autour du pic
    const a = r[bestLag - 1], b = r[bestLag], c = r[bestLag + 1];
    const d = a - 2 * b + c;
    const shift = d ? 0.5 * (a - c) / d : 0;
    return { f: sr / (bestLag + shift), clarity: best, rms };
  }

  const midiOf = f => 69 + 12 * Math.log2(f / 440);
  const noteName = m => NOTES[((Math.round(m) % 12) + 12) % 12];

  // accumulateur : on lui donne une mesure toutes les FRAME secondes
  function Scorer() {
    const st = { time: 0, voiced: 0, qsum: 0, held: 0, seg: [], floor: 0.01, rmsHist: [], last: null };
    function closeSeg() {
      if (st.seg.length * FRAME >= HOLD) st.held += st.seg.length * FRAME;
      st.seg = [];
    }
    return {
      // m : résultat de detectPitch ; renvoie la note chantée (ou null)
      push(m) {
        st.time += FRAME;
        // niveau du bruit ambiant (musique de la télé, conversations) : 10ᵉ centile des 20 dernières secondes,
        // mesuré entre les phrases chantées (respirations)
        st.rmsHist.push(m.rms); if (st.rmsHist.length > 400) st.rmsHist.shift();
        if (st.rmsHist.length >= 20 && st.rmsHist.length % 10 === 0) { const s = st.rmsHist.slice().sort((a, b) => a - b); st.floor = Math.max(0.006, s[Math.floor(s.length * 0.1)]); }
        const sung = m.f && m.clarity > 0.82 && m.rms > st.floor * 1.8;
        if (!sung) { closeSeg(); st.last = null; return null; }
        const midi = midiOf(m.f);
        const dev = Math.abs(midi - Math.round(midi)); // 0 (pile sur la note) à 0,5 (entre deux notes)
        const q = Math.max(0, 1 - Math.max(0, dev - 0.08) / 0.3);
        st.voiced += FRAME; st.qsum += q;
        // note tenue : la hauteur reste à moins d'un demi-ton de la moyenne du segment
        if (st.seg.length) {
          const mean = st.seg.reduce((x, y) => x + y, 0) / st.seg.length;
          if (Math.abs(midi - mean) > 0.5) closeSeg();
        }
        st.seg.push(midi);
        st.last = { midi, dev: midi - Math.round(midi), q, name: noteName(midi), hold: st.seg.length * FRAME };
        return st.last;
      },
      result() {
        const heldNow = st.seg.length * FRAME >= HOLD ? st.seg.length * FRAME : 0;
        const voicedFrames = st.voiced / FRAME;
        const rawJ = voicedFrames ? st.qsum / voicedFrames : 0;
        const j = Math.max(0, Math.min(1, (rawJ - 0.35) / 0.55));
        const t = st.voiced ? Math.min(1, (st.held + heldNow) / st.voiced / 0.7) : 0;
        const p = st.time ? Math.min(1, st.voiced / st.time / 0.5) : 0;
        const pts = Math.round(10000 * p * (0.6 * j + 0.4 * t));
        return { pts, j: Math.round(j * 100), t: Math.round(t * 100), p: Math.round(p * 100), sec: Math.round(st.voiced) };
      },
      get last() { return st.last; }
    };
  }

  const grade = pts => pts >= 8500 ? 'Star du micro' : pts >= 7000 ? 'Superbe voix' : pts >= 5000 ? 'Belle prestation' : pts >= 3000 ? 'Ça chauffe !' : pts >= 1000 ? 'Échauffement' : 'Micro timide';

  /* ---------- Micro du navigateur ---------- */
  const Micro = {
    ctx: null, stream: null, an: null, buf: null, timer: null, scorer: null, onFrame: null,
    get ready() { return !!(this.ctx && this.stream && this.ctx.state === 'running'); },
    // à appeler depuis un appui (le navigateur l'exige) ; garde le micro ouvert pour toute la soirée
    async enable() {
      if (this.ready) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Micro non disponible sur ce navigateur.');
      if (!this.stream) this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        const src = this.ctx.createMediaStreamSource(this.stream);
        this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048;
        src.connect(this.an);
        this.buf = new Float32Array(this.an.fftSize);
      }
      if (this.ctx.state !== 'running') await this.ctx.resume();
      return true;
    },
    start(onFrame) {
      this.stop();
      this.scorer = Scorer(); this.onFrame = onFrame;
      this.timer = setInterval(() => {
        if (!this.ready) return;
        this.an.getFloatTimeDomainData(this.buf);
        const note = this.scorer.push(detectPitch(this.buf, this.ctx.sampleRate));
        this.onFrame && this.onFrame(note, this.scorer);
      }, FRAME * 1000);
    },
    // fin de la chanson : renvoie le résultat (ou null si rien n'a été mesuré)
    stop() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      const sc = this.scorer; this.scorer = null;
      return sc ? sc.result() : null;
    },
    pause(p) { this.paused = p; if (this.timer && p) { clearInterval(this.timer); this.timer = null; } else if (!this.timer && !p && this.scorer) { const sc = this.scorer; this.start(this.onFrame); this.scorer = sc; } }
  };

  const M = { detectPitch, midiOf, noteName, Scorer, grade, FRAME, Micro };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  root.Mic = M;
})(typeof window !== 'undefined' ? window : globalThis);
