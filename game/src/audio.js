// Starfall Sigils — synthesized sound. No audio files: every effect is
// a few WebAudio oscillators shaped by an envelope, so the game stays
// a handful of static files that play offline.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
  if (muted || !ensureCtx()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.08, delay = 0, freq = 900 } = {}) {
  if (muted || !ensureCtx()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  draw()    { noise(0.12, { gain: 0.05, freq: 1800 }); },
  play()    { tone(392, 0.16, { type: 'triangle' }); tone(587, 0.2, { type: 'triangle', delay: 0.06 }); noise(0.08, { gain: 0.04, freq: 1200 }); },
  summon()  { tone(262, 0.25, { type: 'triangle', slide: 260 }); tone(784, 0.3, { delay: 0.08, gain: 0.08 }); },
  attack()  { noise(0.16, { gain: 0.12, freq: 500 }); tone(140, 0.18, { type: 'sawtooth', gain: 0.06, slide: -70 }); },
  hurt()    { tone(196, 0.22, { type: 'square', gain: 0.05, slide: -80 }); },
  spell()   { tone(880, 0.3, { slide: 660, gain: 0.07 }); tone(1318, 0.35, { delay: 0.09, gain: 0.06 }); },
  heal()    { tone(523, 0.3, { type: 'triangle' }); tone(659, 0.3, { type: 'triangle', delay: 0.1 }); tone(784, 0.4, { type: 'triangle', delay: 0.2 }); },
  shatter() { noise(0.3, { gain: 0.1, freq: 2600 }); tone(1568, 0.25, { gain: 0.05, slide: -900 }); },
  endTurn() { tone(440, 0.14, { type: 'triangle' }); tone(330, 0.18, { type: 'triangle', delay: 0.09 }); },
  select()  { tone(988, 0.07, { gain: 0.05 }); },
  deny()    { tone(165, 0.16, { type: 'square', gain: 0.045 }); },
  win()     { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, { type: 'triangle', delay: i * 0.13, gain: 0.11 })); },
  loss()    { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, { type: 'triangle', delay: i * 0.16, gain: 0.1 })); },
};
