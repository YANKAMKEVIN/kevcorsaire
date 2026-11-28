/** Améliorations du chantier naval (niveaux 0 à 3). */

export type UpgradeId = 'coque' | 'canons' | 'voiles' | 'equipage';

export interface Upgrade {
  id: UpgradeId;
  name: string;
  desc: string;
  /** Coût par niveau visé (1, 2, 3). */
  cost: readonly [number, number, number];
}

export const MAX_UPGRADE = 3;

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  coque: { id: 'coque', name: 'Doublage de coque', desc: '+20 % de coque par niveau.', cost: [350, 900, 2000] },
  canons: { id: 'canons', name: 'Canons de bronze', desc: 'Rechargement −12 % et dégâts +10 % par niveau.', cost: [400, 1000, 2200] },
  voiles: { id: 'voiles', name: 'Voilure fine', desc: 'Vitesse +6 % et voiles +15 % par niveau.', cost: [300, 800, 1800] },
  equipage: { id: 'equipage', name: 'Quartiers d’équipage', desc: 'Équipage +15 % et abordage +10 % par niveau.', cost: [300, 850, 1900] },
};

export const UPGRADE_ORDER: readonly UpgradeId[] = ['coque', 'canons', 'voiles', 'equipage'];

export type UpgradeLevels = Record<UpgradeId, number>;

export const noUpgrades = (): UpgradeLevels => ({ coque: 0, canons: 0, voiles: 0, equipage: 0 });
