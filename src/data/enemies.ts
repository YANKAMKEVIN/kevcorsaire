import type { AmmoId } from './ammo';
import type { GoodId } from './goods';
import type { ShipClassId } from './ships';

/** Comportements d'IA disponibles. */
export type AiKind = 'marchand' | 'chasseur' | 'fort' | 'brulot' | 'saline' | 'croc' | 'meduse' | 'souverain';

export type EnemyKind = 'marchand' | 'garde' | 'corsaire' | 'fort' | 'brulot';

/** Tendances d'un capitaine au duel d'abordage (poids relatifs). */
export interface DuelStyle {
  charge: number;
  feinte: number;
  riposte: number;
}

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  cls: ShipClassId;
  ai: AiKind;
  ammo: AmmoId;
  /** Multiplicateur de coque et de canons selon la mer. */
  hullMult: number;
  gold: readonly [number, number];
  cargo: readonly GoodId[];
  renown: number;
  style: DuelStyle;
  /** Couleurs de voile et de coque (rendu). */
  sail: string;
  hullColor: string;
  flag: string;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  marchand: { kind: 'marchand', name: 'Marchand du Sel', cls: 'brick', ai: 'marchand', ammo: 'boulet', hullMult: 0.8, gold: [90, 180], cargo: ['sel', 'rhum', 'epices', 'soie'], renown: 1, style: { charge: 1, feinte: 1, riposte: 2 }, sail: '#efe4cc', hullColor: '#e8e2d4', flag: '#f2f2f2' },
  garde: { kind: 'garde', name: 'Garde-côte du Sel', cls: 'brick', ai: 'chasseur', ammo: 'boulet', hullMult: 1, gold: [120, 220], cargo: ['sel'], renown: 2, style: { charge: 2, feinte: 1, riposte: 1 }, sail: '#dfe6ee', hullColor: '#2f4a6b', flag: '#e9eef5' },
  corsaire: { kind: 'corsaire', name: 'Corsaire rival', cls: 'fregate', ai: 'chasseur', ammo: 'chaine', hullMult: 0.85, gold: [200, 340], cargo: ['rhum', 'soie'], renown: 3, style: { charge: 1, feinte: 2, riposte: 1 }, sail: '#3b3433', hullColor: '#4a2f22', flag: '#1b1b1b' },
  fort: { kind: 'fort', name: 'Fortin du Sel', cls: 'galion', ai: 'fort', ammo: 'boulet', hullMult: 1.1, gold: [260, 400], cargo: [], renown: 3, style: { charge: 1, feinte: 1, riposte: 1 }, sail: '#cfc6b5', hullColor: '#9b9284', flag: '#e9eef5' },
  brulot: { kind: 'brulot', name: 'Brûlot', cls: 'brulot', ai: 'brulot', ammo: 'boulet', hullMult: 1, gold: [0, 0], cargo: [], renown: 0, style: { charge: 1, feinte: 1, riposte: 1 }, sail: '#7d3b2a', hullColor: '#3a2618', flag: '#e05a3a' },
};

export type BossId = 'saline' | 'croc' | 'meduse' | 'souverain';

export interface BossDef {
  id: BossId;
  captain: string;
  ship: string;
  cls: ShipClassId;
  ai: AiKind;
  ammo: AmmoId;
  hullMult: number;
  gunsBonus: number;
  gold: number;
  style: DuelStyle;
  /** Indice affiché pendant le duel d'abordage (lecture du style). */
  tell: string;
  taunt: string;
  defeat: string;
  sail: string;
  hullColor: string;
  flag: string;
}

export const BOSSES: Record<BossId, BossDef> = {
  saline: {
    id: 'saline', captain: 'Mirelle Grisemine', ship: 'La Saline', cls: 'fregate', ai: 'saline', ammo: 'chaine', hullMult: 1.15, gunsBonus: 0, gold: 900,
    style: { charge: 1, feinte: 1, riposte: 3 }, tell: 'Grisemine attend toujours que l’on frappe la première.',
    taunt: 'Les mers appartiennent à la Compagnie, petit corsaire. Rends tes voiles.', defeat: 'Le sel… finit toujours par fondre.',
    sail: '#f4efe6', hullColor: '#f0ece2', flag: '#f2f2f2',
  },
  croc: {
    id: 'croc', captain: 'Hardouin le Borgne', ship: 'Le Croc', cls: 'fregate', ai: 'croc', ammo: 'mitraille', hullMult: 1.2, gunsBonus: 1, gold: 1500,
    style: { charge: 3, feinte: 1, riposte: 1 }, tell: 'Le Borgne fonce tête baissée, comme son navire.',
    taunt: 'Ta prime paiera mon prochain œil de verre !', defeat: 'Bah… J’ai déjà coulé. Ça ne m’a jamais tué.',
    sail: '#2c2a2e', hullColor: '#1c1a1d', flag: '#c2402e',
  },
  meduse: {
    id: 'meduse', captain: 'Dame Corail', ship: 'La Méduse', cls: 'fregate', ai: 'meduse', ammo: 'boulet', hullMult: 1.5, gunsBonus: 1, gold: 2200,
    style: { charge: 1, feinte: 3, riposte: 1 }, tell: 'Dame Corail adore les feintes. Méfie-toi de son sourire.',
    taunt: 'Bienvenue dans ma brume, mon cœur. Personne n’en ressort par le même côté.', defeat: 'Joli coup… Garde mes lanternes, elles te guideront.',
    sail: '#f3c7bd', hullColor: '#c85a5e', flag: '#ffb2a6',
  },
  souverain: {
    id: 'souverain', captain: 'Amirale Ysolde Ferrand', ship: 'Le Souverain', cls: 'souverain', ai: 'souverain', ammo: 'boulet', hullMult: 1, gunsBonus: 0, gold: 5000,
    style: { charge: 2, feinte: 2, riposte: 2 }, tell: 'L’Amirale lit ton jeu : varie tes coups.',
    taunt: 'Tu as brisé trois de mes capitaines. Tu ne briseras pas l’Empire du Sel.', defeat: 'Les mers… sont à vous. Faites-en meilleur usage que nous.',
    sail: '#1d2a4a', hullColor: '#2a2f3a', flag: '#e6b04a',
  },
};
