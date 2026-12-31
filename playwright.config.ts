import { defineConfig } from '@playwright/test';

/** Checks in a real browser: where things are, and what a click does. */
export default defineConfig({
  testDir: 'tests',
  // Vitest runs the *.test.ts files.
  testMatch: '*.ui.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  outputDir: 'node_modules/.cache/ui-tests',
  use: {
    baseURL: 'http://localhost:1420',
    // The browser that is there already: the same engine as WebView2 on Windows.
    channel: process.platform === 'win32' ? 'msedge' : 'chrome',
    reducedMotion: 'reduce',
  },
  webServer: { command: 'npm run dev', url: 'http://localhost:1420', reuseExistingServer: !process.env.CI },
});
