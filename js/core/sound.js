// Efectos de sonido sintetizados con WebAudio (sin archivos de audio).
(function () {
  let ctx = null;
  let muted = localStorage.getItem('neonArcade.muted') === '1';

  function ac() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'square', vol = 0.07, when = 0, slide = 0) {
    if (muted) return;
    const c = ac();
    const t = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.08, when = 0) {
    if (muted) return;
    const c = ac();
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = vol;
    s.buffer = buf;
    s.connect(g).connect(c.destination);
    s.start(c.currentTime + when);
  }

  const lib = {
    click: () => tone(620, 0.05, 'square', 0.04),
    tick: () => tone(1400, 0.025, 'square', 0.02),
    coin: () => { tone(988, 0.08, 'square', 0.05); tone(1319, 0.18, 'square', 0.05, 0.08); },
    drop: () => tone(220, 0.14, 'sine', 0.12, 0, -120),
    thud: () => { tone(110, 0.12, 'sine', 0.15, 0, -50); noise(0.06, 0.05); },
    grab: () => { tone(300, 0.08, 'square', 0.05); tone(200, 0.12, 'square', 0.05, 0.07); },
    motor: () => tone(90, 0.12, 'sawtooth', 0.025),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.08, i * 0.09)),
    big: () => {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'square', 0.06, i * 0.1));
      noise(0.3, 0.03, 0.7);
    },
    lose: () => tone(320, 0.45, 'sawtooth', 0.045, 0, -220),
    error: () => { tone(180, 0.12, 'square', 0.05); tone(140, 0.18, 'square', 0.05, 0.12); }
  };

  window.Sfx = {
    play(name) { try { lib[name] && lib[name](); } catch (e) { /* audio no disponible */ } },
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem('neonArcade.muted', muted ? '1' : '0');
      return muted;
    }
  };
})();
