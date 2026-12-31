/**
 * App-wide UI preferences, open windows, messages and the screen reader
 * announcer. Preferences live in localStorage: they are per-device
 * conveniences, not project data.
 */

import type { RecipeId } from './recipes';

export type Mode = 'simple' | 'advanced';

const KEY = 'ks-ui';

/** Percent of the normal text size. `index.html` reads this before first paint. */
export const TEXT_SIZES = [100, 115, 130, 150] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

interface Stored {
  mode: Mode;
  /** The first-start setup was finished or skipped. */
  setupDone: boolean;
  textSize: TextSize;
  /** Whether the sidebar stays open while no key is selected. */
  sidebar: boolean;
}

function load(): Stored {
  const fallback: Stored = { mode: 'simple', setupDone: false, textSize: 100, sidebar: true };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fallback;
    // Versions before the setup only stored whether the tour had been shown.
    const v = JSON.parse(raw) as Partial<Stored> & { tourDone?: boolean };
    return {
      mode: v.mode === 'advanced' ? 'advanced' : 'simple',
      setupDone: v.setupDone === true || v.tourDone === true,
      textSize: TEXT_SIZES.find((s) => s === v.textSize) ?? 100,
      sidebar: v.sidebar !== false,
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

export type PanelTab = 'key' | 'tap-hold' | 'layer' | 'more';
/** What the window for advanced users shows. */
export type AdvancedView = 'code' | 'file' | 'log';
export interface Wanted {
  tab: PanelTab;
  recipe?: RecipeId;
}

class Ui {
  #initial = load();
  /** Simple mode hides raw actions, timings, logs and the .kbd view. */
  mode = $state<Mode>(this.#initial.mode);
  textSize = $state<TextSize>(this.#initial.textSize);
  setupDone = $state(this.#initial.setupDone);
  sidebar = $state(this.#initial.sidebar);

  tourOpen = $state(false);
  setupOpen = $state(false);
  helpOpen = $state(false);
  settingsOpen = $state(false);
  keyboardOpen = $state(false);
  engineOpen = $state(false);
  exploreOpen = $state(false);
  advancedOpen = $state<AdvancedView | null>(null);
  updateOpen = $state(false);
  /** The combo being edited: its place in the list, or -1 for a new one. */
  comboOpen = $state<number | null>(null);
  /** The same for the programs with keys of their own. */
  appOpen = $state<number | null>(null);
  /** Chosen in the overview: the key settings open here once a key is selected. */
  wanted = $state<Wanted | null>(null);

  /** Latest polite announcement for screen readers. */
  message = $state('');
  toast = $state<Toast | null>(null);
  #toastId = 0;

  advanced = $derived(this.mode === 'advanced');

  #save() {
    const { mode, setupDone, textSize, sidebar } = this;
    try {
      localStorage.setItem(KEY, JSON.stringify({ mode, setupDone, textSize, sidebar } satisfies Stored));
    } catch {
      /* ignore */
    }
  }

  setMode(mode: Mode) {
    this.mode = mode;
    this.#save();
  }

  setTextSize(size: TextSize) {
    this.textSize = size;
    this.#save();
  }

  setSidebar(open: boolean) {
    this.sidebar = open;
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
