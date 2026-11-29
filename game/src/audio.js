// Synthesized sound only — every effect is built from WebAudio oscillators
// and filtered noise, so the game ships no audio files at all.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastThud = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.25, cutoff = 900) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
  }

  // Dull knock, rate-limited so a collapsing tower does not machine-gun it.
  thud(strength) {
    const now = performance.now();
    if (now - this.lastThud < 90) return;
    this.lastThud = now;
    this.tone(90 + Math.min(60, strength * 4), 0.12, 'triangle', 0.1, 45);
  }

  pop() { this.tone(520, 0.07, 'sine', 0.08, 760); }
  click() { this.tone(880, 0.04, 'square', 0.05); }
  fuse() { this.noise(0.25, 0.1, 3200); this.tone(1400, 0.2, 'sawtooth', 0.04, 900); }
  boom() {
    this.noise(0.7, 0.5, 500);
    this.tone(70, 0.55, 'sine', 0.35, 28);
  }
  chime() {
    this.tone(660, 0.18, 'sine', 0.12);
    setTimeout(() => this.tone(880, 0.22, 'sine', 0.12), 110);
    setTimeout(() => this.tone(1320, 0.3, 'sine', 0.1), 220);
  }
  rumble() { this.noise(0.5, 0.2, 300); }
}
