import { TAU, angleDiff, dist } from '../core/math';
import type { AmmoId } from '../data/ammo';
import { AMMO } from '../data/ammo';
import { fire, inArc, shipRange } from './cannon';
import { isLand } from './geo';
import { bestSide, broadsideHeading, chooseHeading, fireIfAligned, lead, rudderTo } from './pilot';
import { addEnemy } from './spawn';
import type { Ship, World } from './types';

/** Portée de détection (réduite dans la brume). */
export const detectRange = (world: World, ship: Ship): number => {
  const base = ship.kind === 'boss' ? 1400 : ship.kind === 'fort' ? 430 : 650;
  return world.sea.hazard === 'brume' && ship.kind !== 'boss' ? base * 0.65 : base;
};

function newWaypoint(ship: Ship, world: World): void {
  const ai = ship.ai;
  if (!ai) return;
  for (let i = 0; i < 20; i++) {
    const a = world.rng.range(0, TAU);
    const r = world.rng.range(300, 900);
    const x = ship.x + Math.cos(a) * r;
    const y = ship.y + Math.sin(a) * r;
    if (x < 200 || y < 200 || x > world.sea.size - 200 || y > world.sea.size - 200 || isLand(world, x, y, 90)) continue;
    ai.wx = x;
    ai.wy = y;
    return;
  }
}

function setAmmo(ship: Ship, ammo: AmmoId): void {
  ship.ammo = ammo;
}

function reinforce(world: World, boss: Ship, kind: 'garde' | 'corsaire', n: number): void {
  for (let i = 0; i < n; i++) {
    const a = boss.heading + (i % 2 === 0 ? 1 : -1) * (Math.PI / 2 + 0.4 * i);
    const x = boss.x + Math.cos(a) * 240;
    const y = boss.y + Math.sin(a) * 240;
    if (isLand(world, x, y, 60)) continue;
    const e = addEnemy(world, kind, x, y, boss.heading);
    world.events.push({ t: 'renfort', ship: e.id });
  }
}

/** Capacités propres aux capitaines. */
function bossSpecial(ship: Ship, world: World, target: Ship | null, dt: number): void {
  const ai = ship.ai;
  if (!ai) return;
  const ratio = ship.hull / ship.stats.hullMax;
  ai.special -= dt;
  switch (ship.boss) {
    case 'saline':
      if (ai.phase === 0 && ratio < 0.55) {
        ai.phase = 1;
        setAmmo(ship, 'boulet');
        reinforce(world, ship, 'garde', 1);
      }
      break;
    case 'croc':
      if (ai.phase === 0 && ratio < 0.5) {
        ai.phase = 1;
        ship.stats.speed *= 1.12;
        ship.stats.turn *= 1.1;
      }
      if (target) setAmmo(ship, dist(ship, target) < 210 ? 'mitraille' : 'boulet');
      break;
    case 'meduse': {
      const alive = world.ships.filter((s) => s.kind === 'brulot' && s.sinking < 0).length;
      if (target && ai.special <= 0 && alive < 3) {
        ai.special = ai.phase === 0 ? 10 : 7;
        const a = ship.heading + Math.PI;
        const x = ship.x + Math.cos(a) * 90;
        const y = ship.y + Math.sin(a) * 90;
        if (!isLand(world, x, y, 30)) world.events.push({ t: 'renfort', ship: addEnemy(world, 'brulot', x, y, a).id });
      }
      if (ai.phase === 0 && ratio < 0.5) ai.phase = 1;
      break;
    }
    case 'souverain':
      if (ai.phase === 0 && target) {
        ai.phase = 1;
        reinforce(world, ship, 'garde', 1);
      } else if (ai.phase === 1 && ratio < 0.5) {
        ai.phase = 2;
        reinforce(world, ship, 'corsaire', 1);
        ship.stats.reload *= 0.8;
      }
      if (target) setAmmo(ship, ai.phase === 2 && Math.floor(world.time / 8) % 2 === 1 ? 'chaine' : 'boulet');
      break;
    default:
      break;
  }
}

/** Fait exploser un brûlot au contact. */
function brulotContact(ship: Ship, world: World, target: Ship): void {
  if (dist(ship, target) > (ship.stats.length + target.stats.length) * 0.42) return;
  const dmg = 30 * world.sea.power;
  target.hull = Math.max(0, target.hull - dmg);
  target.sails = Math.max(0, target.sails - dmg * 0.6);
  target.fire = Math.max(target.fire, 3);
  target.hitFlash = 0.4;
  ship.hull = 0;
  world.events.push({ t: 'explosion', x: ship.x, y: ship.y });
}

