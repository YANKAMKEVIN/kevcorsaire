import { TAU, angleDiff, clamp } from '../core/math';
import type { Ship, Wind } from '../sim/types';
import { mix, rgba } from './canvas';

const MAST_POS: Record<number, readonly number[]> = { 1: [0.08], 2: [0.24, -0.16], 3: [0.3, 0.02, -0.26] };

function hullPath(ctx: CanvasRenderingContext2D, L: number, B: number, inset = 0): void {
  const l = L / 2 - inset;
  const b = B / 2 - inset;
  ctx.beginPath();
  ctx.moveTo(l, 0);
  ctx.bezierCurveTo(l * 0.7, -b * 0.95, l * 0.1, -b, -l * 0.55, -b);
  ctx.quadraticCurveTo(-l, -b * 0.95, -l, -b * 0.55);
  ctx.lineTo(-l, b * 0.55);
  ctx.quadraticCurveTo(-l, b * 0.95, -l * 0.55, b);
  ctx.bezierCurveTo(l * 0.1, b, l * 0.7, b * 0.95, l, 0);
  ctx.closePath();
}

function drawFort(ctx: CanvasRenderingContext2D, s: Ship): void {
  const r = s.stats.length * 0.32;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.arc(6, 8, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8f877a';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#b3aa9a';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    ctx.fillRect(Math.cos(a) * r * 0.86 - 4, Math.sin(a) * r * 0.86 - 4, 8, 8);
  }
  ctx.fillStyle = '#6d665b';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2b2a2c';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, TAU);
  ctx.fill();
}

/** Dessine un navire vu de dessus (repère monde). */
export function drawShip(ctx: CanvasRenderingContext2D, s: Ship, wind: Wind, time: number): void {
  const L = s.stats.length;
  const B = s.stats.beam;
  const sinkT = s.sinking >= 0 ? clamp(s.sinking / 3, 0, 1) : 1;
  ctx.save();
  ctx.translate(s.x, s.y);
  if (s.fixed) {
    drawFort(ctx, s);
    drawFlag(ctx, s, wind, time, 0, 0, 1.2);
    ctx.restore();
    return;
  }
  const bob = Math.sin(time * 1.7 + s.id) * 0.02;
  ctx.rotate(s.heading + bob + (1 - sinkT) * 0.5);
  ctx.globalAlpha = 0.25 + sinkT * 0.75;
  const scale = 0.75 + sinkT * 0.25;
  ctx.scale(scale, scale);
  // Ombre et remous de coque.
  ctx.fillStyle = 'rgba(5, 20, 30, 0.28)';
  hullPath(ctx, L * 1.04, B * 1.15);
  ctx.save();
  ctx.translate(5, 7);
  ctx.fill();
  ctx.restore();
  // Coque.
  const hullCol = s.colors.hull;
  ctx.fillStyle = mix(hullCol, '#000000', 0.25);
  hullPath(ctx, L, B);
  ctx.fill();
  ctx.fillStyle = hullCol;
  hullPath(ctx, L, B, 2);
  ctx.fill();
  // Pont en planches.
  ctx.fillStyle = s.kind === 'brulot' ? '#3a2618' : '#c79b62';
  hullPath(ctx, L, B, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 55, 25, 0.35)';
  ctx.lineWidth = 0.8;
  for (let y = -B / 2 + 8; y < B / 2 - 6; y += 3.6) {
    ctx.beginPath();
    ctx.moveTo(-L / 2 + 6, y);
    ctx.lineTo(L / 2 - 12 - Math.abs(y) * 0.8, y);
    ctx.stroke();
  }
  // Sabords.
  ctx.fillStyle = '#1a120c';
  const guns = s.stats.guns;
  for (let i = 0; i < guns; i++) {
    const x = guns === 1 ? 0 : (i / (guns - 1) - 0.5) * L * 0.62;
    ctx.fillRect(x - 2, -B / 2 + 0.5, 4, 2.6);
    ctx.fillRect(x - 2, B / 2 - 3.1, 4, 2.6);
  }
  // Gaillard arrière et liseré doré des capitaines.
  ctx.fillStyle = mix(hullCol, '#000000', 0.1);
  ctx.fillRect(-L / 2 + 3, -B / 2 + 5, L * 0.18, B - 10);
  if (s.kind === 'boss') {
    ctx.strokeStyle = '#e6b04a';
    ctx.lineWidth = 2;
    hullPath(ctx, L, B, 1.5);
    ctx.stroke();
  }
  // Mâts et voiles.
  const masts = MAST_POS[s.stats.masts] ?? MAST_POS[1] ?? [0];
  const rel = angleDiff(s.heading, wind.angle);
  const yard = clamp(rel * 0.5, -1.15, 1.15);
  const fill = clamp(s.sail / 2, 0, 1);
  const torn = 1 - s.sails / s.stats.sailsMax;
  masts.forEach((m, idx) => drawSail(ctx, s, m * L, B, yard, fill, torn, idx, rel));
  if (s.fire > 0 || s.kind === 'brulot') {
    ctx.fillStyle = rgba('#ff8a3d', 0.35 + Math.sin(time * 20) * 0.15);
    hullPath(ctx, L * 0.7, B * 0.7);
    ctx.fill();
  }
  if (s.hitFlash > 0) {
    ctx.globalAlpha = s.hitFlash * 2.4;
    ctx.fillStyle = '#ffffff';
    hullPath(ctx, L, B);
    ctx.fill();
  }
  ctx.restore();
  if (sinkT > 0.5) drawFlag(ctx, s, wind, time, s.x + Math.cos(s.heading) * L * (masts[0] ?? 0), s.y + Math.sin(s.heading) * L * (masts[0] ?? 0), s.kind === 'boss' ? 1.5 : 1);
}

