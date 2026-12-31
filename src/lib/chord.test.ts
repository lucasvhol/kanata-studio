import { describe, expect, it } from 'vitest';

import { Chord } from './chord';

describe('pressing a key to choose it', () => {
  it('takes a single key at once', () => {
    expect(new Chord().down('a', 0)).toEqual({ name: 'a', mods: [] });
  });

  it('can choose Escape, Tab and Enter', () => {
    for (const name of ['esc', 'tab', 'ret']) expect(new Chord().down(name, 0)).toEqual({ name, mods: [] });
  });

  it('waits for the key after a modifier, and puts modifiers in the usual order', () => {
    const c = new Chord();
    expect(c.down('lsft', 0)).toBeUndefined();
    expect(c.down('lctl', 50)).toBeUndefined();
    expect(c.mods).toEqual(['ctrl', 'shift']);
    expect(c.down('s', 100)).toEqual({ name: 's', mods: ['ctrl', 'shift'] });
  });

  it('takes a modifier on its own when it is let go', () => {
    const c = new Chord();
    c.down('lctl', 0);
    expect(c.up('lctl')).toEqual({ name: 'lctl', mods: [] });
  });

  it('takes two modifiers without another key, such as Alt+Shift', () => {
    const c = new Chord();
    c.down('lalt', 0);
    c.down('lsft', 80);
    expect(c.up('lalt')).toEqual({ name: 'lsft', mods: ['alt'] });
  });

  it('does not mistake AltGr for Ctrl+AltGr', () => {
    const c = new Chord();
    c.down('lctl', 1000);
    c.down('ralt', 1001);
    expect(c.mods).toEqual(['altgr']);
    expect(c.up('lctl')).toBeUndefined();
    expect(c.up('ralt')).toEqual({ name: 'ralt', mods: [] });
  });

  it('keeps a Ctrl that was really held before AltGr', () => {
    const c = new Chord();
    c.down('lctl', 0);
    c.down('ralt', 200);
    expect(c.down('e', 300)).toEqual({ name: 'e', mods: ['ctrl', 'altgr'] });
  });

  it('ignores letting go of the key that started it', () => {
    expect(new Chord().up('ret')).toBeUndefined();
  });

  it('takes Print Screen when it is let go', () => {
    const c = new Chord();
    c.down('lalt', 0);
    expect(c.up('prnt')).toEqual({ name: 'prnt', mods: ['alt'] });
  });

  it('counts a modifier once, even when both of its keys are held', () => {
    const c = new Chord();
    c.down('lsft', 0);
    c.down('rsft', 90);
    expect(c.down('mbck', 120)).toBeDefined();
    expect(c.mods).toEqual(['shift']);
  });
});
