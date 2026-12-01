import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARTE, formeCarte } from '../../src/ui/palette';
import type { Deficiency, Rgb } from './support/vision';
import { contrast, deltaE, hex, simulate } from './support/vision';

const css = readFileSync(new URL('../../src/ui/styles.css', import.meta.url), 'utf8');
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
/** Une couleur à moitié transparente posée sur un fond. */
const sur = (c: Rgb, a: number, fond: Rgb): Rgb => c.map((v, i) => v * a + (fond[i] as number) * (1 - a)) as Rgb;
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

  it('boutons d’action dorés : encre foncée lisible sur tout le dégradé', () => {
    for (const c of ['#ffe39a', '#e6b04a', '#b9832a']) expect(contrast(hex('#2b1606'), hex(c)), c).toBeGreaterThanOrEqual(4.5);
  });

  it('boutons discrets de l’accueil lisibles même sur le ciel le plus clair', () => {
    const verre = sur(hex('#061018'), 0.78, [255, 255, 255]);
    expect(contrast(token('foam'), verre)).toBeGreaterThanOrEqual(4.5);
    expect(css).toContain('.btn.ghost { background: rgba(6, 16, 24, 0.78)');
  });

  it('textes posés sur la mer (objectif, vent) : pastille sombre sous le texte', () => {
    const pastille = sur(hex('#061018'), 0.72, hex('#9fe0d8'));
    expect(contrast(hex('#e3eeed'), pastille)).toBeGreaterThanOrEqual(4.5);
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
