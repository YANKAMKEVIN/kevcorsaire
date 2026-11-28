import { describe, expect, it } from 'vitest';
import { emptyCargo, cargoCount } from '../../src/data/goods';
import { SHIP_CLASSES } from '../../src/data/ships';
import { FREE_PATCH, addLoot, buyShip, buyUpgrade, cargoValue, recruit, repair, repairCost, sellAll, shipCost, statsOf, upgradeCost, wreck } from '../../src/meta/port';
import { addRenown, bossReady, defeatBoss, rank, renownIn, totalRenown } from '../../src/meta/progress';
import { defaultProfile } from '../../src/save/save';

describe('le port', () => {
  it('le charpentier colmate gratuitement la moitié de la coque', () => {
    const p = defaultProfile();
    p.gold = 0;
    p.ship.hull = 1;
    repair(p);
    expect(p.ship.hull).toBeCloseTo(statsOf(p).hullMax * FREE_PATCH);
  });

  it('réparer coûte de l’or et remet à neuf', () => {
    const p = defaultProfile();
    p.gold = 10000;
    p.ship.hull = 80;
    p.ship.sails = 10;
    const cost = repairCost(p);
    expect(cost).toBeGreaterThan(0);
    repair(p);
    expect(p.ship.hull).toBe(statsOf(p).hullMax);
    expect(p.ship.sails).toBe(statsOf(p).sailsMax);
    expect(p.gold).toBeLessThan(10000);
    expect(repairCost(p)).toBe(0);
  });

  it('une réparation partielle si l’or manque', () => {
    const p = defaultProfile();
    p.ship.hull = statsOf(p).hullMax * 0.6;
    p.ship.sails = 0;
    p.gold = 10;
    repair(p);
    expect(p.gold).toBe(0);
    expect(p.ship.sails).toBeGreaterThan(0);
    expect(p.ship.sails).toBeLessThan(statsOf(p).sailsMax);
  });

  it('des volontaires rejoignent un équipage trop maigre', () => {
    const p = defaultProfile();
    p.gold = 0;
    p.ship.crew = 1;
    recruit(p);
    expect(p.ship.crew).toBe(Math.round(statsOf(p).crewMax * 0.4));
    p.gold = 5000;
    recruit(p);
    expect(p.ship.crew).toBe(statsOf(p).crewMax);
  });

  it('vendre la cargaison selon les cours de la mer', () => {
    const p = defaultProfile();
    p.cargo = { sel: 4, rhum: 0, epices: 2, soie: 1 };
    const value = cargoValue(p.cargo, p.sea);
    const gold0 = p.gold;
    expect(sellAll(p)).toBe(value);
    expect(p.gold).toBe(gold0 + value);
    expect(cargoCount(p.cargo)).toBe(0);
    expect(cargoValue({ ...emptyCargo(), soie: 1 }, 4)).toBeGreaterThan(cargoValue({ ...emptyCargo(), soie: 1 }, 1));
  });

  it('les améliorations ont trois niveaux', () => {
    const p = defaultProfile();
    p.gold = 1e6;
    const hull0 = statsOf(p).hullMax;
    for (let i = 0; i < 3; i++) expect(buyUpgrade(p, 'coque')).toBe(true);
    expect(buyUpgrade(p, 'coque')).toBe(false);
    expect(upgradeCost(p, 'coque')).toBeNull();
    expect(statsOf(p).hullMax).toBeGreaterThan(hull0);
    expect(p.ship.hull).toBeCloseTo(statsOf(p).hullMax);
  });

  it('pas d’amélioration sans or', () => {
    const p = defaultProfile();
    p.gold = 10;
    expect(buyUpgrade(p, 'canons')).toBe(false);
    expect(p.ship.upgrades.canons).toBe(0);
  });

  it('changer de navire : reprise de l’ancien, pas de retour en arrière', () => {
    const p = defaultProfile();
    p.gold = 1e6;
    expect(shipCost(p, 'brick')).toBe(SHIP_CLASSES.brick.price);
    expect(buyShip(p, 'brick')).toBe(true);
    expect(p.ship.cls).toBe('brick');
    expect(shipCost(p, 'fregate')).toBe(SHIP_CLASSES.fregate.price - SHIP_CLASSES.brick.price / 2);
    expect(buyShip(p, 'cotre')).toBe(false);
    expect(buyShip(p, 'brick')).toBe(false);
  });

  it('le butin respecte la place en cale, la soie d’abord', () => {
    const p = defaultProfile();
    const cap = statsOf(p).cargo;
    const lost = addLoot(p, 50, { sel: cap, rhum: 0, epices: 0, soie: 5 });
    expect(p.cargo.soie).toBe(5);
    expect(cargoCount(p.cargo)).toBe(cap);
    expect(lost).toBe(5);
    expect(p.stats.goldEarned).toBe(50);
  });

  it('le naufrage coûte la cargaison et un quart de l’or', () => {
    const p = defaultProfile();
    p.gold = 1000;
    p.cargo.soie = 3;
    p.renown['1'] = 5;
    const { goldLost } = wreck(p);
    expect(goldLost).toBe(250);
    expect(p.gold).toBe(750);
    expect(cargoCount(p.cargo)).toBe(0);
    expect(p.ship.hull).toBe(statsOf(p).hullMax);
    expect(renownIn(p, 1)).toBe(3);
    expect(p.stats.wrecks).toBe(1);
  });
});

describe('progression', () => {
  it('la renommée fait sortir le capitaine', () => {
    const p = defaultProfile();
    expect(bossReady(p, 1)).toBe(false);
    addRenown(p, 1, 100);
    expect(bossReady(p, 1)).toBe(true);
  });

  it('vaincre un capitaine ouvre la mer suivante, le dernier termine le jeu', () => {
    const p = defaultProfile();
    expect(defeatBoss(p, 'saline')).toBe('suite');
    expect(p.unlocked).toBe(2);
    expect(bossReady(p, 1)).toBe(false);
    defeatBoss(p, 'croc');
    defeatBoss(p, 'meduse');
    expect(p.unlocked).toBe(4);
    expect(defeatBoss(p, 'souverain')).toBe('fin');
  });

  it('les rangs montent avec la renommée', () => {
    const p = defaultProfile();
    expect(rank(p)).toBe('Mousse');
    addRenown(p, 1, 40);
    expect(totalRenown(p)).toBe(40);
    expect(rank(p)).toBe('Capitaine redouté');
  });
});
