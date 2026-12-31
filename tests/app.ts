import type { Page } from '@playwright/test';

import type * as Api from '../src/lib/api';
import type { Locale } from '../src/lib/i18n/index.svelte';
import type * as Kbd from '../src/lib/kbd';
import type * as Layout from '../src/lib/layout';
import type * as Runner from '../src/lib/runner.svelte';
import type * as State from '../src/lib/state.svelte';
import type * as Ui from '../src/lib/ui.svelte';

declare global {
  interface Window {
    /** The parts of the app that the tests use. */
    app: typeof State & typeof Runner & typeof Ui & typeof Kbd & typeof Layout & typeof Api;
  }
}

/** The smallest window, and the one the app starts with. */
export const WINDOWS = [
  { width: 960, height: 600 },
  { width: 1280, height: 800 },
] as const;

/** Lets the browser version save like the desktop app. Call it before `open`. */
export const asDesktop = (page: Page) =>
  page.route('**/src/lib/preview.ts*', async (route) => {
    const response = await route.fetch();
    const text = await response.text();
    if (!text.includes('native: false')) throw new Error('preview.ts looks different');
    await route.fulfill({ response, body: text.replace('native: false', 'native: true') });
  });

/** Opens the app after the setup, with `window.app` within reach. */
export async function open(page: Page, lang: Locale = 'en') {
  await page.addInitScript((lang) => {
    localStorage.setItem('ks-ui', JSON.stringify({ setupDone: true, textSize: 100 }));
    localStorage.setItem('ks-lang', lang);
  }, lang);
  // The dev server must not replace styles in the middle of a test when somebody saves a file.
  await page.routeWebSocket(/.*/, () => {});
  await page.goto('/');
  await page.locator('.picture').waitFor();
  await page.evaluate(async () => {
    const loaded = performance.getEntriesByType('resource').map((r) => r.name);
    // The address the app itself used, or this would be a second copy.
    const load = (file: string) => import(loaded.find((name) => name.includes(`/src/lib/${file}`)) ?? file);
    window.app = Object.assign({}, ...(await Promise.all(['state.svelte.ts', 'runner.svelte.ts', 'ui.svelte.ts', 'kbd.ts', 'layout.ts', 'api.ts'].map(load))));
    await document.fonts.ready;
  });
}

/** Sets keys to what the code does, for example `{ caps: 'esc' }`. */
export const setKeys = (page: Page, keys: Record<string, string>, layer = 'base') =>
  page.evaluate(
    async ([keys, layer]) => {
      const { studio, parseAction } = window.app;
      for (const [key, code] of Object.entries(keys)) await studio.apply({ kind: 'set-action', layer, key, action: parseAction(code) });
    },
    [keys, layer] as const,
  );

/** Position and size of an element, or of the first of several. */
export async function box(page: Page, selector: string) {
  const found = await page.locator(selector).first().boundingBox();
  if (!found) throw new Error(`${selector} is not visible`);
  return found;
}
