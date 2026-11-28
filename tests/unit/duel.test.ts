import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/math';
import { Autopilot } from '../../src/bot/autopilot';
import { MAX_ROUNDS, MOVES, boardTarget, isBoardable, lossFor, outcome, pickMove, playRound, startDuel } from '../../src/sim/duel';
import { enemyAt, openWorld, withPlayer } from './helpers';

describe('duel d’abordage', () => {
  it('Charge > Feinte > Riposte > Charge', () => {
    expect(outcome('charge', 'feinte')).toBe(1);
    expect(outcome('feinte', 'riposte')).toBe(1);
    expect(outcome('riposte', 'charge')).toBe(1);
    expect(outcome('feinte', 'charge')).toBe(-1);
    for (const m of MOVES) expect(outcome(m, m)).toBe(0);
  });

  it('le coup qui bat l’indice', () => {
    for (const m of MOVES) expect(outcome(Autopilot.duelMove(m), m)).toBe(1);
  });

  it('les tendances du capitaine pèsent sur ses coups', () => {
    const rng = new Rng(5);
    const counts = { charge: 0, feinte: 0, riposte: 0 };
    for (let i = 0; i < 3000; i++) counts[pickMove({ charge: 3, feinte: 1, riposte: 1 }, rng)]++;
    expect(counts.charge).toBeGreaterThan(counts.feinte * 2);
  });

  it('l’indice dit vrai environ deux fois sur trois', () => {
    const w = openWorld();
    const p = withPlayer(w);
    const e = enemyAt(w, 'garde', 1400, 1300);
    let truth = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const d = startDuel(p, e, w.rng);
      if (d.hint === d.pending) truth++;
    }
    expect(truth / N).toBeGreaterThan(0.6);
    expect(truth / N).toBeLessThan(0.74);
  });

  it('une manche gagnée coûte des hommes à l’ennemi', () => {
    const w = openWorld();
    const p = withPlayer(w);
    const e = enemyAt(w, 'garde', 1400, 1300);
    const d = startDuel(p, e, w.rng);
    const enemy0 = d.enemyCrew;
    const win = Autopilot.duelMove(d.pending);
    playRound(d, win, w.rng);
    expect(d.enemyCrew).toBe(Math.max(0, enemy0 - lossFor(d.playerStart, d.playerMult)));
    expect(d.log[0]?.result).toBe(1);
  });

  it('le duel s’arrête après cinq manches au plus', () => {
    const w = openWorld();
    const p = withPlayer(w);
    p.crew = 400;
    const e = enemyAt(w, 'corsaire', 1400, 1300);
    e.crew = 400;
    const d = startDuel(p, e, w.rng);
    let guard = 0;
    while (!d.over && guard++ < 20) playRound(d, 'charge', w.rng);
    expect(d.over).toBe(true);
    expect(d.log.length).toBeLessThanOrEqual(MAX_ROUNDS);
  });

  it('suivre l’indice gagne la plupart des abordages à forces égales', () => {
    const w = openWorld();
    const p = withPlayer(w);
    let won = 0;
    for (let i = 0; i < 300; i++) {
      p.crew = 40;
      const e = enemyAt(w, 'garde', 1400, 1300);
      e.crew = 40;
      const d = startDuel(p, e, w.rng);
      while (!d.over) playRound(d, Autopilot.duelMove(d.hint), w.rng);
      if (d.won) won++;
    }
    expect(won / 300).toBeGreaterThan(0.7);
  });

  it('on n’aborde qu’un navire affaibli et bord à bord', () => {
    const w = openWorld();
    const p = withPlayer(w, 1000, 1000);
    const e = enemyAt(w, 'garde', 1060, 1000);
    expect(isBoardable(e)).toBe(false);
    expect(boardTarget(w, p)).toBeNull();
    e.hull = e.stats.hullMax * 0.3;
    expect(boardTarget(w, p)).toBe(e);
    e.x = 1600;
    expect(boardTarget(w, p)).toBeNull();
    const fort = enemyAt(w, 'fort', 1050, 1000);
    fort.hull = 1;
    expect(isBoardable(fort)).toBe(false);
  });
});
