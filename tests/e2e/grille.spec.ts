import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/**
 * Grille du top 10 mobile, sur un téléphone debout (Pixel 7) : un seul gros bouton d'action sous le
 * pouce, deux touchers au plus avant de jouer, premier geste guidé par une main fantôme et fait en
 * moins de 10 s, textes lisibles (4,5:1), cibles d'au moins 48 px, naufrage qui se relance d'un toucher.
 * Chaque mesure attend la fin des animations d'entrée : la CI est plus lente que nos machines.
 */

interface Kev {
  session: () => { profile: { guideDone: boolean }; player: { sailTarget: number; hull: number } | null; phase: string };
  screen: () => string;
  overlay: () => string | null;
}
const kev = <T>(page: Page, fn: (k: Kev) => T): Promise<T> =>
  page.evaluate((code) => new Function('k', `return (${code})(k);`)((window as unknown as { __kev: unknown }).__kev), fn.toString()) as Promise<T>;

/** Attend que plus rien ne bouge dans la page et que l'élément soit visible et immobile. */
async function stable(page: Page, loc: Locator): Promise<void> {
  await expect(loc).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || (a.effect?.getTiming().iterations ?? 1) === Infinity), null, { timeout: 15_000 });
  let prev = '';
  await expect.poll(async () => {
    const b = await loc.boundingBox();
    const cur = JSON.stringify(b && [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]);
    const same = cur === prev;
    prev = cur;
    return same;
  }, { intervals: [150], timeout: 10_000 }).toBe(true);
}

/** Cibles tactiles visibles de moins de 48 px. */
const petitesCibles = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, input, [role=button], [data-testid="barre"]')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && (r.width < 48 || r.height < 48);
      })
      .map((e) => `${e.dataset.testid ?? e.textContent?.trim()} ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`),
  );

/** Textes visibles sous 4,5:1, fonds composés (couleurs, voiles transparents, dégradés : on prend le pire). */
const textesPeuLisibles = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const rgba = (c: string): number[] => {
      const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
      return [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0, m[3] ?? 1];
    };
    const lum = (c: number[]): number => {
      const f = (v: number): number => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(c[0] ?? 0) + 0.7152 * f(c[1] ?? 0) + 0.0722 * f(c[2] ?? 0);
    };
    const ratio = (a: number[], b: number[]): number => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
      return (x + 0.05) / (y + 0.05);
    };
    const fonds = (el: Element): number[][] => {
      const chaine: Element[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) chaine.unshift(e);
      let cands = [[11, 26, 36]];
      for (const e of chaine) {
        const cs = getComputedStyle(e);
        const c = rgba(cs.backgroundColor);
        const a = c[3] ?? 0;
        if (a > 0) cands = cands.map((col) => col.map((v, i) => v * (1 - a) + (c[i] ?? 0) * a));
        if (cs.backgroundImage.includes('gradient') && cs.backgroundClip !== 'text' && !e.matches('.title, .port, .ending, .sea-card')) {
          const stops = (cs.backgroundImage.match(/rgba?\([^)]*\)/g) ?? []).map(rgba).filter((s) => (s[3] ?? 0) >= 0.9);
          if (stops.length) cands = stops.map((s) => s.slice(0, 3));
        }
      }
      return cands;
    };
    const out: string[] = [];
    // Une fenêtre ouverte recouvre l'écran d'un voile : on ne lit qu'elle.
    const w = document.createTreeWalker(document.querySelector('.modal') ?? document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode;
      const el = n.parentElement;
      if (!el || !n.textContent?.trim() || el.closest('button:disabled, .logo, .credit, canvas')) continue;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!r.width || cs.visibility === 'hidden' || !el.checkVisibility()) continue;
      const c = rgba(cs.color);
      if ((c[3] ?? 1) === 0) continue; // texte volontairement effacé (pavillon sous un portrait peint)
      let op = 1;
      for (let e: Element | null = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
      const pire = Math.min(...fonds(el).map((bg) => ratio(c.slice(0, 3).map((v, i) => (v * (c[3] ?? 1) + (bg[i] ?? 0) * (1 - (c[3] ?? 1))) * op + (bg[i] ?? 0) * (1 - op)), bg)));
      if (pire < 4.5) out.push(`« ${n.textContent.trim().slice(0, 30)} » ${pire.toFixed(2)}:1`);
    }
    return [...new Set(out)];
  });

