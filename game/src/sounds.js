// Emberfall — sound, synthesized in the browser (WebAudio, no files).
// One job: every chop, chime, howl and crackle the game makes, plus mute.
// Nothing here is loaded from the network; the AudioContext starts on
// the first user gesture, as browsers require.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  /** Create the context on first gesture; returns false until it exists. */
  ensure() {
    if (!this.ctx) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return false;
        this.ctx = new Ctx();
        // One master gain: mute cuts every voice at once, mid-note included.
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 1;
        this.master.connect(this.ctx.destination);
      } catch {
        return false;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 1;
  }

  _tone(freq, seconds, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
    amp.gain.setValueAtTime(gain || 0.12, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(amp).connect(this.master || this.ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  _noise(seconds, gain, lowpass) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass || 900;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain || 0.1, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter).connect(amp).connect(this.master || this.ctx.destination);
    source.start(now);
  }

  pickup() { this._tone(660, 0.12, 'triangle', 0.1, 990); }
  chop() { this._noise(0.09, 0.16, 1400); this._tone(180, 0.08, 'square', 0.05, 90); }
  craft() { this._tone(392, 0.14, 'triangle', 0.1); setTimeout(() => this._tone(523, 0.18, 'triangle', 0.1), 90); }
  swingSfx() { this._noise(0.12, 0.08, 2400); }
  hitSfx() { this._tone(140, 0.15, 'sawtooth', 0.12, 70); this._noise(0.1, 0.1, 700); }
  hurtSfx() { this._tone(220, 0.25, 'sawtooth', 0.14, 110); }
  eatSfx() { this._tone(520, 0.09, 'sine', 0.09, 700); setTimeout(() => this._tone(700, 0.09, 'sine', 0.08), 80); }
  howl() { this._tone(420, 1.1, 'sine', 0.07, 780); setTimeout(() => this._tone(780, 0.9, 'sine', 0.05, 520), 350); }
  dawnSfx() { this._tone(262, 0.4, 'triangle', 0.1); setTimeout(() => this._tone(392, 0.5, 'triangle', 0.1), 180); setTimeout(() => this._tone(523, 0.6, 'triangle', 0.09), 360); }
  winSfx() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this._tone(f, 0.5, 'triangle', 0.1), i * 160)); }
  loseSfx() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this._tone(f, 0.5, 'sine', 0.09), i * 200)); }
  thunderSfx() { this._noise(1.4, 0.14, 220); }
}
