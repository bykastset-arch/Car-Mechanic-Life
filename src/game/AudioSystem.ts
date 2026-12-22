export class AudioSystem {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.45;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private unlocked = false;

  public unlock() {
    if (this.unlocked) return;
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  public setConfig(enabled: boolean, volume: number) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    if (!enabled) {
      this.stopEngine();
      this.setRain(false);
    } else if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(this.volume * 0.08, this.ctx.currentTime, 0.2);
    }
  }

  private getGain(scale = 1): number {
    return this.enabled ? this.volume * scale : 0;
  }

  public playClick() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(310, t + 0.05);
    g.gain.setValueAtTime(this.getGain(0.14), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  public playCash() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.065;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(this.getGain(0.18), st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.35);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.38);
    });
  }

  public playWrench() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const st = t + i * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220 + i * 25, st);
      osc.frequency.exponentialRampToValueAtTime(95, st + 0.045);
      g.gain.setValueAtTime(this.getGain(0.16), st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.05);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.055);
    }
  }

  public playImpactGun() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoG = this.ctx.createGain();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.linearRampToValueAtTime(340, t + 0.25);
    lfo.frequency.setValueAtTime(32, t);
    lfoG.gain.setValueAtTime(65, t);
    lfo.connect(lfoG).connect(osc.frequency);
    g.gain.setValueAtTime(this.getGain(0.18), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.34);
    lfo.stop(t + 0.34);
  }

  public playHood() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.14);
    g.gain.setValueAtTime(this.getGain(0.14), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playLift() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(75, t);
    osc.frequency.linearRampToValueAtTime(98, t + 0.55);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(this.getGain(0.2), t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    osc.connect(filter).connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.68);
  }

  public playDoor() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.linearRampToValueAtTime(125, t + 0.45);
    g.gain.setValueAtTime(this.getGain(0.18), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.58);
  }

  public playOilPour() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const st = t + i * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260 + Math.random() * 140, st);
      osc.frequency.exponentialRampToValueAtTime(140, st + 0.07);
      g.gain.setValueAtTime(this.getGain(0.12), st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.08);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.09);
    }
  }

  public playScanBeep() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    [520, 780].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const st = t + idx * 0.08;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(this.getGain(0.1), st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.07);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.08);
    });
  }

  public playEngineStart() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(42, t);
    osc.frequency.linearRampToValueAtTime(135, t + 0.25);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.75);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, t);
    g.gain.setValueAtTime(this.getGain(0.22), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    osc.connect(filter).connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.88);
  }

  public updateEngineDrive(active: boolean, speedRatio: number) {
    if (!this.enabled || !this.ctx || !active) {
      this.stopEngine();
      return;
    }
    if (!this.engineOsc || !this.engineGain) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 54;
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      g.gain.value = this.getGain(0.12);
      osc.connect(filter).connect(g).connect(this.ctx.destination);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = g;
    }
    const targetFreq = 52 + Math.min(1, Math.abs(speedRatio)) * 115;
    this.engineOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(this.getGain(0.12 + Math.abs(speedRatio) * 0.08), this.ctx.currentTime, 0.08);
  }

  public stopEngine() {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {
        // ignore
      }
      this.engineOsc = null;
    }
    this.engineGain = null;
  }

  public setRain(active: boolean) {
    if (!this.ctx) return;
    if (active && this.enabled) {
      if (!this.rainSource) {
        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1800;
        filter.Q.value = 0.6;
        const g = this.ctx.createGain();
        g.gain.value = this.getGain(0.06);
        noise.connect(filter).connect(g).connect(this.ctx.destination);
        noise.start();
        this.rainSource = noise;
        this.rainGain = g;
      } else if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(this.getGain(0.06), this.ctx.currentTime, 0.3);
      }
    } else if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // ignore
      }
      this.rainSource = null;
      this.rainGain = null;
    }
  }

  public playError() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, t);
    osc.frequency.linearRampToValueAtTime(120, t + 0.16);
    g.gain.setValueAtTime(this.getGain(0.14), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  public playCutsceneSfx(kind: 'crash' | 'skid' | 'steam' | 'spark' | 'thud' | 'pop') {
    this.unlock();
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const makeNoise = (dur: number, filterType: BiquadFilterType, freq: number, q: number, peak: number) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(freq, t);
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(this.getGain(peak), t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f).connect(g).connect(ctx.destination);
      src.start(t);
      src.stop(t + dur + 0.02);
    };

    if (kind === 'crash') {
      makeNoise(0.52, 'bandpass', 620, 0.7, 0.34);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.36);
      g.gain.setValueAtTime(this.getGain(0.28), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    } else if (kind === 'skid') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1950, t);
      f.frequency.linearRampToValueAtTime(1320, t + 0.68);
      f.Q.value = 6.5;
      osc.frequency.setValueAtTime(1820, t);
      osc.frequency.linearRampToValueAtTime(1180, t + 0.68);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(this.getGain(0.11), t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(f).connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.74);
    } else if (kind === 'steam') {
      makeNoise(0.85, 'bandpass', 2400, 1.1, 0.16);
    } else if (kind === 'spark') {
      makeNoise(0.18, 'highpass', 3200, 0.9, 0.18);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.12);
      g.gain.setValueAtTime(this.getGain(0.09), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    } else if (kind === 'thud') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.22);
      g.gain.setValueAtTime(this.getGain(0.32), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    } else if (kind === 'pop') {
      makeNoise(0.22, 'lowpass', 780, 0.8, 0.26);
    }
  }

  public dispose() {
    this.stopEngine();
    this.setRain(false);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
