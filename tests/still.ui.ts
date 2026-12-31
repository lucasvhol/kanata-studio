import { expect, test, type Page } from '@playwright/test';

import { box, open, setKeys, WINDOWS } from './app';

/** A changed key of each kind, a changed mouse button and two combos. */
async function fill(page: Page) {
  await page.evaluate(async () => {
    const { studio, parseAction } = window.app;
    await studio.apply({ kind: 'add-layer', name: 'arrows', color: '#0072B2' });
    await studio.apply({
      kind: 'set-combos',
      combos: [
        { keys: ['j', 'k'], action: parseAction('esc'), timeoutMs: 50 },
        { keys: ['d', 'f'], action: parseAction('tab'), timeoutMs: 50 },
      ],
    });
  });
  await setKeys(page, {
    caps: '(tap-hold 200 200 esc (layer-while-held arrows))',
    tab: '(tap-hold 200 200 (tap-dance 250 (bspc C-c caps)) lctl)',
    mfwd: 'C-v',
  });
}

/** Where the picture is, and every key or combo in it. */
const picture = (page: Page) =>
  page.evaluate(async () => {
    // The app measures itself, too, so give it the time to do so.
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    return [...document.querySelectorAll('.picture, .picture svg, .picture .body, .picture li')].map((e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      return [x, y, width, height].map((n) => Math.round(n * 100) / 100);
    });
  });

for (const size of WINDOWS) {
  test.describe(`at ${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test('selecting a key does not move the keyboard', async ({ page }) => {
      await open(page);
      await fill(page);
      const before = await picture(page);
      expect(before.length).toBeGreaterThan(80);
      for (const name of ['a', 'caps', 'tab', 'spc', 'f12', 'left']) {
        await page.locator(`#keyboard [data-key="${name}"]`).click();
        await expect(page.locator('.editor')).toBeVisible();
        expect(await picture(page), name).toEqual(before);
      }
      await page.locator('.editor .btn-icon').click();
      await expect(page.locator('.editor')).toHaveCount(0);
      expect(await picture(page)).toEqual(before);
    });

    test('selecting a button does not move the mouse', async ({ page }) => {
      await open(page);
      await fill(page);
      await page.evaluate(() => (window.app.ui.view = 'mouse'));
      const before = await picture(page);
      expect(before.length).toBeGreaterThan(8);
      for (const name of ['mlft', 'mfwd', 'mwd']) {
        await page.locator(`#mouse button[data-key="${name}"]`).click();
        await expect(page.locator('.editor')).toBeVisible();
        expect(await picture(page), name).toEqual(before);
      }
    });

    test('selecting a combo does not move the combos', async ({ page }) => {
      await open(page);
      await fill(page);
      await page.evaluate(() => (window.app.ui.view = 'combos'));
      const before = await picture(page);
      expect(before.length).toBeGreaterThan(2);
      for (const index of [0, 1, -1]) {
        await page.locator(`[data-combo="${index}"]`).click();
        await expect(page.locator('.editor')).toBeVisible();
        expect(await picture(page), `combo ${index}`).toEqual(before);
      }
    });

    test('choosing a layer does not move the keyboard', async ({ page }) => {
      await open(page);
      await page.evaluate(() => (window.app.runner.state = { ...window.app.runner.state, activeLayer: 'base' }));
      const tab = (name: string) => page.locator('[data-tour="layers"] .name', { hasText: name });
      // With more and more layers, until they need a second line.
      for (const name of ['arrows', 'numbers', 'symbols', 'media', 'games', 'mouse', 'editing', 'windows', 'accents']) {
        await page.evaluate((name) => window.app.studio.apply({ kind: 'add-layer', name, color: '#0072B2' }), name);
        await tab('base').click();
        await expect(page.locator('.use:visible')).toHaveCount(0);
        const before = await picture(page);
        await tab(name).click();
        await expect(page.getByRole('button', { name: 'base in use' })).toBeVisible();
        await expect(page.locator('.hint')).toBeVisible();
        expect(await picture(page), name).toEqual(before);
      }
    });

    test('finding a key by pressing it does not move the keyboard', async ({ page }) => {
      await open(page);
      const before = await picture(page);
      await page.evaluate(() => (window.app.studio.capturing = true));
      await expect(page.locator('.hint')).toBeVisible();
      expect(await picture(page)).toEqual(before);
      await page.keyboard.press('q');
      await expect(page.locator('#editor-title')).toHaveText('Q');
      expect(await picture(page)).toEqual(before);
    });

    test('the first change does not move the keyboard', async ({ page }) => {
      await open(page);
      await page.locator('#keyboard [data-key="a"]').click();
      const before = await picture(page);
      await expect(page.locator('.bar')).toHaveCount(0);
      await setKeys(page, { a: 'b' });
      await expect(page.locator('.bar')).toBeVisible();
      expect(await picture(page)).toEqual(before);
    });
  });
}

test.describe('in the smallest window', () => {
  test.use({ viewport: WINDOWS[0] });

  test('everything is visible without scrolling, on every keyboard', async ({ page }) => {
    await open(page);
    await fill(page);
    const ids = await page.evaluate(() => window.app.KEYBOARDS.map((k) => k.id));
    expect(ids).toHaveLength(18);
    for (const id of ids) {
      await page.evaluate(async (id) => {
        const { studio } = window.app;
        await studio.apply({ kind: 'set-layouts', layouts: [id] });
        if (studio.selectedKey !== 'tab') studio.select('tab');
      }, id);
      await expect(page.locator('.editor')).toBeVisible();
      // From top to bottom, each below the one before.
      let above = 0;
      for (const part of ['.topbar', '[data-tour="layers"]', '.picture svg', '.editor', '.bar']) {
        const { y, height } = await box(page, part);
        expect(y, `${id}: ${part} covers what is above it`).toBeGreaterThanOrEqual(above);
        above = y + height;
      }
      expect(above, `${id}: the bar is cut off`).toBeLessThanOrEqual(WINDOWS[0].height);
      expect(await page.locator('.scroller').evaluate((e) => e.scrollTop), id).toBe(0);
    }
  });
});
