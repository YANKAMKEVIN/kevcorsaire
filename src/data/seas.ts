import type { BossId, EnemyKind } from './enemies';
import type { GoodId } from './goods';

export type Hazard = 'aucun' | 'tempete' | 'brume' | 'lave';

export interface SeaPalette {
  deep: string;
  mid: string;
  shallow: string;
  foam: string;
  sand: string;
  grass: string;
  grassDark: string;
  rock: string;
  /** Teinte d'ambiance posée sur la scène (rgba). */
  tint: string;
}

export interface SeaDef {
  id: number;
  name: string;
  short: string;
  intro: string;
  /** Taille du monde (carré). */
  size: number;
  seed: number;
  islands: number;
  port: { name: string; x: number; y: number };
  start: { x: number; y: number };
  lair: { x: number; y: number };
  /** Direction de base du vent (radians, sens où il souffle) et amplitude de dérive. */
  windBase: number;
  windDrift: number;
  hazard: Hazard;
  /** Renommée à gagner dans cette mer pour faire sortir le capitaine. */
  renownGoal: number;
  maxEnemies: number;
  spawns: ReadonlyArray<{ kind: EnemyKind; weight: number }>;
  forts: number;
  boss: BossId;
  /** Multiplicateur de dégâts et de coque des ennemis. */
  power: number;
  prices: Partial<Record<GoodId, number>>;
  palette: SeaPalette;
}

export const SEAS: readonly SeaDef[] = [
  {
    id: 1, name: 'Les Hauts-Fonds d’Émeraude', short: 'Émeraude', size: 2600, seed: 1101, islands: 15,
    intro: 'Lagons turquoise et bancs de sable. La Compagnie du Sel y fait passer ses convois… et Mirelle Grisemine veille.',
    port: { name: 'Port-Franc', x: 520, y: 2050 }, start: { x: 720, y: 1880 }, lair: { x: 2150, y: 520 },
    windBase: -0.6, windDrift: 0.5, hazard: 'aucun', renownGoal: 8, maxEnemies: 4, forts: 1,
    spawns: [{ kind: 'marchand', weight: 5 }, { kind: 'garde', weight: 3 }], boss: 'saline', power: 0.72,
    prices: { sel: 0.8, soie: 1.2 },
    palette: { deep: '#0f5d6b', mid: '#1b8d93', shallow: '#4fd0c0', foam: '#e9fff6', sand: '#f1d9a0', grass: '#5fae54', grassDark: '#3d7f3b', rock: '#8c8378', tint: 'rgba(255, 214, 140, 0.06)' },
  },
  {
    id: 2, name: 'La Mer des Brisants', short: 'Brisants', size: 2800, seed: 2207, islands: 20,
    intro: 'Récifs noirs, grains soudains et épaves. Le chasseur de primes Hardouin le Borgne y traque les têtes mises à prix.',
    port: { name: 'Roche-Veuve', x: 2300, y: 2350 }, start: { x: 2100, y: 2200 }, lair: { x: 500, y: 600 },
    windBase: 2.4, windDrift: 0.9, hazard: 'tempete', renownGoal: 9, maxEnemies: 4, forts: 2,
    spawns: [{ kind: 'marchand', weight: 3 }, { kind: 'garde', weight: 4 }, { kind: 'corsaire', weight: 2 }], boss: 'croc', power: 0.82,
    prices: { rhum: 1.3, sel: 1.1 },
    palette: { deep: '#123346', mid: '#1f5266', shallow: '#4b8a92', foam: '#dfeef0', sand: '#b9a98a', grass: '#4d7a4e', grassDark: '#2f5233', rock: '#3b3a3f', tint: 'rgba(40, 60, 80, 0.14)' },
  },
  {
    id: 3, name: 'Le Détroit des Lanternes', short: 'Lanternes', size: 2800, seed: 3313, islands: 18,
    intro: 'Une brume bleue où flottent mille lanternes. Dame Corail, reine des contrebandiers, y règne et lance ses brûlots.',
    port: { name: 'Anse-aux-Fanaux', x: 450, y: 1400 }, start: { x: 650, y: 1400 }, lair: { x: 2350, y: 1400 },
    windBase: 0.1, windDrift: 0.7, hazard: 'brume', renownGoal: 10, maxEnemies: 5, forts: 2,
    spawns: [{ kind: 'marchand', weight: 3 }, { kind: 'garde', weight: 3 }, { kind: 'corsaire', weight: 3 }], boss: 'meduse', power: 1.05,
    prices: { epices: 1.35, soie: 1.25 },
    palette: { deep: '#0d2342', mid: '#183a63', shallow: '#3b6e94', foam: '#cfe3f5', sand: '#c9b994', grass: '#3f6e5c', grassDark: '#284b3f', rock: '#4b4f5e', tint: 'rgba(20, 40, 90, 0.22)' },
  },
  {
    id: 4, name: 'La Fosse Pourpre', short: 'Fosse', size: 3000, seed: 4421, islands: 20,
    intro: 'Mer volcanique au crépuscule. Au pied de la Citadelle d’Obsidienne mouille Le Souverain, vaisseau amiral de l’Amirale Ferrand.',
    port: { name: 'Havre-Cendré', x: 600, y: 2500 }, start: { x: 800, y: 2350 }, lair: { x: 2350, y: 650 },
    windBase: -2.2, windDrift: 0.8, hazard: 'lave', renownGoal: 12, maxEnemies: 6, forts: 3,
    spawns: [{ kind: 'garde', weight: 4 }, { kind: 'corsaire', weight: 3 }, { kind: 'marchand', weight: 2 }], boss: 'souverain', power: 1.1,
    prices: { soie: 1.5, rhum: 1.2, epices: 1.2 },
    palette: { deep: '#2a1838', mid: '#432a57', shallow: '#6f4a7d', foam: '#f1d6ea', sand: '#5a4a4a', grass: '#4a3a3e', grassDark: '#2c2026', rock: '#1f1a20', tint: 'rgba(120, 40, 80, 0.14)' },
  },
];

export function seaById(id: number): SeaDef {
  const s = SEAS.find((x) => x.id === id);
  if (!s) throw new Error(`Mer inconnue : ${id}`);
  return s;
}
