import { Serial } from '@ijprest/kle-serial';

/** A key in layout units (1u = one standard key). */
export interface KeyGeom {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Second rectangle of an L-shaped key (ISO Enter), relative to `x`/`y`. */
  extra?: { x: number; y: number; w: number; h: number };
  /** Drawn, but kanata cannot see it (Fn is handled inside the keyboard). */
  fixed?: boolean;
}

/** Which keys there are around Enter and the left Shift. Titles are `standard.<id>`. */
export const STANDARDS = ['ansi', 'iso', 'abnt2'] as const;
export type Standard = (typeof STANDARDS)[number];

/** Largest first. Titles are `size.<id>`. */
export const SIZES = ['full', '96', 'tkl', '75', '65', '60'] as const;
export type Size = (typeof SIZES)[number];

export interface KeyboardLayout {
  id: string;
  name: string;
  kind: 'keyboard';
  standard: Standard;
  size: Size;
  keys: KeyGeom[];
  /** What is printed on keys that differ from a US keyboard. */
  labels: Readonly<Record<string, string>>;
  width: number;
  height: number;
}

export interface MouseLayout {
  id: string;
  name: string;
  kind: 'mouse';
  buttons: string[];
}

export type Layout = KeyboardLayout | MouseLayout;

interface LayoutFile {
  id: string;
  name: string;
  kind: string;
  labels?: Record<string, string>;
  kle: unknown;
}

interface KeyboardFile extends LayoutFile {
  standard: Standard;
  size: Size;
}

/** Titles are the messages `picker.group.<group>`. */
export type ExtraGroup = 'mouse' | 'media' | 'numpad' | 'function' | 'international';

interface ExtrasFile extends LayoutFile {
  groups: ExtraGroup[];
  kle: string[][];
}

/** Parse a KLE layout whose legends are kanata key names. */
export function parseKeyboard(file: KeyboardFile): KeyboardLayout {
  const kb = Serial.deserialize(file.kle as Parameters<typeof Serial.deserialize>[0]);
  const keys: KeyGeom[] = kb.keys.map((k) => {
    const lShaped = k.width2 !== k.width || k.height2 !== k.height;
    return {
      name: (k.labels.find((l) => l) ?? '').trim(),
      x: k.x,
      y: k.y,
      w: k.width,
      h: k.height,
      ...(lShaped ? { extra: { x: k.x2, y: k.y2, w: k.width2, h: k.height2 } } : {}),
      ...(k.decal ? { fixed: true } : {}),
    };
  });
  return {
    id: file.id,
    name: file.name,
    kind: 'keyboard',
    standard: file.standard,
    size: file.size,
    keys,
    labels: file.labels ?? {},
    width: Math.max(...keys.map((k) => k.x + k.w)),
    height: Math.max(...keys.map((k) => k.y + k.h)),
  };
}

function load(file: LayoutFile): Layout {
  if (file.kind === 'mouse') {
    return { id: file.id, name: file.name, kind: 'mouse', buttons: file.kle as string[] };
  }
  return parseKeyboard(file as KeyboardFile);
}

// Every file in `layouts/` is picked up, so adding a keyboard is adding a file.
const files = Object.values(import.meta.glob<LayoutFile>('./layouts/*.json', { eager: true, import: 'default' }));

export const LAYOUTS: ReadonlyMap<string, Layout> = new Map(
  files.filter((f) => f.kind !== 'extras').map((f) => [f.id, load(f)] as const),
);

/** Keyboards to choose from, largest first. */
export const KEYBOARDS: readonly KeyboardLayout[] = [...LAYOUTS.values()]
  .filter((l) => l.kind === 'keyboard')
  .sort((a, b) => b.keys.length - a.keys.length);

export const DEFAULT_KEYBOARD = 'ansi_tkl';

/** Every size exists for every standard, which a test makes sure of. */
export function keyboardFor(standard: Standard, size: Size): KeyboardLayout {
  return KEYBOARDS.find((k) => k.standard === standard && k.size === size)!;
}

const extras = files.find((f) => f.kind === 'extras') as ExtrasFile;

/** Keys not on the picker's keyboard, grouped for the key picker. */
export const EXTRA_KEYS: readonly { group: ExtraGroup; keys: readonly string[] }[] = extras.groups.map((group, i) => ({
  group,
  keys: extras.kle[i] ?? [],
}));

/**
 * Project layouts with the keyboard replaced by `id`. The mouse and anything
 * this version does not know stay as they are.
 */
export function withKeyboard(layouts: readonly string[], id: string): string[] {
  const isKeyboard = (l: string) => LAYOUTS.get(l)?.kind === 'keyboard';
  const at = layouts.findIndex(isKeyboard);
  const rest = layouts.filter((l) => !isKeyboard(l));
  rest.splice(Math.max(at, 0), 0, id);
  return rest;
}

/**
 * Outline of a key as a closed polygon, in the units of its numbers, made
 * smaller by `side` left and right, `top` and `bottom`.
 */
export function outline(
  { w, h, extra: e }: Pick<KeyGeom, 'w' | 'h' | 'extra'>,
  { side = 0, top = 0, bottom = 0 } = {},
): [number, number][] {
  const right = w - side;
  const low = h - bottom;
  if (!e) return [[side, top], [right, top], [right, low], [side, low]];
  // ISO Enter: a tall block whose top row reaches further left.
  const step = e.y + e.h - bottom;
  return [[e.x + side, top], [right, top], [right, low], [side, low], [side, step], [e.x + side, step]];
}

/** SVG path for a polygon with rounded corners. */
export function roundedPath(points: readonly [number, number][], radius: number): string {
  const n = points.length;
  let d = '';
  points.forEach(([x, y], i) => {
    const [px, py] = points[(i + n - 1) % n]!;
    const [nx, ny] = points[(i + 1) % n]!;
    const toPrev = Math.hypot(px - x, py - y);
    const toNext = Math.hypot(nx - x, ny - y);
    const r = Math.min(radius, toPrev / 2, toNext / 2);
    const ax = x + ((px - x) / toPrev) * r;
    const ay = y + ((py - y) / toPrev) * r;
    const bx = x + ((nx - x) / toNext) * r;
    const by = y + ((ny - y) / toNext) * r;
    d += `${i === 0 ? 'M' : 'L'}${ax} ${ay}Q${x} ${y} ${bx} ${by}`;
  });
  return `${d}Z`;
}
