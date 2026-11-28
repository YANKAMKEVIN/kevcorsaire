import { Rng, TAU, valueNoise } from '../core/math';
import type { SeaPalette } from '../data/seas';
import type { Camera } from './camera';
import { makeCanvas, mix, rgba } from './canvas';

const TILE = 512;

/** Mer peinte : tuile de texture (variations de profondeur, crêtes) + reflets animés. */
export class SeaLayer {
  private tile: HTMLCanvasElement;
  private pattern: CanvasPattern | null = null;
  private crest: HTMLCanvasElement;
  private crestPattern: CanvasPattern | null = null;

  constructor(private pal: SeaPalette, seed: number) {
    this.tile = this.paintTile(seed);
    this.crest = this.paintCrests(seed + 3);
  }

  private paintTile(seed: number): HTMLCanvasElement {
    const { c, g } = makeCanvas(TILE, TILE);
    g.fillStyle = this.pal.mid;
    g.fillRect(0, 0, TILE, TILE);
    const img = g.getImageData(0, 0, TILE, TILE);
    const deep = parseInt(this.pal.deep.slice(1), 16);
    const mid = parseInt(this.pal.mid.slice(1), 16);
    const sh = parseInt(this.pal.shallow.slice(1), 16);
    const ch = (v: number, s: number): number => (v >> s) & 255;
    const P = 8; // période du bruit (tuile raccordable)
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const u = (x / TILE) * P;
        const v = (y / TILE) * P;
        // Bruit raccordable : on mélange les 4 coins du tore.
        const n = tileNoise(u, v, P, seed) * 0.65 + tileNoise(u * 2, v * 2, P * 2, seed + 1) * 0.35;
        const t = Math.max(0, Math.min(1, (n - 0.3) * 1.6));
        const a = t < 0.5 ? deep : mid;
        const b = t < 0.5 ? mid : sh;
        const k = t < 0.5 ? t * 2 : (t - 0.5) * 2 * 0.35;
        const i = (y * TILE + x) * 4;
        img.data[i] = ch(a, 16) * (1 - k) + ch(b, 16) * k;
        img.data[i + 1] = ch(a, 8) * (1 - k) + ch(b, 8) * k;
        img.data[i + 2] = ch(a, 0) * (1 - k) + ch(b, 0) * k;
      }
    }
    g.putImageData(img, 0, 0);
    // Coups de pinceau : longues traînées claires et sombres.
    for (let i = 0; i < 140; i++) {
      const x = valueNoise(i, 1, seed) * TILE;
      const y = valueNoise(i, 2, seed) * TILE;
      const len = 30 + valueNoise(i, 3, seed) * 70;
      g.strokeStyle = i % 3 === 0 ? rgba(this.pal.deep, 0.18) : rgba(mix(this.pal.shallow, '#ffffff', 0.3), 0.08);
      g.lineWidth = 2 + valueNoise(i, 4, seed) * 4;
      g.lineCap = 'round';
      for (const [ox, oy] of [[0, 0], [-TILE, 0], [0, -TILE], [-TILE, -TILE], [TILE, 0], [0, TILE]] as const) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(x + ox + len / 2, y + oy - 6, x + ox + len, y + oy);
        g.stroke();
      }
    }
    return c;
  }

  private paintCrests(seed: number): HTMLCanvasElement {
    const { c, g } = makeCanvas(TILE, TILE);
    g.lineCap = 'round';
    const rng = new Rng(seed);
    for (let i = 0; i < 26; i++) {
      const x = rng.range(0, TILE);
      const y = rng.range(0, TILE);
      const w = rng.range(10, 30);
      g.strokeStyle = rgba(this.pal.foam, rng.range(0.18, 0.4));
      g.lineWidth = rng.range(1, 2.2);
      g.beginPath();
      g.moveTo(x - w, y);
      g.quadraticCurveTo(x - w * 0.2, y - w * 0.28, x + w, y + rng.range(-3, 3));
      g.stroke();
    }
    return c;
  }

  draw(ctx: CanvasRenderingContext2D, cam: Camera, time: number, windAngle: number): void {
    const v = cam.view(40);
    if (!this.pattern) this.pattern = ctx.createPattern(this.tile, 'repeat');
    if (!this.crestPattern) this.crestPattern = ctx.createPattern(this.crest, 'repeat');
    ctx.fillStyle = this.pal.mid;
    ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    if (this.pattern) {
      ctx.save();
      ctx.fillStyle = this.pattern;
      ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
      ctx.restore();
    }
    if (this.crestPattern) {
      // Deux couches de crêtes qui dérivent avec le vent, en fondu alterné.
      for (let k = 0; k < 2; k++) {
        const phase = (time * 0.25 + k * 0.5) % 1;
        const drift = (time * 14 + k * 200) % TILE;
        ctx.save();
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.7;
        ctx.translate(Math.cos(windAngle) * drift + k * 137, Math.sin(windAngle) * drift + k * 251);
        ctx.fillStyle = this.crestPattern;
        ctx.fillRect(v.x0 - TILE, v.y0 - TILE, v.x1 - v.x0 + TILE * 2, v.y1 - v.y0 + TILE * 2);
        ctx.restore();
      }
    }
  }

  /** Assombrit le large au-delà des limites navigables. */
  drawBounds(ctx: CanvasRenderingContext2D, size: number): void {
    ctx.save();
    ctx.strokeStyle = rgba(this.pal.deep, 0.85);
    ctx.lineWidth = 260;
    ctx.strokeRect(-130 + 20, -130 + 20, size + 260 - 40, size + 260 - 40);
    ctx.strokeStyle = rgba(this.pal.foam, 0.12);
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 22]);
    ctx.strokeRect(60, 60, size - 120, size - 120);
    ctx.restore();
  }
}

function tileNoise(u: number, v: number, p: number, seed: number): number {
  const fx = u / p;
  const fy = v / p;
  const a = valueNoise(u, v, seed);
  const b = valueNoise(u - p, v, seed);
  const c = valueNoise(u, v - p, seed);
  const d = valueNoise(u - p, v - p, seed);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

export { TAU };
