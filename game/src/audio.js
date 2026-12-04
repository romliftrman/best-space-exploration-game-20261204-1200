// Procedural sound: every effect is a small WebAudio synth — no audio files,
// no network. A soft thrust hum, a scan ping, a discovery chime, a hazard
// alarm and a contract fanfare.
let ctx = null;
let hum = null;

export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* audio unavailable */ }
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  const c = ensureAudio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination);
  o.start(); o.stop(c.currentTime + dur);
}

export const sfx = {
  scanTick: () => tone(880, 0.08, 'sine', 0.05),
  scanDone: () => { tone(660, 0.12, 'sine', 0.08); setTimeout(() => tone(990, 0.18, 'sine', 0.08), 90); },
  survey: () => { tone(520, 0.1, 'triangle', 0.08); setTimeout(() => tone(780, 0.14, 'triangle', 0.08), 100); setTimeout(() => tone(1040, 0.2, 'triangle', 0.08), 200); },
  sling: () => tone(220, 0.5, 'sine', 0.1, 880),
  crash: () => tone(140, 0.3, 'sawtooth', 0.12, 60),
  alarm: () => { tone(440, 0.15, 'square', 0.06); setTimeout(() => tone(440, 0.15, 'square', 0.06), 200); },
  contract: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.09), i * 110)); },
  dock: () => tone(392, 0.25, 'sine', 0.08, 523),
  click: () => tone(700, 0.05, 'sine', 0.04),
};

export function setThrustHum(on) {
  const c = ensureAudio();
  if (!c) return;
  if (on && !hum) {
    hum = c.createOscillator();
    const g = c.createGain();
    hum.type = 'sawtooth'; hum.frequency.value = 55;
    g.gain.value = 0.03;
    hum.connect(g).connect(c.destination);
    hum.start();
    hum._gain = g;
  } else if (!on && hum) {
    try { hum.stop(); } catch { /* already stopped */ }
    hum = null;
  }
}
