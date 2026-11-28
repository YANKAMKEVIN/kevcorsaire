import { dist } from '../core/math';
import type { EnemyKind } from '../data/enemies';
import { ENEMIES } from '../data/enemies';
import { GOOD_ORDER, emptyCargo } from '../data/goods';
import { updateAi } from './ai';
import { fire, updateBalls } from './cannon';
import { collideIslands, collideShips, moveShip } from './ship';
import { addEnemy, spawnPoint } from './spawn';
import type { Controls, Ship, World } from './types';
import { updateWind } from './wind';

export const DT = 1 / 60;

export function playerOf(world: World): Ship | null {
  const p = world.ships[0];
  return p && p.kind === 'joueur' ? p : null;
}

/** Navires « de patrouille » comptant dans la limite d'apparition. */
const patrols = (world: World): number => world.ships.filter((s) => s.team === 'ennemi' && s.sinking < 0 && (s.kind === 'marchand' || s.kind === 'garde' || s.kind === 'corsaire')).length;

function spawnPatrols(world: World, player: Ship | null, dt: number): void {
  world.spawnTimer -= dt;
  if (world.spawnTimer > 0) return;
  world.spawnTimer = world.bossState === 'actif' ? 10 : 6;
  if (patrols(world) >= world.sea.maxEnemies - (world.bossState === 'actif' ? 1 : 0)) return;
  const total = world.sea.spawns.reduce((s, e) => s + e.weight, 0);
  let roll = world.rng.range(0, total);
  let kind: EnemyKind = 'marchand';
  for (const e of world.sea.spawns) {
    roll -= e.weight;
    if (roll <= 0) {
      kind = e.kind;
      break;
    }
  }
  const p = spawnPoint(world, player?.x ?? world.sea.start.x, player?.y ?? world.sea.start.y);
  if (p) addEnemy(world, kind, p.x, p.y);
}

function applyControls(world: World, ship: Ship, c: Controls): void {
  ship.rudder = c.rudder;
  ship.sailTarget = Math.max(0, Math.min(2, Math.round(c.sail)));
  if (c.fire === 'babord' || c.fire === 'deux') fire(world, ship, 'babord');
  if (c.fire === 'tribord' || c.fire === 'deux') fire(world, ship, 'tribord');
}

function hazards(world: World, ship: Ship, dt: number): void {
  for (const h of world.hazards) {
    const d = dist(ship, h);
    if (d > h.r) continue;
    if (world.sea.hazard === 'tempete') {
      ship.x += Math.cos(world.wind.angle) * 30 * dt;
      ship.y += Math.sin(world.wind.angle) * 30 * dt;
      if (ship.sail > 1.5) ship.sails = Math.max(0, ship.sails - 1.2 * dt);
    } else if (world.sea.hazard === 'lave') {
      ship.hull = Math.max(0, ship.hull - 7 * dt);
      if (world.rng.chance(dt * 0.15)) ship.fire = Math.max(ship.fire, 2);
    }
  }
}

function sink(world: World, ship: Ship): void {
  ship.sinking = 3;
  ship.speed *= 0.3;
  world.events.push({ t: 'coule', ship: ship.id, x: ship.x, y: ship.y, team: ship.team, kind: ship.kind });
  if (ship.team !== 'ennemi') return;
  world.sunk += ship.kind === 'brulot' ? 0 : 1;
  if (ship.kind === 'marchand' || ship.kind === 'garde' || ship.kind === 'corsaire' || ship.kind === 'fort') world.renownGained += ENEMIES[ship.kind].renown;
  if (ship.kind === 'boss') world.bossState = 'vaincu';
  if (ship.gold > 0 || GOOD_ORDER.some((g) => ship.cargo[g] > 0)) {
    // Une partie de la cargaison coule avec le navire, le reste flotte dans une caisse.
    const cargo = emptyCargo();
    for (const g of GOOD_ORDER) cargo[g] = Math.floor(ship.cargo[g] * 0.6);
    world.crates.push({ id: world.nextId++, x: ship.x, y: ship.y, gold: Math.round(ship.gold * 0.7), cargo, life: 45 });
  }
}

function collect(world: World, player: Ship): void {
  const keep = [];
  for (const c of world.crates) {
    if (dist(c, player) < player.stats.length * 0.6 + 26) {
      world.loot.gold += c.gold;
      let goods = 0;
      for (const g of GOOD_ORDER) {
        world.loot.cargo[g] += c.cargo[g];
        goods += c.cargo[g];
      }
      world.events.push({ t: 'butin', gold: c.gold, goods, x: c.x, y: c.y });
    } else if (c.life > 0) keep.push(c);
  }
  world.crates = keep;
  for (const t of world.treasures) {
    if (!t.revealed || t.found || dist(t, player) > player.stats.length * 0.5 + 34) continue;
    t.found = true;
    world.loot.gold += t.gold;
    world.events.push({ t: 'tresor', gold: t.gold, x: t.x, y: t.y });
  }
}

/** Avance la simulation d'une image. */
export function step(world: World, controls: Controls | null, dt = DT): void {
  world.time += dt;
  world.frame++;
  world.boardCooldown = Math.max(0, world.boardCooldown - dt);
  updateWind(world, dt);
  const player = playerOf(world);
  if (player && controls && player.sinking < 0) applyControls(world, player, controls);
  for (const s of world.ships) if (s.team === 'ennemi') updateAi(s, world, player, dt);
  for (const s of world.ships) {
    s.reload.babord = Math.max(0, s.reload.babord - dt);
    s.reload.tribord = Math.max(0, s.reload.tribord - dt);
    s.hitFlash = Math.max(0, s.hitFlash - dt);
    if (s.fire > 0) {
      s.fire -= dt;
      s.hull = Math.max(0, s.hull - 3 * dt);
    }
    if (s.sinking >= 0) {
      s.sinking = Math.max(0, s.sinking - dt);
      s.speed *= 0.98;
    }
    moveShip(s, world, dt);
    if (s.sinking < 0) {
      hazards(world, s, dt);
      collideIslands(s, world);
    }
  }
  collideShips(world);
  updateBalls(world, dt, () => undefined);
  for (const s of world.ships) if (s.sinking < 0 && s.hull <= 0) sink(world, s);
  world.ships = world.ships.filter((s) => s.sinking !== 0 || s.kind === 'joueur');
  for (const c of world.crates) c.life -= dt;
  if (player && player.sinking < 0) collect(world, player);
  for (const h of world.hazards) {
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    if (h.x < 300 || h.x > world.sea.size - 300) h.vx *= -1;
    if (h.y < 300 || h.y > world.sea.size - 300) h.vy *= -1;
  }
  spawnPatrols(world, player, dt);
}
