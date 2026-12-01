import { fnv1a } from '../core/math';
import { BOSSES } from '../data/enemies';
import type { BossId } from '../data/enemies';
import { GOOD_ORDER, emptyCargo } from '../data/goods';
import { BUYABLE, SHIP_CLASSES } from '../data/ships';
import type { ShipClassId } from '../data/ships';
import { MAX_UPGRADE, UPGRADE_ORDER, noUpgrades } from '../data/upgrades';
import { DEFAULT_SETTINGS, SAVE_VERSION } from './schema';
import type { Profile, ProfileV1, Settings } from './schema';

/** Stockage clé/valeur (localStorage en jeu, mémoire en test). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = 'kevcorsaire.save';
export const BACKUP_KEY = 'kevcorsaire.save.bak';

interface Envelope {
  sum: string;
  data: string;
}

export function defaultProfile(): Profile {
  const c = SHIP_CLASSES.cotre;
  return {
    version: SAVE_VERSION,
    sea: 1,
    unlocked: 1,
    bosses: [],
    ship: { cls: 'cotre', upgrades: noUpgrades(), hull: c.hull, sails: c.sails, crew: c.crew },
    gold: 150,
    cargo: emptyCargo(),
    renown: {},
    revealed: {},
    found: {},
    stats: { sunk: 0, captured: 0, duelsWon: 0, duelsLost: 0, shots: 0, goldEarned: 0, frames: 0, wrecks: 0, treasures: 0 },
    settings: { ...DEFAULT_SETTINGS },
    introsSeen: [],
    guideDone: false,
    endingSeen: false,
    writes: 0,
  };
}

type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/** MIGRATIONS[n] transforme une sauvegarde vN en vN+1. */
export const MIGRATIONS: Record<number, Migration> = {
  1: (raw) => {
    const v1 = raw as unknown as ProfileV1;
    const base = defaultProfile();
    const cls = (BUYABLE as readonly string[]).includes(v1.shipClass) ? (v1.shipClass as ShipClassId) : 'cotre';
    const c = SHIP_CLASSES[cls];
    const reached = typeof v1.seaReached === 'number' ? Math.max(1, Math.min(4, Math.round(v1.seaReached))) : 1;
    const off = v1.sound === false;
    return {
      ...base,
      gold: typeof v1.gold === 'number' ? v1.gold : base.gold,
      ship: { cls, upgrades: noUpgrades(), hull: c.hull, sails: c.sails, crew: c.crew },
      sea: reached,
      unlocked: reached,
      settings: { ...DEFAULT_SETTINGS, music: off ? 0 : DEFAULT_SETTINGS.music, sfx: off ? 0 : DEFAULT_SETTINGS.sfx },
    };
  },
  // v3 : drapeau du premier geste guidé. Un capitaine qui a déjà navigué ne revoit pas la main.
  2: (raw) => {
    const st = obj(raw.stats);
    const sailed = [st.frames, st.shots].some((n) => typeof n === 'number' && n > 0);
    return { ...raw, guideDone: sailed };
  },
};

export function migrate(raw: Record<string, unknown>): Record<string, unknown> {
  let current = raw;
  let version = typeof current.version === 'number' ? current.version : 1;
  if (version > SAVE_VERSION) throw new Error(`Sauvegarde plus récente que le jeu (v${version})`);
  while (version < SAVE_VERSION) {
    const m = MIGRATIONS[version];
    if (!m) throw new Error(`Migration manquante depuis v${version}`);
    current = { ...m(current), version: version + 1 };
    version++;
  }
  return current;
}

const num = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
const int = (v: unknown, lo: number, hi: number, fallback: number): number => Math.round(num(v, lo, hi, fallback));
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function sanitizeSettings(raw: unknown): Settings {
  const s = obj(raw);
  const d = DEFAULT_SETTINGS;
  return {
    music: num(s.music, 0, 1, d.music),
    sfx: num(s.sfx, 0, 1, d.sfx),
    shake: bool(s.shake, d.shake),
    haptics: bool(s.haptics, d.haptics),
    aimHelp: bool(s.aimHelp, d.aimHelp),
    autoFire: bool(s.autoFire, d.autoFire),
  };
}

function idList(v: unknown, max: number): number[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < max))];
}

