/**
 * Mots de la victoire et du naufrage (sans DOM) : des titres qui changent d'un capitaine à l'autre,
 * une phrase qui nomme ce que le joueur a fait, la prochaine récompense en dernier, et un naufrage
 * court qui dit pourquoi.
 */

/** Titres de l'écran du capitaine vaincu : ils varient d'une victoire à l'autre. */
export const TITRES_VICTOIRE = [
  'Victoire !',
  'Pavillon amené !',
  'La mer est à toi !',
  'Bordée magistrale !',
  'Prise de légende !',
  'Le Sel recule !',
  'Coup de maître !',
  'Hourra, l’équipage !',
] as const;

/** Un titre choisi par la graine de la partie et le nombre de capitaines déjà vaincus. */
export function titreVictoire(graine: number, vaincus: number): string {
  const n = TITRES_VICTOIRE.length;
  return TITRES_VICTOIRE[(((Math.floor(graine) + vaincus * 3) % n) + n) % n] ?? TITRES_VICTOIRE[0];
}

const pl = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;

/** Durée lisible d'une sortie (60 images par seconde). */
export function duree(images: number): string {
  const s = Math.max(0, Math.round(images / 60));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`;
}

export interface Exploit {
  capitaine: string;
  /** Navires coulés et pris pendant la sortie. */
  coules: number;
  pris: number;
  /** Durée de la sortie, en images. */
  images: number;
  /** Coque restante, de 0 à 1. */
  coque: number;
}

/** La phrase qui nomme la performance de la sortie. */
export function phraseExploit(e: Exploit): string {
  const prises: string[] = [];
  if (e.coules > 0) prises.push(pl(e.coules, 'navire coulé', 'navires coulés'));
  if (e.pris > 0) prises.push(pl(e.pris, 'navire pris', 'navires pris'));
  const bilan = prises.length ? `, ${prises.join(' et ')}` : '';
  const coque = Math.round(Math.max(0, Math.min(1, e.coque)) * 100);
  const etat = coque >= 90 ? ', sans une égratignure' : coque <= 25 ? `, coque à ${coque} % : de justesse` : `, coque à ${coque} %`;
  return `${e.capitaine} a amené son pavillon après ${duree(e.images)} de sortie${bilan}${etat}.`;
}

/** Ce qui attend le joueur : affiché en dernier. */
export function prochaineRecompense(derniere: boolean, merSuivante: string | null): string {
  if (derniere) return 'L’Empire du Sel s’effondre. Les mers sont libres.';
  if (merSuivante) return `Nouvelle route ouverte : ${merSuivante}.`;
  return 'Cette mer est libre : pille-la à ta guise.';
}

/** Ce qui a coulé le navire du joueur (dernier coup reçu). */
export type CauseNaufrage = 'boulets' | 'recifs' | 'eperon' | 'feu';

/** Pourquoi le navire a sombré, et la règle à retenir, en deux phrases courtes. */
export function raisonNaufrage(cause: CauseNaufrage | null): { pourquoi: string; conseil: string } {
  switch (cause) {
    case 'boulets':
      return { pourquoi: 'Les boulets ennemis ont percé ta coque.', conseil: 'Garde l’ennemi par le travers et tire le premier.' };
    case 'recifs':
      return { pourquoi: 'Ta coque s’est ouverte sur les récifs.', conseil: 'Réduis la voile près des écueils.' };
    case 'eperon':
      return { pourquoi: 'Un éperonnage a fendu ta coque.', conseil: 'Ne présente jamais ton flanc à une proue.' };
    case 'feu':
      return { pourquoi: 'Les flammes ont dévoré ta coque.', conseil: 'Tiens-toi loin des brûlots et des lueurs rouges.' };
    default:
      return { pourquoi: 'Ta coque n’a pas tenu.', conseil: 'Surveille ta coque et rentre réparer à temps.' };
  }
}
