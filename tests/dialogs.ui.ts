import { expect, test, type Page } from '@playwright/test';

import { open } from './app';

const dialog = (page: Page) => page.locator('dialog[open]');

test.describe('settings', () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    await page.evaluate(() => (window.app.ui.settingsOpen = true));
    await expect(dialog(page)).toBeVisible();
  });

  test('apply at once, so there is no button to confirm', async ({ page }) => {
    await expect(dialog(page).locator('footer')).toHaveCount(0);
    await expect(dialog(page).getByRole('button', { name: 'Done' })).toHaveCount(0);
    await dialog(page).getByText('Dark', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('keep language and keyboard apart from how it looks, with the system first', async ({ page }) => {
    const sections = await dialog(page)
      .locator('section')
      .evaluateAll((all) => all.map((s) => [s.querySelector('h3')?.textContent, [...s.querySelectorAll('legend, h4')].map((e) => e.textContent), [...s.querySelectorAll('fieldset')].map((f) => f.querySelector('label')?.textContent.trim())]));
    expect(sections.slice(0, 2)).toEqual([
      ['General', ['Language', 'Your keyboard'], ['Same as the system']],
      ['Appearance', ['Theme', 'Text size'], ['Same as the system', '100 %']],
    ]);
  });

  test('say something about kanata only if it is missing or does not work', async ({ page }) => {
    const about = dialog(page).locator('section', { hasText: 'Kanata program' });
    const set = (path: string | null, version: string | null) =>
      page.evaluate(([path, version]) => {
        const { runner } = window.app;
        runner.settings = { ...runner.settings!, kanataPath: path };
        runner.kanata = { path, version, error: null };
      }, [path, version] as const);
    await set('C:/kanata.exe', '1.9.0');
    await expect(about.getByText('Version 1.9.0')).toBeVisible();
    await expect(about.getByText('C:/kanata.exe')).toBeVisible();
    await expect(about.locator('svg')).toHaveCount(0);
    await expect(about.locator('p')).toHaveCount(0);

    await set('C:/kanata.exe', null);
    await expect(about.getByRole('alert')).toContainText('That file does not work: C:/kanata.exe');
    await set(null, null);
    await expect(about.getByRole('alert')).toHaveCount(0);
    await expect(about.getByRole('button', { name: 'Download kanata' })).toBeVisible();
  });

  for (const how of ['Escape', 'X'] as const) {
    test(`keep a number that is still being typed when closed with ${how}`, async ({ page }) => {
      await dialog(page).getByText('How kanata runs').click();
      await dialog(page).getByLabel('TCP port').fill('5999');
      if (how === 'X') await dialog(page).getByRole('button', { name: 'Close' }).click();
      else await page.keyboard.press('Escape');
      await expect(dialog(page)).toHaveCount(0);
      expect(await page.evaluate(() => window.app.runner.settings?.port)).toBe(5999);
    });
  }
});

test('choosing a keyboard has no button to confirm either', async ({ page }) => {
  await open(page);
  await page.evaluate(() => (window.app.ui.keyboardOpen = true));
  await expect(dialog(page).locator('footer')).toHaveCount(0);
  await dialog(page).getByText('Very small (60%)').click();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.app.studio.keyboard.id)).toBe('ansi_60');
});