test('grille : accueil sous le pouce, premier geste guidé en moins de 10 s, lisible, cibles de 48 px', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mesurée sur un téléphone debout');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now();
  await page.goto('/?graine=7');
  const h = page.viewportSize()?.height ?? 0;

  // Accueil : un seul gros bouton d'action, au moins 240 × 52, centré entre 72 et 79 % de la hauteur.
  const jouer = page.getByTestId('jouer');
  await stable(page, jouer);
  await expect(jouer).toHaveText('Hisser les voiles');
  const b = await jouer.boundingBox();
  if (!b) throw new Error('entrée « Hisser les voiles » introuvable');
  const centre = (b.y + b.height / 2) / h;
  expect(b.width, 'largeur du bouton principal').toBeGreaterThanOrEqual(240);
  expect(b.height, 'hauteur du bouton principal').toBeGreaterThanOrEqual(52);
  expect(centre, `centre du bouton à ${(centre * 100).toFixed(1)} %`).toBeGreaterThanOrEqual(0.72);
  expect(centre).toBeLessThanOrEqual(0.79);
  await expect(page.locator('.title .entree.sceau'), 'un seul sceau de cire (une seule action) à l’accueil').toHaveCount(1);
  await expect(page.locator('.title .btn'), 'l’accueil n’a que des entrées du journal').toHaveCount(0);
  expect(await petitesCibles(page), 'cibles de l’accueil').toEqual([]);
  expect(await textesPeuLisibles(page), 'textes de l’accueil').toEqual([]);

  // Deux touchers au plus avant de jouer : « Hisser les voiles » à l'accueil, puis sur la mer présentée.
  let touchers = 0;
  await jouer.tap();
  touchers++;
  const larguer = page.getByTestId('intro-ok');
  await stable(page, larguer);
  expect(await textesPeuLisibles(page), 'textes de la présentation').toEqual([]);
  await larguer.tap();
  touchers++;
  await expect.poll(() => kev(page, (k) => k.screen())).toBe('mer');
  expect(touchers, 'touchers avant de jouer').toBeLessThanOrEqual(2);

  // La main fantôme désigne la voile, sans voler le toucher.
  const main = page.getByTestId('guide-main');
  const voile = page.getByTestId('voile-plus');
  await expect(main).toBeVisible();
  await expect(page.locator('.guide-bulle')).toHaveText(/Hisse la voile/);
  expect(await main.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  expect(await voile.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }), 'le toucher passe à travers la main et le voile').toBe(true);
  await stable(page, voile);
  expect(await petitesCibles(page), 'cibles en mer').toEqual([]);
  expect(await textesPeuLisibles(page), 'textes en mer').toEqual([]);

  // Premier geste là où la main le montre : la voile monte, la main s'efface, en moins de 10 s.
  await voile.tap();
  await expect.poll(() => kev(page, (k) => k.session().player?.sailTarget)).toBe(2);
  const secondes = (Date.now() - t0) / 1000;
  console.log(`premier geste en ${secondes.toFixed(1)} s, ${touchers} touchers avant de jouer, bouton ${Math.round(b.width)} × ${Math.round(b.height)} à ${(centre * 100).toFixed(1)} %`);
  expect(secondes, `premier geste en ${secondes.toFixed(1)} s`).toBeLessThan(10);
  await expect(main).toBeHidden();
  expect(await kev(page, (k) => k.session().profile.guideDone), 'premier geste retenu dans la sauvegarde').toBe(true);

  // La pause : cibles et textes.
  await page.getByTestId('pause').tap();
  await stable(page, page.getByTestId('reprendre'));
  expect(await petitesCibles(page), 'cibles de la pause').toEqual([]);
  expect(await textesPeuLisibles(page), 'textes de la pause').toEqual([]);
  await page.getByTestId('reprendre').tap();

  // Naufrage : court, dit pourquoi, se relance en un toucher (« Revanche » : de nouveau en mer).
  await kev(page, (k) => {
    const p = k.session().player;
    if (p) p.hull = 0;
  });
  // Le navire sombre (3 s), puis la fenêtre s'ouvre (1,6 s) : stable() attend jusqu'à 20 s.
  const revanche = page.getByTestId('revanche');
  await stable(page, revanche);
  await expect(page.getByTestId('pourquoi')).toBeVisible();
  expect(await textesPeuLisibles(page), 'textes du naufrage').toEqual([]);
  expect(await petitesCibles(page), 'cibles du naufrage').toEqual([]);
  await revanche.tap();
  await expect.poll(() => kev(page, (k) => `${k.screen()} ${k.overlay()}`)).toBe('mer null');
  await expect(main, 'la main ne revient pas').toBeHidden();

  // Au retour, la partie existe et la main ne revient toujours pas.
  await page.reload();
  await stable(page, jouer);
  await expect(jouer).toHaveText('Reprendre le cap');
  expect(await petitesCibles(page), 'cibles de l’accueil avec une partie').toEqual([]);
  await jouer.tap();
  const partir = page.getByTestId('prendre-la-mer');
  await stable(page, partir);
  expect(await petitesCibles(page), 'cibles du port').toEqual([]);
  expect(await textesPeuLisibles(page), 'textes du port').toEqual([]);
  await partir.tap();
  await expect.poll(() => kev(page, (k) => k.screen())).toBe('mer');
  await expect(main).toBeHidden();
  expect(errors).toEqual([]);
});
