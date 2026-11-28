import type { Rng } from '../core/math';
import type { AmmoId } from '../data/ammo';
import type { AiKind, BossId, DuelStyle, EnemyKind } from '../data/enemies';
import type { Cargo } from '../data/goods';
import type { SeaDef } from '../data/seas';
import type { ShipClassId } from '../data/ships';

export type Team = 'joueur' | 'ennemi';
export type Side = 'babord' | 'tribord';

/** Caractéristiques effectives d'un navire (classe + améliorations + puissance de la mer). */
export interface ShipStats {
  hullMax: number;
  sailsMax: number;
  crewMax: number;
  guns: number;
  speed: number;
  turn: number;
  reload: number;
  dmg: number;
  board: number;
  cargo: number;
  length: number;
  beam: number;
  masts: number;
}

export interface AiState {
  kind: AiKind;
  mode: 'errance' | 'chasse' | 'fuite' | 'retour';
  timer: number;
  /** Point de route courant (errance). */
  wx: number;
  wy: number;
  /** Cap désiré calculé au dernier passage du pilote. */
  want: number;
  /** Côté préféré pour présenter la bordée. */
  side: Side;
  /** Compte à rebours des capacités spéciales (renforts, brûlots). */
  special: number;
  phase: number;
  /** Distance d'engagement préférée. */
  range: number;
}

export interface Ship {
  id: number;
  team: Team;
  kind: EnemyKind | 'joueur' | 'boss';
  boss: BossId | null;
  name: string;
  cls: ShipClassId;
  stats: ShipStats;
  x: number;
  y: number;
  heading: number;
  speed: number;
  /** Barre (-1 bâbord … 1 tribord) et niveau de voile visé (0, 1, 2). */
  rudder: number;
  sailTarget: number;
  sail: number;
  hull: number;
  sails: number;
  crew: number;
  reload: Record<Side, number>;
  ammo: AmmoId;
  ai: AiState | null;
  /** Temps restant avant disparition une fois coulé (s) ; -1 tant qu'il flotte. */
  sinking: number;
  fire: number;
  /** Dernier impact reçu (secousse du rendu). */
  hitFlash: number;
  gold: number;
  cargo: Cargo;
  style: DuelStyle;
  colors: { sail: string; hull: string; flag: string };
  /** Le navire est immobile (fortin). */
  fixed: boolean;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  ammo: AmmoId;
  team: Team;
  owner: number;
  dmg: number;
}

export interface Island {
  x: number;
  y: number;
  r: number;
  /** Rayon relatif par secteur angulaire (forme irrégulière). */
  shape: number[];
  kind: 'ile' | 'recif' | 'port' | 'citadelle';
  seed: number;
}

export interface Crate {
  id: number;
  x: number;
  y: number;
  gold: number;
  cargo: Cargo;
  life: number;
}

export interface Treasure {
  id: number;
  x: number;
  y: number;
  gold: number;
  revealed: boolean;
  found: boolean;
}

export interface HazardZone {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
}

export type GameEvent =
  | { t: 'tir'; x: number; y: number; side: Side; ship: number; count: number; heading: number }
  | { t: 'impact'; x: number; y: number; ship: number; ammo: AmmoId; team: Team }
  | { t: 'plouf'; x: number; y: number }
  | { t: 'roche'; x: number; y: number }
  | { t: 'echoue'; ship: number; dmg: number }
  | { t: 'eperon'; x: number; y: number; dmg: number }
  | { t: 'coule'; ship: number; x: number; y: number; team: Team; kind: Ship['kind'] }
  | { t: 'explosion'; x: number; y: number }
  | { t: 'butin'; gold: number; goods: number; x: number; y: number }
  | { t: 'tresor'; gold: number; x: number; y: number }
  | { t: 'renfort'; ship: number }
  | { t: 'boss'; boss: BossId }
  | { t: 'brulure'; ship: number };

export interface Wind {
  angle: number;
  strength: number;
}

export interface World {
  sea: SeaDef;
  rng: Rng;
  time: number;
  frame: number;
  wind: Wind;
  ships: Ship[];
  balls: Ball[];
  islands: Island[];
  crates: Crate[];
  treasures: Treasure[];
  hazards: HazardZone[];
  events: GameEvent[];
  nextId: number;
  spawnTimer: number;
  bossState: 'cache' | 'actif' | 'vaincu';
  /** Renommée gagnée dans cette mer pendant la sortie en cours (ajoutée au profil par la session). */
  renownGained: number;
  sunk: number;
  captured: number;
  /** Butin ramassé par le joueur, pas encore versé au profil. */
  loot: { gold: number; cargo: Cargo };
  /** Délai avant de pouvoir tenter un nouvel abordage (s). */
  boardCooldown: number;
}

/** Commandes du joueur pour une image de simulation. */
export interface Controls {
  rudder: number;
  sail: number;
  fire: Side | 'deux' | null;
}
