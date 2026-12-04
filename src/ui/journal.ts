import { h } from './dom';

/**
 * Le journal de bord : chaque bouton important est une entrée datée, écrite à la plume sur une
 * ligne réglée, et l'action principale porte un sceau de cire rouge. Vocabulaire du jeu ici, pour
 * que l'accueil, la présentation des mers et les tests parlent la même langue.
 */
export const VERBE = {
  /** Remplace « Jouer » : première traversée. */
  partir: 'Hisser les voiles',
  /** Une partie existe : on reprend la route notée au journal. */
  reprendre: 'Reprendre le cap',
  /** Effacer la partie et rouvrir un journal vierge. */
  nouvelle: 'Nouveau journal',
  reglages: 'Réglages et commandes',
} as const;

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'] as const;

/** Date d'une entrée du journal, à l'ancienne : « 4 déc. ». */
export function dateDeBord(d: Date): string {
  return `${d.getDate()} ${MOIS[d.getMonth()] ?? ''}`;
}

/** Cachet de cire rouge (décor, ignoré des lecteurs d'écran) : une rose des vents en relief. */
export function sceau(cls = 'sceau-cire'): HTMLSpanElement {
  return h('span', {
    class: cls,
    'aria-hidden': 'true',
    html: '<svg viewBox="0 0 40 40"><path d="M20 7 22.6 17.4 33 20 22.6 22.6 20 33 17.4 22.6 7 20 17.4 17.4Z"/><circle cx="20" cy="20" r="14.5"/></svg>',
  });
}

export interface EntreeOptions {
  /** Date ou repère écrit dans la marge (ex. « 4 déc. »). */
  date?: string;
  /** Annotation discrète à droite (ex. « Mer 1 · 150 couronnes »). */
  note?: string;
  /** L'action principale : scellée à la cire. Une seule par écran. */
  scellee?: boolean;
  testid?: string;
  label?: string;
}

/**
 * Une entrée du journal de bord, cliquable : marge datée, texte écrit à la plume, trait souligné
 * qui se trace à l'ouverture. La date et la note sont posées en CSS (attributs data-) : le texte du
 * bouton et son nom accessible restent le seul verbe, au mot près.
 */
export function entree(texte: string, onclick: () => void, o: EntreeOptions = {}): HTMLButtonElement {
  return h('button', {
    type: 'button',
    class: `entree${o.scellee ? ' sceau' : ''}`,
    onclick,
    'data-testid': o.testid,
    'data-date': o.scellee ? undefined : o.date ?? '',
    'data-note': o.note,
    'aria-label': o.label ?? texte,
  },
  o.scellee ? sceau() : '',
  h('span.entree-texte', {}, texte),
  h('span.trait-plume', { 'aria-hidden': 'true' }));
}
