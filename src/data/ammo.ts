/** Munitions : chacune vise une partie différente du navire adverse. */

export type AmmoId = 'boulet' | 'chaine' | 'mitraille';

export interface Ammo {
  id: AmmoId;
  name: string;
  short: string;
  desc: string;
  range: number;
  speed: number;
  /** Dégâts par projectile sur la coque, la voilure et l'équipage. */
  hull: number;
  sails: number;
  crew: number;
  /** Multiplicateur du temps de rechargement. */
  reload: number;
  /** Dispersion angulaire (radians). */
  spread: number;
}

export const AMMO: Record<AmmoId, Ammo> = {
  boulet: { id: 'boulet', name: 'Boulets', short: 'Boulet', desc: 'Défonce la coque. Longue portée.', range: 360, speed: 540, hull: 11, sails: 2, crew: 0.6, reload: 1, spread: 0.05 },
  chaine: { id: 'chaine', name: 'Boulets ramés', short: 'Chaîne', desc: 'Déchire les voiles : l’ennemi ralentit.', range: 270, speed: 470, hull: 2.5, sails: 13, crew: 0.4, reload: 1.15, spread: 0.08 },
  mitraille: { id: 'mitraille', name: 'Mitraille', desc: 'Fauche l’équipage. Prépare l’abordage.', short: 'Mitraille', range: 200, speed: 500, hull: 2.5, sails: 3, crew: 3.2, reload: 0.9, spread: 0.16 },
};

export const AMMO_ORDER: readonly AmmoId[] = ['boulet', 'chaine', 'mitraille'];

/** Temps de rechargement de base d'une bordée (s). */
export const BASE_RELOAD = 3.2;
