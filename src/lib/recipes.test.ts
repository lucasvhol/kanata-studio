import { describe, expect, it } from 'vitest';

import { EXAMPLES } from './examples';
import { KEY_NAMES, parseAction, parseExpr, printExpr, renderAction } from './kbd';
import { RECIPES, recipe, recognise, typeChar, type RecipeId, type Values } from './recipes';
import type { Action, Mod } from './types';

const key = (name: string, ...mods: Mod[]): Action => ({ kind: 'key', name, mods });
const nav: Action = { kind: 'layer-while-held', layer: 'nav' };
const tapHold: Action = { kind: 'tap-hold', tap: key('a'), hold: nav, tapMs: 200, holdMs: 200 };

/** At least one filled-in form per recipe. */
const SAMPLES: Record<RecipeId, Values[]> = {
  text: [{ text: 'Hi, "you" (é→🙂);\n\tend' }, { text: '#|\\@$_' }],
  sticky: [{ hold: key('lsft'), wait: 2000 }, { hold: nav, wait: 500 }],
  capsWord: [{ wordEnd: 3000 }],
  again: [{}],
  taps: [
    { once: key('a'), twice: key('c', 'ctrl', 'shift'), window: 250 },
    { once: key('pp'), twice: nav, thrice: tapHold, window: 250 },
  ],
  withMod: [
    { normally: key('bspc'), mod: 'shift', other: key('del') },
    { normally: key('1'), mod: 'altgr', other: key('c', 'ctrl') },
    ...['ctrl', 'alt', 'meta'].map((mod) => ({ normally: key('a'), mod, other: key('b') })),
  ],
  both: [{ first: key('lctl'), second: nav }],
  off: [{}],
  sequence: [
    { steps: [key('c', 'ctrl'), key('tab', 'alt'), key('1'), key('mlft')], pause: 50 },
    // Every key that can be chosen also has to work here.
    // Macs have no Print Screen, so kanata does not know it there.
    { steps: [...KEY_NAMES].filter((k) => k !== 'prnt').map((k) => key(k)), pause: 10 },
  ],
  repeat: [{ what: key('mlft'), every: 100 }, { what: key('5', 'shift'), every: 20 }],
  record: [{ slot: '1' }],
  play: [{ slot: '5' }],
  pointer: ['up', 'down', 'left', 'right'].flatMap((direction) => ['slow', 'normal', 'fast'].map((speed) => ({ direction, speed }))),
  scroll: ['up', 'down', 'left', 'right'].flatMap((direction) => ['slow', 'normal', 'fast'].map((speed) => ({ direction, speed }))),
};

const KEYS_OF_COMBOS = [...'abcdefghijklmnopqrstuvwxyz'];

describe('recipes', () => {
  it.each(RECIPES.map((r) => r.id))('%s can be read back from its code', (id) => {
    for (const values of SAMPLES[id]) {
      const code = recipe(id).build(values);
      expect(code, id).toBeTruthy();
      expect(recognise(parseAction(code!))).toEqual({ recipe: recipe(id), values });
    }
  });

  it('offers nothing until the form is complete', () => {
    for (const id of ['text', 'taps', 'withMod', 'both', 'sequence'] as const) {
      expect(recipe(id).build(recipe(id).defaults), id).toBeUndefined();
    }
    expect(recipe('sequence').build({ steps: [key('a')], pause: 50 })).toBeUndefined();
  });

  it('does not claim code it could not write', () => {
    for (const code of ['(macro a 50 b 60 c)', '(macro a b)x', '(fork a b (lsft))', '(tap-dance 200 (a))', '(cmd ls)', 'nope', '(multi a b c)']) {
      expect(recognise(parseAction(code)), code).toBeUndefined();
    }
  });

  it('types with keys only where characters cannot be sent directly', () => {
    expect([typeChar('A', 'windows'), typeChar('A', 'macos'), typeChar('A', 'linux')]).toEqual(['(unicode "A")', '(unicode "A")', 'S-a']);
    expect(typeChar('é', 'linux')).toBe('(unicode "é")');
  });

  /** `cargo test` gives this file to kanata's parser. */
  it('writes a file for the Rust tests', async () => {
    const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
    const actions = [
      ...RECIPES.flatMap((r) => SAMPLES[r.id].map((v) => r.build(v)!)),
      ...(['windows', 'linux'] as const).map((os) => `(macro ${ascii.map((c) => typeChar(c, os)).join(' ')})`),
    ];
    // Everywhere the picker can put them: tap, hold, one of several taps, and a combo.
    const single = RECIPES.map((r) => ({ id: r.id, code: r.build(SAMPLES[r.id][0]!)! }));
    const inside = single.flatMap(({ id, code }) => [
      `(tap-hold 200 200 ${code} lctl)`, `(tap-hold 200 200 a ${code})`,
      ...(id === 'taps' ? [] : [`(tap-dance 250 (${code} b))`, `(tap-dance 250 (a ${code} ${code}))`]),
    ]);
    const lines = [...actions, ...inside].map((a, i) => `  r${i} ${a}`).join('\n');
    const combos = single.map(({ code }, i) => `  (${KEYS_OF_COMBOS[i]} spc) ${code} 50 first-release ()`).join('\n');
    await expect(
      `;; Written by recipes.test.ts, checked by crates/core/tests/recipes.rs.\n(defcfg process-unmapped-keys yes concurrent-tap-hold yes)\n(defsrc a)\n(deflayer base _)\n(deflayer nav _)\n(defalias\n${lines}\n  leader sldr\n  double (t! double x)\n)\n(defchordsv2\n${combos}\n)\n${EXAMPLES.map((e) => e.code).join('\n')}\n`,
    ).toMatchFileSnapshot('./recipes.kbd');
  });
});

describe('kanata code', () => {
  it('reads back what it writes', () => {
    const actions: Action[] = [
      key('tab', 'ctrl', 'shift', 'alt', 'altgr', 'meta'), tapHold, nav,
      { kind: 'layer-switch', layer: '方向键' }, { kind: 'one-shot', timeoutMs: 500, action: key('lsft') },
      { kind: 'no-op' }, { kind: 'alias', name: 'x' }, { kind: 'raw', text: '(caps-word 2000)' },
    ];
    for (const a of actions) expect(parseAction(renderAction(a))).toEqual(a);
  });

  it('keeps unknown and unfinished code as it was typed', () => {
    for (const text of ['(cmd  "a b")', '(macro a', 'a b', ')', '(macro a) ;; note', '"']) {
      const a = parseAction(` ${text}\n`);
      expect(a.kind === 'raw' && a.text.replace(/\s+/g, ' ')).toBe(text.replace(/\s+/g, ' '));
    }
  });

  it('understands kanata quotes', () => {
    const text = '(macro (unicode r#"""#) (unicode "(") (unicode é))';
    expect(printExpr(parseExpr(text)!)).toBe(text);
  });
});
