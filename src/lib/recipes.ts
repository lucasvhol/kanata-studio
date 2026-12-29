/**
 * Everything special a key can do, as small forms. A recipe turns the form into
 * kanata code and reads that code back, so nothing extra has to be stored and
 * code typed by hand opens in the same form.
 *
 * `recipes.test.ts` writes all of them to `recipes.kbd`, which `cargo test`
 * checks with kanata's own parser.
 */
import { parseExpr, readNumber, renderAction, toAction, type Expr } from './kbd';
import { os } from './platform';
import type { Action, Mod } from './types';

export type RecipeId =
  | 'text' | 'capsWord' | 'sticky' | 'again'
  | 'taps' | 'withMod' | 'both' | 'off'
  | 'sequence' | 'repeat' | 'record' | 'play'
  | 'pointer' | 'scroll';
export type RecipeGroup = 'typing' | 'jobs' | 'automate' | 'mouse';
export type Value = string | number | Action | Action[] | undefined;
export type Values = Record<string, Value>;

export type Field = { id: string } & (
  | { kind: 'text' }
  | { kind: 'ms'; min: number; max: number; step: number }
  | { kind: 'choice'; group: 'direction' | 'speed' | 'mod' | 'slot'; options: readonly string[] }
  /** A key or shortcut. `layers` also offers layers, `optional` may stay empty. */
  | { kind: 'action'; layers?: boolean; optional?: boolean }
  /** Ctrl, Shift and so on, or a layer. */
  | { kind: 'hold' }
  | { kind: 'steps' }
);

export interface Recipe {
  id: RecipeId;
  group: RecipeGroup;
  fields: readonly Field[];
  /** What the form starts with. */
  defaults: Values;
  /** Kanata code, or undefined while something is missing. */
  build: (v: Values) => string | undefined;
  read: (x: Expr) => Values | undefined;
}

const key = (name: string, ...mods: Mod[]): Action => ({ kind: 'key', name, mods });
const isAction = (v: Value): v is Action => typeof v === 'object' && !Array.isArray(v);
const list = (x: Expr | undefined, name: string): Expr[] | undefined =>
  Array.isArray(x) && x[0] === name ? x.slice(1) : undefined;

// ---- inside a macro ----

/** Numbers are pauses there, and mouse buttons need the variant that lets go. */
const IN_MACRO: Record<string, string> = {
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [String(i), `Digit${i}`])),
  mlft: 'mltp', mrgt: 'mrtp', mmid: 'mmtp', mbck: 'mbtp', mfwd: 'mftp',
};
const FROM_MACRO = Object.fromEntries(Object.entries(IN_MACRO).map(([a, b]) => [b, a]));

const toMacro = (a: Action): string =>
  renderAction(a.kind === 'key' ? { ...a, name: IN_MACRO[a.name] ?? a.name } : a);

function fromMacro(x: Expr | undefined): Action | undefined {
  if (typeof x !== 'string') return undefined;
  const at = x.lastIndexOf('-') + 1;
  const a = toAction(x.slice(0, at) + (FROM_MACRO[x.slice(at)] ?? x.slice(at)));
  return a.kind === 'key' ? a : undefined;
}

// ---- typed text ----

const PLAIN: Record<string, string> = { ' ': 'spc', '\n': 'ret', '\t': 'tab' };

/** Characters on a US keyboard, by the key that types them. */
const US: Record<string, string> = {
  ...Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].flatMap((c) => [[c, c], [c.toUpperCase(), `S-${c}`]])),
  ...Object.fromEntries([...'0123456789'].map((c) => [c, `Digit${c}`])),
  ...Object.fromEntries([...')!@#$%^&*('].map((c, i) => [c, `S-Digit${i}`])),
  '`': 'grv', '~': 'S-grv', '-': 'min', _: 'S-min', '=': 'eql', '+': 'S-eql', '[': 'lbrc', '{': 'S-lbrc',
  ']': 'rbrc', '}': 'S-rbrc', '\\': 'bksl', '|': 'S-bksl', ';': 'scln', ':': 'S-scln', "'": 'apos', '"': 'S-apos',
  ',': 'comm', '<': 'S-comm', '.': '.', '>': 'S-.', '/': '/', '?': 'S-/',
};
const FROM_KEY = Object.fromEntries([...Object.entries(US), ...Object.entries(PLAIN)].map(([c, k]) => [k, c]));

/**
 * Sending characters instead of keys types the same text on every keyboard
 * language. Linux has no direct way to do that, so keys are used if possible.
 */
export function typeChar(c: string, system: typeof os = os): string {
  const byKey = PLAIN[c] ?? (system === 'linux' ? US[c] : undefined);
  return byKey ?? `(unicode ${c === '"' ? 'r#"""#' : `"${c}"`})`;
}

