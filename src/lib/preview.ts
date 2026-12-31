/**
 * In-memory stand-in for the Rust backend, used in a plain browser
 * (`npm run dev`) so the UI can be developed without a Rust build. It mirrors
 * edits and undo, does not render or validate `.kbd`, and only simulates
 * kanata, including that it is missing until a program is chosen.
 */
import type { Backend } from './api';
import { renderAction } from './kbd';
import type { Intent, Project, RunnerEvent, RunnerState, Settings, Snapshot } from './types';

function blank(layouts: string[] = ['ansi_tkl', 'mouse_5btn']): Project {
  return {
    layouts,
    defcfg: [['process-unmapped-keys', 'yes']],
    src: [],
    aliases: {},
    combos: [],
    extra: '',
    apps: [],
    layers: [{ name: 'base', color: null, map: {} }],
  };
}

const DEFAULT_SETTINGS: Settings = {
  kanataPath: null,
  mode: 'child-process',
  port: 4039,
  extraArgs: [],
  startOnLaunch: true,
  launchAtLogin: false,
  closeToTray: true,
  followActiveLayer: true,
  perApp: false,
  checkUpdates: false,
};

/** Same shape as the errors from Rust. */
const editError = (kind: string, detail?: string) => ({ kind: 'edit', detail: { kind, detail } });

/** Applies an intent in place. Mirrors `crates/core/src/edit.rs`. */
function applyIntent(p: Project, intent: Intent): void {
  const layer = (name: string) => {
    const l = p.layers.find((x) => x.name === name);
    if (!l) throw editError('unknown-layer', name);
    return l;
  };
  const checkName = (name: string) => {
    if (!/^[\p{L}\p{N}_-]+$/u.test(name)) throw editError('invalid-layer-name', name);
    if (p.layers.some((l) => l.name === name)) throw editError('duplicate-layer', name);
  };
  switch (intent.kind) {
    case 'set-action': {
      const l = layer(intent.layer);
      if (!intent.action || intent.action.kind === 'transparent') delete l.map[intent.key];
      else {
        l.map[intent.key] = intent.action as Project['layers'][number]['map'][string];
        if (!p.src.includes(intent.key)) p.src.push(intent.key);
      }
      break;
    }
    case 'add-layer':
      checkName(intent.name);
      p.layers.push({ name: intent.name, color: intent.color ?? null, map: {} });
      break;
    case 'remove-layer':
      if (p.layers[0]?.name === layer(intent.name).name) throw editError('cannot-remove-base');
      p.layers = p.layers.filter((l) => l.name !== intent.name);
      p.apps = p.apps.filter((a) => a.keys.kind !== 'layer' || a.keys.layer !== intent.name);
      break;
    case 'rename-layer':
      checkName(intent.to);
      layer(intent.from).name = intent.to;
      for (const { keys } of p.apps) if (keys.kind === 'layer' && keys.layer === intent.from) keys.layer = intent.to;
      break;
    case 'set-layer-color':
      layer(intent.name).color = intent.color ?? null;
      break;
    case 'set-layouts':
      p.layouts = intent.layouts;
      break;
    case 'set-combos': {
      const seen = new Set<string>();
      for (const { keys } of intent.combos) {
        if (new Set(keys).size < 2) throw editError('combo-too-small');
        const id = [...keys].sort().join(' ');
        if (seen.has(id)) throw editError('duplicate-combo', keys.join(' + '));
        seen.add(id);
      }
      p.combos = intent.combos as Project['combos'];
      break;
    }
    case 'set-apps':
      p.apps = intent.apps as Project['apps'];
      break;
    case 'set-extra':
      p.extra = intent.text;
      break;
    case 'set-options':
      p.defcfg = intent.options;
      break;
    case 'batch':
      intent.intents.forEach((i) => applyIntent(p, i));
      break;
  }
}

