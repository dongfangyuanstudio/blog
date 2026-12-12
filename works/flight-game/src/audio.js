// Cloudhopper Mail Run — WebAudio sounds, all synthesised live.
// Engine hum, wind, ring chimes, landing thud and crash noise. Nothing is
// loaded from a file, so the game stays silent until the player starts it.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let windSource = null;
  let enabled = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Engine: two detuned saws through a low-pass, pitched by throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const second = ctx.createOscillator();
    second.type = 'sawtooth';
    second.frequency.value = 93;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter);
    second.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    second.start();
    // Wind: a looped noise buffer through a band-pass.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    windSource.start();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', volume = 0.2, when = 0) {
    if (!ctx || !enabled) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    // Called from the player's first gesture; browsers need one.
    unlock() {
      const c = ensure();
      if (!c) return;
      if (c.state === 'suspended') c.resume();
      enabled = true;
      if (engineGain) engineGain.gain.setTargetAtTime(0.05, c.currentTime, 0.4);
    },
    // Per-frame: engine pitch follows throttle, wind follows speed.
    update(throttle, speed) {
      if (!ctx || !enabled) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(52 + throttle * 68, t, 0.1);
      engineGain.gain.setTargetAtTime(0.035 + throttle * 0.05, t, 0.2);
      windGain.gain.setTargetAtTime(Math.min(0.12, speed * 0.0016), t, 0.3);
    },
    ring() {
      tone(880, 0.35, 'sine', 0.22);
      tone(1318, 0.5, 'sine', 0.18, 0.09);
    },
    supply() {
      tone(659, 0.3, 'triangle', 0.2);
      tone(988, 0.45, 'triangle', 0.18, 0.1);
    },
    scrape() {
      tone(140, 0.25, 'square', 0.16);
      tone(90, 0.4, 'sawtooth', 0.14, 0.05);
    },
    land() {
      tone(180, 0.18, 'sine', 0.3);
      tone(523, 0.4, 'sine', 0.18, 0.12);
      tone(784, 0.55, 'sine', 0.16, 0.24);
    },
    crash() {
      if (!ctx || !enabled) return;
      const t0 = ctx.currentTime;
      const len = ctx.sampleRate * 0.7;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = 0.5;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(t0);
      tone(70, 0.8, 'sawtooth', 0.25);
      this.duck();
    },
    duck() {
      if (ctx && engineGain) engineGain.gain.setTargetAtTime(0.015, ctx.currentTime, 0.2);
    },
  };
}
