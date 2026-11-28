import { clamp, lerp } from '../core/math';

/** Caméra 2D : suit le navire avec une avance dans le sens de la marche. */
export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  w = 1;
  h = 1;
  shake = 0;
  private sx = 0;
  private sy = 0;

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    // On veut voir environ 820 px-monde sur le grand côté et 470 sur le petit.
    this.zoom = clamp(Math.min(w / 820, h / 420), 0.5, 1.6);
  }

  follow(x: number, y: number, heading: number, speed: number, dt: number, snap = false): void {
    const ahead = Math.min(220, speed * 1.2);
    const tx = x + Math.cos(heading) * ahead;
    const ty = y + Math.sin(heading) * ahead;
    const k = snap ? 1 : 1 - Math.exp(-dt * 2.6);
    this.x = lerp(this.x, tx, k);
    this.y = lerp(this.y, ty, k);
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const s = this.shake * this.shake * 14;
    this.sx = (Math.random() * 2 - 1) * s;
    this.sy = (Math.random() * 2 - 1) * s;
  }

  addShake(v: number): void {
    this.shake = Math.min(1, this.shake + v);
  }

  /** Applique la transformation monde → écran. */
  apply(ctx: CanvasRenderingContext2D, dpr: number): void {
    const z = this.zoom * dpr;
    ctx.setTransform(z, 0, 0, z, (this.w / 2) * dpr - (this.x + this.sx) * z, (this.h / 2) * dpr - (this.y + this.sy) * z);
  }

  /** Rectangle visible en coordonnées monde (avec marge). */
  view(margin = 0): { x0: number; y0: number; x1: number; y1: number } {
    const hw = this.w / 2 / this.zoom + margin;
    const hh = this.h / 2 / this.zoom + margin;
    return { x0: this.x - hw, y0: this.y - hh, x1: this.x + hw, y1: this.y + hh };
  }

  toScreen(x: number, y: number): { x: number; y: number } {
    return { x: (x - this.x) * this.zoom + this.w / 2, y: (y - this.y) * this.zoom + this.h / 2 };
  }
}