function readChar(x: Expr): string | undefined {
  if (typeof x === 'string') return FROM_KEY[x];
  const [c, ...more] = list(x, 'unicode') ?? [];
  if (typeof c !== 'string' || more.length) return undefined;
  const code = /^U\+([0-9a-f]{1,6})$/i.exec(c)?.[1];
  if (code) return parseInt(code, 16) <= 0x10ffff ? String.fromCodePoint(parseInt(code, 16)) : undefined;
  return c.replace(/^r#"([\s\S]*)"#$/, '$1').replace(/^"([^"]+)"$/, '$1') || undefined;
}

// ---- mouse ----

export const DIRECTIONS = ['up', 'down', 'left', 'right'] as const;
export const SPEEDS = ['slow', 'normal', 'fast'] as const;
/** Interval, time until full speed, first and last distance. */
const POINTER: Record<string, string> = { slow: '10 1000 1 6', normal: '10 700 1 14', fast: '10 500 2 28' };
/** Interval and distance; 120 is one notch of a mouse wheel. */
const SCROLL: Record<string, string> = { slow: '120 120', normal: '50 120', fast: '25 120' };

function mouseRecipe(id: 'pointer' | 'scroll', prefix: string, speeds: Record<string, string>): Recipe {
  return {
    id,
    group: 'mouse',
    fields: [
      { id: 'direction', kind: 'choice', group: 'direction', options: DIRECTIONS },
      { id: 'speed', kind: 'choice', group: 'speed', options: SPEEDS },
    ],
    defaults: { direction: 'up', speed: 'normal' },
    build: (v) => `(${prefix}${v.direction} ${speeds[String(v.speed)]})`,
    read: (x) => {
      if (!Array.isArray(x) || typeof x[0] !== 'string') return undefined;
      const direction = DIRECTIONS.find((d) => x[0] === prefix + d);
      const speed = SPEEDS.find((s) => speeds[s] === x.slice(1).join(' '));
      return direction && speed ? { direction, speed } : undefined;
    },
  };
}

function slotRecipe(id: 'record' | 'play'): Recipe {
  return {
    id,
    group: 'automate',
    fields: [{ id: 'slot', kind: 'choice', group: 'slot', options: ['1', '2', '3', '4', '5'] }],
    defaults: { slot: '1' },
    build: (v) => `(dynamic-macro-${id} ${v.slot})`,
    read: (x) => {
      const [slot] = list(x, `dynamic-macro-${id}`) ?? [];
      return typeof slot === 'string' && /^[1-5]$/.test(slot) ? { slot } : undefined;
    },
  };
}

// ---- something else together with a modifier ----

const MOD_KEYS: Record<string, string> = {
  shift: 'lsft rsft', ctrl: 'lctl rctl', alt: 'lalt', altgr: 'ralt', meta: 'lmet rmet',
};

const both = (v: Values, a: string, b: string): [string, string] | undefined =>
  isAction(v[a]) && isAction(v[b]) ? [renderAction(v[a]), renderAction(v[b])] : undefined;

export const RECIPES: readonly Recipe[] = [
  {
    id: 'text',
    group: 'typing',
    fields: [{ id: 'text', kind: 'text' }],
    defaults: { text: '' },
    build: ({ text }) => (text ? `(macro ${[...String(text)].map((c) => typeChar(c)).join(' ')})` : undefined),
    read: (x) => {
      const chars = list(x, 'macro')?.map(readChar);
      return chars?.length && chars.every((c) => c !== undefined) ? { text: chars.join('') } : undefined;
    },
  },
  {
    id: 'sticky',
    group: 'typing',
    fields: [{ id: 'hold', kind: 'hold' }, { id: 'wait', kind: 'ms', min: 500, max: 5000, step: 250 }],
    defaults: { hold: key('lsft'), wait: 2000 },
    build: ({ hold, wait }) => (isAction(hold) ? `(one-shot ${wait} ${renderAction(hold)})` : undefined),
    read: (x) => {
      const [ms, a, ...more] = list(x, 'one-shot') ?? [];
      const wait = readNumber(ms);
      return wait !== undefined && a !== undefined && !more.length ? { hold: toAction(a), wait } : undefined;
    },
  },
  {
    id: 'capsWord',
    group: 'typing',
    fields: [{ id: 'wordEnd', kind: 'ms', min: 500, max: 10000, step: 500 }],
    defaults: { wordEnd: 3000 },
    build: (v) => `(caps-word-toggle ${v.wordEnd})`,
    read: (x) => {
      const wordEnd = readNumber((list(x, 'caps-word-toggle') ?? list(x, 'caps-word'))?.[0]);
      return wordEnd === undefined ? undefined : { wordEnd };
    },
  },
  {
    id: 'again',
    group: 'typing',
    fields: [],
    defaults: {},
    build: () => 'rpt-any',
    read: (x) => (x === 'rpt-any' ? {} : undefined),
  },
  {
    id: 'taps',
    group: 'jobs',
    fields: [
      { id: 'once', kind: 'action', layers: true },
      { id: 'twice', kind: 'action', layers: true },
      { id: 'thrice', kind: 'action', layers: true, optional: true },
      { id: 'window', kind: 'ms', min: 100, max: 600, step: 25 },
    ],
    defaults: { window: 250 },
    build: (v) => {
      const taps = both(v, 'once', 'twice');
      if (!taps) return undefined;
      if (isAction(v.thrice)) taps.push(renderAction(v.thrice));
      return `(tap-dance ${v.window} (${taps.join(' ')}))`;
    },
    read: (x) => {
      const [ms, taps] = list(x, 'tap-dance') ?? [];
      const window = readNumber(ms);
      if (window === undefined || !Array.isArray(taps) || taps.length < 2 || taps.length > 3) return undefined;
      const [once, twice, thrice] = taps.map(toAction);
      return { once, twice, window, ...(thrice ? { thrice } : {}) };
    },
  },
  {
    id: 'withMod',
    group: 'jobs',
    fields: [
      { id: 'normally', kind: 'action' },
      { id: 'mod', kind: 'choice', group: 'mod', options: Object.keys(MOD_KEYS) },
      { id: 'other', kind: 'action' },
    ],
    defaults: { mod: 'shift' },
    build: (v) => {
      const actions = both(v, 'normally', 'other');
      const mods = MOD_KEYS[String(v.mod)];
      if (!actions || !mods) return undefined;
      // Shift is still held, so without this Shift+Backspace would send Shift+Delete.
      const plain = isAction(v.other) && v.other.kind === 'key' && !v.other.mods.length;
      return `(fork ${actions[0]} ${plain ? `(unmod (${mods}) ${actions[1]})` : actions[1]} (${mods}))`;
    },
    read: (x) => {
      const [normally, other, keys] = list(x, 'fork') ?? [];
      const mod = Array.isArray(keys) && Object.keys(MOD_KEYS).find((m) => MOD_KEYS[m] === keys.join(' '));
      if (!mod || normally === undefined || other === undefined) return undefined;
      const plain = list(other, 'unmod');
      const same = plain?.length === 2 && Array.isArray(plain[0]) && plain[0].join(' ') === MOD_KEYS[mod];
      return { normally: toAction(normally), mod, other: toAction(same ? plain[1]! : other) };
    },
  },
  {
    id: 'both',
    group: 'jobs',
    fields: [{ id: 'first', kind: 'action', layers: true }, { id: 'second', kind: 'action', layers: true }],
    defaults: {},
    build: (v) => {
      const actions = both(v, 'first', 'second');
      return actions && `(multi ${actions.join(' ')})`;
    },
    read: (x) => {
      const actions = list(x, 'multi');
      return actions?.length === 2 ? { first: toAction(actions[0]!), second: toAction(actions[1]!) } : undefined;
    },
  },
  {
    id: 'off',
    group: 'jobs',
    fields: [],
    defaults: {},
    build: () => 'XX',
    read: (x) => (x === 'XX' ? {} : undefined),
  },
  {
    id: 'sequence',
    group: 'automate',
    fields: [{ id: 'steps', kind: 'steps' }, { id: 'pause', kind: 'ms', min: 10, max: 1000, step: 10 }],
    defaults: { steps: [], pause: 50 },
    build: ({ steps, pause }) =>
      Array.isArray(steps) && steps.length > 1 ? `(macro ${steps.map(toMacro).join(` ${pause} `)})` : undefined,
    read: (x) => {
      const items = list(x, 'macro');
      if (!items || items.length < 3 || items.length % 2 === 0) return undefined;
      const steps = items.filter((_, i) => i % 2 === 0).map(fromMacro);
      const pauses = new Set(items.filter((_, i) => i % 2 === 1).map(readNumber));
      const [pause] = pauses;
      return pauses.size === 1 && pause !== undefined && steps.every((s) => s !== undefined) ? { steps, pause } : undefined;
    },
  },
  {
    id: 'repeat',
    group: 'automate',
    fields: [{ id: 'what', kind: 'action' }, { id: 'every', kind: 'ms', min: 20, max: 1000, step: 10 }],
    defaults: { what: key('mlft'), every: 100 },
    build: ({ what, every }) => (isAction(what) ? `(macro-repeat ${toMacro(what)} ${every})` : undefined),
    read: (x) => {
      const [a, ms, ...more] = list(x, 'macro-repeat') ?? [];
      const what = fromMacro(a);
      const every = readNumber(ms);
      return what && every !== undefined && !more.length ? { what, every } : undefined;
    },
  },
  slotRecipe('record'),
  slotRecipe('play'),
  mouseRecipe('pointer', 'movemouse-accel-', POINTER),
  mouseRecipe('scroll', 'mwheel-', SCROLL),
];

export const GROUPS: readonly RecipeGroup[] = ['typing', 'jobs', 'automate', 'mouse'];

export const recipe = (id: RecipeId): Recipe => RECIPES.find((r) => r.id === id)!;

/** The form an action was made with, or could have been. */
export function recognise(a: Action): { recipe: Recipe; values: Values } | undefined {
  if (a.kind !== 'raw' && a.kind !== 'one-shot' && a.kind !== 'macro' && a.kind !== 'no-op') return undefined;
  const x = parseExpr(renderAction(a));
  if (x === undefined) return undefined;
  for (const r of RECIPES) {
    const values = r.read(x);
    if (values) return { recipe: r, values };
  }
  return undefined;
}
