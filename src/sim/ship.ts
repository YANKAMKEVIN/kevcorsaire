import { clamp, wrapAngle } from '../core/math';
import { islandPenetration, islandRadiusAt } from './geo';
import type { Ship, World } from './types';
import { sailEfficiency } from './wind';

/** Fraction de vitesse par niveau de voile (amenées, mi-voile, pleine voile). */
export const SAIL_FACTOR: readonly number[] = [0, 0.58, 1];

/** Vitesse « aux avirons » : on n'est jamais totalement bloqué face au vent. */
export const OAR_SPEED = 16;

/** Vitesse visée par un navire selon le vent, sa voilure et l'état de ses voiles. */
export function targetSpeed(ship: Ship, world: World): number {
  if (ship.fixed || ship.sinking >= 0) return 0;
  const sailLevel = SAIL_FACTOR[Math.round(clamp(ship.sail, 0, 2))] ?? 0;
  const blend = ship.sail - Math.floor(ship.sail);
  const lo = SAIL_FACTOR[Math.floor(ship.sail)] ?? 0;
  const hi = SAIL_FACTOR[Math.ceil(ship.sail)] ?? lo;
  const factor = blend > 0 ? lo + (hi - lo) * blend : sailLevel;
  const health = 0.3 + 0.7 * (ship.sails / ship.stats.sailsMax);
  const crewFactor = 0.6 + 0.4 * Math.min(1, ship.crew / (ship.stats.crewMax * 0.35));
  const v = ship.stats.speed * sailEfficiency(ship.heading, world.wind) * world.wind.strength * factor * health * crewFactor;
  return ship.sailTarget > 0 ? Math.max(v, OAR_SPEED) : v;
}

/** Avance un navire d'un pas : voilure, vitesse, giration, position. */
export function moveShip(ship: Ship, world: World, dt: number): void {
  if (ship.fixed) return;
  ship.sail += clamp(ship.sailTarget - ship.sail, -dt * 1.4, dt * 1.4);
  const target = targetSpeed(ship, world);
  const accel = (ship.speed < target ? 26 : 34) * (120 / ship.stats.length) ** 0.5;
  ship.speed += clamp(target - ship.speed, -accel * dt, accel * dt);
  const grip = clamp(0.32 + (ship.speed / ship.stats.speed) * 0.9, 0.32, 1);
  ship.heading = wrapAngle(ship.heading + clamp(ship.rudder, -1, 1) * ship.stats.turn * grip * dt);
  ship.x += Math.cos(ship.heading) * ship.speed * dt;
  ship.y += Math.sin(ship.heading) * ship.speed * dt;
}

/** Points de contrôle de la coque (proue, milieu, poupe). */
export function hullPoints(ship: Ship): Array<{ x: number; y: number }> {
  const c = Math.cos(ship.heading);
  const s = Math.sin(ship.heading);
  const h = ship.stats.length * 0.45;
  return [
    { x: ship.x + c * h, y: ship.y + s * h },
    { x: ship.x, y: ship.y },
    { x: ship.x - c * h, y: ship.y - s * h },
  ];
}

/** Repousse le navire hors des îles et des bords de carte ; inflige des dégâts d'échouage. */
export function collideIslands(ship: Ship, world: World): void {
  if (ship.fixed) return;
  const pad = ship.stats.beam * 0.5;
  for (const isl of world.islands) {
    for (const p of hullPoints(ship)) {
      const pen = islandPenetration(isl, p.x, p.y, pad);
      if (pen <= 0) continue;
      const a = Math.atan2(p.y - isl.y, p.x - isl.x);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      ship.x += nx * pen;
      ship.y += ny * pen;
      const into = -(Math.cos(ship.heading) * nx + Math.sin(ship.heading) * ny);
      if (into > 0.2 && ship.speed > 40) {
        const dmg = Math.round(ship.speed * 0.06 * into);
        ship.hull = Math.max(0, ship.hull - dmg);
        world.events.push({ t: 'echoue', ship: ship.id, dmg });
      }
      ship.speed *= 0.4;
      // Glisse le long de la côte plutôt que de rester planté.
      const tangent = a + Math.PI / 2;
      const dot = Math.cos(ship.heading - tangent);
      ship.heading = wrapAngle(ship.heading + clamp((dot > 0 ? tangent : tangent + Math.PI) - ship.heading, -0.08, 0.08) * 0.5);
      break;
    }
  }
  const s = world.sea.size;
  const m = 60;
  if (ship.x < m || ship.y < m || ship.x > s - m || ship.y > s - m) {
    ship.x = clamp(ship.x, m, s - m);
    ship.y = clamp(ship.y, m, s - m);
    ship.speed *= 0.6;
  }
}

/** Collisions entre navires : séparation et éperonnage. */
export function collideShips(world: World): void {
  const ships = world.ships;
  for (let i = 0; i < ships.length; i++) {
    const a = ships[i] as Ship;
    if (a.sinking >= 0) continue;
    for (let j = i + 1; j < ships.length; j++) {
      const b = ships[j] as Ship;
      if (b.sinking >= 0) continue;
      const min = (a.stats.length + b.stats.length) * 0.32;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / 2;
      const nx = dx / d;
      const ny = dy / d;
      const wa = a.fixed ? 0 : b.fixed ? 2 : 1;
      const wb = b.fixed ? 0 : a.fixed ? 2 : 1;
      a.x -= nx * push * wa;
      a.y -= ny * push * wa;
      b.x += nx * push * wb;
      b.y += ny * push * wb;
      if (a.team !== b.team) ram(world, a, b, nx, ny);
    }
  }
}

function ram(world: World, a: Ship, b: Ship, nx: number, ny: number): void {
  const va = Math.max(0, Math.cos(a.heading) * nx + Math.sin(a.heading) * ny) * a.speed;
  const vb = Math.max(0, -(Math.cos(b.heading) * nx + Math.sin(b.heading) * ny)) * b.speed;
  const impact = va + vb;
  if (impact < 50) return;
  const bonusA = a.boss === 'croc' ? 1.8 : 1;
  const bonusB = b.boss === 'croc' ? 1.8 : 1;
  const dmgToB = Math.round(va * 0.12 * bonusA * (a.stats.length / b.stats.length) ** 0.5);
  const dmgToA = Math.round(vb * 0.12 * bonusB * (b.stats.length / a.stats.length) ** 0.5);
  b.hull = Math.max(0, b.hull - dmgToB);
  a.hull = Math.max(0, a.hull - dmgToA);
  a.speed *= 0.5;
  b.speed *= 0.5;
  a.hitFlash = b.hitFlash = 0.3;
  world.events.push({ t: 'eperon', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dmg: dmgToA + dmgToB });
}

/** Le point (x, y) est-il dans la coque elliptique du navire ? */
export function pointInHull(ship: Ship, x: number, y: number, pad = 0): boolean {
  const dx = x - ship.x;
  const dy = y - ship.y;
  const c = Math.cos(-ship.heading);
  const s = Math.sin(-ship.heading);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const a = ship.stats.length * 0.5 + pad;
  const b = ship.stats.beam * 0.5 + pad + (ship.fixed ? ship.stats.length * 0.25 : 0);
  return (lx * lx) / (a * a) + (ly * ly) / (b * b) <= 1;
}

export { islandRadiusAt };
