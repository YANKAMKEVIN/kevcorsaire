import { TAU, dist2 } from '../core/math';
import type { Island, World } from './types';

/** Rayon effectif d'une île dans une direction donnée (interpolation entre secteurs). */
export function islandRadiusAt(isl: Island, angle: number): number {
  const n = isl.shape.length;
  let a = angle % TAU;
  if (a < 0) a += TAU;
  const f = (a / TAU) * n;
  const i = Math.floor(f) % n;
  const j = (i + 1) % n;
  const t = f - Math.floor(f);
  const ri = isl.shape[i] ?? 1;
  const rj = isl.shape[j] ?? 1;
  return isl.r * (ri + (rj - ri) * t);
}

/** Profondeur de pénétration d'un point dans une île (>0 = dedans). */
export function islandPenetration(isl: Island, x: number, y: number, pad = 0): number {
  const dx = x - isl.x;
  const dy = y - isl.y;
  const d2 = dx * dx + dy * dy;
  const maxR = isl.r * 1.25 + pad;
  if (d2 > maxR * maxR) return -1;
  return islandRadiusAt(isl, Math.atan2(dy, dx)) + pad - Math.sqrt(d2);
}

/** Le point est-il sur la terre ferme (ou à moins de pad de la côte) ? */
export function isLand(world: World, x: number, y: number, pad = 0): boolean {
  for (const isl of world.islands) if (islandPenetration(isl, x, y, pad) > 0) return true;
  return false;
}

/** Le point est-il hors des limites navigables ? */
export function outOfBounds(world: World, x: number, y: number, margin = 0): boolean {
  const s = world.sea.size;
  return x < margin || y < margin || x > s - margin || y > s - margin;
}

/** Plus proche île d'un point (pour les tests et l'IA). */
export function nearestIsland(world: World, x: number, y: number): Island | null {
  let best: Island | null = null;
  let bd = Infinity;
  for (const isl of world.islands) {
    const d = dist2(isl, { x, y });
    if (d < bd) {
      bd = d;
      best = isl;
    }
  }
  return best;
}