/** Mirrors `count_changes` in `crates/core/src/history.rs`, without renamed layers. */
function countChanges(a: Project, b: Project): number {
  /** Everything that has a name of its own, and what it is. */
  const named = ({ layers, aliases, defcfg, extra }: Project) =>
    new Map([
      ...layers.map((l) => [`layer ${l.name}`, (l.color ?? '').toLowerCase()] as const),
      ...layers.flatMap((l) => Object.entries(l.map).map(([key, action]) => [`key ${l.name} ${key}`, renderAction(action)] as const)),
      ...Object.entries(aliases).map(([name, action]) => [`alias ${name}`, renderAction(action)] as const),
      ...defcfg.map(([name, value]) => [`option ${name}`, value] as const),
      ['extra', extra.trim()] as const,
    ]);
  const [now, old] = [named(a), named(b)];
  /** The keys of a deleted layer went with it. */
  const left = (name: string) => !name.startsWith('key ') || now.has(`layer ${name.split(' ')[1]}`);
  const differing = [...now].filter(([name, is]) => old.get(name) !== is).length + [...old.keys()].filter((name) => !now.has(name) && left(name)).length;

  const combos = (p: Project) => p.combos.map((c) => [[...c.keys].sort().join(' '), renderAction(c.action), c.timeoutMs].join(' '));
  const apps = (p: Project) => p.apps.map((x) => JSON.stringify([x.name, x.keys, x.programs.map((y) => y.exe).sort()]));
  const missing = (from: string[], other: string[]) => from.filter((x) => !other.includes(x)).length;
  const lists = (x: string[], y: string[]) => Math.max(missing(x, y), missing(y, x));
  return differing + lists(combos(a), combos(b)) + lists(apps(a), apps(b));
}

