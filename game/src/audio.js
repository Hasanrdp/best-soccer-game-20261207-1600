// Synthesised match sounds (Web Audio, no audio files): boot thump, kick,
// referee whistle and a crowd swell. Everything is guarded: with no user
// gesture yet there is no AudioContext and every call is a silent no-op.
export class SoundKit {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
  }

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.context = new Ctor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
    } catch {
      this.context = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type, vol, when = 0) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq, when = 0) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const len = Math.max(1, Math.floor(this.context.sampleRate * dur));
    const buffer = this.context.createBuffer(1, len, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.context.createBufferSource();
    src.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  kick(power = 0.5) {
    this.tone(150 - power * 60, 0.09, 'sine', 0.5);
    this.noise(0.05, 0.25 * power, 900);
  }

  click() {
    this.tone(660, 0.06, 'triangle', 0.25);
  }

  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      this.tone(2350, 0.28, 'square', 0.12, i * 0.38);
      this.tone(2480, 0.28, 'square', 0.08, i * 0.38);
    }
  }

  cheer() {
    this.noise(1.6, 0.5, 700);
    this.noise(1.2, 0.35, 1400, 0.1);
    this.tone(392, 0.5, 'triangle', 0.12, 0.05);
    this.tone(523, 0.5, 'triangle', 0.1, 0.15);
  }
}
