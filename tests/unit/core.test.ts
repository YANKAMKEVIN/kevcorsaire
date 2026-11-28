import { describe, expect, it } from 'vitest';
import { Rng, angleDiff, clamp, fnv1a, formatFrames, valueNoise, wrapAngle } from '../../src/core/math';

describe('outils mathématiques', () => {
  it('ramène les angles dans ]-π, π]', () => {
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(wrapAngle(-3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(wrapAngle(0.5)).toBeCloseTo(0.5);
    expect(angleDiff(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
  });

  it('borne les valeurs', () => {
    expect(clamp(5, 0, 2)).toBe(2);
    expect(clamp(-1, 0, 2)).toBe(0);
  });

  it('génère une suite pseudo-aléatoire reproductible', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
    const c = new Rng(7);
    for (let i = 0; i < 200; i++) {
      const n = c.int(2, 5);
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(5);
    }
  });

  it('refuse de piocher dans un tableau vide', () => {
    expect(() => new Rng(1).pick([])).toThrow();
  });

  it('calcule une somme de contrôle stable', () => {
    expect(fnv1a('kevcorsaire')).toBe(fnv1a('kevcorsaire'));
    expect(fnv1a('a')).not.toBe(fnv1a('b'));
    expect(fnv1a('')).toHaveLength(8);
  });

  it('produit un bruit lisse entre 0 et 1', () => {
    for (let i = 0; i < 100; i++) {
      const v = valueNoise(i * 0.37, i * 0.11, 9);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
    expect(Math.abs(valueNoise(1.5, 1.5, 3) - valueNoise(1.51, 1.5, 3))).toBeLessThan(0.05);
  });

  it('formate une durée', () => {
    expect(formatFrames(60 * 125)).toBe('2:05');
  });
});
