/**
 * Rose des vents des cartes marines, dessinée à l'encre : seize aires de vent, la fleur de lys du
 * nord en cire rouge, et une aiguille. Sur l'accueil l'aiguille oscille doucement (.aiguille, coupée
 * en mouvement réduit) ; en mer elle montre d'où vient le vent.
 */

const ENCRE = '#2B2118';
const CIRE = '#B3241E';
const VELIN = '#E9DDBD';
const MARINE = '#123A5E';

/** Les pointes de la rose (grandes aires tous les 90°, moyennes à 45°, petites à 22,5°). */
function pointes(r: number): string {
  let out = '';
  for (let i = 0; i < 16; i++) {
    const long = i % 4 === 0 ? r : i % 2 === 0 ? r * 0.72 : r * 0.5;
    const large = i % 4 === 0 ? 0.16 : i % 2 === 0 ? 0.14 : 0.12;
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const p = (ang: number, d: number): string => `${(50 + Math.cos(ang) * d).toFixed(2)} ${(50 + Math.sin(ang) * d).toFixed(2)}`;
    const fond = i % 2 === 0 ? ENCRE : MARINE;
    // Chaque pointe en deux moitiés, l'une pleine, l'autre claire : le relief des roses gravées.
    out += `<path d="M50 50L${p(a - large, long * 0.28)}L${p(a, long)}Z" fill="${fond}"/>`;
    out += `<path d="M50 50L${p(a + large, long * 0.28)}L${p(a, long)}Z" fill="${VELIN}" stroke="${fond}" stroke-width="0.6"/>`;
  }
  return out;
}

export interface RoseOptions {
  /** Taille affichée en px. */
  taille: number;
  /** Rotation de l'aiguille en degrés (0 : nord). */
  aiguille?: number;
  /** Lettres N E S O autour de la rose. */
  lettres?: boolean;
}

/** Code SVG de la rose (chaîne, pour pouvoir être réécrite à bas coût dans le HUD). */
export function roseSvg(o: RoseOptions): string {
  const lettres = o.lettres
    ? `<g font-family="Fraunces, Georgia, serif" font-weight="700" font-size="9" fill="${ENCRE}" text-anchor="middle"><text x="50" y="9">N</text><text x="94" y="53">E</text><text x="50" y="98">S</text><text x="6" y="53">O</text></g>`
    : '';
  const rot = (o.aiguille ?? 0).toFixed(1);
  return `<svg viewBox="0 0 100 100" width="${o.taille}" height="${o.taille}" aria-hidden="true" class="rose-svg">`
    + `<circle cx="50" cy="50" r="40" fill="none" stroke="${ENCRE}" stroke-width="0.8"/>`
    + `<circle cx="50" cy="50" r="37" fill="none" stroke="${ENCRE}" stroke-width="0.4" stroke-dasharray="1.2 1.8"/>`
    + pointes(38)
    + `<path d="M50 4 53 12 50 10 47 12Z" fill="${CIRE}"/>`
    + `<g class="aiguille-axe" transform="rotate(${rot} 50 50)"><g class="aiguille"><path d="M50 16 54 50 50 46 46 50Z" fill="${CIRE}" stroke="${ENCRE}" stroke-width="0.8"/><path d="M50 84 54 50 50 54 46 50Z" fill="${VELIN}" stroke="${ENCRE}" stroke-width="0.8"/></g></g>`
    + `<circle cx="50" cy="50" r="3.2" fill="${VELIN}" stroke="${ENCRE}" stroke-width="1"/>`
    + lettres
    + '</svg>';
}
