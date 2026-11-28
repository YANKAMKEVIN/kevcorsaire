import { describe, expect, it } from 'vitest';
import { seaById } from '../../src/data/seas';
import { collideIslands, collideShips, moveShip, pointInHull, targetSpeed } from '../../src/sim/ship';
import { playerStats } from '../../src/sim/stats';
import { createWorld } from '../../src/sim/world';
import { noUpgrades } from '../../src/data/upgrades';
import { enemyAt, openWorld, withPlayer } from './helpers';

function run(fn: () => void, frames: number): void {
  for (let i = 0; i < frames; i++) fn();
}

describe('navigation', () => {
  it('le navire accélère jusqu’à la vitesse permise par le vent', () => {
    const w = openWorld();
    const p = withPlayer(w, 1300, 1300, w.wind.angle + Math.PI / 2);
    p.sailTarget = 2;
    run(() => moveShip(p, w, 1 / 60), 60 * 15);
    expect(p.speed).toBeGreaterThan(p.stats.speed * 0.8);
    expect(p.speed).toBeCloseTo(targetSpeed(p, w), 0);
  });

  it('voiles amenées, le navire s’arrête', () => {
    const w = openWorld();
    const p = withPlayer(w);
    p.speed = 150;
    p.sailTarget = 0;
    run(() => moveShip(p, w, 1 / 60), 60 * 12);
    expect(p.speed).toBeLessThan(1);
  });

  it('face au vent, on avance tout de même aux avirons', () => {
    const w = openWorld();
    const p = withPlayer(w, 1300, 1300, w.wind.angle + Math.PI);
    p.sailTarget = 2;
    run(() => moveShip(p, w, 1 / 60), 60 * 10);
    expect(p.speed).toBeGreaterThan(10);
    expect(p.speed).toBeLessThan(40);
  });

  it('les voiles déchirées ralentissent', () => {
    const w = openWorld();
    const p = withPlayer(w, 1300, 1300, w.wind.angle + Math.PI / 2);
    p.sail = 2;
    const full = targetSpeed(p, w);
    p.sails = 0;
    expect(targetSpeed(p, w)).toBeLessThan(full * 0.5);
  });

  it('la barre fait tourner, plus vite en marche', () => {
    const w = openWorld();
    const a = withPlayer(w);
    a.rudder = 1;
    a.speed = 0;
    a.sailTarget = 0;
    const b = withPlayer(w);
    b.rudder = 1;
    b.speed = 160;
    b.sailTarget = 2;
    b.sail = 2;
    moveShip(a, w, 0.5);
    moveShip(b, w, 0.5);
    expect(b.heading).toBeGreaterThan(a.heading);
    expect(a.heading).toBeGreaterThan(0);
  });

  it('les améliorations augmentent coque, voiles, vitesse et cadence', () => {
    const base = playerStats('brick', noUpgrades());
    const up = playerStats('brick', { coque: 3, canons: 3, voiles: 3, equipage: 3 });
    expect(up.hullMax).toBeGreaterThan(base.hullMax);
    expect(up.sailsMax).toBeGreaterThan(base.sailsMax);
    expect(up.speed).toBeGreaterThan(base.speed);
    expect(up.reload).toBeLessThan(base.reload);
    expect(up.crewMax).toBeGreaterThan(base.crewMax);
  });
});

describe('collisions', () => {
  it('un navire ne traverse jamais une île', () => {
    const w = createWorld(seaById(1));
    const isl = w.islands.find((i) => i.kind === 'ile');
    if (!isl) throw new Error('pas d’île');
    const p = withPlayer(w, isl.x - isl.r * 2.5, isl.y, 0);
    p.sailTarget = 2;
    p.sail = 2;
    p.speed = 170;
    const hull0 = p.hull;
    for (let i = 0; i < 60 * 8; i++) {
      p.rudder = 0;
      p.heading = 0;
      moveShip(p, w, 1 / 60);
      collideIslands(p, w);
      expect(Math.hypot(p.x - isl.x, p.y - isl.y)).toBeGreaterThan(isl.r * 0.5);
    }
    expect(p.hull).toBeLessThan(hull0);
  });

  it('les navires restent dans les limites de la carte', () => {
    const w = openWorld();
    const p = withPlayer(w, 70, 70, Math.PI * 1.25);
    p.speed = 170;
    p.sailTarget = 2;
    for (let i = 0; i < 300; i++) {
      moveShip(p, w, 1 / 60);
      collideIslands(p, w);
    }
    expect(p.x).toBeGreaterThanOrEqual(60);
    expect(p.y).toBeGreaterThanOrEqual(60);
  });

  it('deux navires se repoussent, l’éperon blesse', () => {
    const w = openWorld();
    const p = withPlayer(w, 1000, 1000, 0);
    const e = enemyAt(w, 'garde', 1030, 1000, Math.PI);
    p.speed = 150;
    const before = e.hull;
    collideShips(w);
    expect(Math.hypot(e.x - p.x, e.y - p.y)).toBeGreaterThan(30);
    expect(e.hull).toBeLessThan(before);
    expect(w.events.some((ev) => ev.t === 'eperon')).toBe(true);
  });

  it('la coque est une ellipse orientée', () => {
    const w = openWorld();
    const p = withPlayer(w, 0, 0, 0);
    expect(pointInHull(p, p.stats.length * 0.45, 0)).toBe(true);
    expect(pointInHull(p, 0, p.stats.length * 0.45)).toBe(false);
    p.heading = Math.PI / 2;
    expect(pointInHull(p, 0, p.stats.length * 0.45)).toBe(true);
  });
});
