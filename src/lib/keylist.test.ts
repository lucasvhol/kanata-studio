import { describe, expect, it } from 'vitest';

import { findKeys, findShortcuts, keyGroups, readShortcut } from './keylist';
import { EXTRA_KEYS, keyboardFor, STANDARDS } from './layout';

describe('keyGroups', () => {
  it.each(STANDARDS)('offers every key of a %s keyboard once', (standard) => {
    const all = keyGroups(standard).flatMap((g) => g.keys);
    const expected = [...keyboardFor(standard, 'tkl').keys.filter((k) => !k.fixed).map((k) => k.name), ...EXTRA_KEYS.flatMap((g) => g.keys)];
    expect([...all].sort()).toEqual([...new Set(expected)].sort());
  });

  it('starts with Ctrl, Shift, Alt and Win', () => {
    expect(keyGroups('ansi')[0]!.keys.slice(0, 4)).toEqual(['lctl', 'lsft', 'lalt', 'lmet']);
  });
});

describe('searching', () => {
  const all = keyGroups('ansi').flatMap((g) => g.keys);

  it('finds keys by name, with exact matches first', () => {
    expect(findKeys(all, 'volume')).toEqual(['vold', 'volu']);
    expect(findKeys(all, 'f1')[0]).toBe('f1');
    expect(findKeys(all, 'bksp')).toEqual(['bspc']);
    expect(findKeys(all, ' ')).toEqual([]);
  });

  it('reads shortcuts that are typed', () => {
    expect(readShortcut(all, 'win+l')[0]).toEqual({ name: 'l', mods: ['meta'] });
    expect(readShortcut(all, ' Shift + Ctrl + Esc')).toEqual([{ name: 'esc', mods: ['ctrl', 'shift'] }]);
    for (const text of ['l', 'win+', 'num +', 'x+l', '+', '']) expect(readShortcut(all, text), text).toEqual([]);
  });

  it('finds shortcuts by what they do', () => {
    expect(findShortcuts('cop').map((s) => s.name)).toEqual(['c']);
  });
});
