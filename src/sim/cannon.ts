import { angleDiff, dist } from '../core/math';
import { AMMO } from '../data/ammo';
import { isLand } from './geo';
import { pointInHull } from './ship';
import type { Ship, Side, World } from './types';

/** Angle de tir d'un flanc : bâbord à gauche du cap, tribord à droite. */
export const sideAngle = (ship: Ship, side: Side): number => ship.heading + (side === 'tribord' ? Math.PI / 2 : -Math.PI / 2);

/** Portée effective de la munition chargée. */
export const shipRange = (ship: Ship): number => AMMO[ship.ammo].range * (ship.fixed ? 1.15 : 1);

export function canFire(ship: Ship, side: Side): boolean {
  return ship.sinking < 0 && ship.reload[side] <= 0 && ship.crew > 0 && ship.stats.guns > 0;
}

/** La cible est-elle dans l'arc de tir de ce flanc et à portée ? */
export function inArc(ship: Ship, target: Ship, side: Side, tolerance = 0.32, rangeMult = 1): boolean {
  const d = dist(ship, target);
  if (d > shipRange(ship) * rangeMult + target.stats.length * 0.3) return false;
  if (ship.fixed) return true;
  const a = Math.atan2(target.y - ship.y, target.x - ship.x);
  // Tolérance élargie de près : la coque adverse couvre un angle plus grand.
  const extra = Math.atan2(target.stats.length * 0.4, Math.max(d, 1));
  return Math.abs(angleDiff(sideAngle(ship, side), a)) <= tolerance + extra;
}

/** Tire une bordée. Retourne le nombre de boulets lancés. */
export function fire(world: World, ship: Ship, side: Side, aimAt?: { x: number; y: number }): number {
  if (!canFire(ship, side)) return 0;
  const ammo = AMMO[ship.ammo];
  const crewRatio = Math.min(1, ship.crew / (ship.stats.crewMax * 0.4));
  const guns = Math.max(1, Math.round(ship.stats.guns * (0.5 + 0.5 * crewRatio)));
  const base = ship.fixed && aimAt ? Math.atan2(aimAt.y - ship.y, aimAt.x - ship.x) : sideAngle(ship, side);
  const c = Math.cos(ship.heading);
  const s = Math.sin(ship.heading);
  const vx0 = c * ship.speed * 0.6;
  const vy0 = s * ship.speed * 0.6;
  for (let i = 0; i < guns; i++) {
    const t = guns === 1 ? 0 : i / (guns - 1) - 0.5;
    const along = ship.fixed ? 0 : t * ship.stats.length * 0.7;
    const out = ship.stats.beam * 0.5;
    const ox = ship.x + c * along + Math.cos(base) * out;
    const oy = ship.y + s * along + Math.sin(base) * out;
    const a = base + world.rng.range(-ammo.spread, ammo.spread) + (ship.fixed ? t * 0.12 : 0);
    const sp = ammo.speed * world.rng.range(0.94, 1.06);
    const life = (ammo.range * (ship.fixed ? 1.15 : 1)) / sp * world.rng.range(0.92, 1.05);
    world.balls.push({ x: ox, y: oy, vx: Math.cos(a) * sp + vx0, vy: Math.sin(a) * sp + vy0, life, maxLife: life, ammo: ship.ammo, team: ship.team, owner: ship.id, dmg: ship.stats.dmg });
  }
  ship.reload[side] = ship.stats.reload * ammo.reload * world.rng.range(0.97, 1.03);
  world.events.push({ t: 'tir', x: ship.x, y: ship.y, side, ship: ship.id, count: guns, heading: base });
  return guns;
}

/** Applique les dégâts d'un projectile à un navire. */
export function applyHit(world: World, target: Ship, ammoId: keyof typeof AMMO, mult: number): void {
  const ammo = AMMO[ammoId];
  const armor = target.boss === 'souverain' && ammoId === 'boulet' ? 0.8 : 1;
  target.hull = Math.max(0, target.hull - ammo.hull * mult * armor);
  target.sails = Math.max(0, target.sails - ammo.sails * mult);
  target.crew = Math.max(0, target.crew - ammo.crew * mult * world.rng.range(0.6, 1.4));
  target.hitFlash = 0.25;
  if (ammoId === 'boulet' && target.fire <= 0 && world.rng.chance(0.035)) {
    target.fire = 4;
    world.events.push({ t: 'brulure', ship: target.id });
  }
}

/** Avance les boulets ; gère impacts, éclaboussures et coups sur la roche. */
export function updateBalls(world: World, dt: number, onHit: (target: Ship, owner: number) => void): void {
  const keep = [];
  for (const b of world.balls) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let done = false;
    // Les boulets ne touchent qu'en fin de trajectoire basse : on ignore le premier dixième (sortie de bouche).
    if (b.life < b.maxLife * 0.92) {
      for (const s of world.ships) {
        if (s.team === b.team || s.sinking >= 0) continue;
        if (!pointInHull(s, b.x, b.y, 3)) continue;
        applyHit(world, s, b.ammo, b.dmg);
        world.events.push({ t: 'impact', x: b.x, y: b.y, ship: s.id, ammo: b.ammo, team: s.team });
        onHit(s, b.owner);
        done = true;
        break;
      }
    }
    if (!done && isLand(world, b.x, b.y)) {
      world.events.push({ t: 'roche', x: b.x, y: b.y });
      done = true;
    }
    if (!done && b.life <= 0) {
      world.events.push({ t: 'plouf', x: b.x, y: b.y });
      done = true;
    }
    if (!done) keep.push(b);
  }
  world.balls = keep;
}
