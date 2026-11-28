import { expect, test } from '@playwright/test';

/**
 * Campagne complète jouée dans le vrai jeu (rendu, interface, sauvegarde) par le pilote automatique,
 * en accéléré : du titre jusqu'à l'écran de fin, sans erreur.
 */
test('campagne complète jusqu’à la fin', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/?graine=4');
  await page.getByTestId('jouer').click();
  await page.getByTestId('intro-ok').click();
  await page.evaluate(() => (window as unknown as { __kev: { autoplay: (on: boolean, s: number) => void } }).__kev.autoplay(true, 40));
  const screen = (): Promise<string> => page.evaluate(() => (window as unknown as { __kev: { screen: () => string } }).__kev.screen());
  const bosses = (): Promise<number> => page.evaluate(() => (window as unknown as { __kev: { session: () => { profile: { bosses: string[] } } } }).__kev.session().profile.bosses.length);
  let last = -1;
  const start = Date.now();
  const deadline = Date.now() + 8 * 60_000;
  while (Date.now() < deadline) {
    if ((await screen()) === 'fin') break;
    const b = await bosses();
    if (b !== last) {
      last = b;
      console.log(`capitaines vaincus : ${b} (${Math.round((Date.now() - start) / 1000)} s)`);
    }
    await page.waitForTimeout(2000);
  }
  await expect(page.getByTestId('fin-ok')).toBeVisible();
  expect(await bosses()).toBe(4);
  expect(errors).toEqual([]);
  await page.screenshot({ path: 'test-results/fin.png' });
});
