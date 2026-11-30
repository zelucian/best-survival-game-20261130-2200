// Emberfall — sound, synthesized in the browser (WebAudio, no files).
// Single purpose: every chop, chime, howl and crackle the game makes, plus mute.
// Nothing here is fetched from the network; the AudioContext starts on
// the first user gesture, as browsers require.

export class AudioBank {
  constructor() {
    this.audioCtx = null;
    this.bus = null;
    this.isMuted = false;
  }

  /** Create the context on first gesture; returns false until it exists. */
  unlock() {
    if (!this.audioCtx) {
      try {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return false;
        this.audioCtx = new AudioCtor();
        // One master gain: mute cuts every voice at once, mid-note included.
        this.bus = this.audioCtx.createGain();
        this.bus.gain.value = this.isMuted ? 0 : 1;
        this.bus.connect(this.audioCtx.destination);
      } catch {
        return false;
      }
    }
    if (this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});
    return true;
  }

  setMute(muted) {
    this.isMuted = muted;
    if (this.bus) this.bus.gain.value = muted ? 0 : 1;
  }

  _note(pitch, duration, wave, volume, glideTo) {
    if (!this.audioCtx || this.isMuted) return;
    const startAt = this.audioCtx.currentTime;
    const voice = this.audioCtx.createOscillator();
    const level = this.audioCtx.createGain();
    voice.type = wave || 'sine';
    voice.frequency.setValueAtTime(pitch, startAt);
    if (glideTo) voice.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), startAt + duration);
    level.gain.setValueAtTime(volume || 0.12, startAt);
    level.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
    voice.connect(level).connect(this.bus || this.audioCtx.destination);
    voice.start(startAt);
    voice.stop(startAt + duration + 0.02);
  }

  _hiss(duration, volume, cutoff) {
    if (!this.audioCtx || this.isMuted) return;
    const startAt = this.audioCtx.currentTime;
    const frames = Math.max(1, Math.floor(this.audioCtx.sampleRate * duration));
    const clip = this.audioCtx.createBuffer(1, frames, this.audioCtx.sampleRate);
    const samples = clip.getChannelData(0);
    for (let i = 0; i < frames; i += 1) samples[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const player = this.audioCtx.createBufferSource();
    player.buffer = clip;
    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff || 900;
    const level = this.audioCtx.createGain();
    level.gain.setValueAtTime(volume || 0.1, startAt);
    level.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
    player.connect(filter).connect(level).connect(this.bus || this.audioCtx.destination);
    player.start(startAt);
  }

  pickupChime() { this._note(660, 0.12, 'triangle', 0.1, 990); }
  chopSound() { this._hiss(0.09, 0.16, 1400); this._note(180, 0.08, 'square', 0.05, 90); }
  craftChime() { this._note(392, 0.14, 'triangle', 0.1); setTimeout(() => this._note(523, 0.18, 'triangle', 0.1), 90); }
  swingSound() { this._hiss(0.12, 0.08, 2400); }
  hitSound() { this._note(140, 0.15, 'sawtooth', 0.12, 70); this._hiss(0.1, 0.1, 700); }
  hurtSound() { this._note(220, 0.25, 'sawtooth', 0.14, 110); }
  eatSound() { this._note(520, 0.09, 'sine', 0.09, 700); setTimeout(() => this._note(700, 0.09, 'sine', 0.08), 80); }
  howlCry() { this._note(420, 1.1, 'sine', 0.07, 780); setTimeout(() => this._note(780, 0.9, 'sine', 0.05, 520), 350); }
  dawnChime() { this._note(262, 0.4, 'triangle', 0.1); setTimeout(() => this._note(392, 0.5, 'triangle', 0.1), 180); setTimeout(() => this._note(523, 0.6, 'triangle', 0.09), 360); }
  winFanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this._note(f, 0.5, 'triangle', 0.1), i * 160)); }
  loseDirge() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this._note(f, 0.5, 'sine', 0.09), i * 200)); }
  thunderRoll() { this._hiss(1.4, 0.14, 220); }
}
