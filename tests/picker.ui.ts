import { expect, test, type Page } from '@playwright/test';

import { open, setKeys } from './app';

test.use({ viewport: { width: 960, height: 600 } });

/** Where the key is set, what it is set to, and where that is shown. */
const VALUES = [
  { name: 'a key that does its own job', slot: 'tap', code: null, tab: 'Key', shows: 'G' },
  { name: 'a key near the end of the list', slot: 'tap', code: 'rsft', tab: 'Key', shows: 'Right Shift' },
  { name: 'a media key', slot: 'hold', code: '(tap-hold 200 200 g volu)', tab: 'Key', shows: 'Volume up' },
  { name: 'a well-known shortcut', slot: 'tap', code: 'C-c', tab: 'Key', shows: 'CopyCtrl+C' },
  { name: 'any other shortcut', slot: 'tap', code: 'C-S-k', tab: 'Key', shows: 'Ctrl+Shift+K' },
  { name: 'a layer while held', slot: 'hold', code: '(tap-hold 200 200 g (layer-while-held arrows))', tab: 'Layer', shows: 'arrows' },
  { name: 'a layer to switch to', slot: 'tap', code: '(layer-switch arrows)', tab: 'Layer', shows: 'arrows' },
  { name: 'a hold that switches the layer', slot: 'hold', code: '(tap-hold 200 200 g (layer-switch arrows))', tab: 'Layer', shows: 'arrows' },
] as const;

for (const { name, slot, code, tab, shows } of VALUES) {
  test(`opens on ${name}`, async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.app.studio.apply({ kind: 'add-layer', name: 'arrows', color: '#0072B2' }));
    if (code) await setKeys(page, { g: code });
    await page.locator('#keyboard [data-key="g"]').click();
    await page.locator(`[data-slot="${slot}"]`).click();
    await expect(page.getByRole('tab', { selected: true })).toHaveText(tab);
    const now = page.locator('dialog[open] .list [aria-current="true"]');
    await expect(now).toHaveText(shows);
    await expect(now).toBeInViewport({ ratio: 1 });
  });
}

test('opens on a special action and on code', async ({ page }) => {
  await open(page);
  await setKeys(page, { g: '(caps-word 2000)', h: '(cmd something)' });
  await page.locator('#keyboard [data-key="g"]').click();
  await page.locator('[data-slot="tap"]').click();
  await expect(page.getByRole('tab', { selected: true })).toHaveText('Special');
  await expect(page.locator('dialog[open] h3')).toHaveText('Capitals for one word');
  await page.keyboard.press('Escape');
  await page.locator('#keyboard [data-key="h"]').click();
  await page.locator('[data-slot="tap"]').click();
  await expect(page.getByRole('tab', { selected: true })).toHaveText('Special');
  await expect(page.locator('dialog[open] textarea')).toHaveValue('(cmd something)');
  await expect(page.locator('dialog[open] textarea')).toBeInViewport({ ratio: 1 });
});

for (const [lang, clear] of [['en', 'Clear'], ['es', 'Vaciar'], ['pt-BR', 'Limpar'], ['zh-CN', '清除']] as const) {
  test(`has one line of help and a button to clear, in ${lang}`, async ({ page }) => {
    await open(page, lang);
    await page.locator('#keyboard [data-key="g"]').click();
    await page.locator('[data-slot="tap"]').click();
    const help = page.locator('dialog[open] .box + p');
    const { height, line } = await help.evaluate((e) => ({ height: e.getBoundingClientRect().height, line: parseFloat(getComputedStyle(e).lineHeight) }));
    expect(height).toBeLessThan(line * 1.5);
    await page.locator('dialog[open] .foot').getByRole('button', { name: clear }).click();
    expect(await page.evaluate(() => window.app.studio.selectedAction)).toEqual({ kind: 'no-op' });
  });
}

// Each ends with a key press, which must not also click the button that has the focus next.
const CHOICES: [string, string, (page: Page) => Promise<void>][] = [
  ['the search', 'volu', async (page) => {
    await page.keyboard.press('Tab');
    await page.keyboard.insertText('volume u');
    await page.keyboard.press('Enter');
  }],
  ['pressing Enter', 'ret', (page) => page.keyboard.press('Enter')],
  ['pressing the space bar', 'spc', (page) => page.keyboard.press('Space')],
  ['Enter in the list', 'rsft', async (page) => {
    await page.locator('dialog[open] .list').getByText('Right Shift', { exact: true }).focus();
    await page.keyboard.press('Enter');
  }],
  ['the space bar in the list', 'rsft', async (page) => {
    await page.locator('dialog[open] .list').getByText('Right Shift', { exact: true }).focus();
    await page.keyboard.press('Space');
  }],
  ['the button to clear', 'XX', async (page) => {
    await page.locator('dialog[open] .foot').getByRole('button', { name: 'Clear' }).focus();
    await page.keyboard.press('Enter');
  }],
];

for (const [how, code, choose] of CHOICES) {
  test(`closes and stays closed after ${how}`, async ({ page }) => {
    await open(page);
    await page.locator('#keyboard [data-key="g"]').click();
    const slot = page.locator('[data-slot="tap"]');
    for (let i = 0; i < 2; i++) {
      await setKeys(page, { g: 'b' });
      await slot.click();
      await expect(page.locator('dialog[open] .box')).toBeFocused();
      await choose(page);
      await expect.poll(() => page.evaluate(() => window.app.studio.selectedAction)).toEqual(await page.evaluate((code) => window.app.parseAction(code), code));
      // Time for a window that opens again.
      await page.waitForTimeout(150);
      await expect(page.locator('dialog[open]')).toHaveCount(0);
      await expect(slot).toBeFocused();
    }
  });
}
