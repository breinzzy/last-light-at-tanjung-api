// Synthesised harbour audio: cast whoosh, bobber plip, the bite bell, reel clicks,
// surge line-sing, splash and the catch chime. No audio files, starts on first input.

export class HarbourAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startWaves();
  }

  startWaves() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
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
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(); lfo.start();
  }

  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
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
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, freqFrom, freqTo, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(freqTo, t0 + dur);
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  }

  cast() { this.noise(0.45, 0.22, 500, 2400); }
  plip() { this.tone(620, 0.16, 'sine', 0.22, 190); this.noise(0.12, 0.1, 1800, 700); }
  nibble() { this.tone(980, 0.07, 'triangle', 0.12); }
  bell() { this.tone(1560, 0.5, 'sine', 0.16); this.tone(2340, 0.35, 'sine', 0.07); }
  hook() { this.noise(0.18, 0.25, 900, 2600); this.tone(340, 0.14, 'triangle', 0.16, 520); }
  reelClick() { this.noise(0.03, 0.08, 3200, 3200); }
  surge() { this.tone(1180, 0.55, 'sawtooth', 0.045, 1740); }
  splash(big = false) { this.noise(big ? 0.7 : 0.4, big ? 0.4 : 0.24, 1400, 320); }
  snap() { this.noise(0.1, 0.35, 3800, 900); this.tone(220, 0.3, 'triangle', 0.14, 90); }
  catchChime(rare = false) {
    const notes = rare ? [659, 880, 1108, 1318, 1760] : [659, 880, 1108];
    notes.forEach((n, i) => this.tone(n, 0.42, 'triangle', 0.17, null, i * 0.09));
  }
  coin() { this.tone(1318, 0.12, 'square', 0.06); this.tone(1760, 0.2, 'square', 0.06, null, 0.07); }
  draftPick() { this.tone(523, 0.2, 'triangle', 0.15); this.tone(784, 0.32, 'triangle', 0.15, null, 0.1); }
}
