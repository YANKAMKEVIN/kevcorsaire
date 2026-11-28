import type { Cargo, GoodId } from '../data/goods';
import { GOODS, GOOD_ORDER, cargoCount, emptyCargo } from '../data/goods';
import { seaById } from '../data/seas';
import type { ShipClassId } from '../data/ships';
import { BUYABLE, SHIP_CLASSES } from '../data/ships';
import type { UpgradeId } from '../data/upgrades';
import { MAX_UPGRADE, UPGRADES } from '../data/upgrades';
import type { Profile } from '../save/schema';
import { playerStats } from '../sim/stats';
import type { ShipStats } from '../sim/types';

/** Actions du port : pures, testables, appliquées directement au profil. */

export const statsOf = (p: Profile): ShipStats => playerStats(p.ship.cls, p.ship.upgrades);

export const HULL_COST = 1.1;
export const SAIL_COST = 0.6;
/** Part de la coque réparée gratuitement par le charpentier du port. */
export const FREE_PATCH = 0.5;

export function recruitCost(p: Profile): number {
  return 8 + 3 * p.sea;
}

export function repairCost(p: Profile): number {
  const s = statsOf(p);
  return Math.ceil(Math.max(0, s.hullMax - p.ship.hull) * HULL_COST + Math.max(0, s.sailsMax - p.ship.sails) * SAIL_COST);
}

/** Répare autant que possible avec l'or disponible. Retourne l'or dépensé. */
export function repair(p: Profile): number {
  const s = statsOf(p);
  // Le charpentier colmate gratuitement jusqu'à la moitié de la coque.
  p.ship.hull = Math.max(p.ship.hull, s.hullMax * FREE_PATCH);
  const full = repairCost(p);
  if (full === 0) return 0;
  const ratio = Math.min(1, p.gold / full);
  const spent = Math.min(p.gold, full);
  p.ship.hull += (s.hullMax - p.ship.hull) * ratio;
  p.ship.sails += (s.sailsMax - p.ship.sails) * ratio;
  if (ratio >= 1) {
    p.ship.hull = s.hullMax;
    p.ship.sails = s.sailsMax;
  }
  p.gold -= spent;
  return spent;
}

/** Recrute jusqu'à remplir l'équipage (ou épuiser l'or). Retourne le nombre de marins engagés. */
export function recruit(p: Profile): number {
  const s = statsOf(p);
  // Des volontaires rejoignent toujours un équipage trop maigre (jusqu'à 40 %), gratuitement.
  const volunteers = Math.max(0, Math.round(s.crewMax * 0.4) - Math.round(p.ship.crew));
  p.ship.crew = Math.round(p.ship.crew) + volunteers;
  const want = Math.max(0, s.crewMax - Math.round(p.ship.crew));
  const n = Math.min(want, Math.floor(p.gold / recruitCost(p)));
  p.ship.crew = Math.round(p.ship.crew) + n;
  p.gold -= n * recruitCost(p);
  return n + volunteers;
}

export function goodPrice(good: GoodId, seaId: number): number {
  return Math.round(GOODS[good].base * (seaById(seaId).prices[good] ?? 1));
}

export function cargoValue(cargo: Cargo, seaId: number): number {
  return GOOD_ORDER.reduce((s, g) => s + cargo[g] * goodPrice(g, seaId), 0);
}

/** Vend toute la cargaison. Retourne l'or gagné. */
export function sellAll(p: Profile): number {
  const gain = cargoValue(p.cargo, p.sea);
  p.gold += gain;
  p.stats.goldEarned += gain;
  p.cargo = emptyCargo();
  return gain;
}

export function upgradeCost(p: Profile, id: UpgradeId): number | null {
  const lvl = p.ship.upgrades[id];
  if (lvl >= MAX_UPGRADE) return null;
  return UPGRADES[id].cost[lvl] ?? null;
}

export function buyUpgrade(p: Profile, id: UpgradeId): boolean {
  const cost = upgradeCost(p, id);
  if (cost === null || p.gold < cost) return false;
  const before = statsOf(p);
  p.gold -= cost;
  p.ship.upgrades[id]++;
  const after = statsOf(p);
  // Le gain de maximum est livré « neuf » : coque et voiles augmentent d'autant.
  p.ship.hull += after.hullMax - before.hullMax;
  p.ship.sails += after.sailsMax - before.sailsMax;
  return true;
}

export const tradeIn = (p: Profile): number => Math.round(SHIP_CLASSES[p.ship.cls].price * 0.5);

export function shipCost(p: Profile, cls: ShipClassId): number {
  return Math.max(0, SHIP_CLASSES[cls].price - tradeIn(p));
}

/** Change de navire (les améliorations suivent l'équipage). */
export function buyShip(p: Profile, cls: ShipClassId): boolean {
  if (cls === p.ship.cls || !BUYABLE.includes(cls)) return false;
  if (BUYABLE.indexOf(cls) < BUYABLE.indexOf(p.ship.cls)) return false;
  const cost = shipCost(p, cls);
  if (p.gold < cost) return false;
  p.gold -= cost;
  p.ship.cls = cls;
  const s = statsOf(p);
  p.ship.hull = s.hullMax;
  p.ship.sails = s.sailsMax;
  p.ship.crew = Math.min(Math.round(p.ship.crew), s.crewMax);
  const extra = cargoCount(p.cargo) - s.cargo;
  if (extra > 0) trimCargo(p.cargo, extra);
  return true;
}

function trimCargo(c: Cargo, n: number): void {
  let left = n;
  for (const g of GOOD_ORDER) {
    const take = Math.min(c[g], left);
    c[g] -= take;
    left -= take;
  }
}

/** Ajoute un butin au profil en respectant la place en cale. Retourne les unités perdues faute de place. */
export function addLoot(p: Profile, gold: number, cargo: Cargo): number {
  p.gold += gold;
  p.stats.goldEarned += gold;
  let space = statsOf(p).cargo - cargoCount(p.cargo);
  let lost = 0;
  // Les marchandises les plus chères d'abord.
  for (const g of [...GOOD_ORDER].reverse()) {
    const take = Math.max(0, Math.min(cargo[g], space));
    p.cargo[g] += take;
    space -= take;
    lost += cargo[g] - take;
  }
  return lost;
}

/** Naufrage : la cargaison est perdue, un quart de l'or aussi ; le navire est renfloué au port. */
export function wreck(p: Profile): { goldLost: number } {
  const s = statsOf(p);
  const goldLost = Math.floor(p.gold * 0.25);
  p.gold -= goldLost;
  p.cargo = emptyCargo();
  p.ship.hull = s.hullMax;
  p.ship.sails = s.sailsMax;
  p.ship.crew = Math.max(Math.round(p.ship.crew), Math.round(s.crewMax * 0.5));
  p.stats.wrecks++;
  const key = String(p.sea);
  p.renown[key] = Math.max(0, (p.renown[key] ?? 0) - 2);
  return { goldLost };
}
