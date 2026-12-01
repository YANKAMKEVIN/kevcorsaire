import { describe, expect, it } from 'vitest';
import { fnv1a } from '../../src/core/math';
import { BACKUP_KEY, SAVE_KEY, defaultProfile, encode, loadSave, memoryStore, migrate, sanitize, writeSave } from '../../src/save/save';
import { SAVE_VERSION } from '../../src/save/schema';

describe('sauvegarde versionnée', () => {
  it('une partie neuve sans sauvegarde', () => {
    const r = loadSave(memoryStore());
    expect(r.source).toBe('neuve');
    expect(r.data.version).toBe(SAVE_VERSION);
  });

  it('aller-retour sans perte', () => {
    const store = memoryStore();
    const p = defaultProfile();
    p.gold = 1234;
    p.bosses = ['saline'];
    p.unlocked = 2;
    p.sea = 2;
    p.ship.upgrades.canons = 2;
    p.cargo.soie = 4;
    p.revealed['1'] = [0, 2];
    writeSave(store, p);
    const r = loadSave(store);
    expect(r.source).toBe('principale');
    expect(r.data.gold).toBe(1234);
    expect(r.data.bosses).toEqual(['saline']);
    expect(r.data.ship.upgrades.canons).toBe(2);
    expect(r.data.cargo.soie).toBe(4);
    expect(r.data.revealed['1']).toEqual([0, 2]);
  });

  it('une sauvegarde corrompue bascule sur la copie de secours', () => {
    const store = memoryStore();
    const p = defaultProfile();
    p.gold = 500;
    writeSave(store, p);
    p.gold = 900;
    writeSave(store, p);
    expect(store.map.has(BACKUP_KEY)).toBe(true);
    store.setItem(SAVE_KEY, store.getItem(SAVE_KEY)!.replace('900', '999999'));
    const r = loadSave(store);
    expect(r.source).toBe('secours');
    expect(r.data.gold).toBe(500);
  });

  it('du JSON illisible ne fait jamais planter', () => {
    const store = memoryStore();
    store.setItem(SAVE_KEY, '{pas du json');
    store.setItem(BACKUP_KEY, 'null');
    expect(loadSave(store).source).toBe('neuve');
  });

  it('migre le format v1 du prototype', () => {
    const v1 = { version: 1, gold: 777, shipClass: 'fregate', seaReached: 3, sound: false };
    const json = JSON.stringify(v1);
    const store = memoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ sum: fnv1a(json), data: json }));
    const r = loadSave(store);
    expect(r.source).toBe('principale');
    expect(r.data.version).toBe(SAVE_VERSION);
    expect(r.data.gold).toBe(777);
    expect(r.data.guideDone).toBe(false);
    expect(r.data.ship.cls).toBe('fregate');
    expect(r.data.unlocked).toBe(3);
    expect(r.data.settings.music).toBe(0);
  });

  it('migre la v2 : la main du premier geste ne revient pas à qui a déjà navigué', () => {
    const base = { ...defaultProfile(), version: 2 } as Record<string, unknown>;
    delete base.guideDone;
    const veteran = { ...base, stats: { ...defaultProfile().stats, frames: 5400, shots: 12 } };
    expect(migrate(veteran)).toMatchObject({ version: 3, guideDone: true });
    expect(migrate(base)).toMatchObject({ version: 3, guideDone: false });
    const store = memoryStore();
    const json = JSON.stringify(veteran);
    store.setItem(SAVE_KEY, JSON.stringify({ sum: fnv1a(json), data: json }));
    expect(loadSave(store).data.guideDone).toBe(true);
  });

  it('refuse une sauvegarde d’une version future', () => {
    expect(() => migrate({ version: SAVE_VERSION + 1 })).toThrow();
  });

  it('nettoie les valeurs absurdes', () => {
    const p = sanitize({
      version: 2, sea: 9, unlocked: 2, gold: -50, bosses: ['saline', 'inconnu', 'saline'],
      ship: { cls: 'radeau', hull: 'beaucoup', crew: 1e9, upgrades: { coque: 99 } },
      cargo: { sel: -3, soie: 2.6 }, renown: { 1: 4, 7: 9 }, settings: { music: 4, aimHelp: 'oui' },
      introsSeen: [1, 1, 99, 'x'], stats: { sunk: -1 },
    });
    expect(p.sea).toBe(2);
    expect(p.gold).toBe(0);
    expect(p.bosses).toEqual(['saline']);
    expect(p.ship.cls).toBe('cotre');
    expect(p.ship.upgrades.coque).toBe(3);
    expect(p.ship.crew).toBeLessThanOrEqual(52);
    expect(p.cargo.sel).toBe(0);
    expect(p.cargo.soie).toBe(3);
    expect(p.renown).toEqual({ 1: 4 });
    expect(p.settings.music).toBe(1);
    expect(p.settings.aimHelp).toBe(true);
    expect(p.introsSeen).toEqual([1]);
    expect(p.stats.sunk).toBe(0);
  });

  it('un stockage plein ne fait pas planter', () => {
    const store = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => undefined };
    expect(writeSave(store, defaultProfile())).toBe(false);
  });

  it('l’enveloppe contient une somme de contrôle', () => {
    const env = JSON.parse(encode(defaultProfile())) as { sum: string; data: string };
    expect(env.sum).toBe(fnv1a(env.data));
  });
});
