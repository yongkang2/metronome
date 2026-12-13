import type { AudioKit } from './audio';
import type { SettingsStore } from './store';
import { getRhythm } from './types';

const LOOKAHEAD = 0.12;
const TICK_MS = 25;

type QueueEvent =
  | { type: 'beat'; t: number; beat: number; strong: boolean; medium: boolean; seq: number }
  | { type: 'count'; t: number; beat: number; remaining: number; seq: number }
  | { type: 'countEnd'; t: number }
  | { type: 'trainer'; t: number; bpm: number; step: number }
  | { type: 'notice'; t: number; msg: string };

export interface MetronomeEvents {
  onBeat: (e: { beat: number; seq: number; t: number; strong: boolean; medium: boolean }) => void;
  onCount: (e: { beat: number; remaining: number; t: number; strong: boolean }) => void;
  onCountEnd: () => void;
  onTrainer: (bpm: number, step: number) => void;
  onNotice: (msg: string) => void;
}

/**
 * A look-ahead scheduler on the Web Audio clock, exactly as the desktop build
 * ran it: a 25 ms timer queues notes ~120 ms ahead, and the queue is drained
 * in the animation frame so the visuals land with the sound.
 */
export class Metronome {
  running = false;
  lastBeatTime: number | null = null;
  lastParity = 1;
  activeBeat = -1;
  currentBar = 0;
  counting = false;
  countLeft = 0;

  private timer = 0;
  private nextTime = 0;
  private seq = 0;
  private queue: QueueEvent[] = [];
  private swingParity = 1;
  private trainerBars = 0;
  private countRemaining = 0;
  private sessionStart = 0;
  private sessionAccum = 0;
  private stopTimer = 0;

  constructor(
    private readonly kit: AudioKit,
    private readonly store: SettingsStore,
    private readonly events: MetronomeEvents,
  ) {}

  get now(): number {
    return this.kit.now;
  }

  sessionSeconds(): number {
    return this.sessionAccum + (this.running && this.kit.ctx ? Math.max(0, this.kit.now - this.sessionStart) : 0);
  }

  resetSession(): void {
    this.sessionAccum = 0;
    if (this.kit.ctx && this.running) this.sessionStart = this.kit.now;
  }

  /** A hand-set tempo restarts the "every N bars" count, as before. */
  resetTrainerBars(): void {
    this.trainerBars = 0;
  }

  hasSession(): boolean {
    return this.sessionAccum > 0.5;
  }

  private get st() {
    return this.store.raw;
  }

