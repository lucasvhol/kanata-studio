import { backend } from './api';
import { t } from './i18n/index.svelte';
import { studio } from './state.svelte';
import { ui } from './ui.svelte';
import { appsUsing } from './layers';
import type { FrontApp, KanataInfo, LogLine, RunnerState, Settings } from './types';

const MAX_LOG = 1000;

class Runner {
  state = $state<RunnerState>({
    mode: 'child-process',
    status: { state: 'stopped', reason: null },
    tcpConnected: false,
    activeLayer: null,
    layerNames: [],
  });
  logs = $state<LogLine[]>([]);
  settings = $state<Settings | null>(null);
  kanata = $state<KanataInfo | null>(null);
  /** The program in front, if it has keys of its own. */
  frontApp = $state<FrontApp | null>(null);
  busy = $state(false);
  /** Percent of a running kanata download. */
  download = $state<number | null>(null);
  /** Where the download goes. */
  folder = $state('');

  active = $derived(['starting', 'running', 'restarting'].includes(this.state.status.state));
  /** A program that answered like kanata was found. */
  found = $derived(!!this.kanata?.path && !!this.kanata.version);
  /** Kanata still has to be set up. False while that is not known yet. */
  missing = $derived(
    this.settings !== null && this.settings.mode !== 'external' && this.kanata !== null && !this.found && !this.active,
  );

  async init() {
    await backend.onRunnerEvent((e) => {
      switch (e.kind) {
        case 'state':
          this.#setState(e.state);
          break;
        case 'log':
          this.logs = [...this.logs.slice(-(MAX_LOG - 1)), e.line];
          break;
        case 'tap-hold':
          studio.flash(e.key);
          break;
      }
    });
    const snap = await backend.runner();
    this.#setState(snap.state);
    this.logs = snap.logs;
    this.settings = await backend.settings();
    void this.detect();
    await backend.onFrontApp((app) => (this.frontApp = app));
    this.frontApp = await backend.frontApp();
    await backend.onDownloadProgress((percent) => {
      if (this.download !== null) this.download = percent;
    });
    this.folder = await backend.kanataFolder();
  }

  #setState(s: RunnerState) {
    const prevLayer = this.state.activeLayer;
    this.state = s;
    // Follow kanata's active layer in the editor. Not when kanata has only just
    // started, and not the layers that belong to programs: changing windows
    // would leave the layer that is being edited.
    const ofApp = (layer: string | null) => !!layer && !!studio.project && appsUsing(studio.project, layer).length > 0;
    if (this.frontApp || ofApp(s.activeLayer) || ofApp(prevLayer)) return;
    if (
      this.settings?.followActiveLayer &&
      prevLayer &&
      s.activeLayer &&
      s.activeLayer !== prevLayer &&
      studio.project?.layers.some((l) => l.name === s.activeLayer)
    ) {
      studio.activeLayer = s.activeLayer;
    }
  }

  async #run(f: () => Promise<unknown>) {
    this.busy = true;
    try {
      await f();
    } catch (e) {
      ui.fail(e);
    } finally {
      this.busy = false;
    }
  }

  start = () => this.#run(() => backend.start());
  toggle = () => (this.active ? this.#run(() => backend.stop()) : this.start());
  /** With the saved setup. One that somebody else started only reads it again. */
  restart = () =>
    this.#run(async () => {
      if (this.state.mode === 'external') await backend.reload();
      else {
        await backend.stop();
        await backend.start();
      }
      ui.notify(t('runner.restarted'));
    });
  changeLayer = (l: string) => this.#run(() => backend.changeLayer(l));

  async detect(path: string | null = this.settings?.kanataPath ?? null) {
    this.kanata = await backend.detectKanata(path);
  }

  /** Change some settings. They apply immediately. */
  async set(patch: Partial<Settings>) {
    if (!this.settings) return;
    const next = { ...$state.snapshot(this.settings), ...patch };
    await this.#run(async () => {
      try {
        this.settings = await backend.setSettings(next);
      } catch (e) {
        // They may be stored even though kanata failed to restart with them.
        this.settings = await backend.settings();
        throw e;
      }
    });
    if ('kanataPath' in patch) await this.detect();
  }

  /** Let the user choose the kanata program. */
  async pick() {
    let path: string | null = null;
    await this.#run(async () => (path = await backend.pickKanata()));
    if (path) await this.set({ kanataPath: path });
  }

  async pickFolder() {
    await this.#run(async () => (this.folder = (await backend.pickFolder()) ?? this.folder));
  }

  /** Download the newest kanata and use it. */
  async getKanata() {
    if (this.download !== null) return;
    this.download = 0;
    // A newer version goes where the last download went.
    const last = this.found ? /^(.+)[\\/]kanata-v[^\\/]+$/.exec(this.kanata?.path ?? '')?.[1] : undefined;
    try {
      const path = await backend.downloadKanata(last ?? this.folder, this.found ? (this.kanata?.version ?? null) : null);
      if (path) await this.set({ kanataPath: path });
      else ui.notify(t('engine.isNewest'));
    } catch (e) {
      ui.fail(e);
    } finally {
      this.download = null;
    }
  }

  openDownloads = () => this.#run(() => backend.openKanataDownloads());
}

export const runner = new Runner();
