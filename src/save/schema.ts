import type { BossId } from '../data/enemies';
import type { Cargo } from '../data/goods';
import type { ShipClassId } from '../data/ships';
import type { UpgradeLevels } from '../data/upgrades';

export const SAVE_VERSION = 3;

export interface Settings {
  music: number;
  sfx: number;
  shake: boolean;
  haptics: boolean;
  /** Affiche les arcs de tir et la portée. */
  aimHelp: boolean;
  /** Assistance mobile : tir automatique quand une cible est bien alignée. */
  autoFire: boolean;
}

export interface ShipSave {
  cls: ShipClassId;
  upgrades: UpgradeLevels;
  hull: number;
  sails: number;
  crew: number;
}

export interface Stats {
  sunk: number;
  captured: number;
  duelsWon: number;
  duelsLost: number;
  shots: number;
  goldEarned: number;
  frames: number;
  wrecks: number;
  treasures: number;
}

export interface Profile {
  version: typeof SAVE_VERSION;
  /** Mer courante et plus haute mer débloquée (1 à 4). */
  sea: number;
  unlocked: number;
  bosses: BossId[];
  ship: ShipSave;
  gold: number;
  cargo: Cargo;
  /** Renommée gagnée par mer. */
  renown: Record<string, number>;
  /** Trésors révélés / trouvés par mer (identifiants). */
  revealed: Record<string, number[]>;
  found: Record<string, number[]>;
  stats: Stats;
  settings: Settings;
  introsSeen: number[];
  /** Premier geste guidé fait (main fantôme du premier voyage) : elle ne revient plus. */
  guideDone: boolean;
  endingSeen: boolean;
  writes: number;
}

/** Premier format (prototype) : or, classe de navire, mer atteinte et un booléen de son. */
export interface ProfileV1 {
  version: 1;
  gold: number;
  shipClass: string;
  seaReached: number;
  sound: boolean;
}

export const DEFAULT_SETTINGS: Settings = { music: 0.5, sfx: 0.8, shake: true, haptics: true, aimHelp: true, autoFire: false };