/** Rayon de la rade protégée par les batteries du port : les ennemis n'y poursuivent pas. */
export const SAFE_HARBOR = 520;

/** Rayon autour du repaire dans lequel un capitaine attaque d'office. */
export const LAIR_RADIUS = 1000;

/** Un capitaine reste près de son repaire tant qu'on ne vient pas le provoquer. */
export function bossEngaged(ship: Ship, world: World, player: Ship): boolean {
  if (ship.ai && ship.ai.mode === 'chasse') return true;
  return dist(player, world.sea.lair) < LAIR_RADIUS || ship.hull < ship.stats.hullMax * 0.97;
}

/** Met à jour l'IA d'un navire ennemi pour une image. */
export function updateAi(ship: Ship, world: World, player: Ship | null, dt: number): void {
  const ai = ship.ai;
  if (!ai || ship.sinking >= 0) return;
  const target = player && player.sinking < 0 && dist(player, world.sea.port) > SAFE_HARBOR && dist(ship, player) < detectRange(world, ship) && (ship.kind !== 'boss' || bossEngaged(ship, world, player)) ? player : null;
  if (ship.boss) bossSpecial(ship, world, target, dt);
  const shoot = (side: 'babord' | 'tribord'): void => void fire(world, ship, side, target ? lead(target, dist(ship, target) / AMMO[ship.ammo].speed) : undefined);

  if (ai.kind === 'fort') {
    if (target) {
      const side = ship.reload.babord <= ship.reload.tribord ? 'babord' : 'tribord';
      if (inArc(ship, target, side)) shoot(side);
    }
    return;
  }
  if (ai.kind === 'brulot') {
    ai.special -= dt;
    if (ai.special < -25) ship.hull = 0;
    if (target) {
      ai.want = chooseHeading(ship, world, Math.atan2(lead(target, 0.6).y - ship.y, lead(target, 0.6).x - ship.x), 0.2);
      ship.sailTarget = 2;
      brulotContact(ship, world, target);
    }
    ship.rudder = rudderTo(ship, ai.want);
    return;
  }

  ai.timer -= dt;
  if (ai.timer <= 0) {
    ai.timer = 0.22;
    if (!target) {
      ai.mode = 'errance';
      if (Math.hypot(ai.wx - ship.x, ai.wy - ship.y) < 140 || isLand(world, ai.wx, ai.wy, 60)) newWaypoint(ship, world);
      if (ship.kind === 'boss' && dist({ x: ai.wx, y: ai.wy }, world.sea.lair) > 450) {
        ai.wx = world.sea.lair.x + world.rng.range(-300, 300);
        ai.wy = world.sea.lair.y + world.rng.range(-300, 300);
      }
      ai.want = chooseHeading(ship, world, Math.atan2(ai.wy - ship.y, ai.wx - ship.x));
      ship.sailTarget = 1;
    } else if (ai.kind === 'marchand' || (ship.kind === 'garde' && ship.hull < ship.stats.hullMax * 0.2)) {
      ai.mode = 'fuite';
      const away = Math.atan2(ship.y - target.y, ship.x - target.x);
      ai.want = chooseHeading(ship, world, away, 1.3);
      ship.sailTarget = 2;
    } else {
      ai.mode = 'chasse';
      const d = dist(ship, target);
      if (ai.kind === 'croc' && (ship.reload.babord > 0.5 && ship.reload.tribord > 0.5)) {
        // Le Borgne fonce pour éperonner pendant que ses canons rechargent.
        const p = lead(target, Math.min(1.5, d / 200));
        ai.want = chooseHeading(ship, world, Math.atan2(p.y - ship.y, p.x - ship.x), 0.3);
        ship.sailTarget = 2;
      } else {
        if (Math.abs(angleDiff(ship.heading, ai.want)) < 0.5 || d > ai.range * 1.6) ai.side = bestSide(ship, target);
        const range = Math.min(ai.range, shipRange(ship) * 0.85);
        ai.want = chooseHeading(ship, world, broadsideHeading(ship, target, range, ai.side), 0.6);
        ship.sailTarget = d > range * 1.5 ? 2 : 1;
      }
    }
  }
  ship.rudder = rudderTo(ship, ai.want);
  if (target) {
    const tol = ship.kind === 'boss' ? 0.2 : 0.16;
    if (ai.kind === 'souverain') {
      for (const side of ['babord', 'tribord'] as const) if (inArc(ship, target, side, tol)) shoot(side);
    } else fireIfAligned(ship, target, tol, shoot);
  }
}
