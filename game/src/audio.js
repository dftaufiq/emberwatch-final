// EMBERWATCH — audio.js
// One job: every sound the game makes, synthesised with WebAudio — no audio
// files, no network. Started only after a user gesture (browser policy).
let ctx = null;
let windGain = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  // Looping wind: filtered noise, gain follows the phase (set by setWind).
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = 420;
  windGain = ctx.createGain();
  windGain.gain.value = 0.0;
  src.connect(filt).connect(windGain).connect(ctx.destination);
  src.start();
  return ctx;
}

export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume();
}

export function setWind(level) {
  if (!ctx || !windGain) return;
  windGain.gain.linearRampToValueAtTime(muted ? 0 : level, ctx.currentTime + 0.8);
}

export function setMuted(m) {
  muted = m;
  if (windGain && ctx) windGain.gain.value = m ? 0 : windGain.gain.value;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ensureCtx() || muted) return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function sfxPickup() {
  tone(660, 0.12, 'sine', 0.16, 990);
}
export function sfxBuild() {
  tone(180, 0.14, 'square', 0.12, 120);
  setTimeout(() => tone(240, 0.12, 'square', 0.1, 160), 90);
}
export function sfxEat() {
  tone(520, 0.09, 'triangle', 0.14, 700);
}
export function sfxLamp() {
  tone(220, 0.5, 'sine', 0.14, 440);
  tone(330, 0.5, 'sine', 0.08, 660);
}
export function sfxHit() {
  tone(140, 0.18, 'sawtooth', 0.16, 70);
}
export function sfxGloom() {
  tone(98, 0.7, 'sawtooth', 0.07, 55);
}
export function sfxWin() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.14), i * 130));
}
export function sfxLose() {
  [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 150));
}
