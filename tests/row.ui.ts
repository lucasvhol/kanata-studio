import { expect, test } from '@playwright/test';

import { open, setKeys, WINDOWS } from './app';

/** The most a key can have: three taps and a hold. */
const FULL = (hold: string) => `(tap-hold 200 200 (tap-dance 250 (pp next prev)) ${hold})`;

for (const id of ['en', 'es', 'pt-BR', 'zh-CN'] as const)
  for (const size of WINDOWS)
    test(`the longest editor row is one line with whole names in ${id} at ${size.width}x${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, id);
      await setKeys(page, { mwu: FULL('lctl'), mfwd: FULL('lsft'), caps: FULL('lsft') });
      for (const key of ['mwu', 'mfwd', 'caps']) {
        await page.evaluate((key) => window.app.studio.select(key), key);
        const row = page.locator('.editor');
        await expect(row.locator('.value')).toHaveCount(4);
        const found = await row.evaluate((row) => {
          const cut = (e: Element) => e.scrollWidth > e.clientWidth;
          const { right, height } = row.getBoundingClientRect();
          return {
            height,
            inside: [...row.querySelectorAll('.value, .btn, .btn-icon')].every((b) => b.getBoundingClientRect().right <= right) && right <= innerWidth,
            title: cut(row.querySelector('.title')!),
            names: [...row.querySelectorAll('.value-of > :first-child')].filter(cut).length,
            hold: cut(row.querySelector('[data-slot=hold] .truncate')!),
          };
        });
        expect(found, key).toEqual({ height: 56, inside: true, title: false, names: 0, hold: false });
      }
    });
