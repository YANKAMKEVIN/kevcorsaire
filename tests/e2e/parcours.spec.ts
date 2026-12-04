import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

interface Kev {
  session: () => { profile: { gold: number; stats: { shots: number } }; player: { heading: number; sailTarget: number; reload: Record<string, number> } | null; phase: string };
  screen: () => string;
  overlay: () => string | null;
  images: () => number;
}

/** Évalue fn(window.__kev) dans la page. */
const kev = <T>(page: Page, fn: (k: Kev) => T): Promise<T> =>
  page.evaluate((code) => new Function('k', `return (${code})(k);`)((window as unknown as { __kev: unknown }).__kev), fn.toString()) as Promise<T>;

test('parcours joueur : titre, premier voyage, commandes, pause, port, sauvegarde', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?graine=7');
  await expect(page.locator('.logo')).toContainText('Kevcorsaire');
  await page.getByTestId('jouer').click();
  // Premier voyage : « Hisser les voiles » sur la présentation de la mer part directement en mer.
  await page.getByTestId('intro-ok').click();
  await expect.poll(() => kev(page, (k) => k.screen())).toBe('mer');
  await expect(page.getByTestId('hud-or')).toBeVisible();

  // Voile : hisser (le geste que montre la main fantôme).
  await expect(page.getByTestId('guide-main')).toBeVisible();
  await page.getByTestId('voile-plus').click();
  await expect.poll(() => kev(page, (k) => k.session().player?.sailTarget)).toBe(2);
  await expect(page.getByTestId('guide-main')).toBeHidden();

  // Barre tactile : glisser vers tribord fait tourner le navire.
  const h0 = await kev(page, (k) => k.session().player?.heading ?? 0);
  const helm = page.getByTestId('barre');
  const box = await helm.boundingBox();
  if (!box) throw new Error('barre introuvable');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2, { steps: 5 });
  await page.waitForTimeout(900);
  await page.mouse.up();
  const h1 = await kev(page, (k) => k.session().player?.heading ?? 0);
  expect(Math.abs(h1 - h0)).toBeGreaterThan(0.2);

  // Feu tribord : une bordée part et le canon recharge.
  await page.getByTestId('feu-tribord').dispatchEvent('pointerdown');
  await expect.poll(() => kev(page, (k) => k.session().profile.stats.shots)).toBeGreaterThan(0);
  expect(await kev(page, (k) => k.session().player?.reload.tribord ?? 0)).toBeGreaterThan(0);

  // Changer de munition.
  await page.getByTestId('munition').click();
  await expect(page.getByTestId('munition')).toHaveText('Chaîne');

  // Pause puis retour au menu : la partie est sauvegardée.
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('reprendre')).toBeVisible();
  // Sous la pause, la scène arrêtée n'est plus redessinée ; elle reprend avec la navigation.
  await page.waitForTimeout(300);
  const figee = await kev(page, (k) => k.images());
  await page.waitForTimeout(500);
  expect(await kev(page, (k) => k.images())).toBe(figee);
  await page.getByTestId('reprendre').click();
  await expect(page.getByTestId('reprendre')).toHaveCount(0);
  await expect.poll(() => kev(page, (k) => k.images())).toBeGreaterThan(figee);
  await page.getByTestId('pause').click();
  await page.getByText('Quitter vers le menu').click();
  await expect(page.getByTestId('jouer')).toHaveText('Reprendre le cap');

  // Une partie existe : « Reprendre le cap » mène au port, et ses onglets.
  await page.getByTestId('jouer').click();
  await expect(page.locator('.port-head h1')).toHaveText('Port-Franc');
  for (const tab of ['chantier', 'taverne', 'marche', 'carte', 'quai']) {
    await page.locator(`[data-tab="${tab}"]`).click();
    await expect(page.locator(`[data-tab="${tab}"]`)).toHaveClass(/active/);
  }
  await page.locator('[data-tab="carte"]').click();
  await expect(page.locator('.sea-card.locked')).toHaveCount(3);
  await page.locator('[data-tab="quai"]').click();
  await page.getByTestId('prendre-la-mer').click();
  await expect.poll(() => kev(page, (k) => k.screen())).toBe('mer');
  // La main ne revient pas.
  await expect(page.getByTestId('guide-main')).toBeHidden();
  await page.getByTestId('pause').click();
  await page.getByText('Quitter vers le menu').click();
  await expect(page.getByTestId('jouer')).toHaveText('Reprendre le cap');
  await page.reload();
  await expect(page.getByTestId('jouer')).toHaveText('Reprendre le cap');
  expect(errors).toEqual([]);
});

test('clavier : barre, voile et tir', async ({ page, isMobile }) => {
  test.skip(isMobile, 'clavier sur ordinateur seulement');
  await page.goto('/?graine=8');
  await page.getByTestId('jouer').click();
  await page.getByTestId('intro-ok').click();
  await expect.poll(() => kev(page, (k) => k.screen())).toBe('mer');
  const h0 = await kev(page, (k) => k.session().player?.heading ?? 0);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(800);
  await page.keyboard.up('ArrowLeft');
  expect(await kev(page, (k) => k.session().player?.heading ?? 0)).not.toBeCloseTo(h0, 1);
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => kev(page, (k) => k.session().player?.sailTarget)).toBe(0);
  await page.keyboard.press('Space');
  await expect.poll(() => kev(page, (k) => k.session().profile.stats.shots)).toBe(2);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('reprendre')).toBeVisible();
});
