import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARTE, formeCarte } from '../../src/ui/palette';
import type { Deficiency, Rgb } from './support/vision';
import { contrast, deltaE, hex, simulate } from './support/vision';

/** Toutes les feuilles de l'interface : base, matière (vélin), accueil, port, HUD. */
const css = ['styles', 'velin', 'titre', 'port', 'hud'].map((f) => readFileSync(new URL(`../../src/ui/${f}.css`, import.meta.url), 'utf8')).join('\n');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m?.[1]) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]);
};
/** Les deux couleurs du dégradé d'une règle CSS (`sel { background: linear-gradient(180deg, #a, #b) }`). */
const degrade = (sel: string): [Rgb, Rgb] => {
  const m = css.match(new RegExp(`${sel.replace(/\./g, '\\.')} \\{ background: linear-gradient\\(180deg, (#[0-9a-f]{6}), (#[0-9a-f]{6})\\)`, 'i'));
  if (!m?.[1] || !m[2]) throw new Error(`dégradé introuvable : ${sel}`);
  return [hex(m[1]), hex(m[2])];
};
const DALTONISMES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];
const ecartMin = (a: Rgb, b: Rgb): number => Math.min(...DALTONISMES.map((d) => deltaE(simulate(a, d), simulate(b, d))));

describe('palette : lisibilité (4,5:1 au moins)', () => {
  it('texte brun sur le parchemin crème, jamais noir sur blanc', () => {
    for (const bg of ['parch', 'parch-2']) {
      expect(contrast(token('parch-ink'), token(bg)), `encre sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      for (const c of ['#654321', '#4a1f10', '#7a1a14', '#5a3a1e']) expect(contrast(hex(c), token(bg)), `${c} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(css).toContain('.parch .muted { color: #654321; }');
    expect(css).not.toMatch(/--parch:\s*#fff(fff)?\b/i);
  });

  it('journal de bord : encre sur vélin, vélin sur cire et sur bleu marine', () => {
    for (const bg of ['velin', 'velin-2']) {
      expect(contrast(token('encre'), token(bg)), `encre sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token('encre-2'), token(bg)), `encre pâle sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(token('marine'), token(bg)), `dates à l’encre marine sur ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    // Boutons de cire (Effacer, bordées, notes de gloire) et étiquettes marines (onglet ouvert, consigne).
    expect(contrast(token('velin'), token('cire'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('velin'), token('marine'))).toBeGreaterThanOrEqual(4.5);
    for (const c of ['#B3241E', '#9a1d18', '#7c1410']) expect(contrast(token('velin'), hex(c)), `BÂBORD / TRIBORD sur ${c}`).toBeGreaterThanOrEqual(4.5);
  });

  it('l’accueil est une carte de vélin : dates, notes et titre lisibles sur tout son dégradé', () => {
    for (const fond of ['#ECE2C6', '#E4D6B2', '#ECE1C4', '#E2D4AE']) {
      for (const c of ['encre', 'encre-2', 'marine']) expect(contrast(token(c), hex(fond)), `${c} sur ${fond}`).toBeGreaterThanOrEqual(4.5);
    }
    // Le sous-titre de cire n'est écrit que sur la carte de l'accueil.
    for (const fond of ['#ECE2C6', '#E4D6B2']) expect(contrast(token('cire'), hex(fond)), `sous-titre de cire sur ${fond}`).toBeGreaterThanOrEqual(4.5);
    expect(css).toContain('linear-gradient(180deg, #ECE2C6, #E4D6B2)');
  });

  it('composants génériques retirés : ni bouton doré, ni bouton sombre à liseré, ni bulle crème', () => {
    expect(css).not.toMatch(/\.btn\.ghost/);
    expect(css).not.toMatch(/#ffe39a|#e6b04a/i);
    expect(css).toMatch(/\.guide-bulle \{[^}]*background: var\(--marine\)/);
  });

  it('textes posés sur la mer (objectif, vent, notes) : feuillet de vélin opaque sous le texte', () => {
    for (const sel of ['.goal', '.compass > div', '.toast']) expect(css, sel).toMatch(new RegExp(`${sel.replace(/[.>]/g, (m) => `\\${m}`)} \\{[^}]*background: var\\(--velin\\)`));
    expect(contrast(token('encre'), token('velin'))).toBeGreaterThanOrEqual(4.5);
  });

  it('les trois coups de l’abordage gardent un texte blanc lisible', () => {
    for (const m of ['charge', 'feinte', 'riposte']) for (const c of degrade(`.duel-move.${m}`)) expect(contrast(hex('#fff4ea'), c), m).toBeGreaterThanOrEqual(4.5);
  });
});

describe('palette : daltonisme (ΔE ≥ 10) et jamais la couleur seule', () => {
  it('les trois coups de l’abordage restent distincts', () => {
    const [c, f, r] = ['charge', 'feinte', 'riposte'].map((m) => degrade(`.duel-move.${m}`)) as [[Rgb, Rgb], [Rgb, Rgb], [Rgb, Rgb]];
    for (const i of [0, 1] as const) {
      expect(ecartMin(c[i], f[i]), 'charge / feinte').toBeGreaterThanOrEqual(10);
      expect(ecartMin(c[i], r[i]), 'charge / riposte').toBeGreaterThanOrEqual(10);
      expect(ecartMin(f[i], r[i]), 'feinte / riposte').toBeGreaterThanOrEqual(10);
    }
  });

  it('mini-carte : marchand, navire de guerre, fort et capitaine distincts en couleur ET en forme', () => {
    const sortes = ['marchand', 'garde', 'fort', 'boss'] as const;
    const vus = sortes.map((k) => formeCarte(k));
    expect(new Set(vus.map((v) => v.forme)).size).toBe(4);
    for (let i = 0; i < vus.length; i++) {
      for (let j = i + 1; j < vus.length; j++) {
        const [a, b] = [vus[i], vus[j]] as [(typeof vus)[number], (typeof vus)[number]];
        expect(ecartMin(hex(a.couleur), hex(b.couleur)), `${sortes[i]} / ${sortes[j]}`).toBeGreaterThanOrEqual(10);
      }
      expect(contrast(hex((vus[i] as (typeof vus)[number]).couleur), hex(CARTE.fond)), `${sortes[i]} sur le fond`).toBeGreaterThanOrEqual(3);
    }
    expect(formeCarte('corsaire')).toEqual(formeCarte('garde'));
  });

  it('les coups d’abordage portent icône, nom et règle, pas seulement une couleur', () => {
    const modals = readFileSync(new URL('../../src/ui/modals.ts', import.meta.url), 'utf8');
    expect(modals).toContain("icon(MOVE_ICON[m]), MOVE_NAMES[m], h('small', {}, MOVE_RULE[m])");
  });
});
