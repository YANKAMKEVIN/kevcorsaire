import { describe, expect, it } from 'vitest';
import { playCampaign, shopAtPort } from '../../src/bot/campaign';
import { defaultProfile } from '../../src/save/save';

describe('campagne complète (pilote automatique, sans rendu)', () => {
  it('le robot vainc les quatre capitaines et voit la fin', () => {
    const r = playCampaign(4);
    expect(r.bosses).toEqual(['saline', 'croc', 'meduse', 'souverain']);
    expect(r.finished).toBe(true);
  }, 120_000);

  it('la simulation est déterministe pour une même graine', () => {
    const a = playCampaign(5, 60 * 60 * 10);
    const b = playCampaign(5, 60 * 60 * 10);
    expect(a).toEqual(b);
  }, 60_000);

  it('les achats du robot ne rendent jamais l’or négatif', () => {
    const p = defaultProfile();
    p.gold = 2600;
    p.cargo.soie = 5;
    shopAtPort(p);
    expect(p.gold).toBeGreaterThanOrEqual(0);
    expect(p.ship.cls).toBe('brick');
  });
});
