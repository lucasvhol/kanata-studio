import { expect, test, type Page } from '@playwright/test';

import { box, open, WINDOWS } from './app';

const LETTERS = 'qwertyuiopasdfghjklzxcvbnm'.split('');

/** Opens the view with this many combos. */
async function show(page: Page, count: number) {
  await page.setViewportSize(WINDOWS[0]);
  await open(page);
  await page.evaluate(
    async ([letters, count]) => {
      const { studio, ui, parseAction } = window.app;
      const combos = Array.from({ length: count }, (_, i) => ({
        keys: i < 26 ? [letters[i]!, letters[(i + 1) % 26]!] : [letters[i - 26]!, letters[i - 24]!, letters[i - 22]!],
        action: parseAction(['esc', 'C-z', '(layer-while-held base)', 'S-tab'][i % 4]!),
        timeoutMs: 50,
      }));
      if (count) await studio.apply({ kind: 'set-combos', combos });
      ui.view = 'combos';
    },
    [LETTERS, count] as const,
  );
  await expect(page.locator('.combo')).toHaveCount(count);
}

const list = (page: Page) => page.locator('.combos');
const scrolled = (page: Page) => page.evaluate(() => ({ list: document.querySelector('.combos')!.scrollTop, page: document.querySelector('.scroller')!.scrollTop }));

/** The row is whole, below the list, and nothing lies over it. */
async function expectRow(page: Page, when: string) {
  // It rises into its place when it opens.
  await page.locator('.editor').evaluate((row) => Promise.all(row.getAnimations().map((a) => a.finished)));
  const row = await box(page, '.editor');
  const above = await box(page, '.combos');
  // Without changes there is no bar.
  const bar = (await page.locator('.bar').count()) ? await box(page, '.bar') : undefined;
  expect(row.y, `${when}: below the list`).toBeGreaterThanOrEqual(above.y + above.height);
  expect(row.y + row.height, `${when}: above the bar or the end of the window`).toBeLessThanOrEqual(bar?.y ?? WINDOWS[0].height);
  const covered = await page.locator('.editor').evaluate((row) => {
    const { left, right, top, bottom } = row.getBoundingClientRect();
    const at = [top + 8, (top + bottom) / 2, bottom - 8].flatMap((y) => [left + 16, (left + right) / 2, right - 16].map((x) => [x, y] as const));
    return at.filter(([x, y]) => !row.contains(document.elementFromPoint(x, y))).length;
  });
  expect(covered, `${when}: covered`).toBe(0);
  return row;
}

test('without combos, the text about them and the row of a new one are in view', async ({ page }) => {
  await show(page, 0);
  await expect(list(page).locator('p')).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'New combo' }).click();
  await expectRow(page, 'new');
  await expect(list(page).locator('p')).toBeInViewport({ ratio: 1 });
  expect(await scrolled(page)).toEqual({ list: 0, page: 0 });
});

test('one combo and its row are in view, and nothing scrolls', async ({ page }) => {
  await show(page, 1);
  await page.locator('.combo').click();
  const row = await expectRow(page, 'one');
  await list(page).hover();
  await page.mouse.wheel(0, 2000);
  await page.waitForTimeout(150);
  expect(await scrolled(page)).toEqual({ list: 0, page: 0 });
  expect(await box(page, '.editor')).toEqual(row);
});

test.describe('with 30 combos', () => {
  test.beforeEach(({ page }) => show(page, 30));

  test('the row stays where it is while the list scrolls with the wheel', async ({ page }) => {
    await page.locator('[data-combo="1"]').click();
    const row = await expectRow(page, 'at the top');
    await expect(page.locator('[data-combo="29"]')).not.toBeInViewport();

    await list(page).hover();
    for (const step of [150, 400, 5000]) {
      await page.mouse.wheel(0, step);
      await expect.poll(async () => (await scrolled(page)).list, { message: `${step}` }).toBeGreaterThan(0);
      await page.waitForTimeout(150);
      expect(await expectRow(page, `after ${step}`)).toEqual(row);
      expect((await scrolled(page)).page).toBe(0);
    }
    await expect(page.locator('[data-combo="29"]')).toBeInViewport({ ratio: 1 });

    // The last one can be chosen from there, and the list stays.
    const at = (await scrolled(page)).list;
    await page.locator('[data-combo="29"]').click();
    await expect(page.locator('#editor-title')).toHaveText('R + Y + I');
    expect(await expectRow(page, 'the last one')).toEqual(row);
    expect((await scrolled(page)).list).toBe(at);
  });

  test('and while it scrolls with the keyboard', async ({ page }) => {
    await page.locator('[data-combo="0"]').press('Enter');
    const row = await expectRow(page, 'first');
    await page.locator('[data-combo="0"]').focus();
    for (let i = 1; i < 30; i++) await page.keyboard.press('Tab');
    await expect(page.locator('[data-combo="29"]')).toBeFocused();
    await expect(page.locator('[data-combo="29"]')).toBeInViewport({ ratio: 1 });
    expect(await expectRow(page, 'last')).toEqual(row);
    expect((await scrolled(page)).page).toBe(0);
  });

  test('also with a message above the list', async ({ page }) => {
    await page.evaluate(() => (window.app.studio.problem = { message: 'Error', help: 'oops', line: null, column: null, offset: null, length: null }));
    await expect(page.locator('main [role=status]').first()).toContainText('Kanata cannot use');
    await page.locator('[data-combo="0"]').click();
    const row = await expectRow(page, 'at the top');
    await list(page).hover();
    await page.mouse.wheel(0, 5000);
    await expect(page.locator('[data-combo="29"]')).toBeInViewport({ ratio: 1 });
    expect(await expectRow(page, 'at the end')).toEqual(row);
    expect((await scrolled(page)).page).toBe(0);
  });

  test('the row of a new one stays in view, also while its hint below is read', async ({ page }) => {
    await page.getByRole('button', { name: 'New combo' }).click();
    await expectRow(page, 'new');
    expect(await scrolled(page)).toEqual({ list: 0, page: 0 });
    await list(page).hover();
    await page.mouse.wheel(0, 5000);
    await expect(page.locator('[data-combo="29"]')).toBeInViewport();
    await expectRow(page, 'at the end of the list');
    await page.locator('.editor').hover();
    await page.mouse.wheel(0, 5000);
    const hint = page.getByText('Choose keys you do not type one after the other', { exact: false });
    await expect(hint).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(150);
    const { y, height } = (await hint.boundingBox())!;
    expect(y + height, 'above the bar').toBeLessThanOrEqual((await box(page, '.bar')).y);
    await expectRow(page, 'at the end of the page');
  });
});
