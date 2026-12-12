// Audio: every sound is synthesized with WebAudio oscillators — no
// audio files, no network. The context is created on the first user
// gesture (browsers block audio before that) and stays silent until then.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.ctx.destination);
  }

  // A short blip: frequency slides from `from` to `to` over `seconds`.
  blip(from, to, seconds, type, volume) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + seconds);
    gain.gain.setValueAtTime(volume || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  jump() {
    this.blip(280, 620, 0.16, 'sine', 0.5);
  }

  slide() {
    this.blip(500, 180, 0.18, 'triangle', 0.35);
  }

  corn() {
    this.blip(880, 1320, 0.12, 'sine', 0.45);
    setTimeout(() => this.blip(1320, 1760, 0.1, 'sine', 0.3), 60);
  }

  hit() {
    this.blip(220, 60, 0.3, 'sawtooth', 0.6);
  }

  stumble() {
    this.blip(180, 90, 0.2, 'square', 0.35);
  }

  caught() {
    // A sad little descending phrase: the dinner bell tolls.
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, n * 0.94, 0.35, 'triangle', 0.5), i * 180));
  }

  escaped() {
    // A cheerful rising fanfare: freedom tastes like corn.
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, n, 0.22, 'triangle', 0.5), i * 120));
  }

  click() {
    this.blip(700, 900, 0.06, 'sine', 0.3);
  }

  // A gentle banjo-ish pluck loop for the run: pentatonic, about 132 bpm.
  // Kept quiet under the effects; starts only after the first gesture.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const scale = [262, 294, 330, 392, 440, 523, 587, 659];
    this.musicTimer = setInterval(() => {
      if (!this.enabled) return;
      const note = scale[this.musicStep % scale.length];
      this.blip(note, note, 0.28, 'triangle', 0.12);
      if (this.musicStep % 4 === 2) this.blip(note / 2, note / 2, 0.3, 'sine', 0.1);
      this.musicStep += 1;
    }, 227);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
