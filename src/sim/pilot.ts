import { angleDiff, clamp, dist } from '../core/math';
import { isLand, outOfBounds } from './geo';
import type { Ship, Side, World } from './types';
import { sailEfficiency } from './wind';
import { canFire, inArc } from './cannon';

const PROBES: ReadonlyArray<readonly [number, number]> = [
  [70, 1.4],
  [150, 1],
  [250, 0.6],
  [360, 0.3],
];

/** Pénalité d'obstacle sur un cap (0 = dégagé). */
export function obstacleScore(ship: Ship, world: World, heading: number): number {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  const pad = ship.stats.beam * 0.7 + 14;
  let score = 0;
  for (const [d, w] of PROBES) {
    const reach = d + ship.stats.length * 0.4;
    const x = ship.x + c * reach;
    const y = ship.y + s * reach;
    if (outOfBounds(world, x, y, 80) || isLand(world, x, y, pad)) score += w;
  }
  return score;
}

/**
 * Choisit le meilleur cap proche du cap désiré : compromis entre direction voulue,
 * efficacité au vent (louvoyage automatique) et obstacles.
 */
export function chooseHeading(ship: Ship, world: World, desired: number, windWeight = 0.9): number {
  let best = desired;
  let bestScore = -Infinity;
  for (let k = -6; k <= 6; k++) {
    const h = desired + k * 0.3;
    const align = Math.cos(angleDiff(desired, h));
    const eff = sailEfficiency(h, world.wind);
    const turnCost = Math.abs(angleDiff(ship.heading, h)) * 0.08;
    const score = align * 1.2 + eff * windWeight - obstacleScore(ship, world, h) * 2.4 - turnCost;
    if (score > bestScore) {
      bestScore = score;
      best = h;
    }
  }
  return best;
}

/** Barre vers un cap. */
export function rudderTo(ship: Ship, heading: number): number {
  return clamp(angleDiff(ship.heading, heading) * 2.2, -1, 1);
}

/** Position anticipée d'une cible après t secondes. */
export function lead(target: Ship, t: number): { x: number; y: number } {
  return { x: target.x + Math.cos(target.heading) * target.speed * t, y: target.y + Math.sin(target.heading) * target.speed * t };
}

/** Cap pour présenter un flanc à la cible, en se rapprochant ou en s'écartant de la distance voulue. */
export function broadsideHeading(ship: Ship, target: Ship, range: number, side: Side): number {
  const d = dist(ship, target);
  const toT = Math.atan2(target.y - ship.y, target.x - ship.x);
  // Si la cible doit être à tribord (droite), on navigue à toT - 90°.
  const sign = side === 'tribord' ? -1 : 1;
  const offset = d > range * 2 ? 0.25 : d > range * 1.15 ? 0.95 : d < range * 0.6 ? 2.0 : Math.PI / 2;
  return toT + sign * offset;
}

/** Côté le plus naturel pour présenter la bordée. */
export function bestSide(ship: Ship, target: Ship): Side {
  const toT = Math.atan2(target.y - ship.y, target.x - ship.x);
  return angleDiff(ship.heading, toT) > 0 ? 'tribord' : 'babord';
}

/** Tire sur la cible avec les flancs prêts et bien orientés. */
export function fireIfAligned(ship: Ship, target: Ship, tolerance: number, fireFn: (side: Side) => void): void {
  for (const side of ['babord', 'tribord'] as const) {
    if (canFire(ship, side) && inArc(ship, target, side, tolerance)) fireFn(side);
  }
}
