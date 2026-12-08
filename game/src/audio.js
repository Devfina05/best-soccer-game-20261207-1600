// audio.js — all sound is synthesised with WebAudio, so the game ships no audio files
// and makes no network request. Every method is safe to call before any gesture.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerNodes = null;
  }

  // Must be called from a user gesture at least once; afterwards sounds just work.
  ensure() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      /* sound is decoration; never break the game */
    }
  }

  noise(dur, gain, filterFreq, when = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(g).connect(this.ctx.destination);
      src.start(t0);
    } catch {
      /* sound is decoration; never break the game */
    }
  }

  // A boot hitting the ball: low thump, harder when the kick is harder.
  kick(power = 1) {
    this.noise(0.09, 0.25 + 0.25 * power, 320);
    this.tone(140, 0.08, 'sine', 0.3 * power, 0, 60);
  }

  // A short pass: soft tick.
  pass() {
    this.noise(0.05, 0.15, 900);
  }

  // Ball bouncing off a board: dull knock.
  bounce() {
    this.noise(0.06, 0.12, 240);
  }

  // Referee whistle: one blast, or three blasts for full time.
  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      this.tone(2350, 0.32, 'square', 0.07, i * 0.42);
      this.tone(2480, 0.32, 'square', 0.05, i * 0.42);
    }
  }

  // The crowd erupts: a swell of noise plus a rising cheer tone.
  cheer() {
    this.noise(1.6, 0.5, 1000);
    this.noise(1.2, 0.3, 2400, 0.15);
    this.tone(520, 0.9, 'sine', 0.05, 0, 880);
  }

  // A groan when a big chance is saved or goes wide.
  groan() {
    this.noise(0.9, 0.25, 500);
    this.tone(220, 0.7, 'sine', 0.04, 0, 140);
  }

  click() {
    this.tone(660, 0.06, 'sine', 0.12);
  }
}
