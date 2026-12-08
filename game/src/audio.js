// Procedural sound, no audio files. One job: whistle, kick thump, crowd
// cheer and UI click, all synthesised with WebAudio at call time.
// Audio starts only after a user gesture; every call is safe before that
// and in headless screenshot runs where no AudioContext exists.
let ctx = null;
let crowdGain = null;

export function unlockAudio() {
  try {
    if (!ctx && typeof window !== 'undefined' && window.AudioContext) {
      ctx = new window.AudioContext();
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0;
      crowdGain.connect(ctx.destination);
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  } catch (err) {
    ctx = null;
  }
}

function tone(freq, dur, type, vol, when) {
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch (err) {
    // Sound is garnish; a failed beep never breaks the match.
  }
}

function noiseBurst(dur, vol) {
  if (!ctx) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  } catch (err) {
    // Sound is garnish; a failed burst never breaks the match.
  }
}

export function playKick() {
  tone(140, 0.09, 'triangle', 0.25);
  noiseBurst(0.06, 0.12);
}

export function playWhistle(blasts) {
  const n = blasts || 1;
  for (let i = 0; i < n; i++) tone(2350, 0.28, 'square', 0.06, i * 0.35);
}

export function playClick() {
  tone(660, 0.05, 'sine', 0.08);
}

export function playCheer() {
  noiseBurst(1.4, 0.3);
  tone(520, 0.5, 'sine', 0.05);
  tone(780, 0.6, 'sine', 0.04, 0.1);
}

// A low crowd bed that swells with excitement; call every frame, it is cheap.
export function setCrowdBed(level) {
  if (!ctx || !crowdGain) return;
  try {
    crowdGain.gain.setTargetAtTime(0.02 + level * 0.06, ctx.currentTime, 0.4);
  } catch (err) {
    // Sound is garnish; a failed bed never breaks the match.
  }
}