function perSea(v: unknown): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const [k, val] of Object.entries(obj(v))) if (['1', '2', '3', '4'].includes(k)) out[k] = idList(val, 10);
  return out;
}

/** Valide chaque champ : une sauvegarde abîmée ne doit jamais faire planter le jeu. */
export function sanitize(raw: Record<string, unknown>): Profile {
  const out = defaultProfile();
  out.unlocked = int(raw.unlocked, 1, 4, 1);
  out.sea = int(raw.sea, 1, out.unlocked, 1);
  out.bosses = Array.isArray(raw.bosses) ? [...new Set((raw.bosses as unknown[]).filter((b): b is BossId => typeof b === 'string' && b in BOSSES))] : [];
  const ship = obj(raw.ship);
  const cls = (BUYABLE as readonly unknown[]).includes(ship.cls) ? (ship.cls as ShipClassId) : 'cotre';
  const c = SHIP_CLASSES[cls];
  const up = obj(ship.upgrades);
  const upgrades = noUpgrades();
  for (const u of UPGRADE_ORDER) upgrades[u] = int(up[u], 0, MAX_UPGRADE, 0);
  // Bornes larges : les améliorations augmentent les maxima (recalculés en jeu).
  out.ship = { cls, upgrades, hull: num(ship.hull, 1, c.hull * 2, c.hull), sails: num(ship.sails, 0, c.sails * 2, c.sails), crew: int(ship.crew, 1, c.crew * 2, c.crew) };
  out.gold = int(raw.gold, 0, 1e9, out.gold);
  const cargo = obj(raw.cargo);
  for (const g of GOOD_ORDER) out.cargo[g] = int(cargo[g], 0, 9999, 0);
  for (const [k, v] of Object.entries(obj(raw.renown))) if (['1', '2', '3', '4'].includes(k)) out.renown[k] = int(v, 0, 1e6, 0);
  out.revealed = perSea(raw.revealed);
  out.found = perSea(raw.found);
  const st = obj(raw.stats);
  for (const key of Object.keys(out.stats) as Array<keyof Profile['stats']>) out.stats[key] = int(st[key], 0, Number.MAX_SAFE_INTEGER, 0);
  out.settings = sanitizeSettings(raw.settings);
  out.introsSeen = idList(raw.introsSeen, 6).filter((n) => n >= 1);
  out.guideDone = raw.guideDone === true;
  out.endingSeen = raw.endingSeen === true;
  out.writes = int(raw.writes, 0, Number.MAX_SAFE_INTEGER, 0);
  return out;
}

function decode(text: string | null): Profile | null {
  if (!text) return null;
  try {
    const env = JSON.parse(text) as Envelope;
    if (typeof env.data !== 'string' || fnv1a(env.data) !== env.sum) return null;
    const raw = JSON.parse(env.data) as unknown;
    if (!raw || typeof raw !== 'object') return null;
    return sanitize(migrate(raw as Record<string, unknown>));
  } catch {
    return null;
  }
}

export function encode(data: Profile): string {
  const json = JSON.stringify(data);
  return JSON.stringify({ sum: fnv1a(json), data: json } satisfies Envelope);
}

export interface LoadResult {
  data: Profile;
  source: 'principale' | 'secours' | 'neuve';
}

function safeGet(store: KeyValueStore, key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

/** Charge la sauvegarde principale, ou la copie de secours si la principale est corrompue. */
export function loadSave(store: KeyValueStore): LoadResult {
  const main = decode(safeGet(store, SAVE_KEY));
  if (main) return { data: main, source: 'principale' };
  const backup = decode(safeGet(store, BACKUP_KEY));
  if (backup) return { data: backup, source: 'secours' };
  return { data: defaultProfile(), source: 'neuve' };
}

/** Écrit la sauvegarde ; l'ancienne version valide devient la copie de secours. */
export function writeSave(store: KeyValueStore, data: Profile): boolean {
  try {
    data.writes++;
    const previous = safeGet(store, SAVE_KEY);
    if (previous && decode(previous)) store.setItem(BACKUP_KEY, previous);
    store.setItem(SAVE_KEY, encode(data));
    return true;
  } catch {
    return false;
  }
}

export function memoryStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}
