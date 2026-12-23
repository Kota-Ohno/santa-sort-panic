// Pure Web Audio API synthesizer + lightweight festive chiptune BGM

const MUTE_KEY = "santa_sort_muted_v1";

// Bright major pentatonic scale (C5..G6) for rising combo chimes
const PENTATONIC = [
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98,
];

// Festive upbeat melody frequencies (Hz), 0 = rest
const BGM_MELODY = [
  659.25, 659.25, 659.25, 0,
  659.25, 659.25, 659.25, 0,
  659.25, 783.99, 523.25, 587.33,
  659.25, 0, 0, 0,
  698.46, 698.46, 698.46, 698.46,
  698.46, 659.25, 659.25, 659.25,
  659.25, 587.33, 587.33, 659.25,
  587.33, 0, 783.99, 0,
];

const BGM_BASS = [
  130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
  130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
  174.61, 0, 130.81, 0, 164.81, 0, 130.81, 0,
  146.83, 0, 196.0, 0, 196.0, 0, 146.83, 0,
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmMode = "idle"; // "idle" | "play" | "fever" | "rush"
    this.savedPlayMode = "idle";
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      this.muted = false;
    }
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(mute) {
    this.muted = Boolean(mute);
    try {
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
    } catch {}
    if (this.muted) {
      if (this.bgmTimer) {
        clearTimeout(this.bgmTimer);
        this.bgmTimer = null;
      }
    } else if (this.savedPlayMode !== "idle") {
      this.startBGM(this.savedPlayMode);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
      this.playButton();
    }
    return this.muted;
  }

  pauseBGM() {
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  resumeBGM() {
    if (!this.muted && this.savedPlayMode !== "idle" && !this.bgmTimer) {
      this.bgmMode = this.savedPlayMode;
      this._scheduleBGMStep();
    }
  }

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === "running";
  }

  _tone({ freq, type = "sine", start = 0, duration = 0.12, gain = 0.15, slideTo = null }) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + start;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise({ start = 0, duration = 0.09, gain = 0.08, freq = 1800, q = 1.4 }) {
    if (!this._ready()) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;

    const g = this.ctx.createGain();
    const now = this.ctx.currentTime + start;
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  playButton() {
    this.unlock();
    this._tone({ freq: 520, slideTo: 820, type: "triangle", duration: 0.07, gain: 0.14 });
  }

  playThrow() {
    this._noise({ duration: 0.065, gain: 0.065, freq: 2300, q: 1.0 });
    this._tone({ freq: 340, slideTo: 620, type: "sine", duration: 0.055, gain: 0.065 });
  }

  playCorrect(combo = 1, isGold = false) {
    // Climb smoothly without ever dropping back down on combo 10!
    const clampedIdx = Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1));
    const tierBoost = combo > PENTATONIC.length ? Math.min(1.26, 1 + Math.floor((combo - 1) / 10) * 0.06) : 1.0;
    const base = PENTATONIC[clampedIdx] * tierBoost;
    this._tone({ freq: base, type: "triangle", duration: 0.13, gain: 0.17 });
    this._tone({ freq: base * 1.5, type: "sine", start: 0.025, duration: 0.14, gain: 0.1 });
    if (isGold) {
      this._tone({ freq: base * 2, type: "triangle", start: 0.05, duration: 0.2, gain: 0.14 });
    }
    if (combo >= 5 && combo % 5 === 0) {
      this._tone({ freq: base * 1.25, type: "sine", start: 0.035, duration: 0.17, gain: 0.09 });
    }
  }

  playBombYeet() {
    this._tone({ freq: 220, slideTo: 680, type: "triangle", duration: 0.11, gain: 0.18 });
    this._tone({ freq: 140, slideTo: 48, type: "sawtooth", start: 0.065, duration: 0.17, gain: 0.13 });
    this._noise({ start: 0.055, duration: 0.14, gain: 0.12, freq: 720, q: 0.7 });
  }

  playWrong() {
    this._tone({ freq: 240, slideTo: 145, type: "triangle", duration: 0.14, gain: 0.14 });
    this._tone({ freq: 185, slideTo: 110, type: "sawtooth", start: 0.055, duration: 0.13, gain: 0.065 });
  }

  playFeverStart() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      this._tone({
        freq: f,
        type: "triangle",
        start: i * 0.05,
        duration: 0.24,
        gain: 0.16,
      });
    });
  }

  playCountdownTick(urgent = false) {
    this._tone({
      freq: urgent ? 1080 : 880,
      type: "sine",
      duration: 0.05,
      gain: urgent ? 0.11 : 0.07,
    });
  }

  playResult(grade = "B") {
    const chord =
      grade === "SSS" || grade === "SS"
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
        : grade === "S+" || grade === "S"
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : grade === "A" || grade === "B"
        ? [523.25, 659.25, 783.99, 1046.5]
        : [392.0, 440.0, 392.0, 329.63];
    chord.forEach((f, i) => {
      this._tone({
        freq: f,
        type: "triangle",
        start: i * 0.075,
        duration: 0.36,
        gain: 0.15,
      });
    });
  }

  startBGM(mode = "play") {
    this.bgmMode = mode;
    this.savedPlayMode = mode;
    if (this.muted) return;
    if (this.bgmTimer) return;
    this.bgmStep = 0;
    this._scheduleBGMStep();
  }

  setBGMMode(mode) {
    this.bgmMode = mode;
    this.savedPlayMode = mode;
    if (!this.muted && !this.bgmTimer && mode !== "idle") {
      this._scheduleBGMStep();
    }
  }

  stopBGM() {
    if (this.bgmTimer) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmMode = "idle";
    this.savedPlayMode = "idle";
  }

  _scheduleBGMStep() {
    if (this.muted || this.bgmMode === "idle") {
      this.bgmTimer = null;
      return;
    }

    const bpm = this.bgmMode === "fever" ? 176 : this.bgmMode === "rush" ? 162 : 140;
    const stepMs = (60 / bpm / 2) * 1000;

    if (this._ready()) {
      const idx = this.bgmStep % BGM_MELODY.length;
      const mel = BGM_MELODY[idx];
      const bass = BGM_BASS[idx];
      const melMult = this.bgmMode === "fever" ? 1.122 : 1.0;

      if (mel > 0) {
        this._tone({
          freq: mel * melMult,
          type: this.bgmMode === "fever" ? "square" : "triangle",
          duration: 0.09,
          gain: this.bgmMode === "fever" ? 0.032 : 0.04,
        });
      }
      if (bass > 0) {
        this._tone({
          freq: bass * (this.bgmMode === "fever" ? 1.122 : 1.0),
          type: "triangle",
          duration: 0.12,
          gain: 0.045,
        });
      }
      if (idx % 2 === 1) {
        this._noise({
          duration: 0.035,
          gain: this.bgmMode === "fever" ? 0.025 : 0.015,
          freq: 5200,
          q: 2.0,
        });
      }
    }

    this.bgmStep++;
    this.bgmTimer = setTimeout(() => this._scheduleBGMStep(), stepMs);
  }
}
