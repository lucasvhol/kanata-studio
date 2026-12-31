/**
 * Turns actions into text: short for keycaps, words for sentences and screen
 * readers. Pure apart from the current language, so it is unit-tested.
 */
import { t } from './i18n/index.svelte';
import { keyLabel, MOD_LABEL, MOD_ORDER, shortLabel, tFor } from './keys';
import { DIRECTIONS, recognise, type Values } from './recipes';
import type { IconName } from './components/Icon.svelte';
import type { Action, Mod, Project } from './types';

export interface KeySummary {
  /** What a tap does now. Left out while that is still what is printed on the key. */
  main?: string;
  /** The same with the fixed short names of keys, for a key too small for it. */
  short?: string;
  /** The same with signs for Ctrl, Shift and Win, for an even smaller one. */
  signs?: string;
  /** Drawn in place of `main`. */
  icon?: IconName;
  /** In the corner: the modifier it is when held, or a sign that there is more. */
  corner?: string;
  /** The same for a key too small for it: with short names, then with signs. */
  cornerShort?: string[];
  /** Colour of the layer it opens when held, for the dot in the corner. */
  dot?: string;
  /** What the key does, in words. */
  phrase: string;
  kind: Action['kind'] | 'default';
  /** True when the action is inherited through `_`. */
  inherited?: boolean;
  /** True when kanata cannot use what it does. */
  problem?: boolean;
}

/** Everybody knows these better as signs, and they fit on every key. */
const ICONS: Partial<Record<string, IconName>> = {
  mute: 'mute', vold: 'volume-down', volu: 'volume-up', pp: 'play-pause', prev: 'previous', next: 'next',
};

function comboText(a: Extract<Action, { kind: 'key' }>, brief = false): string {
  const mods = [...a.mods].sort((x, y) => MOD_ORDER.indexOf(x) - MOD_ORDER.indexOf(y));
  return [...mods.map((m) => MOD_LABEL[m]), (brief ? shortLabel : keyLabel)(a.name)].join('+');
}

/** The others have no sign, or are short already. */
const SIGNS: Partial<Record<string, string>> = { Ctrl: '^', Shift: '⇧', Win: '⊞' };
/** For keys too small for the whole shortcut. The thin space keeps the arrow off the letter. */
const withSigns = (text: string) =>
  text
    .replace(/Ctrl\+/g, '^')
    .replace(/Shift\+/g, '⇧\u200a')
    .replace(/Win\+/g, '⊞\u200a')
    // A modifier alone, also one that counts for the next key.
    .replace(/^(1× )?(Ctrl|Shift|Win)$/, (_, once = '', mod) => once + SIGNS[mod]);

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
/** Text for a keycap, and what goes in its corner, for special actions. */
function specialText(a: Action, project?: Project, brief = false): { main: string; corner?: string } | undefined {
  const known = recognise(a);
  if (!known) return undefined;
  const v = filled(known.values);
  const say = (x: Action) => actionText(x, project, brief);
  switch (known.recipe.id) {
    case 'text':
      return { main: `“${shorten(v.text, 12)}”` };
    case 'capsWord':
      return { main: t(brief ? 'short.capsWord' : 'cap.capsWord') };
    case 'again':
      return { main: t(brief ? 'short.again' : 'cap.again') };
    case 'taps':
      return { main: say(v.once), corner: v.thrice ? '3×' : '2×' };
    case 'withMod':
      return { main: say(v.normally), corner: v.mod === 'shift' ? '⇧' : MOD_LABEL[v.mod] };
    case 'both':
      return { main: say(v.first), corner: '+' };
    case 'sequence':
      return { main: say(v.steps[0]!), corner: '…' };
    case 'repeat':
      return { main: `⟳ ${say(v.what)}` };
    case 'record':
      return { main: `● ${v.slot}` };
    case 'play':
      return { main: `▶ ${v.slot}` };
    case 'pointer':
      return { main: t(brief ? 'short.pointer' : 'cap.pointer', { arrow: ARROW[v.direction] }) };
    case 'scroll':
      return { main: t(brief ? 'short.scroll' : 'cap.scroll', { arrow: ARROW[v.direction] }) };
    default:
      return undefined;
  }
}

