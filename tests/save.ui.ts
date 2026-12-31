import { expect, test, type Page } from '@playwright/test';

import { asDesktop, open, setKeys, WINDOWS } from './app';

const save = (page: Page) => page.getByRole('button', { name: 'Save & apply' });
const reason = (page: Page) => page.locator('.bar #why-not');
const setProblem = (page: Page, there: boolean) =>
  page.evaluate((there) => {
    window.app.studio.problem = there ? { message: 'Error', help: 'oops', line: null, column: null, offset: null, length: null } : null;
  }, there);

async function thirtyCombos(page: Page) {
  await page.evaluate(async () => {
    const { studio, parseAction } = window.app;
    const keys = 'qwertyuiopasdfghjklzxcvbnm1234567'.split('');
    const combos = Array.from({ length: 30 }, (_, i) => ({ keys: [keys[i]!, keys[i + 1]!], action: parseAction('esc'), timeoutMs: 50 }));
    await studio.apply({ kind: 'set-combos', combos });
  });
}

test('the browser version says why it cannot save', async ({ page }) => {
  await open(page);
  await setKeys(page, { caps: 'esc' });
  await expect(save(page)).toBeDisabled();
  await expect(reason(page)).toHaveText('Saving needs the desktop app');
  await expect(reason(page)).toBeInViewport({ ratio: 1 });
});

for (const size of WINDOWS) {
  for (const view of ['keyboard', 'mouse', 'combos'] as const) {
    test(`a problem that stops saving is explained in the ${view} view at ${size.width}x${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      await asDesktop(page);
      await open(page);
      await thirtyCombos(page);
      await page.evaluate((view) => (window.app.ui.view = view), view);
      await expect(save(page)).toBeEnabled();
      await expect(reason(page)).toHaveCount(0);

      await setProblem(page, true);
      await expect(save(page)).toBeDisabled();
      // Next to the button, and in full above the picture.
      await expect(reason(page)).toHaveText('Fix the problem shown above first');
      await expect(reason(page)).toBeInViewport({ ratio: 1 });
      await expect(save(page)).toHaveAccessibleDescription('Fix the problem shown above first');
      await expect(page.locator('main [role=status]').first()).toContainText('Kanata cannot use');
      await expect(page.locator('main [role=status]').first()).toBeInViewport({ ratio: 1 });

      await setProblem(page, false);
      await expect(save(page)).toBeEnabled();
      await expect(reason(page)).toHaveCount(0);
    });
  }
}

test('undoing what caused the problem makes saving possible again', async ({ page }) => {
  await asDesktop(page);
  await open(page);
  await setKeys(page, { caps: 'esc', a: 'b' });
  await setProblem(page, true);
  await expect(save(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(save(page)).toBeEnabled();
});

// Kanata looks for the mouse only when it starts. The app restarts its own, but not one that somebody else started.
test('a kanata of your own has to be restarted for the first mouse change', async ({ page }) => {
  await asDesktop(page);
  await open(page);
  await setKeys(page, { mbck: 'C-c' });
  await page.evaluate(() => {
    const { backend } = window.app;
    backend.save = async () => ({ snapshot: await backend.snapshot(), reload: { kind: 'needs-restart' } });
  });
  await save(page).click();
  await expect(page.getByText('Your mouse changes will work once you restart kanata.')).toBeVisible();
  await expect(page.getByText('Your changes work now')).toHaveCount(0);
});
