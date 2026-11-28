import type { BossId } from '../data/enemies';
import { BOSSES } from '../data/enemies';
import { SEAS, seaById } from '../data/seas';
import type { Profile } from '../save/schema';

export const renownIn = (p: Profile, sea: number): number => p.renown[String(sea)] ?? 0;

export const totalRenown = (p: Profile): number => Object.values(p.renown).reduce((s, v) => s + v, 0) + p.bosses.length * 10;

export function addRenown(p: Profile, sea: number, n: number): void {
  const k = String(sea);
  p.renown[k] = (p.renown[k] ?? 0) + n;
}

export function bossDefeated(p: Profile, sea: number): boolean {
  return p.bosses.includes(seaById(sea).boss);
}

/** Le capitaine de cette mer se montre-t-il ? */
export function bossReady(p: Profile, sea: number): boolean {
  return !bossDefeated(p, sea) && renownIn(p, sea) >= seaById(sea).renownGoal;
}

/** Enregistre la victoire sur un capitaine. Retourne « fin » après le dernier. */
export function defeatBoss(p: Profile, boss: BossId): 'suite' | 'fin' {
  if (!p.bosses.includes(boss)) p.bosses.push(boss);
  const sea = SEAS.find((s) => s.boss === boss);
  if (sea && sea.id < SEAS.length) p.unlocked = Math.max(p.unlocked, sea.id + 1);
  return p.bosses.length >= SEAS.length || boss === 'souverain' ? 'fin' : 'suite';
}

const RANKS: ReadonlyArray<readonly [number, string]> = [
  [0, 'Mousse'],
  [6, 'Flibustier'],
  [18, 'Corsaire'],
  [36, 'Capitaine redouté'],
  [60, 'Terreur des Mers'],
  [90, 'Légende des Mers Libres'],
];

export function rank(p: Profile): string {
  const r = totalRenown(p);
  let name = RANKS[0]?.[1] ?? '';
  for (const [min, n] of RANKS) if (r >= min) name = n;
  return name;
}

/** Résumé de progression (écran titre). */
export function progressLine(p: Profile): string {
  return `${p.bosses.length}/${SEAS.length} capitaines vaincus · ${rank(p)}`;
}

export const bossOf = (sea: number) => BOSSES[seaById(sea).boss];
