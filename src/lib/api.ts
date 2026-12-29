/**
 * Backend access. In the desktop app every call goes to Rust through the
 * generated bindings; in a plain browser `preview.ts` stands in for it.
 */
import { isTauri } from '@tauri-apps/api/core';

import { commands, events } from './bindings';
import { toError } from './errors';
import type { Locale } from './i18n/index.svelte';
import { previewBackend } from './preview';
import type { Intent, KanataInfo, RunnerEvent, RunnerSnapshot, SaveOutcome, Settings, Snapshot } from './types';

export interface Backend {
  readonly native: boolean;
  snapshot(): Promise<Snapshot>;
  apply(intent: Intent): Promise<Snapshot>;
  reset(): Promise<Snapshot>;
  undo(): Promise<Snapshot>;
  redo(): Promise<Snapshot>;
  save(): Promise<SaveOutcome>;

  runner(): Promise<RunnerSnapshot>;
  start(): Promise<void>;
  stop(): Promise<void>;
  reload(): Promise<void>;
  changeLayer(layer: string): Promise<void>;
  onRunnerEvent(cb: (e: RunnerEvent) => void): Promise<() => void>;

  settings(): Promise<Settings>;
  setSettings(s: Settings): Promise<Settings>;
  detectKanata(path: string | null): Promise<KanataInfo>;
  /** Native file dialog. `null` when cancelled. */
  pickKanata(): Promise<string | null>;
  openKanataDownloads(): Promise<void>;
  openKanataGuide(): Promise<void>;
  /** Language of the tray menu and native dialogs. */
  setLanguage(locale: Locale): Promise<void>;
}

const nativeBackend: Backend = {
  native: true,
  snapshot: () => commands.getSnapshot(),
  apply: (intent) => commands.applyIntent(intent),
  reset: () => commands.resetProject(),
  undo: () => commands.undoEdit(),
  redo: () => commands.redoEdit(),
  save: () => commands.saveProject(),
  runner: () => commands.getRunner(),
  start: async () => void (await commands.startKanata()),
  stop: async () => void (await commands.stopKanata()),
  reload: async () => void (await commands.reloadKanata()),
  changeLayer: async (layer) => void (await commands.changeKanataLayer(layer)),
  onRunnerEvent: (cb) => events.runnerEventMsg.listen((e) => cb(e.payload)),
  settings: () => commands.getSettings(),
  setSettings: (s) => commands.setSettings(s),
  detectKanata: (path) => commands.detectKanata(path),
  pickKanata: () => commands.pickKanata(),
  openKanataDownloads: async () => void (await commands.openKanataDownloads()),
  openKanataGuide: async () => void (await commands.openKanataGuide()),
  setLanguage: async (locale) => void (await commands.setLanguage(locale)),
};

/** Makes every rejected call reject with a message the user can read. */
function withReadableErrors(b: Backend): Backend {
  return new Proxy(b, {
    get(target, name, receiver) {
      const v: unknown = Reflect.get(target, name, receiver);
      if (typeof v !== 'function') return v;
      return (...args: unknown[]) =>
        (v as (...a: unknown[]) => Promise<unknown>)(...args).catch((e: unknown) => Promise.reject(toError(e)));
    },
  });
}

export const backend: Backend = withReadableErrors(isTauri() ? nativeBackend : previewBackend());
