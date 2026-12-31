/**
 * Turns actions into text: short for keycaps, words for sentences and screen
 * readers. Pure apart from the current language, so it is unit-tested.
 */
import { t } from './i18n/index.svelte';
import { keyLabel, MOD_LABEL, MOD_ORDER } from './keys';
import { DIRECTIONS, recognise, type Values } from './recipes';
import type { Action, Mod, Project } from './types';

export interface KeySummary {
  /** Main text on the keycap. */
  main: string;
  /** Second line (tap-hold hold action). */
  sub?: string;
  /** What the key does, in words. */
  phrase: string;
  kind: Action['kind'] | 'default';
  /** Layer whose colour should tint the key. */
  layer?: string;
  /** True when the action is inherited through `_`. */
  inherited?: boolean;
}

function comboText(a: Extract<Action, { kind: 'key' }>): string {
  const mods = [...a.mods].sort((x, y) => MOD_ORDER.indexOf(x) - MOD_ORDER.indexOf(y));
  return [...mods.map((m) => MOD_LABEL[m]), keyLabel(a.name)].join('+');
}

const shorten = (text: string, max: number) => {
  const chars = [...text.replace(/\s+/g, ' ')];
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : chars.join('');
};

/** The same names as in `recipes.ts`, with the types they have there. */
interface Filled {
  text: string; steps: Action[]; once: Action; twice: Action; thrice?: Action; normally: Action; other: Action;
  mod: Mod; first: Action; second: Action; what: Action; slot: string; direction: (typeof DIRECTIONS)[number];
}
const filled = (v: Values) => v as unknown as Filled;

const ARROW = { up: '↑', down: '↓', left: '←', right: '→' } as const;
/** Printed before what a key does together with a modifier. */
const MOD_SIGN: Record<Mod, string> = { shift: '⇧', ctrl: 'Ctrl+', alt: 'Alt+', altgr: 'AltGr+', meta: 'Win+' };

/** One or two lines for a keycap, for special actions. */
function specialText(a: Action, project?: Project): { main: string; sub?: string } | undefined {
  const known = recognise(a);
  if (!known) return undefined;
  const v = filled(known.values);
  const say = (x: Action) => actionText(x, project);
  switch (known.recipe.id) {
    case 'text':
      return { main: `“${shorten(v.text, 12)}”` };
    case 'capsWord':
      return { main: t('cap.capsWord') };
    case 'again':
      return { main: t('cap.again') };
    case 'taps':
      return { main: say(v.once), sub: `2× ${say(v.twice)}` };
    case 'withMod':
      return { main: say(v.normally), sub: `${MOD_SIGN[v.mod]}${say(v.other)}` };
    case 'both':
      return { main: say(v.first), sub: `+ ${say(v.second)}` };
    case 'sequence':
      return { main: say(v.steps[0]!), sub: `… ${say(v.steps.at(-1)!)}` };
    case 'repeat':
      return { main: `⟳ ${say(v.what)}` };
    case 'record':
      return { main: `● ${v.slot}` };
    case 'play':
      return { main: `▶ ${v.slot}` };
    case 'pointer':
      return { main: t('cap.pointer', { arrow: ARROW[v.direction] }) };
    case 'scroll':
      return { main: t('cap.scroll', { arrow: ARROW[v.direction] }) };
    default:
      return undefined;
  }
}

/** Special actions in words. */
function specialPhrase(a: Action, project?: Project): string | undefined {
  const known = recognise(a);
  if (!known) return undefined;
  const v = filled(known.values);
  const say = (x: Action) => actionPhrase(x, project);
  switch (known.recipe.id) {
    case 'text':
      return t('action.text', { text: shorten(v.text, 60) });
    case 'capsWord':
      return t('action.capsWord');
    case 'again':
      return t('action.again');
    case 'taps':
      return v.thrice
        ? t('action.taps3', { once: say(v.once), twice: say(v.twice), thrice: say(v.thrice) })
        : t('action.taps2', { once: say(v.once), twice: say(v.twice) });
    case 'withMod':
      return t('action.withMod', { normally: say(v.normally), other: say(v.other), mod: MOD_LABEL[v.mod] });
    case 'both':
      return t('action.both', { first: say(v.first), second: say(v.second) });
    case 'sequence':
      return t('action.sequence', { keys: v.steps.map(say).join(', ') });
    case 'repeat':
      return t('action.repeat', { what: say(v.what) });
    case 'record':
    case 'play':
      return t(`action.${known.recipe.id}`, { slot: v.slot });
    case 'pointer':
    case 'scroll':
      return t(`action.${known.recipe.id}`, { direction: t(`direction.${v.direction}`) });
    default:
      return undefined;
  }
}

/** Stands for opening a layer. The picture draws the layer icon in its place. */
export const OPENS_LAYER = '▸';

/** Short text for a keycap. Layers get a symbol, explained in the legend. */
export function actionText(a: Action, project?: Project): string {
  switch (a.kind) {
    case 'key':
      return comboText(a);
    case 'tap-hold':
      return `${actionText(a.tap, project)} / ${actionText(a.hold, project)}`;
    case 'layer-while-held':
      return `${OPENS_LAYER} ${a.layer}`;
    case 'layer-switch':
      return `⇥ ${a.layer}`;
    case 'one-shot':
      return `1× ${actionText(a.action, project)}`;
    case 'macro':
      return `Macro (${a.steps.length})`;
    case 'alias': {
      const target = project?.aliases[a.name];
      return target ? actionText(target, project) : `@${a.name}`;
    }
    case 'transparent':
      return '▽';
    case 'no-op':
      return '✕';
    case 'raw':
      return specialText(a, project)?.main ?? shorten(a.text, 14);
  }
}

