// WebAudio synthesizer for Lantern Clash: percussive combat SFX and dusk rooftop pentatonic loop.

export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let stepIndex = 0;

  // D minor / Hirajoshi-inspired dusk pentatonic scale (Hz)
  const SCALE = [293.66, 329.63, 349.23, 440.0, 493.88, 587.33, 659.25];
  const BASS = [146.83, 146.83, 130.81, 110.0, 146.83, 164.81, 130.81, 110.0];
  const MELODY = [0, -1, 3, 2, 4, -1, 5, 3, 2, -1, 0, 2, 3, -1, 1, -1];

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    try {
      ctx = new AudioCtor();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.72;
      masterGain.connect(ctx.destination);

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.14;
      musicGain.connect(masterGain);
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (!ensureContext()) return;
    startMusic();
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.02);
    }
    return muted;
  }

  function toggleMute() {
    ensureContext();
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  function playTone({
    freq = 220,
    endFreq = freq,
    type = 'triangle',
    duration = 0.12,
    gain = 0.25,
    attack = 0.005,
    target = masterGain,
  }) {
    if (!ctx || !target || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(target);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise({ duration = 0.09, gain = 0.22, filterFreq = 1200, filterType = 'bandpass', q = 1.5 }) {
    if (!ctx || !masterGain || muted) return;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(masterGain);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  function playWhoosh(heavy = false) {
    if (!ensureContext()) return;
    playNoise({
      duration: heavy ? 0.16 : 0.08,
      gain: heavy ? 0.24 : 0.14,
      filterFreq: heavy ? 620 : 1450,
      filterType: 'bandpass',
      q: 1.2,
    });
    playTone({
      freq: heavy ? 220 : 420,
      endFreq: heavy ? 85 : 190,
      type: 'sine',
      duration: heavy ? 0.15 : 0.07,
      gain: heavy ? 0.18 : 0.09,
    });
  }

  function playHit(kind = 'jab') {
    if (!ensureContext()) return;
    if (kind === 'heavy') {
      playNoise({ duration: 0.15, gain: 0.36, filterFreq: 980, filterType: 'lowpass', q: 0.9 });
      playTone({ freq: 185, endFreq: 42, type: 'sawtooth', duration: 0.18, gain: 0.34 });
      playTone({ freq: 520, endFreq: 140, type: 'square', duration: 0.08, gain: 0.16 });
    } else if (kind === 'sweep') {
      playNoise({ duration: 0.13, gain: 0.3, filterFreq: 750, filterType: 'bandpass', q: 1.0 });
      playTone({ freq: 160, endFreq: 52, type: 'triangle', duration: 0.16, gain: 0.32 });
    } else if (kind === 'special') {
      playNoise({ duration: 0.17, gain: 0.34, filterFreq: 1400, filterType: 'bandpass', q: 0.8 });
      playTone({ freq: 310, endFreq: 68, type: 'sawtooth', duration: 0.2, gain: 0.28 });
    } else {
      playNoise({ duration: 0.07, gain: 0.24, filterFreq: 1700, filterType: 'bandpass', q: 1.4 });
      playTone({ freq: 260, endFreq: 95, type: 'triangle', duration: 0.08, gain: 0.22 });
    }
  }

  function playBlock() {
    if (!ensureContext()) return;
    playTone({ freq: 640, endFreq: 420, type: 'square', duration: 0.06, gain: 0.16 });
    playTone({ freq: 980, endFreq: 720, type: 'triangle', duration: 0.08, gain: 0.14 });
    playNoise({ duration: 0.05, gain: 0.16, filterFreq: 2600, filterType: 'highpass', q: 1.0 });
  }

  function playSpecialLaunch(fighterId) {
    if (!ensureContext()) return;
    if (fighterId === 'ember') {
      playNoise({ duration: 0.2, gain: 0.26, filterFreq: 920, filterType: 'bandpass', q: 1.1 });
      playTone({ freq: 240, endFreq: 640, type: 'sawtooth', duration: 0.18, gain: 0.2 });
    } else {
      playNoise({ duration: 0.2, gain: 0.24, filterFreq: 2200, filterType: 'bandpass', q: 2.0 });
      playTone({ freq: 520, endFreq: 280, type: 'sine', duration: 0.19, gain: 0.22 });
    }
  }

  function playClash() {
    if (!ensureContext()) return;
    playNoise({ duration: 0.18, gain: 0.34, filterFreq: 1900, filterType: 'bandpass', q: 0.9 });
    playTone({ freq: 720, endFreq: 190, type: 'sawtooth', duration: 0.17, gain: 0.24 });
  }

  function playJump() {
    if (!ensureContext()) return;
    playTone({ freq: 190, endFreq: 380, type: 'sine', duration: 0.11, gain: 0.11 });
  }

  function playGong() {
    if (!ensureContext()) return;
    playTone({ freq: 146.83, endFreq: 138, type: 'sine', duration: 0.72, gain: 0.32, attack: 0.01 });
    playTone({ freq: 293.66, endFreq: 282, type: 'triangle', duration: 0.56, gain: 0.18, attack: 0.01 });
    playTone({ freq: 440, endFreq: 428, type: 'sine', duration: 0.42, gain: 0.11, attack: 0.01 });
  }

  function playKO() {
    if (!ensureContext()) return;
    playNoise({ duration: 0.3, gain: 0.38, filterFreq: 620, filterType: 'lowpass', q: 0.7 });
    playTone({ freq: 140, endFreq: 34, type: 'sawtooth', duration: 0.55, gain: 0.36 });
    playTone({ freq: 220, endFreq: 55, type: 'triangle', duration: 0.5, gain: 0.25 });
  }

  function playVictory() {
    if (!ensureContext()) return;
    const notes = [293.66, 349.23, 440.0, 587.33];
    notes.forEach((freq, idx) => {
      window.setTimeout(() => {
        playTone({ freq, endFreq: freq * 1.01, type: 'triangle', duration: 0.28, gain: 0.22 });
      }, idx * 95);
    });
  }

  function startMusic() {
    if (musicTimer !== null || !ctx) return;
    musicTimer = window.setInterval(() => {
      if (!ctx || muted || ctx.state !== 'running') return;
      const melIdx = MELODY[stepIndex % MELODY.length];
      if (melIdx >= 0) {
        playTone({
          freq: SCALE[melIdx],
          type: 'triangle',
          duration: 0.22,
          gain: 0.36,
          attack: 0.01,
          target: musicGain,
        });
      }
      if (stepIndex % 2 === 0) {
        const bassFreq = BASS[(stepIndex / 2) % BASS.length];
        playTone({
          freq: bassFreq,
          type: 'sine',
          duration: 0.34,
          gain: 0.42,
          attack: 0.015,
          target: musicGain,
        });
      }
      stepIndex += 1;
    }, 260);
  }

  return {
    unlock,
    setMuted,
    toggleMute,
    isMuted,
    playWhoosh,
    playHit,
    playBlock,
    playSpecialLaunch,
    playClash,
    playJump,
    playGong,
    playKO,
    playVictory,
  };
}
