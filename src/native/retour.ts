/** Bouton retour d'Android : ce qu'il fait selon l'écran (logique pure, testée). */

export type ActionRetour = 'quitter' | 'fermer' | 'pause' | 'titre' | 'rien';

export interface EtatRetour {
  ecran: 'titre' | 'port' | 'mer' | 'fin';
  /** Fenêtre ouverte par-dessus (son bouton principal, « duel » pour un abordage), ou null. */
  fenetre: string | null;
}

/** Fenêtres qui attendent une réponse : un abordage, un capitaine qui défie, une victoire, un naufrage. */
const A_REPONDRE = new Set(['duel', 'boss-ok', 'victoire-ok', 'naufrage-ok']);

/**
 * Le retour referme la fenêtre ouverte (pause : on reprend ; réglages, confirmation, présentation
 * d'une mer), sauf celles qui attendent une réponse. En mer, il met en pause ; au port, il revient
 * au menu ; au menu, il quitte l'appli. Sur l'épilogue, il ne fait rien.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.fenetre) return A_REPONDRE.has(e.fenetre) ? 'rien' : 'fermer';
  if (e.ecran === 'titre') return 'quitter';
  if (e.ecran === 'port') return 'titre';
  if (e.ecran === 'mer') return 'pause';
  return 'rien';
}
