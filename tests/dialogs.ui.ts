import { expect, test, type Page } from '@playwright/test';

import { box, open, setKeys, WINDOWS } from './app';

const dialog = (page: Page) => page.locator('dialog[open]');

test.describe('settings', () => {
  test.beforeEach(async ({ page }) => {
    await open(page);
    await page.evaluate(() => (window.app.ui.settingsOpen = true));
    await expect(dialog(page)).toBeVisible();
  });

  test('apply at once, so there is no button to confirm', async ({ page }) => {
    await expect(dialog(page).locator('footer')).toHaveCount(0);
    await expect(dialog(page).getByRole('button', { name: 'Done' })).toHaveCount(0);
    await dialog(page).getByText('Dark', { exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('keep language and keyboard apart from how it looks, with the system first', async ({ page }) => {
    const sections = await dialog(page)
      .locator('section')
      .evaluateAll((all) => all.map((s) => [s.querySelector('h3')?.textContent, [...s.querySelectorAll('legend, h4')].map((e) => e.textContent), [...s.querySelectorAll('fieldset')].map((f) => f.querySelector('label')?.textContent.trim())]));
    expect(sections.slice(0, 2)).toEqual([
      ['General', ['Language', 'Your keyboard'], ['Same as the system']],
      ['Appearance', ['Theme', 'Text size'], ['Same as the system', '100 %']],
    ]);
  });

  test('say something about kanata only if it is missing or does not work', async ({ page }) => {
    const about = dialog(page).locator('section', { hasText: 'Kanata program' });
    const set = (path: string | null, version: string | null) =>
      page.evaluate(([path, version]) => {
        const { runner } = window.app;
        runner.settings = { ...runner.settings!, kanataPath: path };
        runner.kanata = { path, version, error: null };
      }, [path, version] as const);
    await set('C:/kanata.exe', '1.9.0');
    await expect(about.getByText('Version 1.9.0')).toBeVisible();
    await expect(about.getByText('C:/kanata.exe')).toBeVisible();
    await expect(about.locator('svg')).toHaveCount(0);
    await expect(about.locator('p')).toHaveCount(0);

    await set('C:/kanata.exe', null);
    await expect(about.getByRole('alert')).toContainText('That file does not work: C:/kanata.exe');
    await set(null, null);
    await expect(about.getByRole('alert')).toHaveCount(0);
    await expect(about.getByRole('button', { name: 'Download kanata' })).toBeVisible();
  });

  for (const how of ['Escape', 'X'] as const) {
    test(`keep a number that is still being typed when closed with ${how}`, async ({ page }) => {
      await dialog(page).getByText('How kanata runs').click();
      await dialog(page).getByLabel('TCP port').fill('5999');
      if (how === 'X') await dialog(page).getByRole('button', { name: 'Close' }).click();
      else await page.keyboard.press('Escape');
      await expect(dialog(page)).toHaveCount(0);
      expect(await page.evaluate(() => window.app.runner.settings?.port)).toBe(5999);
    });
  }
});

test('choosing a keyboard has no button to confirm either', async ({ page }) => {
  await open(page);
  await page.evaluate(() => (window.app.ui.keyboardOpen = true));
  await expect(dialog(page).locator('footer')).toHaveCount(0);
  await dialog(page).getByText('Very small (60%)').click();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => window.app.studio.keyboard.id)).toBe('ansi_60');
});

test.describe('ready-made changes', () => {
  const show = async (page: Page) => {
    await page.evaluate(() => (window.app.ui.exploreOpen = true));
    await expect(dialog(page)).toBeVisible();
  };
  const tab = (page: Page, name: string) => dialog(page).getByRole('tab', { name });

  test('are on one tab and what there is to learn on the other', async ({ page }) => {
    await open(page);
    await show(page);
    const panel = dialog(page).getByRole('tabpanel');
    await expect(tab(page, 'Ready-made')).toHaveAttribute('aria-selected', 'true');
    await expect(panel).toHaveAccessibleName('Ready-made');
    await expect(panel.getByRole('button', { name: 'Use this' }).first()).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Try it' })).toHaveCount(0);

    await tab(page, 'Ready-made').press('ArrowRight');
    await expect(tab(page, 'Learn')).toBeFocused();
    await expect(panel).toHaveAccessibleName('Learn');
    await expect(panel.getByRole('button', { name: 'Try it' }).first()).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Use this' })).toHaveCount(0);

    // It starts at the front again.
    await page.keyboard.press('Escape');
    await show(page);
    await expect(tab(page, 'Ready-made')).toHaveAttribute('aria-selected', 'true');
  });

  for (const size of WINDOWS) {
    test(`keep the tabs in place at ${size.width}x${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page);
      await show(page);
      const before = await box(page, 'dialog[open] [role=tablist]');
      await tab(page, 'Learn').click();
      expect(await box(page, 'dialog[open] [role=tablist]')).toEqual(before);
      await dialog(page).getByRole('button', { name: 'Try it' }).last().scrollIntoViewIfNeeded();
      expect(await box(page, 'dialog[open] [role=tablist]')).toEqual(before);
      // Nothing that scrolls by shows anywhere between the title and what is below the tabs.
      const seen = await dialog(page).evaluate((dialog, tabs) => {
        const seen: number[] = [];
        for (let y = dialog.querySelector('header')!.getBoundingClientRect().bottom + 1; y < tabs.y + tabs.height + 8; y += 2)
          for (const x of [tabs.x + 40, tabs.x + 300, tabs.x + tabs.width - 20]) if (document.elementFromPoint(x, y)?.closest('[role=tabpanel]')) seen.push(y);
        return seen;
      }, before);
      expect(seen).toEqual([]);
      // The other tab starts at its top, not where this one was.
      await tab(page, 'Ready-made').click();
      await expect(dialog(page).getByRole('tabpanel').locator('p').first()).toBeInViewport();
    });
  }

  test('say which keys they would replace before they do', async ({ page }) => {
    await open(page);
    await setKeys(page, { caps: 'tab', s: 'x', lmet: 'XX' });
    await show(page);
    const row = (title: string) => dialog(page).getByRole('listitem').filter({ has: page.getByText(title, { exact: true }) });
    const capsEsc = row('Caps Lock as Escape');
    const button = capsEsc.getByRole('button');
    const warnings = dialog(page).getByText(/^(This replaces|On the layer|It replaces)/);
    await expect(capsEsc).toContainText('This replaces what you set for Caps Lock.');
    await expect(button).toHaveAccessibleDescription(/This replaces what you set for Caps Lock\.$/);
    // Three of these use Caps Lock and one uses S. The Windows key is in use as it is.
    await expect(warnings).toHaveCount(4);
    await expect(row('Turn off the Windows key')).toContainText('In use');
    await button.click();
    await expect(capsEsc).not.toContainText('This replaces');
    expect(await page.evaluate(() => window.app.studio.project?.layers[0]?.map.caps)).toMatchObject({ kind: 'key', name: 'esc' });
  });
});

test.describe('own code', () => {
  const CODE = '(defoverrides (lsft bspc) (del))';
  const code = (page: Page) => dialog(page).getByRole('textbox', { name: 'Code' });
  const options = (page: Page) => dialog(page).getByRole('textbox', { name: 'Kanata options' });
  const add = (page: Page) => dialog(page).getByRole('button', { name: 'Check and add to changes' });
  const question = (page: Page) => page.getByRole('dialog', { name: 'Discard what you edited?' });
  const show = async (page: Page) => {
    await page.evaluate(() => (window.app.ui.advancedOpen = 'code'));
    await expect(code(page)).toBeVisible();
  };
  const stored = (page: Page) => page.evaluate(() => ({ extra: window.app.studio.project?.extra, options: window.app.studio.project?.defcfg.map((o) => o.join(' ')), changes: window.app.studio.changes }));

  test.beforeEach(async ({ page }) => {
    await open(page);
    await show(page);
  });

  test('is added with the options as one step, and saved later', async ({ page }) => {
    const before = await stored(page);
    await expect(add(page)).toBeDisabled();
    await code(page).fill(CODE);
    await options(page).fill('process-unmapped-keys yes\nconcurrent-tap-hold yes');
    await add(page).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByText('Kanata accepts it. Click Save & apply to use it.')).toBeVisible();
    expect(await stored(page)).toEqual({ extra: CODE, options: ['process-unmapped-keys yes', 'concurrent-tap-hold yes'], changes: 2 });
    await page.evaluate(() => window.app.studio.undo());
    expect(await stored(page)).toEqual(before);
  });

  for (const [how, leave] of [
    ['X', (page: Page) => dialog(page).last().getByRole('button', { name: 'Close' }).click()],
    ['Escape', (page: Page) => page.keyboard.press('Escape')],
  ] as const) {
    test(`closes with ${how} at once if nothing was edited`, async ({ page }) => {
      await leave(page);
      await expect(dialog(page)).toHaveCount(0);
    });

    for (const [name, field, text] of [
      ['code', code, CODE],
      ['options', options, 'process-unmapped-keys no'],
    ] as const) {
      test(`asks before ${how} discards edited ${name}`, async ({ page }) => {
        const before = await stored(page);
        await field(page).fill(text);
        await leave(page);
        await expect(question(page)).toBeVisible();
        await expect(question(page).getByRole('button', { name: 'Keep editing' })).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(question(page)).toHaveCount(0);
        await expect(field(page)).toHaveValue(text);
        await expect(field(page)).toBeInViewport();

        await leave(page);
        await question(page).getByRole('button', { name: 'Discard' }).click();
        await expect(dialog(page)).toHaveCount(0);
        expect(await stored(page)).toEqual(before);
        await show(page);
        await expect(field(page)).not.toHaveValue(text);
      });
    }
  }

  test('is not lost by pressing Escape again and again', async ({ page }) => {
    await code(page).fill(CODE);
    // Without a click or a key for the page in between, the browser closes a dialog on its own.
    for (let i = 1; i <= 7; i++) {
      await page.keyboard.press('Escape');
      // It asks, and the next Escape takes the question away again.
      await expect(question(page), `${i}`).toHaveCount(i % 2);
      // In front, not behind the window it asks about.
      if (i % 2) await question(page).getByRole('button', { name: 'Keep editing' }).hover();
      await expect(page.locator('dialog[open]', { has: page.locator('textarea') }), `${i}`).toHaveCount(1);
      await expect(code(page)).toHaveValue(CODE);
    }
  });

  test('still has its question when the browser is late to say that the last one closed', async ({ page }) => {
    await code(page).fill(CODE);
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await question(page).dispatchEvent('close');
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await expect(question(page)).toBeVisible();
  });

  test('is shown again if the question comes while something else is in view', async ({ page }) => {
    await code(page).fill(CODE);
    await dialog(page).getByText('Log', { exact: true }).click();
    await expect(code(page)).toBeHidden();
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await expect(question(page)).toBeVisible();
    await question(page).getByRole('button', { name: 'Keep editing' }).click();
    await expect(code(page)).toHaveValue(CODE);
  });

  test('stays with the reason if kanata does not accept it, and the setup keeps working', async ({ page }) => {
    const before = await stored(page);
    await page.evaluate(() => {
      const { studio } = window.app;
      const apply = studio.apply.bind(studio);
      studio.apply = async (intent) => {
        const done = await apply(intent);
        studio.problem = { message: 'Error in configuration', help: 'Unknown item: oops', line: null, column: null, offset: null, length: null };
        return done;
      };
    });
    await code(page).fill('(oops)');
    await add(page).click();
    await expect(dialog(page).getByRole('alert').first()).toContainText('Unknown item: oops');
    await expect(code(page)).toHaveValue('(oops)');
    expect(await stored(page)).toEqual(before);
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await expect(question(page)).toBeVisible();
  });
});
