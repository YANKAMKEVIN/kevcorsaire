import { describe, expect, it } from 'vitest';
import { pointOfSail, sailEfficiency, updateWind } from '../../src/sim/wind';
import { openWorld } from './helpers';

const wind = { angle: 0, strength: 1 };

describe('le vent', () => {
  it('le vent de travers est l’allure la plus rapide', () => {
    const beam = sailEfficiency(Math.PI / 2, wind);
    expect(beam).toBeCloseTo(1);
    expect(sailEfficiency(0, wind)).toBeLessThan(beam);
    expect(sailEfficiency((3 * Math.PI) / 4, wind)).toBeLessThan(sailEfficiency(0, wind));
  });

  it('face au vent, on n’avance presque plus', () => {
    expect(sailEfficiency(Math.PI, wind)).toBeLessThan(0.1);
    expect(sailEfficiency(-Math.PI + 0.05, wind)).toBeLessThan(0.1);
  });

  it('la polaire est symétrique', () => {
    for (const a of [0.3, 1, 2, 2.8]) expect(sailEfficiency(a, wind)).toBeCloseTo(sailEfficiency(-a, wind));
  });

  it('nomme les allures', () => {
    expect(pointOfSail(0, wind)).toBe('Vent arrière');
    expect(pointOfSail(Math.PI / 2, wind)).toBe('Vent de travers');
    expect(pointOfSail(Math.PI, wind)).toBe('Vent debout');
  });

  it('le vent dérive autour de la direction de base de la mer', () => {
    const w = openWorld(2);
    for (let i = 0; i < 6000; i++) {
      w.time += 1 / 60;
      updateWind(w, 1 / 60);
      expect(Math.abs(w.wind.angle - w.sea.windBase)).toBeLessThanOrEqual(w.sea.windDrift + 1e-9);
      expect(w.wind.strength).toBeGreaterThanOrEqual(0.75);
      expect(w.wind.strength).toBeLessThanOrEqual(1.3);
    }
  });
});
