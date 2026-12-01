import { describe, expect, it } from 'vitest';
import { BOUT_DU_DOIGT, CONSIGNE, MAIN_PATH, guideCible, premierGeste } from '../../src/meta/guide';

const base = { fait: false, ecran: 'mer', fenetre: false, pilote: false };

describe('premier geste guidé', () => {
  it('désigne le bouton qui hisse la voile au premier voyage', () => {
    expect(guideCible(base)).toBe('voile-plus');
    expect(CONSIGNE['voile-plus']).toMatch(/voile/);
  });

  it('ne montre rien une fois le geste fait : la main ne revient pas', () => {
    expect(guideCible({ ...base, fait: true })).toBeNull();
  });

  it('se tait hors de la mer, sous une fenêtre ou avec le pilote automatique', () => {
    for (const ecran of ['titre', 'port', 'fin']) expect(guideCible({ ...base, ecran })).toBeNull();
    expect(guideCible({ ...base, fenetre: true })).toBeNull();
    expect(guideCible({ ...base, pilote: true })).toBeNull();
  });

  it('le geste compte quand la voile monte, pas quand elle baisse ou reste', () => {
    expect(premierGeste(1, 2)).toBe(true);
    expect(premierGeste(1, 1)).toBe(false);
    expect(premierGeste(1, 0)).toBe(false);
  });

  it('la main est dessinée dans sa boîte, doigt en haut', () => {
    expect(MAIN_PATH.startsWith('M')).toBe(true);
    expect(BOUT_DU_DOIGT.x).toBeGreaterThan(0);
    expect(BOUT_DU_DOIGT.y).toBeLessThan(16);
  });
});
