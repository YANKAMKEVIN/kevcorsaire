/**
 * Premier geste guidé (sans DOM) : au tout premier voyage, une main fantôme désigne le bouton qui
 * hisse la voile ; le reste de l'écran s'assombrit. Dès que la voile monte, le guidage s'efface
 * et ne revient plus (drapeau `guideDone` de la sauvegarde).
 */

/** Ce que la main peut désigner (data-testid de la commande). */
export type GuideCible = 'voile-plus';

export interface EtatGuide {
  /** Premier geste déjà fait (sauvegarde). */
  fait: boolean;
  ecran: string;
  /** Une fenêtre est ouverte par-dessus (pause, abordage…). */
  fenetre: boolean;
  /** Pilote automatique (tests, démonstration) : pas de main. */
  pilote: boolean;
}

/** La commande à désigner, ou null quand il n'y a rien à montrer. */
export function guideCible(e: EtatGuide): GuideCible | null {
  if (e.fait || e.pilote || e.fenetre || e.ecran !== 'mer') return null;
  return 'voile-plus';
}

/** Le premier geste est fait quand la voile visée dépasse celle du départ. */
export const premierGeste = (voileDepart: number, voile: number): boolean => voile > voileDepart;

/** La consigne, courte : une règle à la fois. */
export const CONSIGNE: Record<GuideCible, string> = {
  'voile-plus': 'Hisse la voile pour prendre le vent',
};

/** Main fantôme (index pointé vers le haut), dessinée dans une boîte de 64 × 64 ; le bout du doigt est en (29, 7). */
export const MAIN_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';
export const BOUT_DU_DOIGT = { x: 29, y: 7 } as const;
