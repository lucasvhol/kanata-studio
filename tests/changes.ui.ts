import { expect, test, type Page } from '@playwright/test';

import { open } from './app';

const bar = (page: Page) => page.locator('.bar');
const count = (page: Page) => page.locator('.bar [role="status"] > :first-child');

/** Opens a value of the selected key and chooses something from the list. */
async function choose(page: Page, slot: 'tap' | 'hold', name: string) {
  await page.locator(`[data-slot="${slot}"]`).click();
  await page.locator('dialog[open] .list').getByRole('button', { name, exact: true }).first().click();
}

test.beforeEach(async ({ page }) => {
  await open(page);
  await expect(bar(page)).toHaveCount(0);
  await page.locator('#keyboard [data-key="g"]').click();
});

test('three edits to one key are one change', async ({ page }) => {
  await choose(page, 'tap', 'Esc');
  await expect(count(page)).toHaveText('1 change not saved');
  await choose(page, 'tap', 'Tab');
  await choose(page, 'hold', 'Ctrl');
  await expect(count(page)).toHaveText('1 change not saved');
  await page.locator('#keyboard [data-key="h"]').click();
  await choose(page, 'tap', 'Esc');
  await expect(count(page)).toHaveText('2 changes not saved');
});

test('undoing everything hides the bar', async ({ page }) => {
  await choose(page, 'tap', 'Esc');
  await choose(page, 'tap', 'Tab');
  await page.keyboard.press('Control+z');
  await expect(count(page)).toHaveText('1 change not saved');
  await bar(page).getByRole('button', { name: 'Undo' }).click();
  await expect(bar(page)).toHaveCount(0);
});

test('setting a key back by hand hides the bar', async ({ page }) => {
  await choose(page, 'tap', 'Esc');
  await expect(bar(page)).toBeVisible();
  await choose(page, 'tap', 'G');
  await expect(bar(page)).toHaveCount(0);

  await choose(page, 'hold', 'Ctrl');
  await expect(bar(page)).toBeVisible();
  await page.locator('.editor').getByRole('button', { name: 'Reset key' }).click();
  await expect(bar(page)).toHaveCount(0);
});

test('deleting a new combo and a new layer hides the bar', async ({ page }) => {
  await page.evaluate(() => {
    const { studio, parseAction } = window.app;
    return studio.apply({ kind: 'set-combos', combos: [{ keys: ['j', 'k'], action: parseAction('esc'), timeoutMs: 50 }] });
  });
  await page.evaluate(() => window.app.studio.apply({ kind: 'add-layer', name: 'arrows', color: '#0072B2' }));
  await expect(count(page)).toHaveText('2 changes not saved');
  await page.locator('[data-value="combos"]').click();
  await page.locator('[data-combo="0"]').click();
  await page.locator('.editor').getByRole('button', { name: 'Delete combo' }).click();
  await expect(count(page)).toHaveText('1 change not saved');
  await page.evaluate(() => window.app.studio.apply({ kind: 'remove-layer', name: 'arrows' }));
  await expect(bar(page)).toHaveCount(0);
});
