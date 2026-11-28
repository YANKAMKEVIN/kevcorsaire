/** Illustrations peintes disponibles dans public/assets (liste tenue à jour par tools/assets.mjs). */
export const ART: readonly string[] = ['titre', 'fin', 'mer1', 'mer2', 'mer3', 'mer4', 'capitaine-saline', 'capitaine-croc', 'capitaine-meduse', 'capitaine-souverain'];

/** Valeur CSS url(...) d'une illustration, ou null si elle n'existe pas encore. */
export function artUrl(id: string): string | null {
  return ART.includes(id) ? `url("${import.meta.env.BASE_URL}assets/${id}.webp")` : null;
}

/** Pose la variable --art sur un élément si l'illustration existe. */
export function setArt(el: HTMLElement, id: string): HTMLElement {
  const url = artUrl(id);
  if (url) el.style.setProperty('--art', url);
  return el;
}