/** The same in words, to use inside a sentence. */
export function actionPhrase(a: Action, project?: Project): string {
  switch (a.kind) {
    case 'key':
      return comboText(a);
    case 'tap-hold':
      return t('action.tapHold', { tap: actionPhrase(a.tap, project), hold: actionPhrase(a.hold, project) });
    case 'layer-while-held':
      return t('action.layerHeld', { layer: a.layer });
    case 'layer-switch':
      return t('action.layerSwitch', { layer: a.layer });
    case 'one-shot':
      return t('action.oneShot', { action: actionPhrase(a.action, project) });
    case 'macro':
      return t('action.macro', { count: a.steps.length });
    case 'alias': {
      const target = project?.aliases[a.name];
      return target ? actionPhrase(target, project) : `@${a.name}`;
    }
    case 'transparent':
      return t('action.normal');
    case 'no-op':
      return t('action.nothing');
    case 'raw':
      return specialPhrase(a, project) ?? a.text;
  }
}

/** One plain sentence saying what `key` does. */
export function sentence(key: string, a: Action | undefined, project: Project, layer: string): string {
  const name = keyLabel(key);
  const base = project.layers[0]?.name ?? '';
  if (!a || a.kind === 'transparent') {
    return layer === base ? t('sentence.normal', { key: name }) : t('sentence.inherited', { key: name, base });
  }
  const say = (x: Action) => actionPhrase(x, project);
  switch (a.kind) {
    case 'key':
      return t('sentence.key', { key: name, action: say(a) });
    case 'tap-hold':
      return t('sentence.tapHold', { key: name, tap: say(a.tap), hold: say(a.hold) });
    case 'layer-while-held':
      return t('sentence.layerHeld', { key: name, layer: a.layer });
    case 'layer-switch':
      return t('sentence.layerSwitch', { key: name, layer: a.layer });
    case 'no-op':
      return t('sentence.nothing', { key: name });
    case 'alias': {
      const target = project.aliases[a.name];
      return target ? sentence(key, target, project, layer) : t('sentence.custom', { key: name, action: say(a) });
    }
    default:
      return t(a.kind !== 'raw' || recognise(a) ? 'sentence.special' : 'sentence.custom', { key: name, action: say(a) });
  }
}

/** The corner legend only adds information when a tap does something else. */
export const showsLegend = (key: string, s: KeySummary) => s.main !== keyLabel(key);

/**
 * What a screen reader says for a key: exactly the visible text first (so voice
 * control can target it), then what the key does in words.
 */
export function spokenLabel(key: string, s: KeySummary, base: string): string {
  const visible = [showsLegend(key, s) ? keyLabel(key) : '', s.main, s.sub ?? ''].filter(Boolean).join(' ');
  if (s.inherited) return t('spoken.inherited', { visible, base });
  if (s.kind === 'default') return t('spoken.normal', { visible });
  return t('spoken.changed', { visible, action: s.phrase });
}

function layerOf(a: Action): string | undefined {
  if (a.kind === 'layer-while-held' || a.kind === 'layer-switch') return a.layer;
  if (a.kind === 'tap-hold') return layerOf(a.hold) ?? layerOf(a.tap);
  if (a.kind === 'one-shot') return layerOf(a.action);
  if (a.kind === 'raw') return /\(layer-(?:while-held|switch) ([^\s()]+)\)/.exec(a.text)?.[1];
  return undefined;
}

/** True if some key or program opens `layer`. Custom actions are searched as text. */
export function isReachable(project: Project, layer: string): boolean {
  const opens = (a: Action): boolean => {
    switch (a.kind) {
      case 'layer-while-held':
      case 'layer-switch':
        return a.layer === layer;
      case 'tap-hold':
        return opens(a.tap) || opens(a.hold);
      case 'one-shot':
        return opens(a.action);
      case 'macro':
        return a.steps.some(opens);
      case 'raw':
        return a.text.split(/[\s()]+/).includes(layer);
      default:
        return false;
    }
  };
  if (project.apps.some((a) => a.keys.kind === 'layer' && a.keys.layer === layer)) return true;
  return [
    ...project.layers.flatMap((l) => Object.values(l.map)),
    ...Object.values(project.aliases),
    ...project.combos.map((c) => c.action),
    { kind: 'raw', text: project.extra } as const,
  ].some(opens);
}

/**
 * Summary for `key` on `layerName`. Missing entries on non-base layers are
 * transparent and show what they inherit from the base layer.
 */
export function summarize(project: Project, layerName: string, key: string): KeySummary {
  const layer = project.layers.find((l) => l.name === layerName);
  const base = project.layers[0];
  const own = layer?.map[key];

  const describe = (a: Action, inherited = false): KeySummary => {
    const resolved = a.kind === 'alias' ? (project.aliases[a.name] ?? a) : a;
    const layerRef = layerOf(resolved);
    const common = {
      kind: resolved.kind,
      inherited,
      phrase: actionPhrase(resolved, project),
      ...(layerRef ? { layer: layerRef } : {}),
    };
    if (resolved.kind === 'tap-hold') {
      return {
        ...common,
        main: actionText(resolved.tap, project),
        sub: actionText(resolved.hold, project),
      };
    }
    return { ...common, main: actionText(resolved, project), ...(resolved.kind === 'raw' ? specialText(resolved, project) : {}) };
  };

  const normal = { main: keyLabel(key), phrase: t('action.normal'), kind: 'default' } as const;
  if (own) return describe(own);
  if (layer && base && layer !== base) {
    const fromBase = base.map[key];
    if (fromBase) return describe(fromBase, true);
    return { ...normal, inherited: true };
  }
  return normal;
}
