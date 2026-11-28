import { midi, noise, tone } from './synth';

interface Theme {
  root: number;
  /** Mélodie (degrés en demi-tons, -1 = silence), une note par croche. */
  melody: number[];
  chords: number[][];
  bpm: number;
  drums: number;
}

export type ThemeId = 'menu' | 'port' | 'mer1' | 'mer2' | 'mer3' | 'mer4' | 'combat' | 'capitaine' | 'fin';

// Airs de marins originaux en 6/8 (deux temps ternaires par mesure).
const SHANTY = [0, -1, 2, 3, -1, 5, 7, -1, 5, 3, 2, 0, 2, -1, 3, 5, 3, 2, 0, -1, -2, 0, -1, -1];
const LAMENT = [7, -1, 5, 3, -1, 2, 0, -1, 2, 3, -1, -1, 5, -1, 3, 2, -1, 0, -2, -1, 0, -1, -1, -1];
const BATTLE = [0, 0, 3, 0, 5, 3, 7, 5, 3, 5, 3, 2, 0, 0, 3, 0, 7, 8, 7, 5, 3, 2, 0, -1];

const THEMES: Record<ThemeId, Theme> = {
  menu: { root: 62, melody: LAMENT, chords: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]], bpm: 92, drums: 0 },
  port: { root: 62, melody: SHANTY, chords: [[0, 3, 7], [-2, 2, 5], [0, 3, 7], [-5, -1, 2]], bpm: 112, drums: 0.4 },
  mer1: { root: 64, melody: SHANTY, chords: [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [7, 11, 14]], bpm: 104, drums: 0.25 },
  mer2: { root: 60, melody: LAMENT, chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]], bpm: 100, drums: 0.35 },
  mer3: { root: 61, melody: LAMENT, chords: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [-2, 2, 5]], bpm: 88, drums: 0.15 },
  mer4: { root: 57, melody: SHANTY, chords: [[0, 3, 7], [1, 5, 8], [-2, 2, 5], [-5, -1, 2]], bpm: 96, drums: 0.4 },
  combat: { root: 62, melody: BATTLE, chords: [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]], bpm: 132, drums: 1 },
  capitaine: { root: 59, melody: BATTLE, chords: [[0, 3, 7], [1, 5, 8], [-4, 0, 3], [-1, 2, 7]], bpm: 140, drums: 1 },
  fin: { root: 64, melody: SHANTY, chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], bpm: 100, drums: 0.5 },
};

/** Musique générée : bourdon, accordéon (dents de scie filtrées), basse et tambour. */
export class Music {
  private theme: Theme = THEMES.menu;
  private nextTime = 0;
  private stepIndex = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private ctx: AudioContext, private out: AudioNode, private noiseBuf: AudioBuffer) {}

  setTheme(id: ThemeId): void {
    const next = THEMES[id];
    if (next === this.theme) return;
    this.theme = next;
    this.stepIndex = 0;
  }

  start(): void {
    if (this.timer) return;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 90);
  }

  private schedule(): void {
    const ctx = this.ctx;
    const th = this.theme;
    const stepDur = 60 / th.bpm / 3;
    while (this.nextTime < ctx.currentTime + 0.3) {
      const t = this.nextTime;
      const s = this.stepIndex;
      const bar = Math.floor(s / 6) % th.chords.length;
      const chord = th.chords[bar] as number[];
      if (s % 6 === 0) {
        for (const n of chord) tone(ctx, this.out, { type: 'sawtooth', freq: midi(th.root - 12 + n), start: t, dur: stepDur * 6.1, gain: 0.018, attack: 0.08, filter: 900, detune: (Math.random() - 0.5) * 12 });
        tone(ctx, this.out, { type: 'triangle', freq: midi(th.root - 24 + (chord[0] as number)), start: t, dur: stepDur * 2.5, gain: 0.12 });
      }
      if (s % 6 === 3) tone(ctx, this.out, { type: 'triangle', freq: midi(th.root - 24 + (chord[2] as number) - 12), start: t, dur: stepDur * 2, gain: 0.08 });
      const note = th.melody[s % th.melody.length] ?? -1;
      if (note >= -12 && note !== -1) {
        tone(ctx, this.out, { type: 'square', freq: midi(th.root + note), start: t, dur: stepDur * 1.5, gain: 0.022, attack: 0.02, filter: 2200 });
        tone(ctx, this.out, { type: 'triangle', freq: midi(th.root + note + 12), start: t, dur: stepDur * 1.2, gain: 0.012 });
      }
      if (th.drums > 0) {
        if (s % 6 === 0) noise(ctx, this.out, this.noiseBuf, t, 0.18, 0.12 * th.drums, 110, 1.2, 'lowpass');
        if (s % 6 === 3 && th.drums > 0.5) noise(ctx, this.out, this.noiseBuf, t, 0.12, 0.08 * th.drums, 180, 1, 'lowpass');
        if (s % 3 === 2) noise(ctx, this.out, this.noiseBuf, t, 0.04, 0.025 * th.drums, 6000, 1, 'highpass');
      }
      this.nextTime += stepDur;
      this.stepIndex++;
    }
  }
}
