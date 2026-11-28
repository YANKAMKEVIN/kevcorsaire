import { describe, expect, it } from 'vitest';
import { dist } from '../../src/core/math';
import { SEAS } from '../../src/data/seas';
import { isLand } from '../../src/sim/geo';
import { createWorld, freeWaterNear, generateIslands } from '../../src/sim/world';
import { Rng } from '../../src/core/math';

describe('génération des mers', () => {
  for (const sea of SEAS) {
    it(`${sea.name} : départ, port et repaire en eau libre`, () => {
      const w = createWorld(sea);
      expect(isLand(w, sea.start.x, sea.start.y, 60)).toBe(false);
      expect(isLand(w, sea.port.x, sea.port.y, 20)).toBe(false);
      expect(isLand(w, sea.lair.x, sea.lair.y, 60)).toBe(false);
      expect(w.islands.length).toBeGreaterThanOrEqual(sea.islands * 0.7);
      expect(w.islands.some((i) => i.kind === 'port')).toBe(true);
    });

    it(`${sea.name} : trésors accessibles et dangers hors des zones clés`, () => {
      const w = createWorld(sea);
      expect(w.treasures.length).toBeGreaterThanOrEqual(2);
      for (const t of w.treasures) expect(isLand(w, t.x, t.y, 30)).toBe(false);
      for (const h of w.hazards) if (sea.hazard === 'lave') expect(dist(h, sea.start)).toBeGreaterThan(300);
    });
  }

  it('les îles sont identiques pour une même mer', () => {
    const a = generateIslands(SEAS[1]!);
    const b = generateIslands(SEAS[1]!);
    expect(a.map((i) => [i.x, i.y, i.r])).toEqual(b.map((i) => [i.x, i.y, i.r]));
  });

  it('les îles laissent des chenaux navigables', () => {
    for (const sea of SEAS) {
      const isl = generateIslands(sea).filter((i) => i.kind === 'ile' || i.kind === 'recif');
      for (let i = 0; i < isl.length; i++) for (let j = i + 1; j < isl.length; j++) {
        const a = isl[i]!;
        const b = isl[j]!;
        expect(dist(a, b) - a.r * 1.2 - b.r * 1.2).toBeGreaterThan(100);
      }
    }
  });

  it('trouve de l’eau libre près d’une côte', () => {
    const w = createWorld(SEAS[0]!);
    const isl = w.islands[3]!;
    const p = freeWaterNear(w, isl.x, isl.y, new Rng(1), 50);
    expect(isLand(w, p.x, p.y, 40)).toBe(false);
  });
});
