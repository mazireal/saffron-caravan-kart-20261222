// Synthesised sound: engine pitch follows speed, santur-ish plucked music,
// and one distinct cue per event. No audio files, no network.
export class SoundBank {
  constructor() { this.ctx = null; this.muted = false; this.engine = null; this.musicTimer = 0; this.note = 0; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 60; g.gain.value = 0;
      const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
      osc.connect(filter); filter.connect(g); g.connect(this.master); osc.start();
      this.engine = { osc, g };
    } catch { this.ctx = null; }
  }
  tone(freq, dur = 0.16, type = 'triangle', vol = 0.22, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur = 0.25, vol = 0.25) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(g); g.connect(this.master); src.start(t);
  }
  play(name) {
    if (!this.ctx || this.muted) return;
    if (name === 'pickup') { this.tone(880, 0.1, 'sine', 0.2); setTimeout(() => this.tone(1320, 0.14, 'sine', 0.2), 70); }
    else if (name === 'boost') this.tone(320, 0.42, 'sawtooth', 0.16, 720);
    else if (name === 'driftBoost') this.tone(520, 0.34, 'square', 0.12, 660);
    else if (name === 'hit') { this.noise(0.3, 0.3); this.tone(180, 0.35, 'square', 0.18, -110); }
    else if (name === 'shieldBreak') { this.tone(1150, 0.2, 'sine', 0.22, -700); this.noise(0.12, 0.12); }
    else if (name === 'explode') { this.noise(0.55, 0.4); this.tone(90, 0.5, 'sine', 0.35, -45); }
    else if (name === 'shell') this.tone(980, 0.18, 'square', 0.1, -420);
    else if (name === 'count') this.tone(440, 0.16, 'square', 0.18);
    else if (name === 'go') this.tone(880, 0.5, 'square', 0.22);
    else if (name === 'lap') { this.tone(660, 0.14, 'triangle', 0.22); setTimeout(() => this.tone(990, 0.2, 'triangle', 0.22), 110); }
    else if (name === 'finalLap') { [660, 880, 1100].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.24), i * 120)); }
    else if (name === 'fanfare') { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, 'triangle', 0.26), i * 165)); }
    else if (name === 'click') this.tone(700, 0.06, 'sine', 0.14);
  }
  setEngine(speedFrac, racing) {
    if (!this.engine || this.muted) return;
    const t = this.ctx.currentTime;
    this.engine.osc.frequency.setTargetAtTime(55 + speedFrac * 190, t, 0.06);
    this.engine.g.gain.setTargetAtTime(racing ? 0.045 + speedFrac * 0.05 : 0, t, 0.1);
  }
  // Plucked pentatonic loop, like a santur over the caravan bells.
  music(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.24;
    const scale = [293.7, 349.2, 392, 440, 523.3, 587.3, 698.5, 783.99];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 3, 2];
    const f = scale[pattern[this.note % pattern.length]];
    this.note++;
    this.tone(f, 0.32, 'triangle', 0.07);
    if (this.note % 8 === 0) this.tone(146.8, 0.7, 'sine', 0.1);
  }
  toggleMute() { this.muted = !this.muted; if (this.engine) this.engine.g.gain.value = 0; return this.muted; }
}
