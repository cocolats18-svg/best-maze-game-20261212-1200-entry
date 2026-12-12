// Generated sound for Emberhedge — no audio files, just WebAudio oscillators.
// A soft pentatonic pluck for embers, a chime for the key, a little harp
// figure for the gate, and a hushed evening pad underneath it all.

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export function makeAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let moteStreak = 0;
  let lastMoteAt = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    // A gentle compressor so a burst of embers never clips or startles.
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -20;
    compressor.ratio.value = 6;
    master.connect(compressor).connect(ctx.destination);
    startPad();
    return true;
  }

  // Two detuned triangles through a slow-breathing lowpass: dusk, not music.
  function startPad() {
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(filter.frequency);
    for (const freq of [196.0, 294.0, 392.0]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (freq % 7) - 3;
      osc.connect(filter);
      osc.start();
    }
    filter.connect(gain).connect(master);
    lfo.start();
  }

  function tone(freq, { type = 'sine', dur = 0.35, vol = 0.18, delay = 0, slide = 0 } = {}) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    /** Call from the first user gesture; browsers refuse audio before one. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    step() {
      tone(140 + Math.random() * 40, { type: 'triangle', dur: 0.07, vol: 0.035 });
    },
    bump() {
      tone(96, { type: 'triangle', dur: 0.12, vol: 0.07, slide: -30 });
    },
    mote() {
      const now = performance.now();
      moteStreak = now - lastMoteAt < 2600 ? Math.min(moteStreak + 1, PENTATONIC.length - 1) : 0;
      lastMoteAt = now;
      const freq = PENTATONIC[moteStreak];
      tone(freq, { dur: 0.5, vol: 0.16 });
      tone(freq * 2, { dur: 0.3, vol: 0.05 });
    },
    key() {
      tone(880, { dur: 0.6, vol: 0.16 });
      tone(1318.51, { dur: 0.8, vol: 0.14, delay: 0.12 });
      tone(1760, { dur: 1.0, vol: 0.08, delay: 0.24 });
    },
    locked() {
      tone(220, { type: 'triangle', dur: 0.22, vol: 0.1 });
      tone(207.65, { type: 'triangle', dur: 0.3, vol: 0.1, delay: 0.14 });
    },
    gate() {
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
        tone(freq, { dur: 0.9, vol: 0.15, delay: i * 0.11 });
      });
      tone(261.63, { type: 'triangle', dur: 1.6, vol: 0.12 });
    },
    fanfare() {
      [392, 523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
        tone(freq, { dur: 1.1, vol: 0.16, delay: i * 0.16 });
      });
    },
    click() {
      tone(660, { dur: 0.08, vol: 0.06 });
    },
  };
}
