// audio.js — every sound in Starfall Court is synthesized with WebAudio.
// No audio files, no network: oscillators and filtered noise only, so the
// game stays a handful of static files that play anywhere offline.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

// One pitched blip with a soft attack and exponential decay.
function tone(freq, { type = 'sine', dur = 0.18, gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Short burst of filtered noise — card snaps, impacts, shattering aegis.
function noise({ dur = 0.12, gain = 0.12, freq = 1800, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.9;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

// A little arpeggio helper for fanfares.
function arp(notes, step = 0.11, type = 'triangle', gain = 0.16) {
  notes.forEach((freq, i) => tone(freq, { type, dur: 0.34, gain, delay: i * step }));
}

export const sfx = {
  draw()    { noise({ dur: 0.09, freq: 2600, gain: 0.06 }); tone(660, { dur: 0.08, gain: 0.05 }); },
  play()    { noise({ dur: 0.1, freq: 1400, gain: 0.14 }); tone(392, { type: 'triangle', dur: 0.16, gain: 0.14 }); tone(587, { type: 'triangle', dur: 0.2, gain: 0.1, delay: 0.05 }); },
  spell()   { tone(880, { slide: 660, dur: 0.28, gain: 0.12 }); tone(1320, { slide: 440, dur: 0.3, gain: 0.07, delay: 0.06 }); },
  attack()  { noise({ dur: 0.14, freq: 700, gain: 0.2 }); tone(180, { type: 'square', slide: -90, dur: 0.16, gain: 0.1 }); },
  hurt()    { tone(220, { type: 'sawtooth', slide: -110, dur: 0.2, gain: 0.1 }); },
  death()   { tone(330, { type: 'triangle', slide: -240, dur: 0.42, gain: 0.14 }); noise({ dur: 0.25, freq: 500, gain: 0.08 }); },
  aegis()   { tone(1568, { dur: 0.3, gain: 0.1 }); tone(2093, { dur: 0.36, gain: 0.07, delay: 0.04 }); noise({ dur: 0.18, freq: 4200, gain: 0.05 }); },
  heal()    { arp([523, 659, 784], 0.09, 'sine', 0.1); },
  turn()    { tone(494, { type: 'triangle', dur: 0.14, gain: 0.1 }); tone(740, { type: 'triangle', dur: 0.18, gain: 0.1, delay: 0.09 }); },
  foeTurn() { tone(370, { type: 'triangle', dur: 0.16, gain: 0.09 }); tone(311, { type: 'triangle', dur: 0.2, gain: 0.09, delay: 0.1 }); },
  error()   { tone(196, { type: 'square', dur: 0.12, gain: 0.07 }); tone(185, { type: 'square', dur: 0.16, gain: 0.07, delay: 0.1 }); },
  select()  { tone(1047, { dur: 0.07, gain: 0.06 }); },
  victory() { arp([523, 659, 784, 1047, 1319], 0.13, 'triangle', 0.17); tone(262, { dur: 0.9, gain: 0.08, delay: 0.1 }); },
  defeat()  { arp([392, 370, 349, 262], 0.2, 'triangle', 0.15); tone(131, { dur: 1.0, gain: 0.09, delay: 0.2 }); },
};
