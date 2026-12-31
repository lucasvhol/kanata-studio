/** Popular changes that can be added with one click. */
import type { MessageKey } from './i18n/index.svelte';
import { isOwnKey } from './jobs';
import { parseAction } from './kbd';
import { recipe } from './recipes';
import type { Action, Combo, Intent, Mod, Project } from './types';

export interface Idea {
  id: 'capsEsc' | 'capsCtrl' | 'arrows' | 'small' | 'winOff' | 'mouse' | 'combo' | 'homeRow' | 'pointer';
  /** Shown beside the keyboard too, not only in the overview. */
  basic?: true;
  /** Only offered when the keyboard needs it, for example has no arrow keys. */
  fits?: (keys: ReadonlySet<string>) => boolean;
  /** Name for the layer it adds, if any. */
  layer?: MessageKey;
  /** Keys to change on the first layer, and on the added layer. */
  base: (layer: string) => Record<string, Action>;
  extra?: Record<string, Action>;
  combos?: readonly Combo[];
}

const key = (name: string, ...mods: Mod[]): Action => ({ kind: 'key', name, mods });
const tapHold = (tap: Action, hold: Action): Action => ({ kind: 'tap-hold', tap, hold, tapMs: 200, holdMs: 200 });

const ARROWS = { i: key('up'), j: key('left'), k: key('down'), l: key('rght') };
const NUMBER_ROW = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'min', 'eql'];
const LAYER_COLOR = '#0072B2';

const special = (id: 'pointer' | 'scroll', direction: string) =>
  parseAction(recipe(id).build({ ...recipe(id).defaults, direction })!);
/** Letters under resting fingers, from the little to the index finger. */
const HOME_ROW = { a: 'lmet', s: 'lalt', d: 'lsft', f: 'lctl', j: 'rctl', k: 'rsft', l: 'lalt', scln: 'rmet' };

const smallKeyboard = (keys: ReadonlySet<string>) => !keys.has('f1');

export const IDEAS: readonly Idea[] = [
  {
    id: 'small',
    basic: true,
    fits: smallKeyboard,
    layer: 'idea.small.layer',
    base: (layer) => ({ caps: tapHold(key('caps'), { kind: 'layer-while-held', layer }) }),
    extra: {
      ...ARROWS,
      ...Object.fromEntries(NUMBER_ROW.map((k, i) => [k, key(`f${i + 1}`)])),
      bspc: key('del'),
    },
  },
  {
    id: 'arrows',
    basic: true,
    fits: (keys) => !smallKeyboard(keys),
    layer: 'idea.arrows.layer',
    base: (layer) => ({ caps: tapHold(key('caps'), { kind: 'layer-while-held', layer }) }),
    extra: ARROWS,
  },
  { id: 'capsEsc', basic: true, base: () => ({ caps: key('esc') }) },
  { id: 'capsCtrl', basic: true, base: () => ({ caps: tapHold(key('esc'), key('lctl')) }) },
  { id: 'winOff', basic: true, base: () => ({ lmet: { kind: 'no-op' } }) },
  { id: 'mouse', basic: true, base: () => ({ mbck: key('c', 'ctrl'), mfwd: key('v', 'ctrl') }) },
  { id: 'combo', base: () => ({}), combos: [{ keys: ['j', 'k'], action: key('esc'), timeoutMs: 50 }] },
  {
    id: 'homeRow',
    base: () => Object.fromEntries(Object.entries(HOME_ROW).map(([k, mod]) => [k, tapHold(key(k), key(mod))])),
  },
  {
    id: 'pointer',
    layer: 'idea.pointer.layer',
    base: (layer) => ({ tab: tapHold(key('tab'), { kind: 'layer-while-held', layer }) }),
    extra: {
      i: special('pointer', 'up'),
      j: special('pointer', 'left'),
      k: special('pointer', 'down'),
      l: special('pointer', 'right'),
      u: key('mlft'),
      o: key('mrgt'),
      p: special('scroll', 'up'),
      scln: special('scroll', 'down'),
    },
  },
];

function changes(idea: Idea, project: Project, layerName: string): { layer: string; map: Record<string, Action> }[] {
  const base = project.layers[0]!.name;
  return [
    { layer: base, map: idea.base(layerName) },
    ...(idea.extra ? [{ layer: layerName, map: idea.extra }] : []),
  ];
}

/** Everything the idea does, as one undoable step. An existing layer is reused. */
export function ideaIntent(idea: Idea, project: Project, layerName: string): Intent {
  const intents: Intent[] = [];
  if (idea.extra && !project.layers.some((l) => l.name === layerName)) {
    intents.push({ kind: 'add-layer', name: layerName, color: LAYER_COLOR });
  }
  for (const { layer, map } of changes(idea, project, layerName)) {
    for (const [k, action] of Object.entries(map)) intents.push({ kind: 'set-action', layer, key: k, action });
  }
  if (idea.combos) {
    const others = project.combos.filter((c) => !idea.combos!.some((n) => sameKeys(c, n)));
    intents.push({ kind: 'set-combos', combos: [...others, ...idea.combos] });
  }
  return { kind: 'batch', intents };
}

/** Key order in the objects differs between Rust and here, so compare by value. */
function same(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === b;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  );
}

/** The order in which a combo's keys were chosen does not matter. */
export const sameKeys = (a: Combo, b: Combo) => a.keys.length === b.keys.length && a.keys.every((k) => b.keys.includes(k));

export interface Replaced {
  /** Keys that are changed already, on the first layer or on the one the idea adds to. */
  keys: { layer: string; keys: string[] }[];
  combos: Combo[];
}

/** What the user set before and would lose. Empty if nothing is lost. */
export function replaced(idea: Idea, project: Project, layerName: string): Replaced {
  const keys = changes(idea, project, layerName).map(({ layer, map }, i) => {
    const current = project.layers.find((l) => l.name === layer)?.map ?? {};
    const lost = Object.keys(map).filter((k) => current[k] && !same(current[k], map[k]) && !(i === 0 && isOwnKey(current[k], k)));
    return { layer, keys: lost };
  });
  return {
    keys: keys.filter((l) => l.keys.length),
    combos: (idea.combos ?? []).filter((n) => project.combos.some((c) => sameKeys(c, n) && !same(c.action, n.action))),
  };
}

export function isIdeaUsed(idea: Idea, project: Project, layerName: string): boolean {
  const keys = changes(idea, project, layerName).every(({ layer, map }) => {
    const current = project.layers.find((l) => l.name === layer)?.map;
    return !!current && Object.entries(map).every(([k, action]) => same(current[k], action));
  });
  return keys && (idea.combos ?? []).every((n) => project.combos.some((c) => same(c, n)));
}
