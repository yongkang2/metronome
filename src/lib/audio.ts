import type { SoundId } from './types';

interface NoiseOptions {
  freq: number;
  q?: number;
  dur?: number;
  gain?: number;
  type?: BiquadFilterType;
}

/**
 * The whole sound engine: four synthesised click timbres plus the count-in,
 * subdivision, chuck and strum cues. Nothing is sampled or fetched — the
 * desktop build behaved the same way, so the tone stays identical.
 */
export class AudioKit {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private gate: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  /** Lazily opens the AudioContext. Must be called from a user gesture. */
  open(volume: number, muted: boolean): AudioContext | null {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      const ctx = new Ctx();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.002;
      comp.release.value = 0.14;
      const master = ctx.createGain();
      master.gain.value = muted ? 0 : volume * 0.9;
      const gate = ctx.createGain();
      gate.gain.value = 1;
      master.connect(gate);
      gate.connect(comp);
      comp.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
      this.gate = gate;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    return this.ctx;
  }

  get now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private noiseBuffer(): AudioBuffer | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    if (!this.noise) {
      const len = Math.floor(ctx.sampleRate * 0.25);
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }

  private tone(t: number, freq: number, endFreq: number | null, dur: number, gain: number, type: OscillatorType = 'sine'): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t + dur * 0.9);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noiseHit(t: number, { freq, q = 1, dur = 0.01, gain = 0.2, type = 'bandpass' }: NoiseOptions): void {
    const ctx = this.ctx;
    const buffer = this.noiseBuffer();
    if (!ctx || !buffer || !this.master) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  playBeat(t: number, level: number, sound: SoundId): void {
    const strong = level === 2;
    const medium = level === 3;
    switch (sound) {
      case 'wood':
        this.tone(t, strong ? 720 : medium ? 800 : 900, strong ? 410 : medium ? 470 : 540, 0.078, strong ? 0.42 : medium ? 0.36 : 0.3);
        this.noiseHit(t, { freq: 1600, q: 1.1, dur: 0.007, gain: 0.1 });
        break;
      case 'beep':
        this.tone(t, strong ? 1568 : medium ? 1318 : 1046, null, 0.055, strong ? 0.19 : medium ? 0.16 : 0.12, 'triangle');
        this.tone(t, strong ? 3136 : medium ? 2637 : 2093, null, 0.018, 0.028);
        break;
      case 'drum':
        this.tone(t, strong ? 112 : medium ? 140 : 180, strong ? 46 : medium ? 80 : 118, strong ? 0.2 : medium ? 0.14 : 0.085, strong ? 0.55 : medium ? 0.44 : 0.3);
        if (strong) this.noiseHit(t, { freq: 760, q: 0.7, dur: 0.02, gain: 0.13, type: 'lowpass' });
        break;
      default:
        this.noiseHit(t, { freq: strong ? 3500 : medium ? 3800 : 4100, q: 2.4, dur: 0.014, gain: strong ? 0.34 : medium ? 0.29 : 0.24 });
        this.tone(t, strong ? 1650 : medium ? 1900 : 2180, strong ? 1200 : medium ? 1400 : 1600, 0.026, strong ? 0.15 : medium ? 0.115 : 0.085);
    }
  }

  playCue(t: number, first: boolean): void {
    this.tone(t, first ? 1760 : 1320, null, 0.048, first ? 0.24 : 0.15);
    this.tone(t, first ? 3520 : 2640, null, 0.016, 0.03);
  }

  playSub(t: number): void {
    this.noiseHit(t, { freq: 4800, q: 3.6, dur: 0.008, gain: 0.07 });
    this.tone(t, 3100, null, 0.011, 0.022);
  }

  playChuck(t: number): void {
    this.noiseHit(t, { freq: 880, q: 0.8, dur: 0.028, gain: 0.055, type: 'lowpass' });
    this.tone(t, 180, 130, 0.045, 0.035);
  }

  playStrum(t: number, up: boolean): void {
    const count = up ? 3 : 5;
    for (let i = 0; i < count; i += 1) {
      this.noiseHit(t + i * 0.007, {
        freq: up ? 3200 : 2200,
        q: 1.15,
        dur: 0.03,
        gain: (up ? 0.042 : 0.052) * (1 - i * 0.1),
      });
    }
    this.noiseHit(t, { freq: up ? 5200 : 4300, q: 2.4, dur: 0.007, gain: 0.024 });
  }

  setLevel(volume: number, muted: boolean, smooth = true): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const target = muted ? 0 : volume * 0.9;
    if (smooth) this.master.gain.setTargetAtTime(target, ctx.currentTime, 0.02);
    else this.master.gain.setValueAtTime(target, ctx.currentTime);
  }

  /** Fades the output out in 8 ms without tearing down the context. */
  hush(): void {
    const ctx = this.ctx;
    if (!ctx || !this.gate) return;
    const t = ctx.currentTime;
    this.gate.gain.cancelScheduledValues(t);
    this.gate.gain.setValueAtTime(1, t);
    this.gate.gain.linearRampToValueAtTime(0.0001, t + 0.008);
  }

  reopenGate(): void {
    const ctx = this.ctx;
    if (!ctx || !this.gate) return;
    this.gate.gain.setValueAtTime(1, ctx.currentTime);
  }
}

export const kit = new AudioKit();