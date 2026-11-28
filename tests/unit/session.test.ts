import { describe, expect, it } from 'vitest';
import { Session } from '../../src/game/session';
import { defaultProfile } from '../../src/save/save';
import { addRenown } from '../../src/meta/progress';
import { addEnemy } from '../../src/sim/spawn';
import { Autopilot } from '../../src/bot/autopilot';

function session(): Session {
  return new Session(defaultProfile(), 3);
}

describe('session de jeu', () => {
  it('prendre la mer place le joueur au départ', () => {
    const s = session();
    const w = s.setSail();
    expect(s.phase).toBe('mer');
    expect(s.player?.x).toBe(w.sea.start.x);
    expect(w.ships.some((x) => x.kind === 'fort')).toBe(true);
  });

  it('accoster n’est possible qu’entre les bouées du port', () => {
    const s = session();
    s.setSail();
    const p = s.player!;
    p.x = s.sea.port.x + 600;
    expect(s.canDock()).toBe(false);
    expect(s.dock()).toBe(false);
    p.x = s.sea.port.x + 50;
    p.y = s.sea.port.y;
    p.hull = 40;
    let saved = 0;
    s.onSave = () => saved++;
    expect(s.dock()).toBe(true);
    expect(s.phase).toBe('port');
    expect(s.profile.ship.hull).toBe(40);
    expect(saved).toBe(1);
  });

  it('le capitaine sort quand la renommée est atteinte', () => {
    const s = session();
    s.setSail();
    expect(s.world?.bossState).toBe('cache');
    addRenown(s.profile, 1, 99);
    s.tick(null);
    expect(s.world?.bossState).toBe('actif');
    expect(s.world?.ships.some((x) => x.kind === 'boss')).toBe(true);
    expect(s.toasts.some((t) => t.kind === 'alerte')).toBe(true);
  });

  it('un abordage gagné capture le navire et sa cargaison', () => {
    const s = session();
    const w = s.setSail();
    const p = s.player!;
    p.crew = 200;
    const m = addEnemy(w, 'marchand', p.x + 40, p.y);
    m.hull = 1;
    m.crew = 3;
    expect(s.startBoarding()).toBe(true);
    expect(s.phase).toBe('abordage');
    while (s.duel) s.duelMove(Autopilot.duelMove(s.duel.hint));
    expect(s.phase).toBe('mer');
    expect(s.lastDuel?.won).toBe(true);
    expect(w.ships.includes(m)).toBe(false);
    expect(s.profile.stats.captured).toBe(1);
    expect(s.profile.gold).toBeGreaterThan(150);
  });

  it('capturer un marchand révèle une carte au trésor, qu’on peut déterrer', () => {
    const s = session();
    const w = s.setSail();
    const p = s.player!;
    p.crew = 200;
    const m = addEnemy(w, 'marchand', p.x + 40, p.y);
    m.crew = 1;
    s.startBoarding();
    while (s.duel) s.duelMove(Autopilot.duelMove(s.duel.hint));
    const t = w.treasures.find((x) => x.revealed);
    expect(t).toBeDefined();
    expect(s.profile.revealed['1']).toContain(t!.id);
    p.x = t!.x;
    p.y = t!.y;
    const gold = s.profile.gold;
    s.tick(null);
    expect(s.profile.gold).toBeGreaterThan(gold);
    expect(s.profile.found['1']).toContain(t!.id);
  });

  it('couler le capitaine ouvre la mer suivante', () => {
    const s = session();
    const w = s.setSail();
    addRenown(s.profile, 1, 99);
    s.tick(null);
    const boss = w.ships.find((x) => x.kind === 'boss')!;
    boss.hull = 0;
    s.tick(null);
    expect(s.phase).toBe('capitaine');
    expect(s.profile.bosses).toContain('saline');
    expect(s.profile.unlocked).toBe(2);
    s.continueAfterBoss();
    s.returnToPort();
    expect(s.phase).toBe('port');
    expect(s.chooseSea(2)).toBe(true);
    expect(s.chooseSea(3)).toBe(false);
  });

  it('le naufrage ramène au port', () => {
    const s = session();
    s.setSail();
    s.profile.gold = 400;
    s.player!.hull = 0;
    for (let i = 0; i < 60 * 4 && s.phase === 'mer'; i++) s.tick(null);
    expect(s.phase).toBe('naufrage');
    s.recoverFromWreck();
    expect(s.phase).toBe('port');
    expect(s.profile.gold).toBe(300);
  });
});
