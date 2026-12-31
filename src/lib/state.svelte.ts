import { backend } from './api';
import { t } from './i18n/index.svelte';
import { isMouseKey, keyLabel } from './keys';
import { DEFAULT_KEYBOARD, LAYOUTS, type KeyboardLayout } from './layout';
import { legends } from './legends.svelte';
import { locate } from './problem';
import { actionPhrase } from './summary';
import { ui } from './ui.svelte';
import type { Action, Intent, Problem, Project, Snapshot } from './types';

const PRESS_FLASH_MS = 160;

class Studio {
  project = $state<Project | null>(null);
  kbd = $state('');
  problem = $state<Problem | null>(null);
  /** Keys, combos and so on that are not saved yet. */
  changes = $state(0);
  canUndo = $state(false);
  canRedo = $state(false);

  activeLayer = $state('base');
  selectedKey = $state<string | null>(null);
  /** Keys currently held, for live highlighting. */
  pressed = $state(new Set<string>());
  /** When on, the next physical press selects that key. */
  capturing = $state(false);

  readonly native = backend.native;

  baseLayer = $derived(this.project?.layers[0]?.name ?? 'base');
  isBase = $derived(this.activeLayer === this.baseLayer);

  layouts = $derived((this.project?.layouts ?? []).map((id) => LAYOUTS.get(id)).filter((l) => l !== undefined));
  keyboard = $derived<KeyboardLayout>(
    this.layouts.find((l) => l.kind === 'keyboard') ?? (LAYOUTS.get(DEFAULT_KEYBOARD) as KeyboardLayout),
  );
  /** Every key the pictures show. */
  visibleKeys = $derived(
    new Set([this.keyboard, ...this.layouts].flatMap((l) => (l.kind === 'mouse' ? l.buttons : l.keys.map((k) => k.name)))),
  );

  selectedAction = $derived<Action | undefined>(
    this.selectedKey
      ? this.project?.layers.find((l) => l.name === this.activeLayer)?.map[this.selectedKey]
      : undefined,
  );

  /** What has to be changed so that kanata can use the keys. */
  problemAt = $derived(this.project && this.problem ? locate(this.project, this.kbd, this.problem) : null);

  /** True if it is this key, on the layer in the picture. */
  hasProblem(key: string): boolean {
    const at = this.problemAt;
    return at?.kind === 'key' && at.key === key && at.layer === this.activeLayer;
  }

  layerColor(name: string): string | undefined {
    return this.project?.layers.find((l) => l.name === name)?.color ?? undefined;
  }

  async load() {
    this.accept(await backend.snapshot());
  }

  /** Runs an edit and shows its error, if any. True on success. */
  async #run(edit: () => Promise<Snapshot>): Promise<boolean> {
    try {
      this.accept(await edit());
      return true;
    } catch (e) {
      ui.fail(e);
      return false;
    }
  }

  /** Apply one edit. Plain data, not Svelte proxies, crosses the backend boundary. */
  apply(intent: Intent) {
    return this.#run(() => backend.apply($state.snapshot(intent) as Intent));
  }

  async setAction(action: Action | null) {
    const key = this.selectedKey;
    const layer = this.activeLayer;
    if (!key || !(await this.apply({ kind: 'set-action', layer, key, action }))) return;
    const does = actionPhrase(action ?? { kind: 'transparent' }, this.project ?? undefined, key);
    ui.announce(t('say.changed', { key: keyLabel(key), layer, action: does }));
  }

  async undo() {
    if (this.canUndo && (await this.#run(() => backend.undo()))) ui.announce(t('say.undone'));
  }

  async redo() {
    if (this.canRedo && (await this.#run(() => backend.redo()))) ui.announce(t('say.redone'));
  }

  /** Put every key back to normal. Can be undone. */
  async reset() {
    if (await this.#run(() => backend.reset())) this.selectedKey = null;
  }

  /** Select a key, or deselect it when it is selected already. */
  toggle(key: string) {
    if (this.selectedKey === key) this.selectedKey = null;
    else this.select(key);
  }

  /** Select a key and go to the picture it is in. */
  select(key: string) {
    ui.view = isMouseKey(key) ? 'mouse' : 'keyboard';
    ui.comboOpen = null;
    this.selectedKey = key;
    ui.announce(t('say.selected', { key: keyLabel(key) }));
  }

  /** Bring a key into view, on its layer and with its settings open. */
  show(layer: string, key: string | null) {
    this.activeLayer = layer;
    if (key) this.select(key);
    else ui.view = 'keyboard';
  }

  press(name: string) {
    if (this.capturing) {
      this.capturing = false;
      this.select(name);
    }
    this.pressed = new Set(this.pressed).add(name);
  }

  release(name: string) {
    const next = new Set(this.pressed);
    next.delete(name);
    this.pressed = next;
  }

  /** For events without a release (wheel). */
  flash(name: string) {
    this.press(name);
    setTimeout(() => this.release(name), PRESS_FLASH_MS);
  }

  accept(s: Snapshot) {
    this.project = s.project;
    this.kbd = s.kbd;
    this.problem = s.problem;
    this.changes = s.changes;
    this.canUndo = s.canUndo;
    this.canRedo = s.canRedo;
    legends.printed = this.keyboard.labels;
    if (!s.project.layers.some((l) => l.name === this.activeLayer)) this.activeLayer = this.baseLayer;
  }
}

export const studio = new Studio();
