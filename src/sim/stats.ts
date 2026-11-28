import { BASE_RELOAD } from '../data/ammo';
import type { ShipClassId } from '../data/ships';
import { SHIP_CLASSES } from '../data/ships';
import type { UpgradeLevels } from '../data/upgrades';
import type { ShipStats } from './types';

/** Caractéristiques du navire du joueur selon sa classe et ses améliorations. */
export function playerStats(cls: ShipClassId, up: UpgradeLevels): ShipStats {
  const c = SHIP_CLASSES[cls];
  return {
    hullMax: Math.round(c.hull * (1 + 0.2 * up.coque)),
    sailsMax: Math.round(c.sails * (1 + 0.15 * up.voiles)),
    crewMax: Math.round(c.crew * (1 + 0.15 * up.equipage)),
    guns: c.guns,
    speed: c.speed * (1 + 0.06 * up.voiles),
    turn: c.turn,
    reload: BASE_RELOAD * (1 - 0.12 * up.canons),
    dmg: 1 + 0.1 * up.canons,
    board: 1 + 0.1 * up.equipage,
    cargo: c.cargo,
    length: c.length,
    beam: c.beam,
    masts: c.masts,
  };
}

/** Caractéristiques d'un adversaire, modulées par la puissance de la mer. */
export function enemyStats(cls: ShipClassId, power: number, hullMult: number, gunsBonus = 0): ShipStats {
  const c = SHIP_CLASSES[cls];
  return {
    hullMax: Math.round(c.hull * power * hullMult),
    sailsMax: Math.round(c.sails * power),
    crewMax: Math.round(c.crew * (0.8 + 0.2 * power)),
    guns: c.guns + gunsBonus,
    speed: c.speed * 0.94,
    turn: c.turn * 0.95,
    reload: BASE_RELOAD * 1.4,
    dmg: 0.62 * power,
    board: 0.9 + 0.1 * power,
    cargo: c.cargo,
    length: c.length,
    beam: c.beam,
    masts: c.masts,
  };
}
