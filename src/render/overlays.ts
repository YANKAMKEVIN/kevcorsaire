import { TAU, clamp, dist } from '../core/math';
import type { Ship, World } from '../sim/types';
import type { Camera } from './camera';
import type { Particles } from './particles';

/** Ambiance par mer : grains de tempête, brume, teinte de couleur. */
export function drawOverlays(ctx: CanvasRenderingContext2D, cam: Camera, world: World, dpr: number, fx: Particles, dt: number): void {
  const v = cam.view(40);
  if (world.sea.hazard === 'tempete') {
    for (const h of world.hazards) {
      const g = ctx.createRadialGradient(h.x, h.y, h.r * 0.2, h.x, h.y, h.r * 1.2);
      g.addColorStop(0, 'rgba(20, 28, 40, 0.45)');
      g.addColorStop(1, 'rgba(20, 28, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r * 1.2, 0, TAU);
      ctx.fill();
      if (h.x > v.x0 - h.r && h.x < v.x1 + h.r && h.y > v.y0 - h.r && h.y < v.y1 + h.r) {
        for (let i = 0; i < 6; i++) {
          const a = Math.random() * TAU;
          const r = Math.random() * h.r;
          fx.add('pluie', h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, Math.cos(world.wind.angle) * 120 + 40, 380, 0.25, 1);
        }
      }
    }
    if (Math.random() < dt * 0.08) {
      ctx.fillStyle = 'rgba(230, 240, 255, 0.35)';
      ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    }
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = world.sea.palette.tint;
  ctx.fillRect(0, 0, cam.w, cam.h);
  if (world.sea.hazard === 'brume') {
    const p = world.ships[0];
    const c = p ? cam.toScreen(p.x, p.y) : { x: cam.w / 2, y: cam.h / 2 };
    const r = Math.max(cam.w, cam.h);
    const g = ctx.createRadialGradient(c.x, c.y, r * 0.18, c.x, c.y, r * 0.62);
    g.addColorStop(0, 'rgba(150, 175, 205, 0)');
    g.addColorStop(1, 'rgba(150, 175, 205, 0.78)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cam.w, cam.h);
  }
  // Vignette douce.
  const vg = ctx.createRadialGradient(cam.w / 2, cam.h / 2, Math.min(cam.w, cam.h) * 0.45, cam.w / 2, cam.h / 2, Math.max(cam.w, cam.h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(5, 10, 20, 0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, cam.w, cam.h);
}

function arrow(ctx: CanvasRenderingContext2D, cam: Camera, x: number, y: number, color: string, label: string): void {
  const s = cam.toScreen(x, y);
  const m = 46;
  if (s.x > m && s.x < cam.w - m && s.y > m + 30 && s.y < cam.h - m - 80) return;
  const cx = cam.w / 2;
  const cy = cam.h / 2;
  const a = Math.atan2(s.y - cy, s.x - cx);
  const ex = clamp(cx + Math.cos(a) * 2000, m, cam.w - m);
  const ey = clamp(cy + Math.sin(a) * 2000, m + 50, cam.h - m - 110);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.fillStyle = 'rgba(10, 14, 26, 0.6)';
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, TAU);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = '800 13px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(25, 0);
  ctx.lineTo(17, -6);
  ctx.lineTo(17, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Flèches en bord d'écran vers le port, le capitaine et les trésors révélés. */
export function drawIndicators(ctx: CanvasRenderingContext2D, cam: Camera, world: World, player: Ship): void {
  arrow(ctx, cam, world.sea.port.x, world.sea.port.y, '#ffe9a6', '⚓');
  const boss = world.ships.find((s) => s.kind === 'boss' && s.sinking < 0);
  if (boss) arrow(ctx, cam, boss.x, boss.y, '#ff7a5c', '☠');
  for (const t of world.treasures) if (t.revealed && !t.found && dist(t, player) < 2400) arrow(ctx, cam, t.x, t.y, '#ff6b5a', 'X');
}
