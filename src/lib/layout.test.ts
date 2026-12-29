import { describe, expect, it } from 'vitest';

import { codeToName } from './keys';
import { DEFAULT_KEYBOARD, KEYBOARDS, LAYOUTS, outline, withKeyboard, type KeyGeom } from './layout';

const COUNTS: Record<string, number> = {
  abnt2_106: 106,
  iso_105: 105,
  ansi_104: 104,
  ansi_96: 100,
  iso_tkl: 88,
  ansi_tkl: 87,
  ansi_75: 84,
  ansi_65: 68,
  ansi_60: 61,
};

const rects = (k: KeyGeom) => [
  { x: k.x, y: k.y, w: k.w, h: k.h },
  ...(k.extra ? [{ x: k.x + k.extra.x, y: k.y + k.extra.y, w: k.extra.w, h: k.extra.h }] : []),
];

describe('keyboards', () => {
  it('offers every layout file, largest first', () => {
    expect(KEYBOARDS.map((k) => [k.id, k.keys.length])).toEqual(Object.entries(COUNTS));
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
