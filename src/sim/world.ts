import { Rng, TAU, dist, valueNoise } from '../core/math';
import type { SeaDef } from '../data/seas';
import { emptyCargo } from '../data/goods';
import { islandPenetration, isLand } from './geo';
import type { HazardZone, Island, Treasure, World } from './types';

function makeShape(rng: Rng, seed: number, rough: number): number[] {
  const n = 18;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const nz = valueNoise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + 5, seed);
    out.push(1 - rough / 2 + nz * rough + rng.range(-0.04, 0.04));
  }
  return out;
}

/** Zones à garder dégagées (départ, port, repaire du capitaine). */
function keepouts(sea: SeaDef): Array<{ x: number; y: number; r: number }> {
  return [
    { x: sea.start.x, y: sea.start.y, r: 260 },
    { x: sea.port.x, y: sea.port.y, r: 200 },
    { x: sea.lair.x, y: sea.lair.y, r: 360 },
  ];
}

export function generateIslands(sea: SeaDef): Island[] {
  const rng = new Rng(sea.seed);
  const islands: Island[] = [];
  // L'île du port, adossée au point d'accostage, côté bord de carte le plus proche.
  const cx = sea.size / 2;
  const cy = sea.size / 2;
  const away = Math.atan2(sea.port.y - cy, sea.port.x - cx);
  islands.push({
    x: sea.port.x + Math.cos(away) * 190,
    y: sea.port.y + Math.sin(away) * 190,
    r: 150,
    shape: makeShape(rng, sea.seed + 7, 0.25),
    kind: 'port',
    seed: sea.seed + 7,
  });
  if (sea.id === 4) {
    const a = Math.atan2(sea.lair.y - cy, sea.lair.x - cx);
    islands.push({ x: sea.lair.x + Math.cos(a) * 300, y: sea.lair.y + Math.sin(a) * 300, r: 170, shape: makeShape(rng, 99, 0.2), kind: 'citadelle', seed: 99 });
  }
  const zones = keepouts(sea);
  let guard = 0;
  while (islands.length < sea.islands + 1 && guard++ < 4000) {
    const reef = rng.chance(0.3);
    const r = reef ? rng.range(40, 75) : rng.range(80, 175);
    const x = rng.range(160, sea.size - 160);
    const y = rng.range(160, sea.size - 160);
    if (zones.some((z) => dist(z, { x, y }) < z.r + r)) continue;
    // Toujours laisser des chenaux larges entre deux îles.
    if (islands.some((o) => dist(o, { x, y }) < o.r * 1.2 + r * 1.2 + 150)) continue;
    const seed = sea.seed * 31 + islands.length;
    islands.push({ x, y, r, shape: makeShape(rng, seed, reef ? 0.5 : 0.38), kind: reef ? 'recif' : 'ile', seed });
  }
  return islands;
}

function placeTreasures(world: World, rng: Rng): Treasure[] {
  const out: Treasure[] = [];
  let guard = 0;
  while (out.length < 3 && guard++ < 2000) {
    const isl = rng.pick(world.islands);
    if (isl.kind !== 'ile') continue;
    const a = rng.range(0, TAU);
    const d = isl.r * 1.25 + 70;
    const x = isl.x + Math.cos(a) * d;
    const y = isl.y + Math.sin(a) * d;
    if (isLand(world, x, y, 40) || x < 120 || y < 120 || x > world.sea.size - 120 || y > world.sea.size - 120) continue;
    if (out.some((t) => dist(t, { x, y }) < 500)) continue;
    out.push({ id: out.length, x, y, gold: 250 + world.sea.id * 150 + rng.int(0, 120), revealed: false, found: false });
  }
  return out;
}

function placeHazards(world: World, rng: Rng): HazardZone[] {
  const { sea } = world;
  const out: HazardZone[] = [];
  if (sea.hazard === 'tempete') {
    for (let i = 0; i < 3; i++) out.push({ x: rng.range(400, sea.size - 400), y: rng.range(400, sea.size - 400), r: 280, vx: rng.range(-22, 22), vy: rng.range(-22, 22) });
  } else if (sea.hazard === 'lave') {
    let guard = 0;
    while (out.length < 7 && guard++ < 500) {
      const x = rng.range(300, sea.size - 300);
      const y = rng.range(300, sea.size - 300);
      if (keepouts(sea).some((z) => dist(z, { x, y }) < z.r + 120)) continue;
      if (isLand(world, x, y, 110)) continue;
      out.push({ x, y, r: 95, vx: 0, vy: 0 });
    }
  }
  return out;
}

/** Crée le monde d'une mer (îles, trésors, zones de danger), sans navires. */
export function createWorld(sea: SeaDef, seed = sea.seed): World {
  const rng = new Rng(seed * 7919 + 13);
  const world: World = {
    sea,
    rng,
    time: 0,
    frame: 0,
    wind: { angle: sea.windBase, strength: 1 },
    ships: [],
    balls: [],
    islands: generateIslands(sea),
    crates: [],
    treasures: [],
    hazards: [],
    events: [],
    nextId: 1,
    spawnTimer: 2,
    bossState: 'cache',
    renownGained: 0,
    sunk: 0,
    captured: 0,
    loot: { gold: 0, cargo: emptyCargo() },
    boardCooldown: 0,
  };
  world.treasures = placeTreasures(world, rng);
  world.hazards = placeHazards(world, rng);
  return world;
}

/** Trouve un point d'eau libre près de (x, y). */
export function freeWaterNear(world: World, x: number, y: number, rng: Rng, pad = 80): { x: number; y: number } {
  for (let i = 0; i < 60; i++) {
    const r = i === 0 ? 0 : 40 + i * 12;
    const a = rng.range(0, TAU);
    const px = Math.min(world.sea.size - 120, Math.max(120, x + Math.cos(a) * r));
    const py = Math.min(world.sea.size - 120, Math.max(120, y + Math.sin(a) * r));
    if (!world.islands.some((isl) => islandPenetration(isl, px, py, pad) > 0)) return { x: px, y: py };
  }
  return { x, y };
}

export const noCargo = emptyCargo;
