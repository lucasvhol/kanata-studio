import { describe, expect, it } from 'vitest';

import { codeToName } from './keys';
import {
  DEFAULT_KEYBOARD,
  KEYBOARDS,
  keyboardFor,
  LAYOUTS,
  outline,
  SIZES,
  STANDARDS,
  withKeyboard,
  type KeyGeom,
} from './layout';

/** Keys per size for ANSI, ISO and ABNT2. Compact ABNT2 boards with arrow keys have no `/ ?` key. */
const COUNTS = {
  full: [104, 105, 106],
  '96': [100, 101, 101],
  tkl: [87, 88, 89],
  '75': [84, 85, 85],
  '65': [68, 69, 69],
  '60': [61, 62, 63],
} as const;

const rects = (k: KeyGeom) => [
  { x: k.x, y: k.y, w: k.w, h: k.h },
  ...(k.extra ? [{ x: k.x + k.extra.x, y: k.y + k.extra.y, w: k.extra.w, h: k.extra.h }] : []),
];

describe('keyboards', () => {
  it('offers every size in every standard', () => {
    for (const size of SIZES) {
      expect(STANDARDS.map((s) => keyboardFor(s, size)?.keys.length), size).toEqual(COUNTS[size]);
    }
    expect(KEYBOARDS).toHaveLength(STANDARDS.length * SIZES.length);
    expect(LAYOUTS.get(DEFAULT_KEYBOARD)?.kind).toBe('keyboard');
  });

  it.each(KEYBOARDS.map((k) => [k.id, k] as const))('%s has no duplicate or overlapping keys', (_id, kb) => {
    expect(new Set(kb.keys.map((k) => k.name)).size).toBe(kb.keys.length);
    const all = kb.keys.flatMap((k) => rects(k).map((r) => ({ ...r, key: k.name })));
    const E = 1e-6;
    for (const a of all) {
      for (const b of all) {
        if (a.key === b.key) continue;
        const apart = a.x + a.w <= b.x + E || b.x + b.w <= a.x + E || a.y + a.h <= b.y + E || b.y + b.h <= a.y + E;
        expect(apart, `${a.key} overlaps ${b.key}`).toBe(true);
      }
    }
  });

  it.each(KEYBOARDS.map((k) => [k.id, k] as const))('%s has the keys of its standard', (_id, kb) => {
    const key = (name: string) => kb.keys.find((k) => k.name === name);
    expect(!!key('ret')!.extra, 'tall Enter').toBe(kb.standard !== 'ansi');
    expect(!!key('102d'), 'key beside the left Shift').toBe(kb.standard !== 'ansi');
    expect(kb.labels.scln === 'Ç').toBe(kb.standard === 'abnt2');
    // Beside the arrow keys there is no room for the `/ ?` key.
    expect(!!key('ro')).toBe(kb.standard === 'abnt2' && ['full', 'tkl', '60'].includes(kb.size));
  });

  it.each(KEYBOARDS.map((k) => [k.id, k] as const))('%s fills its right edge on every row', (_id, kb) => {
    // A row that ends early or late means a wrong width in the file.
    const rows = new Set(kb.keys.map((k) => k.y));
    for (const y of rows) {
      const covering = kb.keys.filter((k) => k.y <= y && y < k.y + k.h);
      const main = Math.max(...covering.filter((k) => k.x < 15).map((k) => k.x + k.w));
      expect([15, 16], `${kb.id} row ${y}`).toContain(main);
    }
  });

  it('finds the keys of the default keyboard by pressing them', () => {
    const names = new Set(KEYBOARDS.find((k) => k.id === DEFAULT_KEYBOARD)!.keys.map((k) => k.name));
    for (const code of ['KeyA', 'CapsLock', 'ArrowRight', 'Slash', 'F12', 'Pause']) {
      expect(names.has(codeToName(code) ?? ''), code).toBe(true);
    }
  });

  it('finds the numpad and ISO keys by pressing them', () => {
    const names = (id: string) => new Set(KEYBOARDS.find((k) => k.id === id)!.keys.map((k) => k.name));
    for (const code of ['NumLock', 'Numpad0', 'NumpadEnter', 'NumpadDecimal', 'NumpadAdd', 'KeyA']) {
      expect(names('ansi_104').has(codeToName(code) ?? ''), code).toBe(true);
    }
    expect(names('iso_105').has(codeToName('IntlBackslash')!)).toBe(true);
    expect(names('abnt2_106').has(codeToName('IntlRo')!)).toBe(true);
  });

  it('marks Fn as a key that cannot be changed', () => {
    const fn = KEYBOARDS.find((k) => k.id === 'ansi_60')!.keys.find((k) => k.name === 'fn');
    expect(fn?.fixed).toBe(true);
  });
});

describe('withKeyboard', () => {
  it('replaces the keyboard and keeps the mouse', () => {
    expect(withKeyboard(['ansi_tkl', 'mouse_5btn'], 'ansi_60')).toEqual(['ansi_60', 'mouse_5btn']);
    expect(withKeyboard(['mouse_5btn'], 'ansi_60')).toEqual(['ansi_60', 'mouse_5btn']);
  });
});

describe('outline', () => {
  it('draws the ISO Enter key as one L shape', () => {
    const enter = KEYBOARDS.find((k) => k.id === 'iso_105')!.keys.find((k) => k.name === 'ret')!;
    expect(outline(enter)).toHaveLength(6);
  });
});
