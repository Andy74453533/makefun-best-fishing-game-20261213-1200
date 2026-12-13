// Synthesized sound: no audio files, just oscillators and filtered noise.
// Cast whoosh, bobber plip, the bite ding, reel clicks, splash, coin chime,
// plus a soft water-and-birds ambience that follows the time of day.
// Everything is created lazily on the first user gesture (browser policy)
// and M mutes the master gain.

let ctx = null;
let master = null;
let ambientNodes = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  startAmbience();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}
export const isMuted = () => muted;

function tone({ freq = 440, end = null, type = 'sine', dur = 0.2, gain = 0.15, delay = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.3, gain = 0.2, filterFreq = 1200, endFreq = null, type = 'bandpass', delay = 0, q = 0.8 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(filterFreq, t0);
  if (endFreq) filter.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// --- The sounds the player learns to read ---------------------------------
export const sfx = {
  castCharge(power) { tone({ freq: 180 + power * 240, type: 'triangle', dur: 0.08, gain: 0.05 }); },
  castWhoosh(power) { noiseBurst({ dur: 0.35 + power * 0.25, gain: 0.16, filterFreq: 600, endFreq: 2600 }); },
  plip() {
    tone({ freq: 620, end: 240, dur: 0.16, gain: 0.16 });
    noiseBurst({ dur: 0.12, gain: 0.08, filterFreq: 2400, type: 'highpass' });
  },
  nibble() { tone({ freq: 880, dur: 0.07, gain: 0.06 }); },
  bite() {
    tone({ freq: 1318, dur: 0.14, gain: 0.18 });
    tone({ freq: 1760, dur: 0.2, gain: 0.16, delay: 0.09 });
  },
  hookSet() { noiseBurst({ dur: 0.18, gain: 0.2, filterFreq: 900, endFreq: 300 }); tone({ freq: 220, end: 90, dur: 0.2, gain: 0.14 }); },
  reelClick() { noiseBurst({ dur: 0.03, gain: 0.07, filterFreq: 3400, type: 'highpass' }); },
  surge() { tone({ freq: 140, end: 70, type: 'sawtooth', dur: 0.4, gain: 0.07 }); noiseBurst({ dur: 0.4, gain: 0.1, filterFreq: 500, endFreq: 1400 }); },
  splash(big = false) {
    noiseBurst({ dur: big ? 0.7 : 0.4, gain: big ? 0.3 : 0.18, filterFreq: 1600, endFreq: 500, type: 'lowpass' });
    tone({ freq: 420, end: 160, dur: 0.25, gain: 0.08 });
  },
  lineSnap() { tone({ freq: 1900, end: 300, type: 'square', dur: 0.18, gain: 0.12 }); noiseBurst({ dur: 0.25, gain: 0.16, filterFreq: 3000, type: 'highpass' }); },
  escape() { tone({ freq: 520, end: 260, type: 'triangle', dur: 0.45, gain: 0.12 }); },
  coin() {
    tone({ freq: 1568, dur: 0.12, gain: 0.14 });
    tone({ freq: 2093, dur: 0.22, gain: 0.14, delay: 0.08 });
  },
  buy() { sfx.coin(); tone({ freq: 784, dur: 0.18, gain: 0.1, delay: 0.16 }); },
  denied() { tone({ freq: 196, type: 'square', dur: 0.16, gain: 0.08 }); },
  uiClick() { tone({ freq: 660, dur: 0.06, gain: 0.07 }); },
  dayEnd() {
    [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.5, gain: 0.12, delay: i * 0.16 }));
  },
  rare() {
    [880, 1108, 1318, 1760, 2217].forEach((f, i) => tone({ freq: f, dur: 0.55, gain: 0.12, delay: i * 0.11 }));
  },
};

// Gentle looping water: filtered noise breathing slowly, plus occasional
// distant bird chirps in daylight. Kept very quiet under the action.
function startAmbience() {
  if (!ctx || ambientNodes) return;
  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.96 + white * 0.04; // brown-ish
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start();
  lfo.start();
  ambientNodes = { src, g };
}

export function birdChirp(daylight) {
  if (!ctx || muted || daylight < 0.35) return;
  const base = 2400 + Math.random() * 900;
  tone({ freq: base, end: base * 1.35, dur: 0.09, gain: 0.035 });
  tone({ freq: base * 1.1, end: base * 0.85, dur: 0.11, gain: 0.03, delay: 0.13 });
}
