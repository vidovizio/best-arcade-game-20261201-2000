// STARSHARD ARCADE — WebAudio sound engine. All sounds synthesized in code, no assets.
// Creates AudioContext on first user interaction (click/key). Lightweight, no allocations after init.

let ctx = null;
let masterGain = null;
let enabled = false;

const SAMPLE_RATE = 44100;

function ensureContext() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SAMPLE_RATE });
  masterGain = ctx.createGain();
  masterGain.gain.value = 0.35;
  masterGain.connect(ctx.destination);
  enabled = true;

  // Resume on interaction if suspended
  const resume = () => {
    if (ctx.state === 'suspended') ctx.resume();
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown', resume);
  };
  window.addEventListener('pointerdown', resume, { once: true });
  window.addEventListener('keydown', resume, { once: true });
}

function tone(freq, dur, type = 'square', gain = 0.15, slide = 0) {
  if (!enabled) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  if (slide) {
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * slide, now + dur);
  }
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(g);
  g.connect(masterGain);
  osc.start(now);
  osc.stop(now + dur);
}

function noise(dur, gain = 0.1, filterFreq = 2000, filterType = 'lowpass') {
  if (!enabled) return;
  const now = ctx.currentTime;
  const bufferSize = Math.ceil(SAMPLE_RATE * dur);
  const buffer = ctx.createBuffer(1, bufferSize, SAMPLE_RATE);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  source.connect(filter);
  filter.connect(g);
  g.connect(masterGain);
  source.start(now);
  source.stop(now + dur);
}

export const Audio = {
  init() { ensureContext(); },

  shoot() {
    // Sharp blip
    tone(880, 0.06, 'square', 0.12, 0.5);
    tone(1320, 0.04, 'square', 0.06, 0.5);
  },

  shardHit(closeRange) {
    if (closeRange) {
      // Higher, brighter for close range bonus
      tone(1100, 0.08, 'triangle', 0.15, 0.4);
      tone(1650, 0.06, 'triangle', 0.1, 0.3);
    } else {
      tone(660, 0.07, 'sawtooth', 0.1, 0.5);
      tone(440, 0.05, 'sawtooth', 0.07, 0.5);
    }
  },

  starShard() {
    // Triumphant ascending arpeggio
    const base = 523.25; // C5
    [0, 2, 4, 7, 12].forEach((semi, i) => {
      const t = ctx.currentTime + i * 0.06;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = base * Math.pow(2, semi / 12);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  },

  playerHit() {
    // Low, harsh buzz
    tone(110, 0.15, 'sawtooth', 0.2, 0.3);
    noise(0.12, 0.08, 200, 'lowpass');
  },

  gameOver() {
    // Descending minor chord
    const notes = [261.63, 233.08, 207.65, 174.61]; // C4, Bb3, Ab3, F3
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.12;
      tone(freq, 0.25, 'triangle', 0.15, 0.7);
    });
    noise(0.5, 0.06, 150, 'lowpass');
  },

  waveComplete() {
    // Quick ascending major triad
    [523.25, 659.25, 783.99].forEach((freq, i) => { // C5, E5, G5
      tone(freq, 0.08, 'sine', 0.1, 1);
    });
  },

  startGame() {
    // Power-up sound
    [220, 330, 440, 660, 880].forEach((freq, i) => {
      tone(freq, 0.06, 'square', 0.08, 2);
    });
  },

  pause() {
    tone(440, 0.08, 'sine', 0.08);
    tone(330, 0.08, 'sine', 0.08);
  },

  resume() {
    tone(330, 0.08, 'sine', 0.08);
    tone(440, 0.08, 'sine', 0.08);
  },

  setVolume(v) {
    if (masterGain) masterGain.gain.value = Math.max(0, Math.min(1, v));
  },
};