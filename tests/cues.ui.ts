import { expect, test, type Page } from '@playwright/test';

import { open, setKeys } from './app';

test.use({ viewport: { width: 960, height: 600 } });

/** How a line of a key is drawn, in pixels. */
const line = (page: Page, key: string, which: 'ring' | 'focus') =>
  page.locator(`#keyboard [data-key="${key}"] .${which}`).evaluate((e: SVGPathElement) => {
    const { stroke, strokeWidth, strokeDasharray, display } = getComputedStyle(e);
    const scale = e.getScreenCTM()!.a;
    const width = parseFloat(strokeWidth) * scale;
    return { shown: display !== 'none' && stroke !== 'none', dashed: strokeDasharray !== 'none', width, left: e.getBBox().x * scale };
  });

for (const [name, theme, forcedColors] of [
  ['light', 'light', 'none'],
  ['dark', 'dark', 'none'],
  ['light contrast', 'light', 'active'],
  ['dark contrast', 'dark', 'active'],
] as const) {
  test.describe(`${name} theme`, () => {
    test.use({ colorScheme: theme, contextOptions: { forcedColors } });

    test.beforeEach(async ({ page }) => {
      await page.addInitScript((theme) => localStorage.setItem('ks-theme', theme), theme);
      await open(page);
      await page.evaluate(() => window.app.studio.apply({ kind: 'add-layer', name: 'arrows', color: '#0072B2' }));
      await setKeys(page, { a: 'esc' });
      await setKeys(page, { j: 'left' }, 'arrows');
      await page.evaluate(() => window.app.studio.show('arrows', 'd'));
      await expect(page.locator('.editor')).toBeVisible();
    });

    test('focus is a thin outline with a gap, selection a thick ring', async ({ page }) => {
      const key = (name: string) => page.locator(`#keyboard [data-key="${name}"]`);
      await key('s').focus();
      await page.keyboard.press('ArrowLeft'); // to A, by keyboard
      expect(await line(page, 'a', 'focus')).toMatchObject({ shown: true, dashed: false });
      expect(await line(page, 'a', 'ring')).toMatchObject({ shown: false });
      expect(await line(page, 'd', 'ring')).toMatchObject({ shown: true, dashed: false });
      expect(await line(page, 'd', 'focus')).toMatchObject({ shown: false });

      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight'); // D is both now
      const ring = await line(page, 'd', 'ring');
      const focus = await line(page, 'd', 'focus');
      expect([ring.shown, focus.shown]).toEqual([true, true]);
      expect(ring.width).toBeGreaterThanOrEqual(1.8 * focus.width);
      expect(focus.width).toBeGreaterThanOrEqual(1);
      // What is free between the two lines.
      expect(ring.left - focus.left - (ring.width + focus.width) / 2).toBeGreaterThanOrEqual(0.9);
    });

    test('an inherited key is flat and has no outline', async ({ page }) => {
      const drawn = (key: string) =>
        page.locator(`#keyboard [data-key="${key}"]`).evaluate((e) => {
          const [body, top] = ['.body', '.top'].map((part) => getComputedStyle(e.querySelector(part)!));
          return { outlined: body!.stroke !== 'none' || top!.stroke !== 'none', flat: top!.fill === 'rgba(0, 0, 0, 0)' };
        });
      for (const key of ['a', 'k']) expect(await drawn(key), key).toEqual({ outlined: false, flat: true });
      expect((await drawn('j')).flat).toBe(false);
    });

    test('only an empty value is dashed', async ({ page }) => {
      const dashed = await page.evaluate(() =>
        [...document.querySelectorAll('main *')]
          .filter((e) => {
            const s = getComputedStyle(e);
            return s.borderTopStyle === 'dashed' || s.outlineStyle === 'dashed' || (e instanceof SVGElement && s.strokeDasharray !== 'none');
          })
          .map((e) => e.textContent!.trim()),
      );
      expect(dashed).toEqual(['Nothing']);
    });
  });
}
