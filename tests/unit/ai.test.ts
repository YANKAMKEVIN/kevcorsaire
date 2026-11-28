import { describe, expect, it } from 'vitest';
import { dist } from '../../src/core/math';
import { LAIR_RADIUS, SAFE_HARBOR, updateAi } from '../../src/sim/ai';
import { chooseHeading, obstacleScore } from '../../src/sim/pilot';
import { addBoss } from '../../src/sim/spawn';
import { step } from '../../src/sim/step';
import { enemyAt, openWorld, withPlayer } from './helpers';

function simulate(w: ReturnType<typeof openWorld>, seconds: number): void {
  for (let i = 0; i < seconds * 60; i++) step(w, { rudder: 0, sail: 0, fire: null });
}

describe('intelligence des adversaires', () => {
  it('un marchand fuit le joueur', () => {
    const w = openWorld();
    const p = withPlayer(w, 1300, 1300);
    const m = enemyAt(w, 'marchand', 1600, 1300, 0);
    const d0 = dist(p, m);
    simulate(w, 1);
    expect(m.ai?.mode).toBe('fuite');
    simulate(w, 11);
    expect(dist(p, m)).toBeGreaterThan(d0);
  });

  it('un garde-côte se rapproche et tire', () => {
    const w = openWorld();
    const p = withPlayer(w, 1300, 1300);
    const g = enemyAt(w, 'garde', 1300 + 600, 1300, Math.PI);
    simulate(w, 25);
    expect(g.ai?.mode).toBe('chasse');
    expect(p.hull).toBeLessThan(p.stats.hullMax);
  });

  it('les ennemis ne poursuivent pas dans la rade du port', () => {
    const w = openWorld();
    const port = w.sea.port;
    withPlayer(w, port.x, port.y);
    const g = enemyAt(w, 'garde', port.x + SAFE_HARBOR * 0.5, port.y);
    updateAi(g, w, w.ships[0] ?? null, 1 / 60);
    g.ai!.timer = 0;
    updateAi(g, w, w.ships[0] ?? null, 1 / 60);
    expect(g.ai?.mode).toBe('errance');
  });

  it('un capitaine reste à son repaire tant qu’on ne le provoque pas', () => {
    const w = openWorld();
    const p = withPlayer(w, w.sea.start.x, w.sea.start.y);
    const boss = addBoss(w, 'saline');
    p.x = boss.x + 700;
    p.y = boss.y;
    if (dist(p, w.sea.lair) < LAIR_RADIUS) p.x = w.sea.lair.x - LAIR_RADIUS - 300;
    simulate(w, 5);
    expect(boss.ai?.mode).not.toBe('chasse');
    p.x = w.sea.lair.x;
    p.y = w.sea.lair.y + 200;
    simulate(w, 1);
    expect(boss.ai?.mode).toBe('chasse');
  });

  it('Grisemine appelle un renfort à mi-coque', () => {
    const w = openWorld();
    const p = withPlayer(w);
    const boss = addBoss(w, 'saline');
    p.x = boss.x + 250;
    p.y = boss.y;
    boss.hull = boss.stats.hullMax * 0.5;
    const n = w.ships.length;
    simulate(w, 0.5);
    expect(w.ships.length).toBeGreaterThan(n);
    expect(boss.ammo).toBe('boulet');
  });

  it('Dame Corail lance des brûlots qui explosent au contact', () => {
    const w = openWorld(3);
    const p = withPlayer(w);
    const boss = addBoss(w, 'meduse');
    boss.x = p.x + 300;
    boss.y = p.y;
    boss.hull *= 0.96;
    boss.ai!.special = 0;
    simulate(w, 1);
    expect(w.ships.some((s) => s.kind === 'brulot')).toBe(true);
    const hull0 = p.hull;
    simulate(w, 8);
    expect(p.hull).toBeLessThan(hull0);
  });

  it('le pilote évite les îles et louvoie', () => {
    const w = openWorld();
    const p = withPlayer(w, 1000, 1000, 0);
    w.islands.push({ x: 1200, y: 1000, r: 80, shape: Array(18).fill(1), kind: 'ile', seed: 1 });
    expect(obstacleScore(p, w, 0)).toBeGreaterThan(0);
    const h = chooseHeading(p, w, 0);
    expect(Math.abs(h)).toBeGreaterThan(0.2);
    const upwind = w.wind.angle + Math.PI;
    w.islands = [];
    const tack = chooseHeading(p, w, upwind);
    expect(Math.abs(Math.cos(tack - upwind))).toBeLessThan(0.97);
  });

  it('les patrouilles apparaissent loin du joueur', () => {
    const w = openWorld();
    const p = withPlayer(w);
    w.spawnTimer = 0;
    step(w, null);
    const others = w.ships.filter((s) => s !== p);
    expect(others.length).toBe(1);
    expect(dist(others[0]!, p)).toBeGreaterThan(700);
  });
});
