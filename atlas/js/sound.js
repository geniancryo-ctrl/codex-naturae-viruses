// Zero-asset procedural Web Audio museum soundscape & tactile interaction feedback
// Muted by default; activates cleanly on explicit user gesture with graceful fallback.

const DRONE_PROFILES = {
  viruses: { freqs: [220, 330], type: 'sine', filterHz: 680, gain: 0.022, lfoHz: 0.14 },
  bacteria: { freqs: [130.81, 196.0], type: 'triangle', filterHz: 420, gain: 0.026, lfoHz: 0.11 },
  minerals: { freqs: [293.66, 440.0], type: 'sine', filterHz: 960, gain: 0.020, lfoHz: 0.09 },
  exoplanets: { freqs: [82.41, 123.47], type: 'sawtooth', filterHz: 210, gain: 0.024, lfoHz: 0.07 },
  'early-life': { freqs: [146.83, 220.0], type: 'triangle', filterHz: 360, gain: 0.022, lfoHz: 0.08 },
  trilobites: { freqs: [110.0, 164.81], type: 'triangle', filterHz: 310, gain: 0.024, lfoHz: 0.07 },
  cephalopods: { freqs: [164.81, 246.94], type: 'sine', filterHz: 520, gain: 0.020, lfoHz: 0.08 },
  jellyfish: { freqs: [196.0, 293.66], type: 'sine', filterHz: 620, gain: 0.020, lfoHz: 0.07 },
};

export function createMuseumSound(bookId = 'viruses') {
  const profile = DRONE_PROFILES[bookId] || DRONE_PROFILES.viruses;
  let ctx = null;
  let master = null;
  let droneGain = null;
  let droneNodes = [];
  let enabled = false;
  let disposed = false;

  function ensureContext() {
    if (disposed) return null;
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume?.().catch(() => {});
      }
      return ctx;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      return ctx;
    } catch {
      return null;
    }
  }

  function startDrone() {
    const ac = ensureContext();
    if (!ac || droneNodes.length) return;
    try {
      droneGain = ac.createGain();
      droneGain.gain.setValueAtTime(0.0001, ac.currentTime);

      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = profile.filterHz;
      filter.Q.value = 0.8;

      const lfo = ac.createOscillator();
      const lfoGain = ac.createGain();
      lfo.frequency.value = profile.lfoHz;
      lfoGain.gain.value = profile.filterHz * 0.22;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const oscs = profile.freqs.map((freq, idx) => {
        const osc = ac.createOscillator();
        const og = ac.createGain();
        osc.type = profile.type;
        osc.frequency.value = freq;
        osc.detune.value = idx === 0 ? -3 : 3;
        og.gain.value = idx === 0 ? 0.6 : 0.4;
        osc.connect(og);
        og.connect(filter);
        osc.start();
        return osc;
      });

      filter.connect(droneGain);
      droneGain.connect(master);
      lfo.start();
      droneGain.gain.exponentialRampToValueAtTime(profile.gain, ac.currentTime + 0.9);
      droneNodes = [...oscs, lfo, lfoGain, filter];
    } catch {
      droneNodes = [];
    }
  }

  function stopDrone() {
    if (!ctx || !droneGain) return;
    try {
      const now = ctx.currentTime;
      droneGain.gain.cancelScheduledValues(now);
      droneGain.gain.setValueAtTime(Math.max(0.0001, droneGain.gain.value), now);
      droneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      const oldNodes = droneNodes;
      droneNodes = [];
      setTimeout(() => {
        oldNodes.forEach((n) => {
          try { n.stop?.(); } catch {}
          try { n.disconnect?.(); } catch {}
        });
      }, 420);
    } catch {}
  }

  function tone(freqStart, freqEnd, dur, type = 'sine', vol = 0.04, delay = 0) {
    const ac = ensureContext();
    if (!ac || !master) return;
    try {
      const t0 = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t0);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.min(0.045, vol), t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {}
  }

  function playAction(kind = 'select') {
    if (!enabled || disposed) return;
    if (kind === 'divide') {
      tone(320, 480, 0.11, 'sine', 0.036, 0);
      tone(440, 620, 0.13, 'sine', 0.032, 0.065);
    } else if (kind === 'swim') {
      const ac = ensureContext();
      if (!ac || !master) return;
      try {
        const len = Math.floor(ac.sampleRate * 0.24);
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ac.createBufferSource();
        src.buffer = buf;
        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(340, ac.currentTime);
        bp.frequency.exponentialRampToValueAtTime(980, ac.currentTime + 0.18);
        bp.Q.value = 1.8;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.042, ac.currentTime + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.24);
        src.connect(bp);
        bp.connect(g);
        g.connect(master);
        src.start();
      } catch {}
    } else if (kind === 'grow') {
      tone(587.33, 587.33, 0.22, 'triangle', 0.028, 0);
      tone(880.0, 880.0, 0.26, 'sine', 0.026, 0.055);
      tone(1174.66, 1174.66, 0.30, 'sine', 0.020, 0.11);
    } else if (kind === 'swap') {
      tone(190, 110, 0.08, 'triangle', 0.038, 0);
    } else if (kind === 'enroll') {
      tone(260, 190, 0.045, 'triangle', 0.028, 0);
      tone(230, 170, 0.045, 'triangle', 0.024, 0.055);
      tone(205, 150, 0.05, 'triangle', 0.022, 0.11);
    } else if (kind === 'jet') {
      const ac = ensureContext();
      if (!ac || !master) return;
      try {
        const len = Math.floor(ac.sampleRate * 0.30);
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.3);
        const src = ac.createBufferSource();
        src.buffer = buf;
        const lp = ac.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.setValueAtTime(520, ac.currentTime);
        lp.frequency.exponentialRampToValueAtTime(210, ac.currentTime + 0.28);
        lp.Q.value = 1.4;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.044, ac.currentTime + 0.035);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.29);
        src.connect(lp);
        lp.connect(g);
        g.connect(master);
        src.start();
      } catch {}
    } else if (kind === 'jelly_pulse') {
      tone(392.0, 523.25, 0.24, 'sine', 0.026, 0);
      tone(587.33, 659.25, 0.30, 'sine', 0.022, 0.045);
      tone(783.99, 987.77, 0.36, 'triangle', 0.014, 0.09);
    } else {
      tone(520, 420, 0.06, 'sine', 0.022, 0);
    }
  }

  return {
    isEnabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      if (enabled) {
        startDrone();
        playAction('select');
      } else {
        stopDrone();
      }
      return enabled;
    },
    playAction,
    dispose() {
      disposed = true;
      enabled = false;
      stopDrone();
      if (ctx) {
        setTimeout(() => {
          try { ctx.close?.(); } catch {}
          ctx = null;
        }, 450);
      }
    },
  };
}