function drawSail(ctx: CanvasRenderingContext2D, s: Ship, x: number, B: number, yard: number, fill: number, torn: number, idx: number, rel: number): void {
  const span = B * (s.stats.masts === 1 ? 1.5 : 1.75) * (idx === 0 && s.stats.masts > 1 ? 0.88 : 1);
  ctx.save();
  ctx.translate(x, 0);
  ctx.rotate(yard);
  // Le vent gonfle la voile vers l'avant (vent arrière) ou de côté.
  const belly = (6 + fill * 15) * (Math.cos(rel) * 0.4 + 0.7);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.moveTo(3, -span / 2 + 3);
  ctx.quadraticCurveTo(belly + 3, 3, 3, span / 2 + 3);
  ctx.closePath();
  ctx.fill();
  if (fill > 0.05) {
    const grad = ctx.createLinearGradient(0, 0, belly, 0);
    grad.addColorStop(0, mix(s.colors.sail, '#000000', 0.18));
    grad.addColorStop(1, s.colors.sail);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -span / 2);
    ctx.quadraticCurveTo(belly * 1.4, 0, 0, span / 2);
    ctx.closePath();
    ctx.fill();
    if (s.kind === 'joueur' && idx === 0) {
      ctx.fillStyle = '#c8312b';
      ctx.beginPath();
      ctx.moveTo(1, -span * 0.18);
      ctx.quadraticCurveTo(belly * 0.9, 0, 1, span * 0.18);
      ctx.closePath();
      ctx.fill();
    }
    if (torn > 0.25) {
      ctx.fillStyle = 'rgba(30, 20, 15, 0.55)';
      const holes = Math.floor(torn * 6);
      for (let k = 0; k < holes; k++) {
        const t = ((k * 0.37 + idx * 0.19) % 1) - 0.5;
        ctx.beginPath();
        ctx.arc(belly * 0.45, t * span * 0.8, 1.6 + torn * 2, 0, TAU);
        ctx.fill();
      }
    }
  }
  // Vergue.
  ctx.strokeStyle = '#5a3a20';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -span / 2);
  ctx.lineTo(0, span / 2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#4a2e18';
  ctx.beginPath();
  ctx.arc(x, 0, 2.6, 0, TAU);
  ctx.fill();
}

function drawFlag(ctx: CanvasRenderingContext2D, s: Ship, wind: Wind, time: number, x: number, y: number, size: number): void {
  const len = 14 * size;
  const w = 7 * size;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(wind.angle);
  const wave = Math.sin(time * 9 + s.id) * 2.5;
  ctx.fillStyle = s.colors.flag;
  ctx.beginPath();
  ctx.moveTo(0, -w / 2);
  ctx.quadraticCurveTo(len / 2, -w / 2 + wave, len, wave * 0.6);
  ctx.quadraticCurveTo(len / 2, w / 2 + wave, 0, w / 2);
  ctx.closePath();
  ctx.fill();
  if (s.kind === 'joueur') {
    ctx.fillStyle = '#f6ead2';
    ctx.beginPath();
    ctx.arc(len * 0.42, wave * 0.4, w * 0.22, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Barres de vie au-dessus des navires adverses entamés. */
export function drawShipBars(ctx: CanvasRenderingContext2D, s: Ship, boardable: boolean): void {
  if (s.team === 'joueur' || s.sinking >= 0 || s.kind === 'brulot') return;
  const ratio = s.hull / s.stats.hullMax;
  if (ratio >= 0.999 && s.kind !== 'boss' && !boardable) return;
  const w = Math.max(40, s.stats.length * 0.7);
  const x = s.x - w / 2;
  const y = s.y - s.stats.length * 0.55 - 16;
  ctx.fillStyle = 'rgba(10, 12, 20, 0.6)';
  ctx.fillRect(x - 1, y - 1, w + 2, 7);
  ctx.fillStyle = ratio > 0.35 ? '#e8c46a' : '#e0563a';
  ctx.fillRect(x, y, w * ratio, 3);
  ctx.fillStyle = '#8fd0e8';
  ctx.fillRect(x, y + 3.2, w * clamp(s.crew / s.stats.crewMax, 0, 1), 1.8);
  if (boardable) {
    ctx.fillStyle = '#ffd56b';
    ctx.font = '700 12px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('À l’abordage !', s.x, y - 6);
  }
}
