import { TAU, dist } from '../core/math';
import type { BossId, EnemyKind } from '../data/enemies';
import { BOSSES, ENEMIES } from '../data/enemies';
import type { Cargo } from '../data/goods';
import { emptyCargo } from '../data/goods';
import type { ShipClassId } from '../data/ships';
import type { UpgradeLevels } from '../data/upgrades';
import { isLand } from './geo';
import { enemyStats, playerStats } from './stats';
import type { AiState, Ship, World } from './types';
import { freeWaterNear } from './world';

export interface PlayerShipSpec {
  cls: ShipClassId;
  upgrades: UpgradeLevels;
  hull: number;
  sails: number;
  crew: number;
}

function baseShip(world: World, partial: Omit<Ship, 'id' | 'speed' | 'rudder' | 'sail' | 'reload' | 'sinking' | 'fire' | 'hitFlash'>): Ship {
  return { ...partial, id: world.nextId++, speed: 0, rudder: 0, sail: partial.sailTarget, reload: { babord: 0, tribord: 0 }, sinking: -1, fire: 0, hitFlash: 0 };
}

export function addPlayer(world: World, spec: PlayerShipSpec, x: number, y: number, heading: number): Ship {
  const stats = playerStats(spec.cls, spec.upgrades);
  const ship = baseShip(world, {
    team: 'joueur', kind: 'joueur', boss: null, name: 'L’Effrontée', cls: spec.cls, stats, x, y, heading,
    sailTarget: 1, hull: Math.min(spec.hull, stats.hullMax), sails: Math.min(spec.sails, stats.sailsMax), crew: Math.min(spec.crew, stats.crewMax),
    ammo: 'boulet', ai: null, gold: 0, cargo: emptyCargo(), style: { charge: 1, feinte: 1, riposte: 1 },
    colors: { sail: '#f3e6c8', hull: '#7a3b22', flag: '#c8312b' }, fixed: false,
  });
  world.ships.unshift(ship);
  return ship;
}

function ai(kind: AiState['kind'], x: number, y: number, range: number): AiState {
  return { kind, mode: 'errance', timer: 0, wx: x, wy: y, want: 0, side: 'tribord', special: 6, phase: 0, range };
}

function rollCargo(world: World, kind: EnemyKind): Cargo {
  const c = emptyCargo();
  const def = ENEMIES[kind];
  const n = kind === 'marchand' ? world.rng.int(6, 14) : world.rng.int(0, 5);
  for (let i = 0; i < n && def.cargo.length > 0; i++) c[world.rng.pick(def.cargo)]++;
  return c;
}

export function addEnemy(world: World, kind: EnemyKind, x: number, y: number, heading = world.rng.range(0, TAU)): Ship {
  const def = ENEMIES[kind];
  const p = world.sea.power;
  const stats = enemyStats(def.cls, p, def.hullMult);
  if (kind === 'marchand') stats.speed *= 0.78;
  if (kind === 'fort') {
    stats.speed = 0;
    stats.guns = 3;
    stats.reload *= 1.6;
    stats.dmg *= 0.8;
  }
  const range = kind === 'corsaire' ? 230 : kind === 'garde' ? 260 : 300;
  const ship = baseShip(world, {
    team: 'ennemi', kind, boss: null, name: def.name, cls: def.cls, stats, x, y, heading,
    sailTarget: kind === 'fort' ? 0 : 1, hull: stats.hullMax, sails: stats.sailsMax, crew: stats.crewMax,
    ammo: def.ammo, ai: ai(def.ai, x, y, range), gold: Math.round(world.rng.range(def.gold[0], def.gold[1]) * (1.2 + 0.5 * world.sea.id)), cargo: rollCargo(world, kind),
    style: def.style, colors: { sail: def.sail, hull: def.hullColor, flag: def.flag }, fixed: kind === 'fort',
  });
  world.ships.push(ship);
  return ship;
}

export function addBoss(world: World, id: BossId): Ship {
  const def = BOSSES[id];
  const pos = freeWaterNear(world, world.sea.lair.x, world.sea.lair.y, world.rng, 120);
  const stats = enemyStats(def.cls, world.sea.power, def.hullMult, def.gunsBonus);
  stats.reload *= id === 'souverain' ? 0.95 : 0.85;
  stats.dmg *= 1.1;
  const ship = baseShip(world, {
    team: 'ennemi', kind: 'boss', boss: id, name: def.ship, cls: def.cls, stats, x: pos.x, y: pos.y, heading: world.rng.range(0, TAU),
    sailTarget: 2, hull: stats.hullMax, sails: stats.sailsMax, crew: stats.crewMax, ammo: def.ammo,
    ai: ai(def.ai, pos.x, pos.y, id === 'croc' ? 120 : 270), gold: def.gold, cargo: emptyCargo(), style: def.style,
    colors: { sail: def.sail, hull: def.hullColor, flag: def.flag }, fixed: false,
  });
  world.ships.push(ship);
  world.bossState = 'actif';
  world.events.push({ t: 'boss', boss: id });
  return ship;
}

/** Fortins posés sur la côte d'îles éloignées du départ et du port. */
export function addForts(world: World): void {
  const { sea } = world;
  const candidates = world.islands.filter((i) => i.kind === 'ile' && dist(i, sea.start) > 700 && dist(i, sea.port) > 600);
  for (let n = 0; n < sea.forts && candidates.length > 0; n++) {
    const idx = world.rng.int(0, candidates.length - 1);
    const isl = candidates.splice(idx, 1)[0];
    if (!isl) break;
    const a = world.rng.range(0, TAU);
    addEnemy(world, 'fort', isl.x + Math.cos(a) * isl.r * 0.55, isl.y + Math.sin(a) * isl.r * 0.55, a);
  }
}

/** Choisit un point d'apparition hors de vue du joueur, en eau libre. */
export function spawnPoint(world: World, avoidX: number, avoidY: number): { x: number; y: number } | null {
  for (let i = 0; i < 40; i++) {
    const x = world.rng.range(200, world.sea.size - 200);
    const y = world.rng.range(200, world.sea.size - 200);
    if (dist({ x, y }, { x: avoidX, y: avoidY }) < 750) continue;
    if (dist({ x, y }, world.sea.port) < 500) continue;
    if (isLand(world, x, y, 110)) continue;
    return { x, y };
  }
  return null;
}
