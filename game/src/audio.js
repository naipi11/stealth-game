// Synthesised sound: no audio files, everything is oscillators and
// filtered noise. A low string pad for the library at night, paper
// rustles for letters, a heartbeat of alarm as the eye fills.

let ctx = null;
let master = null;
let muted = false;
let padNodes = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.12, freq = 1200, q = 0.8, delay = 0, type = 'bandpass' } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// The night library pad: two detuned triangles on a slow minor chord,
// started on first input, ducked while the alarm eye is full.
export function startPad() {
  if (!ctx || padNodes) return;
  const g = ctx.createGain(); g.gain.value = 0.035; g.connect(master);
  const oscs = [110, 164.8, 261.6].map((f, i) => {
    const o = ctx.createOscillator();
    o.type = 'triangle'; o.frequency.value = f; o.detune.value = i * 4 - 4;
    o.connect(g); o.start();
    return o;
  });
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.014;
  lfo.connect(lfoGain).connect(g.gain); lfo.start();
  padNodes = { g, oscs, lfo };
}

export function duckPad(amount) {
  if (padNodes && ctx) padNodes.g.gain.setTargetAtTime(0.035 * (1 - amount * 0.7), ctx.currentTime, 0.2);
}

export const sfx = {
  step(sprint) { noise(0.07, { gain: sprint ? 0.05 : 0.018, freq: sprint ? 500 : 380, type: 'lowpass' }); },
  letter(n) { // paper rustle + a pentatonic pluck that climbs the bundle
    noise(0.16, { gain: 0.07, freq: 2600, q: 0.5 });
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    tone(scale[n % scale.length], 0.34, { type: 'triangle', gain: 0.11 });
  },
  bundle() { [392, 523.25, 659.25, 783.99].forEach((f, i) =>
    tone(f, 0.5, { type: 'triangle', gain: 0.13, delay: i * 0.09 })); },
  pebble() { tone(1900, 0.09, { gain: 0.08, slide: -900 }); noise(0.05, { gain: 0.05, freq: 3000 }); },
  smoke() { noise(0.7, { gain: 0.1, freq: 700, q: 0.4 }); },
  disguise() { noise(0.3, { gain: 0.06, freq: 1500 }); tone(440, 0.2, { type: 'triangle', gain: 0.07 }); },
  snuff() { noise(0.22, { gain: 0.08, freq: 900, q: 1.4 }); tone(220, 0.25, { gain: 0.05, slide: -120 }); },
  pick() { [0, 0.07, 0.15].forEach(d => tone(2400, 0.05, { gain: 0.05, delay: d })); },
  unlock() { tone(880, 0.16, { type: 'square', gain: 0.05 }); tone(1320, 0.24, { gain: 0.08, delay: 0.08 }); },
  mirror() { tone(2900, 0.3, { gain: 0.09, slide: 900 }); },
  decoy() { noise(0.2, { gain: 0.06, freq: 2100 }); tone(659.25, 0.3, { type: 'triangle', gain: 0.08 }); },
  moonstep() { tone(740, 0.36, { gain: 0.1, slide: 620 }); noise(0.3, { gain: 0.04, freq: 3400, q: 2 }); },
  suspicious() { tone(1046.5, 0.14, { type: 'triangle', gain: 0.09 }); },
  spotted() { tone(196, 0.55, { type: 'sawtooth', gain: 0.14, slide: -60 });
    tone(147, 0.7, { type: 'sawtooth', gain: 0.11, delay: 0.1 }); },
  caught() { [329.63, 261.63, 196].forEach((f, i) =>
    tone(f, 0.6, { type: 'triangle', gain: 0.15, delay: i * 0.16 })); },
  alarmPulse(level) { tone(880 + level * 440, 0.1, { gain: 0.035 + level * 0.05 }); },
  chest() { [523.25, 659.25, 1046.5].forEach((f, i) =>
    tone(f, 0.32, { type: 'triangle', gain: 0.1, delay: i * 0.07 })); },
  win() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
    tone(f, 0.65, { type: 'triangle', gain: 0.13, delay: i * 0.11 })); },
  click() { tone(1200, 0.06, { gain: 0.05 }); },
  denied() { tone(180, 0.18, { type: 'square', gain: 0.05 }); },
};