  async start(): Promise<boolean> {
    const ctx = this.kit.open(this.st.volume, this.st.muted);
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        /* the gesture may be rejected; scheduling below still runs */
      }
    }
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = 0;
    }
    this.kit.reopenGate();

    this.running = true;
    this.seq = 0;
    this.trainerBars = 0;
    this.queue = [];
    this.lastBeatTime = null;
    this.activeBeat = -1;
    this.currentBar = 0;
    this.counting = !!this.st.countIn;
    this.countRemaining = this.counting ? this.st.beats : 0;
    this.countLeft = this.counting ? this.st.beats : 0;
    this.swingParity = 1;
    this.sessionStart = ctx.currentTime;
    this.nextTime = ctx.currentTime + 0.09;

    clearInterval(this.timer);
    this.timer = window.setInterval(() => this.pump(), TICK_MS);
    this.pump();
    return true;
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    clearInterval(this.timer);
    this.timer = 0;
    if (this.kit.ctx) {
      this.sessionAccum += Math.max(0, this.kit.now - this.sessionStart);
      this.kit.hush();
      clearTimeout(this.stopTimer);
      this.stopTimer = window.setTimeout(() => {
        this.stopTimer = 0;
        this.kit.reopenGate();
      }, 240);
    }
    this.queue = [];
    this.countRemaining = 0;
    this.countLeft = 0;
    this.counting = false;
    this.lastBeatTime = null;
    this.activeBeat = -1;
  }

  /** Plays one accent immediately — used when auditioning a timbre. */
  preview(sound = this.st.sound, level = 2): void {
    if (!this.kit.open(this.st.volume, this.st.muted) || this.st.muted) return;
    this.kit.playBeat(this.kit.now + 0.04, level, sound);
  }

  private scheduleBeat(t: number, index: number): void {
    const st = this.st;
    const beat = index % st.beats;
    const accent = st.accents[beat] ?? 1;
    if (!st.muted && accent > 0) this.kit.playBeat(t, accent, st.sound);

    const spb = 60 / st.bpm;
    const sub = st.sub;
    const rhythm = getRhythm(st.rhythm);

    if (!st.muted) {
      if (rhythm && rhythm.slots.length >= st.beats * sub) {
        if (st.rhythmSound) {
          for (let i = 0; i < sub; i += 1) {
            const at = t + (spb * i) / sub;
            const stroke = rhythm.slots[beat * sub + i];
            if (stroke === 'D' || stroke === 'U') this.kit.playStrum(at, stroke === 'U');
            else if (stroke === 'X') this.kit.playChuck(at);
          }
        } else if (sub > 1) {
          for (let i = 1; i < sub; i += 1) this.kit.playSub(t + (spb * i) / sub);
        }
      } else if (sub > 1) {
        for (let i = 1; i < sub; i += 1) this.kit.playSub(t + (spb * i) / sub);
      }
    }

    this.queue.push({ type: 'beat', t, beat, strong: accent === 2, medium: accent === 3, seq: index });
  }

  private scheduleCue(t: number, index: number, remaining: number): void {
    if (!this.st.muted) this.kit.playCue(t, index === 0);
    this.queue.push({ type: 'count', t, beat: index, remaining, seq: index });
  }

  private pump(): void {
    if (!this.running || !this.kit.ctx) return;
    const now = this.kit.now;
    const horizon = now + LOOKAHEAD;
    if (this.nextTime < now - 0.25) this.nextTime = now + 0.06;
    let guard = 0;
    while (this.nextTime < horizon && guard < 80) {
      guard += 1;
      if (this.countRemaining > 0) {
        const index = this.st.beats - this.countRemaining;
        this.scheduleCue(this.nextTime, index, this.countRemaining);
        this.nextTime += 60 / this.st.bpm;
        this.countRemaining -= 1;
        if (this.countRemaining === 0) this.queue.push({ type: 'countEnd', t: this.nextTime });
        continue;
      }

      this.scheduleBeat(this.nextTime, this.seq);
      this.nextTime += 60 / this.st.bpm;
      this.seq += 1;

      if (this.st.trainer && this.seq % this.st.beats === 0) {
        this.trainerBars += 1;
        if (this.trainerBars >= this.st.every) {
          this.trainerBars = 0;
          if (this.st.bpm >= 240) {
            this.store.update((s) => {
              s.trainer = false;
            });
            this.queue.push({ type: 'notice', t: this.nextTime, msg: '已到 240 BPM 上限，渐进练习已关闭' });
          } else {
            const next = Math.min(240, this.st.bpm + this.st.step);
            const step = this.st.step;
            this.store.update((s) => {
              s.bpm = next;
            });
            this.queue.push({ type: 'trainer', t: this.nextTime, bpm: next, step });
          }
        }
      }
    }
  }

  /** Consumes everything the audio clock says has arrived. Called each frame. */
  drain(): void {
    const now = this.kit.now;
    while (this.queue.length && this.queue[0].t <= now + 0.008) {
      const ev = this.queue.shift();
      if (!ev) break;
      if (ev.type === 'beat') {
        this.counting = false;
        this.lastBeatTime = ev.t;
        this.lastParity = this.swingParity;
        this.swingParity = -this.swingParity;
        this.activeBeat = ev.beat;
        this.currentBar = Math.floor(ev.seq / this.st.beats) + 1;
        this.events.onBeat({ beat: ev.beat, seq: ev.seq, t: ev.t, strong: ev.strong, medium: ev.medium });
      } else if (ev.type === 'count') {
        this.lastBeatTime = ev.t;
        this.lastParity = this.swingParity;
        this.swingParity = -this.swingParity;
        this.activeBeat = ev.beat;
        this.countLeft = ev.remaining;
        this.events.onCount({ beat: ev.beat, remaining: ev.remaining, t: ev.t, strong: ev.beat === 0 });
      } else if (ev.type === 'countEnd') {
        this.counting = false;
        this.events.onCountEnd();
      } else if (ev.type === 'trainer') {
        this.events.onTrainer(ev.bpm, ev.step);
      } else {
        this.events.onNotice(ev.msg);
      }
    }
  }
}