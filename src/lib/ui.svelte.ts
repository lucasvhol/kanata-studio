/**
 * App-wide UI preferences, open windows, messages and the screen reader
 * announcer. Preferences live in localStorage: they are per-device
 * conveniences, not project data.
 */

import type { PickTab } from './picker.svelte';
import type { RecipeId } from './recipes';
import type { AtRisk } from './types';

const KEY = 'ks-ui';

/** Percent of the normal text size. `index.html` reads this before first paint. */
export const TEXT_SIZES = [100, 115, 130, 150] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

interface Stored {
  /** The first-start setup was finished or skipped. */
  setupDone: boolean;
  textSize: TextSize;
}

function load(): Stored {
  const fallback: Stored = { setupDone: false, textSize: 100 };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fallback;
    // Versions before the setup only stored whether the tour had been shown.
    const v = JSON.parse(raw) as Partial<Stored> & { tourDone?: boolean };
    return {
      setupDone: v.setupDone === true || v.tourDone === true,
      textSize: TEXT_SIZES.find((s) => s === v.textSize) ?? 100,
    };
  } catch {
    return fallback; // storage unavailable or corrupt
  }
}

export interface Toast {
  id: number;
  text: string;
  tone: 'ok' | 'error';
  action?: { label: string; run: () => unknown };
}

/** What the main window shows. */
export type View = 'keyboard' | 'mouse' | 'combos';
/** What the window for advanced users shows. */
export type AdvancedView = 'code' | 'file' | 'log';
/** Where the settings of a key start. */
export interface Wanted {
  slot: 'tap' | 'hold';
  tab: PickTab;
  recipe?: RecipeId;
}

class Ui {
  #initial = load();
  textSize = $state<TextSize>(this.#initial.textSize);
  setupDone = $state(this.#initial.setupDone);

  view = $state<View>('keyboard');
  tourOpen = $state(false);
  setupOpen = $state(false);
  helpOpen = $state(false);
  settingsOpen = $state(false);
  keyboardOpen = $state(false);
  engineOpen = $state(false);
  exploreOpen = $state(false);
  advancedOpen = $state<AdvancedView | null>(null);
  updateOpen = $state(false);
  /** Quitting was asked for, and would lose this. */
  quitAsked = $state<AtRisk | null>(null);
  /** The selected combo: its place in the list, or -1 for a new one. */
  comboOpen = $state<number | null>(null);
  /** The same for the programs with keys of their own. */
  appOpen = $state<number | null>(null);
  /** Chosen in the overview: the key settings open here once a key is selected. */
  wanted = $state<Wanted | null>(null);

  /** Latest polite announcement for screen readers. */
  message = $state('');
  toast = $state<Toast | null>(null);
  #toastId = 0;

  #save() {
    const { setupDone, textSize } = this;
    try {
      localStorage.setItem(KEY, JSON.stringify({ setupDone, textSize } satisfies Stored));
    } catch {
      /* ignore */
    }
  }

  setTextSize(size: TextSize) {
    this.textSize = size;
    this.#save();
  }

  /** One step larger or smaller. */
  stepTextSize(by: 1 | -1) {
    const next = TEXT_SIZES[TEXT_SIZES.indexOf(this.textSize) + by];
    if (next) this.setTextSize(next);
  }

  finishSetup() {
    this.setupOpen = false;
    this.setupDone = true;
    this.#save();
  }

  /** Say something to screen reader users without moving focus. */
  announce(text: string) {
    // Clearing first makes repeated identical messages announce again.
    this.message = '';
    queueMicrotask(() => (this.message = text));
  }

  /** Show a short message, optionally with the obvious next step. */
  notify(text: string, action?: Toast['action'], tone: Toast['tone'] = 'ok') {
    this.toast = { id: ++this.#toastId, text, tone, ...(action ? { action } : {}) };
  }

  /** Errors stay until they are closed. */
  fail(e: unknown) {
    this.notify(e instanceof Error ? e.message : String(e), undefined, 'error');
  }

  dismiss() {
    this.toast = null;
  }
}

export const ui = new Ui();
