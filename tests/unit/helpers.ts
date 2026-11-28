import { seaById } from '../../src/data/seas';
import { noUpgrades } from '../../src/data/upgrades';
import { addEnemy, addPlayer } from '../../src/sim/spawn';
import type { Ship, World } from '../../src/sim/types';
import { createWorld } from '../../src/sim/world';

/** Monde de test : mer donnée, sans îles ni dangers, sans apparitions. */
export function openWorld(seaId = 1): World {
  const w = createWorld(seaById(seaId));
  w.islands = [];
  w.hazards = [];
  w.spawnTimer = 1e9;
  return w;
}

export function withPlayer(w: World, x = 1300, y = 1300, heading = 0): Ship {
  return addPlayer(w, { cls: 'brick', upgrades: noUpgrades(), hull: 999, sails: 999, crew: 999 }, x, y, heading);
}

export function enemyAt(w: World, kind: Parameters<typeof addEnemy>[1], x: number, y: number, heading = 0): Ship {
  return addEnemy(w, kind, x, y, heading);
}
