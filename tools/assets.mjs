// Pipeline d'images : PNG bruts (art/out) -> WebP optimisés dans public/assets, et liste des illustrations dans src/ui/art.ts.
// Usage : node tools/assets.mjs [dossier_des_png_bruts]
import sharp from 'sharp';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = process.argv[2] ?? 'art/out';
if (!existsSync(SRC)) {
  console.error(`Dossier introuvable : ${SRC}`);
  process.exit(1);
}
const OUT = 'public/assets';
mkdirSync(OUT, { recursive: true });

/** id -> [largeur, qualité] */
const SPEC = {
  titre: [1600, 76],
  fin: [1600, 76],
  mer1: [1280, 72],
  mer2: [1280, 72],
  mer3: [1280, 72],
  mer4: [1280, 72],
  'capitaine-saline': [560, 80],
  'capitaine-croc': [560, 80],
  'capitaine-meduse': [560, 80],
  'capitaine-souverain': [560, 80],
};
const done = [];
for (const [id, [w, q]] of Object.entries(SPEC)) {
  const src = join(SRC, `${id}.png`);
  if (!existsSync(src)) {
    console.warn('manquant', id);
    continue;
  }
  await sharp(src).resize({ width: w, withoutEnlargement: true }).webp({ quality: q }).toFile(join(OUT, `${id}.webp`));
  done.push(id);
}
const list = done.map((id) => `'${id}'`).join(', ');
writeFileSync(
  'src/ui/art.ts',
  `/** Illustrations peintes disponibles dans public/assets (liste tenue à jour par tools/assets.mjs). */
export const ART: readonly string[] = [${list}];

/** Valeur CSS url(...) d'une illustration, ou null si elle n'existe pas encore. */
export function artUrl(id: string): string | null {
  // URL absolue : une url() relative posée dans une variable CSS se résoudrait depuis la feuille de style.
  return ART.includes(id) ? \`url("\${new URL(\`\${import.meta.env.BASE_URL}assets/\${id}.webp\`, document.baseURI).href}")\` : null;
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
`,
);
console.log('ok', done.length, 'illustrations');
