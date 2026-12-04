import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aire, cap, cotes, ile, lignesDeRhumb, tracerCap } from '../../src/ui/carte';
import { VERBE, dateDeBord } from '../../src/ui/journal';
import { roseSvg } from '../../src/ui/rose';

const lire = (f: string): string => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');

describe('identité : carte marine et journal de bord', () => {
  it('le vocabulaire du jeu remplace « Jouer » (et « Lever l’ancre », pris par un autre jeu)', () => {
    expect(VERBE.partir).toBe('Hisser les voiles');
    expect(VERBE.reprendre).toBe('Reprendre le cap');
    const ui = ['ui/title.ts', 'ui/modals.ts', 'ui/port.ts', 'ui/hud.ts'].map(lire).join('\n');
    expect(ui).not.toMatch(/'Jouer'|Lever l’ancre/);
    expect(lire('ui/title.ts')).toContain('VERBE.partir');
    expect(lire('ui/modals.ts')).toContain('button(VERBE.partir');
  });

  it('les entrées du journal sont datées à l’ancienne', () => {
    expect(dateDeBord(new Date(2026, 11, 4))).toBe('4 déc.');
    expect(dateDeBord(new Date(2027, 0, 31))).toBe('31 janv.');
    expect(dateDeBord(new Date(2027, 4, 1))).toBe('1 mai');
  });

  it('caps et aires de vent : nord en haut, sens horaire', () => {
    const o = { x: 50, y: 50 };
    expect(cap(o, { x: 50, y: 10 })).toBeCloseTo(0);
    expect(cap(o, { x: 90, y: 50 })).toBeCloseTo(90);
    expect(cap(o, { x: 50, y: 90 })).toBeCloseTo(180);
    expect(cap(o, { x: 10, y: 50 })).toBeCloseTo(270);
    expect(aire(0)).toBe('N');
    expect(aire(45)).toBe('NE');
    expect(aire(67.5)).toBe('ENE');
    expect(aire(200)).toBe('SSO');
    expect(aire(359)).toBe('N');
    expect(aire(-90)).toBe('O');
  });

  it('la route tracée part du point de départ et finit sur la mer choisie', () => {
    const d = tracerCap({ x: 16, y: 52 }, { x: 86, y: 20 });
    expect(d.startsWith('M16 52Q')).toBe(true);
    expect(d.endsWith(' 86 20')).toBe(true);
  });

  it('îles et lignes de rhumb : tracés fermés, déterministes', () => {
    const a = ile(50, 30, 5, 2);
    expect(a).toBe(ile(50, 30, 5, 2));
    expect(a.endsWith('Z')).toBe(true);
    expect(a).not.toContain('NaN');
    expect(cotes([[10, 10, 3, 1]]).match(/<path/g)).toHaveLength(2);
    expect(lignesDeRhumb({ x: 50, y: 35 }, 100, 70).match(/M50 35L/g)).toHaveLength(16);
  });

  it('la rose des vents porte une aiguille orientable et seize aires', () => {
    const svg = roseSvg({ taille: 52, aiguille: 90 });
    expect(svg).toContain('class="aiguille"');
    expect(svg).toContain('rotate(90.0 50 50)');
    expect(svg).toContain('aria-hidden="true"');
    expect(svg.match(/<path d="M50 50L/g)).toHaveLength(32);
  });

  it('le mouvement signature (aiguille qui oscille, trait de plume) est coupé en mouvement réduit', () => {
    const titre = lire('ui/titre.css');
    expect(titre).toMatch(/\.rose \.aiguille \{[^}]*animation: oscille[^}]*infinite/);
    const reduit = titre.slice(titre.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduit).toMatch(/\.rose \.aiguille, \.trait-plume \{ animation: none !important; \}/);
    expect(lire('ui/port.css')).toMatch(/prefers-reduced-motion: reduce\)[^@]*\.cap-trace\.trace \{ animation: none !important;/);
  });
});
