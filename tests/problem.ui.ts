import { expect, test, type Page } from '@playwright/test';

import { open, setKeys } from './app';

const RAW = 'Unknown action type: oops';

/** Kanata cannot use the text `at` in the generated file. */
const report = (page: Page, kbd: string, at: string) =>
  page.evaluate(
    ([kbd, at, help]) => {
      const { studio } = window.app;
      const before = kbd.slice(0, kbd.indexOf(at)).split('\n');
      studio.kbd = kbd;
      studio.problem = { message: 'Error in configuration', help, line: before.length, column: before.at(-1)!.length + 1, offset: null, length: null };
    },
    [kbd, at, RAW] as const,
  );

const message = (page: Page) => page.locator('main [role=status]').first();
/** Waits until the face of the key has the color of errors in this theme. */
const expectError = (page: Page, selector: string, property: 'fill' | 'backgroundColor') =>
  page.waitForFunction(
    ([selector, property]) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.backgroundColor = 'var(--err)';
      const error = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return getComputedStyle(document.querySelector(selector)!)[property] === error;
    },
    [selector, property] as const,
  );

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 });
  await open(page);
});

test('the key has the color of errors, a sign and a name that says so', async ({ page }) => {
  await setKeys(page, { a: '(tap-hold 200 200 (oops) lctl)', b: 'c' });
  await report(page, '(defsrc\n  a b\n)\n(deflayer base\n  (oops) c\n)', '(oops)');

  const key = page.locator('#keyboard [data-key=a]');
  await expect(key.locator('.sign')).toHaveCount(1);
  await expect(key).toHaveAttribute('aria-label', /Kanata cannot use this/);
  await expectError(page, '#keyboard [data-key=a] .top', 'fill');
  await expect(page.locator('#keyboard .sign')).toHaveCount(1);

  await page.evaluate(() => (window.app.studio.problem = null));
  await expect(page.locator('#keyboard .sign')).toHaveCount(0);
  await expect(message(page)).toHaveText('');
});

test('the message is one sentence, and the text of kanata is behind Details', async ({ page }) => {
  await setKeys(page, { a: '(oops)' });
  await report(page, '(defsrc\n  a b\n)\n(deflayer base\n  (oops) _\n)', '(oops)');

  await expect(message(page).locator('p')).toHaveText('Kanata cannot use the setting of the A key.');
  await expect(message(page)).not.toContainText(RAW);
  const details = message(page).getByRole('button', { name: 'Details' });
  await details.click();
  await expect(details).toHaveAttribute('aria-expanded', 'true');
  await expect(message(page)).toContainText(RAW);
  await details.click();
  await expect(message(page)).not.toContainText(RAW);
});

test('the link leads to a key on another layer', async ({ page }) => {
  await page.evaluate(() => window.app.studio.apply({ kind: 'add-layer', name: 'nav', color: '#0072B2' }));
  await setKeys(page, { a: 'b' });
  await setKeys(page, { a: '(oops)' }, 'nav');
  await page.evaluate(() => {
    window.app.studio.activeLayer = 'base';
    window.app.ui.view = 'combos';
  });
  await report(page, '(defsrc\n  a\n)\n(deflayer base\n  b\n)\n(deflayer nav\n  (oops)\n)', '(oops)');

  await expect(message(page).locator('p')).toHaveText('Kanata cannot use the setting of the A key on the layer nav.');
  await message(page).getByRole('button', { name: 'the A key', exact: true }).click();
  await expect(page.locator('.editor h2')).toHaveText('A');
  await expect(page.locator('#keyboard [data-key=a] .sign')).toHaveCount(1);
  // The same key is fine on the other layer.
  await page.evaluate(() => (window.app.studio.activeLayer = 'base'));
  await expect(page.locator('#keyboard .sign')).toHaveCount(0);
});

test('a mouse button and a combo have the same signs', async ({ page }) => {
  await setKeys(page, { mbck: '(oops)' });
  await report(page, '(defsrc\n  mbck\n)\n(deflayer base\n  (oops)\n)', '(oops)');
  await expect(message(page).locator('p')).toHaveText('Kanata cannot use the setting of Mouse back.');
  await message(page).getByRole('button', { name: 'Mouse back', exact: true }).click();
  await expect(page.locator('#mouse button[data-key=mbck] .sign')).toBeVisible();
  await expectError(page, '#mouse button[data-key=mbck]', 'backgroundColor');

  await page.evaluate(async () => {
    const { studio, parseAction } = window.app;
    await studio.apply({ kind: 'set-combos', combos: [{ keys: ['j', 'k'], action: parseAction('(oops)'), timeoutMs: 50 }] });
  });
  await report(page, '(defchordsv2\n  (j k) (oops) 50 first-release ()\n)', '(oops)');
  await expect(message(page).locator('p')).toHaveText('Kanata cannot use the combo J + K.');
  await message(page).getByRole('button', { name: 'the combo J + K', exact: true }).click();
  await expect(page.locator('.editor h2')).toBeVisible();
  await expectError(page, '.combo .cap-problem', 'backgroundColor');
});

test('problems that belong to no key lead to the code and to the file', async ({ page }) => {
  await report(page, '(defcfg\n  oops yes\n)', 'oops');
  await message(page).getByRole('button', { name: 'your own code' }).click();
  expect(await page.evaluate(() => window.app.ui.advancedOpen)).toBe('code');
  await page.keyboard.press('Escape');
  await report(page, '(something oops)', 'oops');
  await message(page).getByRole('button', { name: 'generated file' }).click();
  expect(await page.evaluate(() => window.app.ui.advancedOpen)).toBe('file');
});
