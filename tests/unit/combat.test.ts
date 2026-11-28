import { describe, expect, it } from 'vitest';
import { AMMO } from '../../src/data/ammo';
import { applyHit, canFire, fire, inArc, sideAngle, updateBalls } from '../../src/sim/cannon';
import { step } from '../../src/sim/step';
import { Rng } from '../../src/core/math';
import { enemyAt, openWorld, withPlayer } from './helpers';

describe('canonnade', () => {
  it('bâbord est à gauche du cap, tribord à droite', () => {
    const w = openWorld();
    const p = withPlayer(w, 0, 0, 0);
    expect(Math.sin(sideAngle(p, 'tribord'))).toBeCloseTo(1);
    expect(Math.sin(sideAngle(p, 'babord'))).toBeCloseTo(-1);
  });

  it('une bordée lance un boulet par canon puis recharge', () => {
    const w = openWorld();
    const p = withPlayer(w);
    const n = fire(w, p, 'tribord');
    expect(n).toBe(p.stats.guns);
    expect(w.balls).toHaveLength(n);
    expect(canFire(p, 'tribord')).toBe(false);
    expect(canFire(p, 'babord')).toBe(true);
    expect(fire(w, p, 'tribord')).toBe(0);
  });

  it('un équipage décimé tire moins de canons', () => {
    const w = openWorld();
    const p = withPlayer(w);
    p.crew = 2;
    expect(fire(w, p, 'babord')).toBeLessThan(p.stats.guns);
  });

  it('détecte une cible dans l’arc et à portée', () => {
    const w = openWorld();
    const p = withPlayer(w, 1000, 1000, 0);
    const e = enemyAt(w, 'garde', 1000, 1250);
    expect(inArc(p, e, 'tribord')).toBe(true);
    expect(inArc(p, e, 'babord')).toBe(false);
    e.y = 1000 + AMMO.boulet.range * 2;
    expect(inArc(p, e, 'tribord')).toBe(false);
  });

  it('les boulets touchent la coque, les chaînes les voiles, la mitraille l’équipage', () => {
    const w = openWorld();
    const e = enemyAt(w, 'corsaire', 0, 0);
    const base = { hull: e.hull, sails: e.sails, crew: e.crew };
    applyHit(w, e, 'boulet', 1);
    const dHull = base.hull - e.hull;
    const e2 = enemyAt(w, 'corsaire', 0, 0);
    applyHit(w, e2, 'chaine', 1);
    expect(base.sails - e2.sails).toBeGreaterThan(dHull);
    const e3 = enemyAt(w, 'corsaire', 0, 0);
    w.rng = new Rng(3);
    applyHit(w, e3, 'mitraille', 1);
    expect(base.crew - e3.crew).toBeGreaterThan(AMMO.boulet.crew);
  });

  it('une bordée bien ajustée fait mouche', () => {
    const w = openWorld();
    const p = withPlayer(w, 1000, 1000, 0);
    const e = enemyAt(w, 'garde', 1000, 1200, 0);
    e.fixed = true;
    const before = e.hull;
    fire(w, p, 'tribord');
    let hits = 0;
    for (let i = 0; i < 120; i++) updateBalls(w, 1 / 60, () => hits++);
    expect(hits).toBeGreaterThan(0);
    expect(e.hull).toBeLessThan(before);
    expect(w.balls).toHaveLength(0);
  });

  it('les boulets s’écrasent sur les îles', () => {
    const w = openWorld();
    const p = withPlayer(w, 1000, 1000, 0);
    w.islands.push({ x: 1000, y: 1150, r: 60, shape: Array(18).fill(1), kind: 'ile', seed: 1 });
    fire(w, p, 'tribord');
    for (let i = 0; i < 120; i++) updateBalls(w, 1 / 60, () => undefined);
    expect(w.events.some((e) => e.t === 'roche')).toBe(true);
  });

  it('un navire à coque nulle coule et laisse une caisse de butin', () => {
    const w = openWorld();
    withPlayer(w, 300, 300);
    const e = enemyAt(w, 'marchand', 1500, 1500);
    e.hull = 0;
    step(w, null);
    expect(e.sinking).toBeGreaterThan(0);
    expect(w.crates).toHaveLength(1);
    expect(w.renownGained).toBe(1);
    for (let i = 0; i < 60 * 4; i++) step(w, null);
    expect(w.ships.includes(e)).toBe(false);
  });

  it('le joueur ramasse le butin flottant', () => {
    const w = openWorld();
    const p = withPlayer(w, 500, 500);
    w.crates.push({ id: 99, x: 505, y: 500, gold: 120, cargo: { sel: 2, rhum: 0, epices: 1, soie: 0 }, life: 30 });
    step(w, null);
    expect(w.loot.gold).toBe(120);
    expect(w.loot.cargo.sel).toBe(2);
    expect(w.crates).toHaveLength(0);
    expect(p.sinking).toBe(-1);
  });

  it('le feu ronge la coque', () => {
    const w = openWorld();
    const p = withPlayer(w);
    p.fire = 2;
    const before = p.hull;
    for (let i = 0; i < 60; i++) step(w, null);
    expect(p.hull).toBeLessThan(before);
  });
});
