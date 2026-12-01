/**
 * Couleurs qui portent une règle du jeu. Chacune va avec une forme ou un symbole (jamais la couleur
 * seule) et elles restent distinctes pour les trois daltonismes (tests/unit/palette.test.ts).
 */

/** Mini-carte : chaque sorte de navire a sa couleur ET sa forme. */
export const CARTE = {
  /** Marchand (proie à aborder) : carré crème. */
  marchand: '#f6ead2',
  /** Navire de guerre (garde, corsaire, brûlot) : rond orangé. */
  guerre: '#e8865a',
  /** Fort : losange gris. */
  fort: '#9b9284',
  /** Capitaine : grand rond rouge cerclé de blanc. */
  capitaine: '#ff5a3c',
  /** Le joueur : flèche dorée. */
  joueur: '#ffd56b',
  /** Fond de la mini-carte. */
  fond: '#0b1a24',
} as const;

export type FormeCarte = 'carre' | 'rond' | 'losange' | 'grand-rond';

/** La forme d'un navire sur la mini-carte selon sa sorte. */
export function formeCarte(kind: string): { couleur: string; forme: FormeCarte } {
  if (kind === 'boss') return { couleur: CARTE.capitaine, forme: 'grand-rond' };
  if (kind === 'marchand') return { couleur: CARTE.marchand, forme: 'carre' };
  if (kind === 'fort') return { couleur: CARTE.fort, forme: 'losange' };
  return { couleur: CARTE.guerre, forme: 'rond' };
}
