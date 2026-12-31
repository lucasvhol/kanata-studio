import { expect, test, type Page } from '@playwright/test';

import { open, setKeys } from './app';

const question = (page: Page) => page.getByRole('dialog', { name: 'Quit and lose what you edited?' });
const advanced = (page: Page) => page.getByRole('dialog', { name: 'Advanced' });
const code = (page: Page) => advanced(page).locator('textarea').first();
const options = (page: Page) => advanced(page).locator('textarea').last();
/** What the tray was told, and whether the app was told to quit. */
const told = (page: Page) => page.evaluate(() => window.told);
/** What the tray does when something would be lost. */
const quitFromTray = (page: Page, risk: { text: boolean; changes: boolean }) => page.evaluate((risk) => (window.app.ui.quitAsked = risk), risk);

declare global {
  interface Window {
    told: { text: boolean; quits: number };
  }
}

test.beforeEach(async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    window.told = { text: false, quits: 0 };
    window.app.backend.setUnaddedText = async (there) => void (window.told.text = there);
    window.app.backend.quit = async () => void window.told.quits++;
  });
});

const showAdvanced = (page: Page) => page.evaluate(() => (window.app.ui.advancedOpen = 'code'));

for (const [name, field] of [['code', code], ['options', options]] as const) {
  test(`the tray knows about edited ${name} until it is added, taken back or discarded`, async ({ page }) => {
    await showAdvanced(page);
    const before = await field(page).inputValue();
    expect((await told(page)).text).toBe(false);

    await field(page).fill('process-unmapped-keys no');
    await expect.poll(() => told(page)).toEqual({ text: true, quits: 0 });
    // Also while another part is in view.
    await advanced(page).getByText('Log', { exact: true }).click();
    expect((await told(page)).text).toBe(true);
    await advanced(page).getByText('Your own code', { exact: true }).first().click();

    await field(page).fill(before);
    await expect.poll(async () => (await told(page)).text).toBe(false);

    await field(page).fill('process-unmapped-keys no');
    await expect.poll(async () => (await told(page)).text).toBe(true);
    await advanced(page).getByRole('button', { name: 'Check and add to changes' }).click();
    await expect(advanced(page)).toHaveCount(0);
    await expect.poll(async () => (await told(page)).text).toBe(false);

    await showAdvanced(page);
    await field(page).fill('something else');
    await expect.poll(async () => (await told(page)).text).toBe(true);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Discard' }).click();
    await expect(advanced(page)).toHaveCount(0);
    await expect.poll(async () => (await told(page)).text).toBe(false);
  });
}

test('the question keeps the text unless the user quits', async ({ page }) => {
  await showAdvanced(page);
  await code(page).fill('(defalias x y)');
  await advanced(page).getByText('Log', { exact: true }).click();
  for (const stay of ['Enter', 'Escape']) {
    await quitFromTray(page, { text: true, changes: false });
    await expect(question(page)).toContainText('What you typed in Advanced has not been added to your changes.');
    await expect(question(page).getByRole('button', { name: 'Keep editing' })).toBeFocused();
    await page.keyboard.press(stay);
    await expect(question(page)).toHaveCount(0);
    await expect(code(page)).toBeVisible();
    await expect(code(page)).toHaveValue('(defalias x y)');
  }
  expect((await told(page)).quits).toBe(0);

  await quitFromTray(page, { text: true, changes: false });
  await question(page).getByRole('button', { name: 'Quit anyway' }).click();
  await expect.poll(async () => (await told(page)).quits).toBe(1);
});

test('the question is in front of the one about closing Advanced', async ({ page }) => {
  await showAdvanced(page);
  await code(page).fill('(defalias x y)');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Discard what you edited?' })).toBeVisible();
  await quitFromTray(page, { text: true, changes: false });
  await question(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(question(page)).toHaveCount(0);
  await expect(code(page)).toHaveValue('(defalias x y)');
});

test('changes that could not be kept are asked about too', async ({ page }) => {
  await setKeys(page, { caps: 'esc' });
  await quitFromTray(page, { text: false, changes: true });
  await expect(question(page)).toContainText('Your unsaved changes could not be kept for the next start');
  await question(page).getByRole('button', { name: 'Keep editing' }).click();
  await expect(advanced(page)).toHaveCount(0);
  await expect(page.locator('.bar')).toContainText('1 change not saved');
  expect((await told(page)).quits).toBe(0);
});
