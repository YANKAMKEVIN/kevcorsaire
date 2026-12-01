import { describe, expect, it } from 'vitest';
import { TITRES_VICTOIRE, duree, phraseExploit, prochaineRecompense, raisonNaufrage, titreVictoire } from '../../src/meta/praise';

describe('victoire', () => {
  it('6 à 8 titres, tous différents, qui varient d’un capitaine à l’autre', () => {
    expect(TITRES_VICTOIRE.length).toBeGreaterThanOrEqual(6);
    expect(TITRES_VICTOIRE.length).toBeLessThanOrEqual(8);
    expect(new Set(TITRES_VICTOIRE).size).toBe(TITRES_VICTOIRE.length);
    const partie = [0, 1, 2, 3].map((v) => titreVictoire(42, v));
    expect(new Set(partie).size).toBe(4);
    for (const g of [-7, 0, 3.6, 1e9]) expect(TITRES_VICTOIRE).toContain(titreVictoire(g, 1));
  });

  it('la phrase nomme la performance de la sortie', () => {
    const p = phraseExploit({ capitaine: 'Mirelle Grisemine', coules: 3, pris: 1, images: 60 * 252, coque: 0.64 });
    expect(p).toBe('Mirelle Grisemine a amené son pavillon après 4 min 12 s de sortie, 3 navires coulés et 1 navire pris, coque à 64 %.');
    expect(phraseExploit({ capitaine: 'Dame Corail', coules: 0, pris: 0, images: 600, coque: 1 })).toBe('Dame Corail a amené son pavillon après 10 s de sortie, sans une égratignure.');
    expect(phraseExploit({ capitaine: 'X', coules: 1, pris: 0, images: 60, coque: 0.1 })).toContain('de justesse');
  });

  it('la prochaine récompense : nouvelle mer, ou la fin', () => {
    expect(prochaineRecompense(false, 'La Mer des Brisants')).toBe('Nouvelle route ouverte : La Mer des Brisants.');
    expect(prochaineRecompense(true, null)).toMatch(/libres/);
    expect(prochaineRecompense(false, null)).toMatch(/libre/);
  });

  it('durées lisibles', () => {
    expect(duree(0)).toBe('0 s');
    expect(duree(60 * 65)).toBe('1 min 05 s');
  });
});

describe('naufrage', () => {
  it('dit pourquoi et rappelle la règle, en deux phrases courtes', () => {
    for (const cause of ['boulets', 'recifs', 'eperon', 'feu', null] as const) {
      const r = raisonNaufrage(cause);
      expect(r.pourquoi.length).toBeLessThan(60);
      expect(r.conseil.length).toBeLessThan(60);
    }
    expect(raisonNaufrage('recifs').pourquoi).toMatch(/récifs/);
    expect(raisonNaufrage('feu').pourquoi).toMatch(/flammes/);
  });
});
