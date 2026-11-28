/** Illustrations peintes disponibles dans public/assets (liste tenue à jour par tools/assets.mjs). */
export const ART: readonly string[] = ['titre', 'fin', 'mer1', 'mer2', 'mer3', 'mer4', 'capitaine-saline', 'capitaine-croc', 'capitaine-meduse', 'capitaine-souverain'];

/** Valeur CSS url(...) d'une illustration, ou null si elle n'existe pas encore. */
export function artUrl(id: string): string | null {
  // URL absolue : une url() relative posée dans une variable CSS se résoudrait depuis la feuille de style.
  return ART.includes(id) ? `url("${new URL(`${import.meta.env.BASE_URL}assets/${id}.webp`, document.baseURI).href}")` : null;
}

/** Pose la variable --art sur un élément si l'illustration existe. */
export function setArt(el: HTMLElement, id: string): HTMLElement {
  const url = artUrl(id);
  if (url) {
    el.style.setProperty('--art', url);
    el.classList.add('has-art');
  }
  return el;
}
