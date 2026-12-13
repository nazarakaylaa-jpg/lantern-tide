// audio.js — procedural WebAudio for Lantern Tide. No audio files:
// every cue is synthesized (splash noise, bite plip, reel clicks, catch
// chime, coin arpeggio) over a soft looping water bed made from filtered
// noise. The context starts on the first user gesture, per browser rules.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientStarted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.55;
  }

  startAmbient() {
    if (this.ambientStarted || !this.ctx) return;
    this.ambientStarted = true;
    const ctx = this.ctx;
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish rumble
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.06;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
    lfo.start();
  }

  tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, filterFreq, vol = 0.3, delay = 0, type = 'bandpass') {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  play(cue) {
    if (!this.ctx || this.muted) return;
    switch (cue) {
      case 'cast':
        this.noise(0.34, 1400, 0.12);
        this.tone(520, 0.3, 'sine', 0.05, 880);
        break;
      case 'splash':
        this.noise(0.28, 900, 0.34);
        this.noise(0.16, 2100, 0.16, 0.03);
        break;
      case 'nibble':
        this.tone(740, 0.09, 'sine', 0.16, 520);
        break;
      case 'bite':
        this.tone(1180, 0.12, 'triangle', 0.3, 1560);
        this.noise(0.18, 1100, 0.22);
        break;
      case 'hook':
        this.tone(340, 0.16, 'triangle', 0.28, 620);
        this.noise(0.3, 800, 0.3);
        break;
      case 'reelclick':
        this.noise(0.03, 3200, 0.1);
        break;
      case 'catch':
        [523, 659, 784].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.24, null, i * 0.09));
        this.noise(0.4, 1000, 0.2);
        break;
      case 'fanfare':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.26, null, i * 0.11));
        this.tone(262, 0.9, 'sine', 0.16, null, 0.1);
        break;
      case 'escape':
        this.tone(620, 0.34, 'sine', 0.2, 240);
        this.noise(0.24, 700, 0.18);
        break;
      case 'snap':
        this.noise(0.08, 2600, 0.4);
        this.tone(190, 0.3, 'sawtooth', 0.14, 90);
        break;
      case 'coins':
        [988, 1319, 1568].forEach((f, i) => this.tone(f, 0.22, 'square', 0.07, null, i * 0.06));
        break;
      case 'buy':
        this.tone(784, 0.18, 'triangle', 0.22);
        this.tone(1047, 0.26, 'triangle', 0.22, null, 0.08);
        break;
      case 'denied':
        this.tone(220, 0.2, 'square', 0.1, 185);
        break;
      case 'page':
        this.noise(0.14, 1800, 0.1);
        break;
      case 'retrieve':
        this.noise(0.2, 1200, 0.1);
        break;
      case 'day':
        [392, 523, 659].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.2, null, i * 0.13));
        break;
      case 'dusk':
        [440, 349, 294].forEach((f, i) => this.tone(f, 0.55, 'sine', 0.2, null, i * 0.16));
        break;
      default:
        break;
    }
  }
}
