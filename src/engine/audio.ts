import type { AudioSettings } from '../data/types';

export class MotorsportAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private oscMain: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private oscTurbo: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private exhaustFilter: BiquadFilterNode | null = null;

  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;

  private running = false;
  private lastGear = 1;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.setupGraph();
      } catch {
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private setupGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(ctx.destination);

    // V6 Turbo-Hybrid Dual Oscillator Engine Synth
    this.exhaustFilter = ctx.createBiquadFilter();
    this.exhaustFilter.type = 'bandpass';
    this.exhaustFilter.frequency.value = 420;
    this.exhaustFilter.Q.value = 1.8;

    const shaper = ctx.createWaveShaper();
    shaper.curve = makeDistortionCurve(36);
    shaper.oversample = '2x';

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.oscMain = ctx.createOscillator();
    this.oscMain.type = 'sawtooth';
    this.oscMain.frequency.value = 120;

    this.oscHarmonic = ctx.createOscillator();
    this.oscHarmonic.type = 'triangle';
    this.oscHarmonic.frequency.value = 240;

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.value = 0.55;

    this.oscMain.connect(shaper);
    this.oscHarmonic.connect(harmonicGain);
    harmonicGain.connect(shaper);
    shaper.connect(this.exhaustFilter);
    this.exhaustFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    // Turbo whine oscillator
    this.oscTurbo = ctx.createOscillator();
    this.oscTurbo.type = 'sine';
    this.oscTurbo.frequency.value = 1800;
    this.turboGain = ctx.createGain();
    this.turboGain.gain.value = 0;
    this.oscTurbo.connect(this.turboGain);
    this.turboGain.connect(this.masterGain);

    // Filtered white noise buffer for tires, wind, and rain
    const noiseBuf = createNoiseBuffer(ctx, 2.0);

    // Tire squeal / lockup
    const tireSrc = ctx.createBufferSource();
    tireSrc.buffer = noiseBuf;
    tireSrc.loop = true;
    this.tireFilter = ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 1250;
    this.tireFilter.Q.value = 5.5;
    this.tireGain = ctx.createGain();
    this.tireGain.gain.value = 0;
    tireSrc.connect(this.tireFilter);
    this.tireFilter.connect(this.tireGain);
    this.tireGain.connect(this.masterGain);

    // Wind rush
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 640;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);

    // Rain / trackside ambience
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 950;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);

    this.oscMain.start();
    this.oscHarmonic.start();
    this.oscTurbo.start();
    tireSrc.start();
    windSrc.start();
    rainSrc.start();
    this.running = true;
  }

  public update(params: {
    active: boolean;
    rpm: number;
    gear: number;
    throttle: number;
    speedKmh: number;
    tireSlip: number;
    rainIntensity: number;
    settings: AudioSettings;
  }): void {
    if (!this.running || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const { settings } = params;

    if (!params.active || settings.muted || settings.master <= 0.001) {
      this.masterGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    this.masterGain.gain.setTargetAtTime(settings.master * 0.42, now, 0.04);

    // V6 firing frequency (~3 firing events per rev -> rpm / 20 Hz, shifted up for crisp Formula howl)
    const baseFreq = Math.max(70, (params.rpm / 60) * 3.0);
    this.oscMain?.frequency.setTargetAtTime(baseFreq, now, 0.025);
    this.oscHarmonic?.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.025);
    this.exhaustFilter?.frequency.setTargetAtTime(340 + baseFreq * 1.85 + params.throttle * 420, now, 0.03);
    this.engineGain?.gain.setTargetAtTime(
      settings.engine * (0.14 + params.throttle * 0.24 + (params.rpm / 15000) * 0.12),
      now,
      0.03
    );

    // Turbo spool whine
    const turboFreq = 1600 + (params.rpm / 15000) * 2800;
    this.oscTurbo?.frequency.setTargetAtTime(turboFreq, now, 0.04);
    this.turboGain?.gain.setTargetAtTime(
      settings.engine * params.throttle * (params.rpm / 15000) * 0.032,
      now,
      0.05
    );

    // Gearshift ignition cut pop
    if (params.gear !== this.lastGear && params.gear > 0) {
      this.playShiftPop(settings.engine);
    }
    this.lastGear = params.gear;

    // Tire squeal / lockup
    const slipAmp = Math.min(1, params.tireSlip) * settings.tires * 0.18;
    this.tireGain?.gain.setTargetAtTime(slipAmp, now, 0.04);
    this.tireFilter?.frequency.setTargetAtTime(980 + Math.min(1, params.speedKmh / 240) * 650, now, 0.05);

    // Wind noise proportional to v^2
    const speedNorm = Math.min(1, params.speedKmh / 330);
    this.windGain?.gain.setTargetAtTime(speedNorm * speedNorm * settings.ambience * 0.2, now, 0.06);

    // Rain ambience
    this.rainGain?.gain.setTargetAtTime(params.rainIntensity * settings.ambience * 0.14, now, 0.1);
  }

  private playShiftPop(engineVol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.07);
    g.gain.setValueAtTime(engineVol * 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCollision(intensity: number, settings: AudioSettings): void {
    if (!this.ctx || !this.masterGain || settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    g.gain.setValueAtTime(Math.min(1, intensity) * settings.master * 0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playStartBeep(isGo: boolean, settings: AudioSettings): void {
    if (!this.ctx || !this.masterGain || settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    const dur = isGo ? 0.32 : 0.14;
    g.gain.setValueAtTime(settings.radio * 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playRadioChime(settings: AudioSettings): void {
    if (!this.ctx || !this.masterGain || settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.setValueAtTime(1480, now + 0.06);
    g.gain.setValueAtTime(settings.radio * 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public silence(): void {
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.running = false;
  }
}

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 256;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const deg = Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}
