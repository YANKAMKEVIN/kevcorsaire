/** Classes de navires (joueur et adversaires). Les unités sont des pixels-monde et des secondes. */

export type ShipClassId = 'cotre' | 'brick' | 'fregate' | 'galion' | 'brulot' | 'souverain';

export interface ShipClass {
  id: ShipClassId;
  name: string;
  desc: string;
  /** Longueur et largeur de coque. */
  length: number;
  beam: number;
  hull: number;
  sails: number;
  crew: number;
  /** Canons par bordée (chaque flanc). */
  guns: number;
  /** Vitesse maximale (pleine voile, vent de travers). */
  speed: number;
  /** Vitesse de giration maximale (rad/s). */
  turn: number;
  /** Cales (unités de marchandise). */
  cargo: number;
  /** Prix au chantier (0 = non vendu). */
  price: number;
  /** Nombre de mâts dessinés. */
  masts: number;
}

export const SHIP_CLASSES: Record<ShipClassId, ShipClass> = {
  cotre: { id: 'cotre', name: 'Cotre', desc: 'Petit, vif, prompt à virer. Idéal pour harceler.', length: 54, beam: 18, hull: 120, sails: 80, crew: 26, guns: 4, speed: 178, turn: 1.7, cargo: 20, price: 0, masts: 1 },
  brick: { id: 'brick', name: 'Brick', desc: 'Deux mâts, bon compromis entre vitesse et puissance de feu.', length: 70, beam: 22, hull: 170, sails: 110, crew: 40, guns: 5, speed: 168, turn: 1.35, cargo: 35, price: 1400, masts: 2 },
  fregate: { id: 'fregate', name: 'Frégate', desc: 'Une vraie bête de guerre : longue, rapide au largue, sept canons par flanc.', length: 90, beam: 26, hull: 280, sails: 150, crew: 70, guns: 7, speed: 160, turn: 1.08, cargo: 50, price: 4200, masts: 3 },
  galion: { id: 'galion', name: 'Galion de guerre', desc: 'Une forteresse flottante. Lent à virer, terrifiant de flanc.', length: 112, beam: 32, hull: 430, sails: 200, crew: 110, guns: 10, speed: 142, turn: 0.86, cargo: 80, price: 9000, masts: 3 },
  brulot: { id: 'brulot', name: 'Brûlot', desc: 'Barque bourrée de poudre, lancée en flammes contre l’ennemi.', length: 30, beam: 12, hull: 26, sails: 30, crew: 4, guns: 0, speed: 205, turn: 2.2, cargo: 0, price: 0, masts: 1 },
  souverain: { id: 'souverain', name: 'Le Souverain', desc: 'Vaisseau amiral cuirassé de la Compagnie du Sel.', length: 136, beam: 38, hull: 760, sails: 260, crew: 160, guns: 12, speed: 132, turn: 0.72, cargo: 0, price: 0, masts: 3 },
};

/** Classes achetables au chantier, dans l'ordre. */
export const BUYABLE: readonly ShipClassId[] = ['cotre', 'brick', 'fregate', 'galion'];
