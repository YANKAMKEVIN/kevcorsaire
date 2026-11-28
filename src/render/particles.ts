import { TAU } from '../core/math';

export type ParticleKind = 'fumee' | 'gerbe' | 'eclat' | 'feu' | 'sillage' | 'etincelle' | 'braise' | 'pluie';

interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  rot: number;
  vr: number;
}

const MAX = 900;

/** Système de particules à tableau fixe (pas d'allocation en jeu). */
export class Particles {
  private list: Particle[] = [];
  private cap = MAX;

  setBudget(low: boolean): void {
    this.cap = low ? 380 : MAX;
  }

  add(kind: ParticleKind, x: number, y: number, vx: number, vy: number, life: number, size: number): void {
    if (this.list.length >= this.cap) {
      if (kind === 'sillage') return;
      this.list.shift();
    }
    this.list.push({ kind, x, y, vx, vy, life, max: life, size, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 6 });
  }

  burst(kind: ParticleKind, x: number, y: number, n: number, speed: number, life: number, size: number, dir = 0, spread = TAU): void {
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * spread;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.add(kind, x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8));
    }
  }

  update(dt: number, windX: number, windY: number): void {
    const keep: Particle[] = [];
    for (const p of this.list) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'fumee' || p.kind === 'feu' || p.kind === 'braise') {
        p.vx = p.vx * 0.96 + windX * 18 * dt;
        p.vy = p.vy * 0.96 + windY * 18 * dt;
        p.size += dt * (p.kind === 'fumee' ? 16 : 4);
      } else {
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
      keep.push(p);
    }
    this.list = keep;
  }

  get count(): number {
    return this.list.length;
  }

  /** Couche basse (sur l'eau) : sillages, gerbes. */
  drawLow(ctx: CanvasRenderingContext2D, foam: string): void {
    for (const p of this.list) {
      const t = p.life / p.max;
      if (p.kind === 'sillage') {
        ctx.globalAlpha = t * 0.5;
        ctx.fillStyle = foam;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, TAU);
        ctx.fill();
      } else if (p.kind === 'gerbe') {
        ctx.globalAlpha = t;
        ctx.strokeStyle = foam;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.8 - t), 0, TAU);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.45 * t, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Couche haute (au-dessus des navires) : fumée, feu, éclats. */
  drawHigh(ctx: CanvasRenderingContext2D): void {
    for (const p of this.list) {
      const t = p.life / p.max;
      switch (p.kind) {
        case 'fumee':
          ctx.globalAlpha = t * 0.55;
          ctx.fillStyle = '#e9e2d6';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, TAU);
          ctx.fill();
          break;
        case 'feu':
          ctx.globalAlpha = t * 0.9;
          ctx.fillStyle = t > 0.6 ? '#fff1a8' : t > 0.3 ? '#ff9b3d' : '#c2402e';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.6), 0, TAU);
          ctx.fill();
          break;
        case 'braise':
        case 'etincelle':
          ctx.globalAlpha = t;
          ctx.fillStyle = p.kind === 'braise' ? '#ffb547' : '#fff3c4';
          ctx.fillRect(p.x - 1.2, p.y - 1.2, 2.4, 2.4);
          break;
        case 'eclat':
          ctx.globalAlpha = Math.min(1, t * 2);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = '#6b3d22';
          ctx.fillRect(-p.size, -p.size * 0.3, p.size * 2, p.size * 0.6);
          ctx.restore();
          break;
        case 'pluie':
          ctx.globalAlpha = 0.35 * t;
          ctx.strokeStyle = '#cfe3f0';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
          ctx.stroke();
          break;
        default:
          break;
      }
    }
    ctx.globalAlpha = 1;
  }
}
