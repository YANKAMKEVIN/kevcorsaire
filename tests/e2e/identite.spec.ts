import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Identité « carte marine et journal de bord » : le menu est un journal (entrées datées, une seule
 * scellée de cire), le titre est le cartouche d'une carte avec sa rose des vents, et l'on choisit sa
 * mer en traçant un cap sur la carte des mers. Accessibilité des entrées et mouvement réduit.
 */

interface Kev {
  session: () => { profile: { sea: number; unlocked: number; guideDone: boolean } };
  screen: () => string;
}
const kev = <T>(page: Page, fn: (k: Kev) => T): Promise<T> =>
  page.evaluate((code) => new Function('k', `return (${code})(k);`)((window as unknown as { __kev: unknown }).__kev), fn.toString()) as Promise<T>;

/** Ouvre le port avec une partie où trois mers sont ouvertes. */
async function portAvecTroisMers(page: Page): Promise<void> {
  await page.goto('/?graine=7');
  await page.getByTestId('jouer').click();
  await page.getByTestId('intro-ok').click();
  await expect.poll(() => kev(page, (k) => k.screen())).toBe('mer');
  await kev(page, (k) => {
    const p = k.session().profile;
    p.guideDone = true;
    p.unlocked = 3;
  });
  await page.getByTestId('pause').click();
  await page.getByText('Quitter vers le menu').click();
  await page.getByTestId('jouer').click();
  await page.locator('[data-tab="carte"]').click();
}

test('accueil : le journal de bord, son verbe et ses entrées', async ({ page }) => {
  await page.goto('/?graine=7');
  const nav = page.getByRole('navigation', { name: 'Journal de bord' });
  await expect(nav).toBeVisible();
  // Une partie neuve : une entrée scellée et une entrée datée.
  const entrees = nav.getByRole('button');
  await expect(entrees).toHaveText(['Hisser les voiles', 'Réglages et commandes']);
  await expect(page.getByRole('button', { name: 'Hisser les voiles', exact: true })).toHaveAttribute('data-testid', 'jouer');
  await expect(page.locator('.title .entree.sceau')).toHaveCount(1);
  await expect(page.locator('.title .sceau-cire')).toHaveAttribute('aria-hidden', 'true');
  // La date est dans la marge (attribut, pas dans le nom du bouton).
  expect(await page.getByTestId('reglages').getAttribute('data-date')).toMatch(/^\d{1,2} \S+$/);
  // Rose des vents et titre au cartouche, rien d'ancien.
  await expect(page.locator('.cartouche .logo')).toHaveText(/Kevcorsaire/);
  await expect(page.locator('.cartouche .rose .aiguille')).toHaveCount(1);
  await expect(page.locator('.btn.ghost, .btn.primary.play')).toHaveCount(0);

  // Une partie existe : « Reprendre le cap », « Nouveau journal ».
  await page.getByTestId('jouer').click();
  await page.getByTestId('intro-ok').click();
  await expect.poll(() => kev(page, (k) => k.screen())).toBe('mer');
  await page.getByTestId('pause').click();
  await page.getByText('Quitter vers le menu').click();
  await expect(entrees).toHaveText(['Reprendre le cap', 'Nouveau journal', 'Réglages et commandes']);
});

test('accueil : entrées accessibles, 48 px au moins, focus clavier visible', async ({ page, isMobile }) => {
  await page.goto('/?graine=7');
  await expect(page.getByTestId('jouer')).toBeVisible();
  for (const b of await page.locator('.title button').all()) {
    const r = await b.boundingBox();
    expect(r && r.width >= 48 && r.height >= 48, `${await b.textContent()} ${JSON.stringify(r)}`).toBe(true);
    expect(await b.getAttribute('type')).toBe('button');
    expect((await b.getAttribute('aria-label'))?.length).toBeGreaterThan(0);
  }
  test.skip(isMobile, 'clavier sur ordinateur');
  // Le journal est le premier arrêt du clavier (au plus un arrêt avant : la carte, si elle défile).
  const focus = page.getByTestId('jouer');
  for (let i = 0; i < 3 && !(await focus.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(focus).toBeFocused();
  const style = await focus.evaluate((e) => getComputedStyle(e));
  expect(style.outlineStyle).toBe('solid');
  expect(parseFloat(style.outlineWidth)).toBeGreaterThanOrEqual(3);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('intro-ok')).toBeVisible();
});

test('accueil couché : la carte tient dans l’écran, rien ne déborde', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'téléphone couché');
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/?graine=7');
  await expect(page.getByTestId('jouer')).toBeVisible();
  await page.waitForTimeout(900);
  for (const b of await page.locator('.title button, .logo').all()) {
    const r = await b.boundingBox();
    expect(r && r.x >= 0 && r.y >= 0 && r.x + r.width <= 844 && r.y + r.height <= 390, `${await b.textContent()} ${JSON.stringify(r)}`).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test('carte des mers : on choisit sa mer en traçant un cap', async ({ page }) => {
  await portAvecTroisMers(page);
  await expect(page.locator('.sea-card.locked')).toHaveCount(1);
  const mer2 = page.getByRole('button', { name: /^Mer II : / });
  await expect(mer2).toBeVisible();
  await mer2.click();
  await expect(page.locator('.mers-cap .cap-trace')).toHaveClass(/(^|\s)trace(\s|$)/);
  await expect(page.locator('.mers-note')).toHaveText(/^Cap au [NESO]{1,3} \(\d+°\) vers La Mer des Brisants\.$/);
  // Le trait tracé, on est conduit au quai de la nouvelle mer.
  await expect(page.locator('[data-tab="quai"]')).toHaveClass(/active/);
  expect(await kev(page, (k) => k.session().profile.sea)).toBe(2);
  // Une route inconnue refuse le cap.
  await page.locator('[data-tab="carte"]').click();
  const inconnue = page.locator('.sea-card.locked');
  await expect(inconnue).toHaveAttribute('aria-disabled', 'true');
  await inconnue.dispatchEvent('click');
  await expect(page.locator('.mers-cap .cap-trace')).not.toHaveClass(/(^|\s)trace(\s|$)/);
  expect(await kev(page, (k) => k.session().profile.sea)).toBe(2);
});

test('mouvement réduit : l’aiguille ne bouge plus, le cap se trace d’un coup', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?graine=7');
  await expect(page.locator('.rose .aiguille')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.trait-plume').first()).toHaveCSS('animation-name', 'none');
  await portAvecTroisMers(page);
  await page.getByRole('button', { name: /^Mer III : / }).click();
  await expect(page.locator('[data-tab="quai"]')).toHaveClass(/active/, { timeout: 300 });
  expect(await kev(page, (k) => k.session().profile.sea)).toBe(3);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('.rose .aiguille')).toHaveCSS('animation-name', 'oscille');
});
