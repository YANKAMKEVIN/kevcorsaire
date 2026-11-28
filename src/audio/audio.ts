import type { GameEvent, World } from '../sim/types';
import { Music } from './music';
import type { ThemeId } from './music';
import { midi, noise, noiseBuffer, tone } from './synth';

export type UiSound = 'clic' | 'ouvrir' | 'retour' | 'refus' | 'pieces' | 'cloche' | 'gloire' | 'lame' | 'defaite';

/** Moteur audio : tout est synthétisé en WebAudio (aucun fichier). Démarre au premier geste. */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private seaGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private music: Music | null = null;
  private last = new Map<string, number>();
  private sfxVolume = 0.8;
  private musicVolume = 0.5;
  private pendingTheme: ThemeId = 'menu';
  muted = false;

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.sfxBus.connect(comp);
    this.musicBus.connect(comp);
    this.noiseBuf = noiseBuffer(ctx, 2);
    this.startSea(ctx);
    this.music = new Music(ctx, this.musicBus, this.noiseBuf);
    this.applyVolumes();
    this.music.setTheme(this.pendingTheme);
    this.music.start();
  }

  /** Ressac continu : bruit filtré modulé lentement. */
  private startSea(ctx: AudioContext): void {
    if (!this.noiseBuf || !this.sfxBus) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.value = 0;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start();
    lfo.start();
    this.seaGain = g;
  }

  setSea(on: boolean): void {
    if (!this.seaGain || !this.ctx) return;
    this.seaGain.gain.setTargetAtTime(on ? 0.05 : 0, this.ctx.currentTime, 0.6);
  }

  setVolumes(sfx: number, music: number): void {
    this.sfxVolume = sfx;
    this.musicVolume = music;
    this.applyVolumes();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyVolumes();
    return this.muted;
  }

  private applyVolumes(): void {
    if (!this.sfxBus || !this.musicBus) return;
    this.sfxBus.gain.value = this.muted ? 0 : this.sfxVolume * 0.9;
    this.musicBus.gain.value = this.muted ? 0 : this.musicVolume * 0.6;
  }

  setTheme(id: ThemeId): void {
    this.pendingTheme = id;
    this.music?.setTheme(id);
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  private gate(key: string, minGap: number): boolean {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(key) ?? -1) < minGap) return false;
    this.last.set(key, now);
    return true;
  }

  private cannon(vol: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noiseBuf) return;
    const t = ctx.currentTime;
    tone(ctx, this.sfxBus, { type: 'sine', freq: 90, freqEnd: 35, start: t, dur: 0.5, gain: 0.5 * vol });
    noise(ctx, this.sfxBus, this.noiseBuf, t, 0.6, 0.45 * vol, 380, 0.8, 'lowpass');
    noise(ctx, this.sfxBus, this.noiseBuf, t, 0.08, 0.3 * vol, 2500, 1, 'bandpass');
  }

  ui(s: UiSound): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noiseBuf) return;
    const t = ctx.currentTime;
    const o = this.sfxBus;
    switch (s) {
      case 'clic':
        tone(ctx, o, { type: 'triangle', freq: 660, start: t, dur: 0.06, gain: 0.08 });
        break;
      case 'ouvrir':
        tone(ctx, o, { type: 'triangle', freq: 440, freqEnd: 880, start: t, dur: 0.14, gain: 0.08 });
        break;
      case 'retour':
        tone(ctx, o, { type: 'triangle', freq: 660, freqEnd: 330, start: t, dur: 0.12, gain: 0.07 });
        break;
      case 'refus':
        tone(ctx, o, { type: 'square', freq: 160, start: t, dur: 0.15, gain: 0.05, filter: 800 });
        break;
      case 'pieces':
        for (let i = 0; i < 4; i++) tone(ctx, o, { type: 'sine', freq: midi(84 + (i % 2) * 7), start: t + i * 0.06, dur: 0.18, gain: 0.06 });
        break;
      case 'cloche':
        tone(ctx, o, { type: 'sine', freq: midi(76), start: t, dur: 1.8, gain: 0.12 });
        tone(ctx, o, { type: 'sine', freq: midi(83), start: t, dur: 1.2, gain: 0.05 });
        break;
      case 'gloire':
        [0, 4, 7, 12].forEach((n, i) => tone(ctx, o, { type: 'triangle', freq: midi(67 + n), start: t + i * 0.12, dur: 0.5, gain: 0.08 }));
        break;
      case 'lame':
        noise(ctx, o, this.noiseBuf, t, 0.2, 0.25, 4200, 6, 'bandpass');
        tone(ctx, o, { type: 'sawtooth', freq: 1800, freqEnd: 900, start: t, dur: 0.15, gain: 0.03, filter: 4000 });
        break;
      case 'defaite':
        [7, 3, 0, -5].forEach((n, i) => tone(ctx, o, { type: 'triangle', freq: midi(60 + n), start: t + i * 0.2, dur: 0.6, gain: 0.07 }));
        break;
    }
  }

  /** Sons des évènements de simulation, atténués avec la distance au joueur. */
  events(events: GameEvent[], world: World): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noiseBuf) return;
    const p = world.ships[0];
    const vol = (x: number, y: number): number => (p ? Math.max(0.08, 1 - Math.hypot(x - p.x, y - p.y) / 1100) : 0.5);
    const t = ctx.currentTime;
    for (const e of events) {
      switch (e.t) {
        case 'tir':
          if (this.gate(`tir${e.ship}`, 0.08)) this.cannon(vol(e.x, e.y) * (p && e.ship === p.id ? 1 : 0.7));
          break;
        case 'impact':
          if (this.gate('impact', 0.05)) {
            noise(ctx, this.sfxBus, this.noiseBuf, t, 0.25, 0.35 * vol(e.x, e.y), 900, 2, 'bandpass');
            tone(ctx, this.sfxBus, { type: 'square', freq: 120, freqEnd: 60, start: t, dur: 0.12, gain: 0.08 * vol(e.x, e.y), filter: 600 });
          }
          break;
        case 'plouf':
          if (this.gate('plouf', 0.06)) noise(ctx, this.sfxBus, this.noiseBuf, t, 0.35, 0.12 * vol(e.x, e.y), 1400, 1.5, 'bandpass');
          break;
        case 'eperon':
        case 'echoue':
          if (this.gate('bois', 0.2)) noise(ctx, this.sfxBus, this.noiseBuf, t, 0.5, 0.4, 300, 3, 'bandpass');
          break;
        case 'explosion':
          this.cannon(1.2 * vol(e.x, e.y));
          noise(ctx, this.sfxBus, this.noiseBuf, t + 0.05, 1.1, 0.4 * vol(e.x, e.y), 200, 0.6, 'lowpass');
          break;
        case 'coule':
          noise(ctx, this.sfxBus, this.noiseBuf, t, 1.6, 0.3 * vol(e.x, e.y), 250, 1, 'lowpass');
          break;
        case 'butin':
          this.ui('pieces');
          break;
        case 'tresor':
          this.ui('gloire');
          break;
        case 'boss':
          this.ui('cloche');
          break;
        default:
          break;
      }
    }
  }
}