/** Made up, because real icons belong to their makers. */
const icon = (colour: string, path: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="${colour}"/><path d="${path}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>`)}`;

export function previewBackend(): Backend {
  let current = blank();
  let undo: Project[] = [];
  let redo: Project[] = [];
  const config = ({ layouts: _, ...rest }: Project) => JSON.stringify(rest);
  const saved = blank();

  const snap = async (): Promise<Snapshot> => ({
    project: structuredClone(current),
    kbd: ';; Browser preview: .kbd rendering and validation run in the Rust core.\n;; Start the desktop app with `npm run tauri dev`.\n',
    problem: null,
    dirty: countChanges(current, saved) > 0,
    changes: countChanges(current, saved),
    canUndo: undo.length > 0,
    canRedo: redo.length > 0,
  });
  const replace = (next: Project) => {
    if (config(next) !== config(current)) {
      undo.push(current);
      redo = [];
    }
    current = next;
    return snap();
  };
  const step = (from: Project[], to: Project[]) => {
    const p = from.pop();
    if (p) {
      to.push(current);
      current = { ...p, layouts: current.layouts };
    }
    return snap();
  };

  let settings = { ...DEFAULT_SETTINGS };
  let runner: RunnerState = {
    mode: 'child-process',
    status: { state: 'stopped', reason: null },
    tcpConnected: false,
    activeLayer: null,
    layerNames: [],
  };
  const listeners = new Set<(e: RunnerEvent) => void>();
  const progress = new Set<(percent: number) => void>();
  const emit = (e: RunnerEvent) => listeners.forEach((l) => l(e));
  const setRunner = (patch: Partial<RunnerState>) => {
    runner = { ...runner, ...patch };
    emit({ kind: 'state', state: runner });
  };
  const log = (text: string) =>
    emit({ kind: 'log', line: { tsMs: Date.now(), stream: 'studio', text: `[preview] ${text}` } });

  return {
    native: false,
    snapshot: snap,
    apply: async (intent) => {
      const next = structuredClone(current);
      applyIntent(next, intent);
      return replace(next);
    },
    reset: () => replace(blank(current.layouts)),
    undo: () => step(undo, redo),
    redo: () => step(redo, undo),
    save: async () => {
      throw { kind: 'io', detail: 'browser preview' };
    },

    runner: async () => ({ state: runner, logs: [] }),
    start: async () => {
      if (!settings.kanataPath) throw { kind: 'kanata-not-found' };
      setRunner({ status: { state: 'starting' } });
      log('starting simulated kanata');
      await new Promise((r) => setTimeout(r, 400));
      const names = current.layers.map((l) => l.name);
      setRunner({
        status: { state: 'running', pid: 4242 },
        tcpConnected: true,
        layerNames: names,
        activeLayer: names[0] ?? null,
      });
      log('connected');
    },
    stop: async () => {
      setRunner({ status: { state: 'stopped', reason: null }, tcpConnected: false, activeLayer: null });
      log('stopped');
    },
    reload: async () => log('reloaded'),
    changeLayer: async (l) => setRunner({ activeLayer: l }),
    onRunnerEvent: async (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },

    settings: async () => ({ ...settings }),
    setSettings: async (s) => ((settings = { ...s }), { ...settings }),
    detectKanata: async (path) =>
      path
        ? { path, version: '1.13.0', error: null }
        : { path: null, version: null, error: 'detection needs the desktop app' },
    pickKanata: async () => 'C:\\kanata\\kanata_windows_tty_winIOv2_x64.exe',
    kanataFolder: async () => 'C:\\Kanata Studio\\kanata',
    pickFolder: async () => 'D:\\Tools',
    downloadKanata: async (folder, installed) => {
      if (installed === '1.13.0') return null;
      for (let p = 0; p <= 100; p += 5) {
        progress.forEach((cb) => cb(p));
        await new Promise((r) => setTimeout(r, 40));
      }
      return `${folder}\\kanata-v1.13.0.exe`;
    },
    onDownloadProgress: async (cb) => {
      progress.add(cb);
      return () => progress.delete(cb);
    },
    openKanataDownloads: async () => log('would open the download page'),
    openKanataGuide: async () => log('would open the kanata guide'),
    frontApp: async () => null,
    onFrontApp: async () => () => {},
    openPrograms: async () => {
      await new Promise((r) => setTimeout(r, 150));
      return [
        { exe: 'cs2.exe', name: 'Counter-Strike 2', title: 'Counter-Strike 2', game: true, icon: icon('#c2410c', 'M12 4v16M4 12h16') },
        { exe: 'FortniteClient-Win64-Shipping.exe', name: 'Fortnite', title: 'Fortnite', game: true, icon: icon('#6d28d9', 'M8 5h9M8 5v14M8 12h7') },
        { exe: 'chrome.exe', name: 'Google Chrome', title: 'New Tab - Google Chrome', game: false, icon: icon('#0f766e', 'M12 8a4 4 0 1 0 .01 0') },
        { exe: 'EXCEL.EXE', name: 'Microsoft Excel', title: 'Budget.xlsx - Excel', game: false, icon: icon('#15803d', 'M7 7l10 10M17 7L7 17') },
        { exe: 'WINWORD.EXE', name: 'Microsoft Word', title: 'Letter.docx - Word', game: false, icon: icon('#1d4ed8', 'M5 7l3 10 4-9 4 9 3-10') },
      ];
    },
    pickProgram: async () => ({ exe: 'notepad.exe', name: 'Notepad', title: '', game: false, icon: null }),
    version: async () => '0.1.0',
    wasUpdated: async () => false,
    checkUpdate: async () => ({
      version: '0.2.0',
      notes: 'This is only a preview.\n\n### New\n\n- **Something new.** With a short explanation.\n\n### Fixed\n\n- Something that did not work.',
    }),
    installUpdate: async () => {
      for (let p = 0; p < 100; p += 5) {
        progress.forEach((cb) => cb(p));
        await new Promise((r) => setTimeout(r, 40));
      }
      throw { kind: 'update', detail: 'browser preview' };
    },
    openReleases: async () => log('would open the releases page'),
    setLanguage: async () => {},
    setUnaddedText: async () => {},
    onQuitAsked: async () => () => {},
    quit: async () => log('would quit'),
  };
}