/** Special actions in words. */
function specialPhrase(a: Action, project?: Project, key = ''): string | undefined {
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
        ? tFor(key, 'action.taps3', { once: say(v.once), twice: say(v.twice), thrice: say(v.thrice) })
        : tFor(key, 'action.taps2', { once: say(v.once), twice: say(v.twice) });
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

/** Short text for a keycap. `brief` uses the fixed short names of keys. */
export function actionText(a: Action, project?: Project, brief = false): string {
  switch (a.kind) {
    case 'key':
      return comboText(a, brief);
    case 'tap-hold':
      return `${actionText(a.tap, project, brief)} / ${actionText(a.hold, project, brief)}`;
    case 'layer-while-held':
    case 'layer-switch':
      return a.layer;
    case 'one-shot':
      return `1× ${actionText(a.action, project, brief)}`;
    case 'macro':
      return `Macro (${a.steps.length})`;
    case 'alias': {
      const target = project?.aliases[a.name];
      return target ? actionText(target, project, brief) : `@${a.name}`;
    }
    case 'transparent':
      return '▽';
    case 'no-op':
      return '✕';
    case 'raw':
      return specialText(a, project, brief)?.main ?? shorten(a.text, 14);
  }
}

/** The same in words, to use inside a sentence. `key` is the one that does it. */
export function actionPhrase(a: Action, project?: Project, key = ''): string {
  switch (a.kind) {
    case 'key':
      return comboText(a);
    case 'tap-hold':
      return tFor(key, 'action.tapHold', { tap: actionPhrase(a.tap, project), hold: actionPhrase(a.hold, project) });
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
      return target ? actionPhrase(target, project, key) : `@${a.name}`;
    }
    case 'transparent':
      return t('action.normal');
    case 'no-op':
      return t('action.nothing');
    case 'raw':
      return specialPhrase(a, project, key) ?? a.text;
  }
}

/** The same on its own, as the value of a row. Code and names of keys stay as they are. */
export function valueText(a: Action, project?: Project): string {
  if (a.kind === 'layer-while-held') return a.layer;
  const text = actionPhrase(a, project);
  return a.kind === 'key' || a.kind === 'alias' || (a.kind === 'raw' && !recognise(a)) ? text : text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/**
 * What a screen reader says for a key: exactly the visible text first (so voice
 * control can target it), then what the key does in words.
 */
export function spokenLabel(key: string, s: KeySummary, base: string): string {
  const visible = [keyLabel(key), s.main, s.corner].filter(Boolean).join(' ');
  if (s.inherited) return t('spoken.inherited', { visible, base });
  if (s.problem) return t('spoken.problem', { visible, action: s.phrase });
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

/** True if the layer is all it is about, so that its name is what is on the key. */
const namesLayer = (a: Action): boolean =>
  a.kind === 'layer-while-held' || a.kind === 'layer-switch' || (a.kind === 'one-shot' && namesLayer(a.action));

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
  const resolve = (a: Action) => (a.kind === 'alias' ? (project.aliases[a.name] ?? a) : a);

  /** What is centred on the key. Nothing if a tap still does what is printed on it. */
  const onTap = (a: Action): Pick<KeySummary, 'main' | 'short' | 'signs' | 'icon' | 'corner'> => {
    if (a.kind === 'transparent') return {};
    const special = a.kind === 'raw' ? specialText(a, project) : undefined;
    const main = special?.main ?? actionText(a, project);
    const corner = special?.corner ? { corner: special.corner } : {};
    if (main === keyLabel(key)) return corner;
    const icon = a.kind === 'key' && !a.mods.length ? ICONS[a.name] : undefined;
    const short = actionText(a, project, true);
    const signs = withSigns(short);
    return { main, ...(short === main ? {} : { short }), ...(signs === short ? {} : { signs }), ...(icon ? { icon } : {}), ...corner };
  };

  const onHold = (a: Action): Pick<KeySummary, 'corner' | 'cornerShort'> => {
    if (a.kind === 'no-op') return {};
    const corner = actionText(resolve(a), project);
    const short = actionText(resolve(a), project, true);
    const cornerShort = [...new Set([short, withSigns(short)])].filter((text) => text !== corner);
    return { corner, ...(cornerShort.length ? { cornerShort } : {}) };
  };

  const describe = (a: Action, inherited = false): KeySummary => {
    const does = resolve(a);
    const taps = resolve(does.kind === 'tap-hold' ? does.tap : does);
    // A key that shows the name of the layer does not need its dot as well.
    const opens = does.kind === 'tap-hold' && layerOf(does.hold) ? layerOf(does.hold) : namesLayer(taps) ? undefined : layerOf(taps);
    const { corner, ...tap } = onTap(taps);
    // One thing at most fits in the corner, and a layer matters most.
    const inCorner = opens
      ? { dot: project.layers.find((l) => l.name === opens)?.color ?? 'var(--border-strong)' }
      : does.kind === 'tap-hold'
        ? onHold(does.hold)
        : corner
          ? { corner }
          : {};
    return { kind: does.kind, inherited, phrase: actionPhrase(does, project, key), ...tap, ...inCorner };
  };

  const normal = { phrase: t('action.normal'), kind: 'default' } as const;
  if (own) return describe(own);
  if (layer && base && layer !== base) {
    const fromBase = base.map[key];
    if (fromBase) return describe(fromBase, true);
    return { ...normal, inherited: true };
  }
  return normal;
}
