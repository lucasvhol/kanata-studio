import { expect, test, type Page } from '@playwright/test';

import type { Locale } from '../src/lib/i18n/index.svelte';
import { open, setKeys } from './app';

const TAPS = '(tap-dance 200 (a b c))';
const HOLD = '(tap-hold 200 200 c lctl)';
/** Names of the values in the row below the picture, and of its button. */
const row = async (page: Page, key: string) => {
  await page.evaluate((key) => window.app.studio.select(key), key);
  const editor = page.locator('.editor');
  return [...(await editor.locator('.value-of > :first-child').allTextContents()), ...(await editor.locator(':scope > .btn').allTextContents())];
};

const WORDS: Record<Locale, { key: string[]; button: string[]; wheel: string[] }> = {
  en: { key: ['Tap', 'Hold', 'Reset key'], button: ['Click', 'Hold', 'Reset button'], wheel: ['Scroll', 'Reset direction'] },
  es: { key: ['Tocar', 'Mantener', 'Restablecer tecla'], button: ['Clic', 'Mantener', 'Restablecer botón'], wheel: ['Girar', 'Restablecer dirección'] },
  'pt-BR': { key: ['Tocar', 'Segurar', 'Restaurar tecla'], button: ['Clicar', 'Segurar', 'Restaurar botão'], wheel: ['Girar', 'Restaurar direção'] },
  'zh-CN': { key: ['轻按', '按住', '重置按键'], button: ['点击', '按住', '重置按键'], wheel: ['滚动', '重置此方向'] },
};

for (const [lang, words] of Object.entries(WORDS)) {
  test(`keys are tapped, mouse buttons clicked and the wheel scrolled in ${lang}`, async ({ page }) => {
    await open(page, lang as Locale);
    await setKeys(page, { a: 'b', mbck: 'c', mwu: 'volu' });
    expect(await row(page, 'a')).toEqual(words.key);
    expect(await row(page, 'mbck')).toEqual(words.button);
    expect(await row(page, 'mwu')).toEqual(words.wheel);
  });
}

test('so they are in the picker, in the tooltip and when they are counted', async ({ page }) => {
  await open(page);
  await setKeys(page, { mbck: HOLD, mfwd: TAPS, mwd: TAPS, a: TAPS });
  expect(await row(page, 'a')).toEqual(['One tap', 'Two taps', 'Three taps', 'Reset key']);
  expect(await row(page, 'mfwd')).toEqual(['One click', 'Two clicks', 'Three clicks', 'Reset button']);
  expect(await row(page, 'mwd')).toEqual(['One scroll', 'Two scrolls', 'Three scrolls', 'Reset direction']);
  await expect(page.locator('#mouse button[data-key=mbck]')).toHaveAttribute('title', /C when clicked, Ctrl when held/);
  await expect(page.locator('#mouse button[data-key=mwd]')).toHaveAttribute('title', /A for one scroll, B for two, C for three/);

  await row(page, 'mbck');
  await page.locator('[data-slot=tap]').click();
  const picker = page.locator('dialog[open]');
  await expect(picker.getByRole('heading', { name: 'Mouse back: Click' })).toBeVisible();
  await picker.getByRole('tab', { name: 'Special' }).click();
  await expect(picker.getByRole('button', { name: 'One, two or three clicks' })).toBeVisible();
  await page.keyboard.press('Escape');

  await page.locator('[data-slot=hold]').click();
  await picker.getByText('Timing').click();
  await expect(picker.getByText('Click time limit')).toBeVisible();
  await expect(picker.getByText(/\btap/i)).toHaveCount(0);
});

test.describe('the wheel cannot be held', () => {
  const layer = (page: Page) => page.evaluate(() => window.app.studio.apply({ kind: 'add-layer', name: 'arrows', color: '#0072B2' }));
  const action = (page: Page) => page.evaluate(() => window.app.studio.selectedAction);

  test('so there is no Hold for it, changed or not', async ({ page }) => {
    await open(page);
    for (const key of ['mwu', 'mwd']) {
      expect(await row(page, key), key).toEqual(['Scroll']);
      await setKeys(page, { [key]: 'volu' });
      expect(await row(page, key), key).toEqual(['Scroll', 'Reset direction']);
    }
    expect(await row(page, 'mmid')).toEqual(['Click', 'Hold']);
  });

  test('so counted scrolls can only switch to a layer', async ({ page }) => {
    await open(page);
    await layer(page);
    await setKeys(page, { mwd: TAPS, mfwd: TAPS });
    for (const [key, choices] of [['mwd', 0], ['mfwd', 1]] as const) {
      await row(page, key);
      await page.locator('[data-slot=twice]').click();
      await page.locator('dialog[open]').getByRole('tab', { name: 'Layer' }).click();
      await expect(page.locator('dialog[open]').getByRole('button', { name: 'arrows' })).toBeVisible();
      await expect(page.locator('dialog[open] .list').getByRole('group'), key).toHaveCount(choices);
      await page.keyboard.press('Escape');
    }
  });

  test('so trying out tap and hold opens what it does have', async ({ page }) => {
    await open(page);
    await row(page, 'mwu');
    await page.evaluate(() => (window.app.ui.wanted = { slot: 'hold', tab: 'key' }));
    await expect(page.locator('dialog[open]').getByRole('heading', { name: 'Wheel up: Scroll' })).toBeVisible();
  });

  test('but a hold from another setup stays until it is removed', async ({ page }) => {
    await open(page);
    await setKeys(page, { mwu: HOLD });
    const before = await page.evaluate(() => JSON.stringify(window.app.studio.project));
    expect(await row(page, 'mwu')).toEqual(['Scroll', 'Hold', 'Reset direction']);
    expect(await page.evaluate(() => JSON.stringify(window.app.studio.project))).toBe(before);

    await page.locator('[data-slot=hold]').click();
    await page.locator('dialog[open] .foot').getByRole('button', { name: 'Clear' }).click();
    await expect(page.locator('[data-slot=hold]')).toHaveCount(0);
    await expect(page.locator('[data-slot=tap]')).toBeFocused();
    expect(await action(page)).toEqual({ kind: 'key', name: 'c', mods: [] });
  });
});

test('Timing has the same chevron as the rest of the app, and no triangle', async ({ page }) => {
  await open(page);
  await setKeys(page, { a: HOLD });
  await row(page, 'a');
  await page.locator('[data-slot=hold]').click();
  const summary = page.locator('dialog[open] summary');
  await expect(summary).toHaveText('Timing');
  await expect(summary).not.toHaveCSS('display', 'list-item');
  const turned = () => summary.locator('svg').evaluate((e) => getComputedStyle(e).rotate);
  expect(await turned()).toBe('none');
  await summary.press('Enter');
  await expect(page.locator('dialog[open]').getByText('Tap time limit')).toBeVisible();
  expect(await turned()).toBe('180deg');
});
