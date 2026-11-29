// audio.js — 全部音效用 Web Audio API 现场合成，不加载任何音频文件。
// M 键静音；第一次按键或点击时才创建 AudioContext（浏览器自动播放策略）。

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch { /* 无音频设备时静默失败，游戏照常玩 */ }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* 忽略 */ }
  }

  _noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = filterFreq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start(t);
    } catch { /* 忽略 */ }
  }

  playLightHit() { this._noise(0.09, 0.5, 900); this._tone(180, 0.08, 'triangle', 0.35, 90); }
  playHeavyHit() { this._noise(0.16, 0.7, 500); this._tone(120, 0.16, 'sine', 0.55, 45); }
  playBlock() { this._tone(1250, 0.07, 'square', 0.16, 900); this._noise(0.05, 0.25, 4000); }
  playSpecial() { this._noise(0.4, 0.5, 2400); this._tone(320, 0.38, 'sawtooth', 0.22, 1400); }
  playJump() { this._tone(300, 0.12, 'sine', 0.15, 520); }
  playDash() { this._noise(0.1, 0.25, 1800); }
  playRoundBell() { this._tone(880, 0.5, 'sine', 0.4); this._tone(1320, 0.5, 'sine', 0.2); }
  playKO() { this._noise(0.6, 0.8, 300); this._tone(70, 0.55, 'sine', 0.6, 30); }
  playWin() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this._tone(f, 0.22, 'triangle', 0.3), i * 110)); }
}
