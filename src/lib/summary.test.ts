import { afterEach, describe, expect, it } from 'vitest';

import { i18n } from './i18n/index.svelte';
import { codeToName, keyLabel, mouseButtonToName, shortLabel, wheelToName } from './keys';
import { parseAction } from './kbd';
import { LAYOUTS } from './layout';
import { legends } from './legends.svelte';
import { actionPhrase, actionText, isReachable, spokenLabel, summarize, valueText } from './summary';
import type { Project } from './types';

const project: Project = {
  layouts: ['ansi_tkl', 'mouse_5btn'],
  defcfg: [],
  src: ['caps', 'a', 'mbck'],
  combos: [],
  extra: '',
  apps: [],
  aliases: { back: { kind: 'key', name: 'mbck', mods: [] } },
  layers: [
    {
      name: 'base',
      color: null,
      map: {
        caps: {
          kind: 'tap-hold',
          tap: { kind: 'key', name: 'esc', mods: [] },
          hold: { kind: 'layer-while-held', layer: 'nav' },
          tapMs: 200,
          holdMs: 200,
        },
        mbck: { kind: 'alias', name: 'back' },
      },
    },
    { name: 'nav', color: '#4f8cff', map: { a: { kind: 'key', name: 'left', mods: [] } } },
  ],
};

describe('summarize', () => {
  it('shows the tap on the key and the layer as a dot', () => {
    expect(summarize(project, 'base', 'caps')).toEqual({
      kind: 'tap-hold',
      inherited: false,
      dot: '#4f8cff',
      main: 'Esc',
      phrase: 'Esc when tapped, layer nav when held',
    });
  });

  it('resolves aliases for display', () => {
    expect(summarize({ ...project, aliases: { back: { kind: 'key', name: 'c', mods: ['ctrl'] } } }, 'base', 'mbck')).toMatchObject({ main: 'Ctrl+C', signs: '^C' });
  });

  it('shows base actions as inherited on upper layers', () => {
    const s = summarize(project, 'nav', 'caps');
    expect(s.inherited).toBe(true);
    expect(s.main).toBe('Esc');
  });

  it('leaves out what is still the same as what is printed on the key', () => {
    const on = (key: string, code: string) => {
      const { kind: _, phrase: __, inherited: ___, ...shown } = summarize({ ...project, layers: [{ name: 'base', color: null, map: { [key]: parseAction(code) } }, project.layers[1]!] }, 'base', key);
      return shown;
    };
    expect(on('tab', '(tap-hold 200 200 tab lctl)')).toEqual({ corner: 'Ctrl', cornerShort: ['^'] });
    expect(on('tab', '(tap-hold 200 200 tab lalt)')).toEqual({ corner: 'Alt' });
    expect(on('spc', '(tap-hold 200 200 spc (layer-while-held nav))')).toEqual({ dot: '#4f8cff' });
    expect(on('a', '(tap-hold 200 200 _ S-b)')).toEqual({ corner: 'Shift+B', cornerShort: ['⇧\u200aB'] });
    expect(on('a', '(tap-hold 200 200 C-bspc caps)')).toEqual({ main: 'Ctrl+Backspace', short: 'Ctrl+Bksp', signs: '^Bksp', corner: 'Caps Lock', cornerShort: ['Caps'] });
    expect(on('a', '(tap-hold 200 200 XX (layer-while-held base))')).toEqual({ main: '✕', dot: 'var(--border-strong)' });
    // The name of the layer says it already. What the key does when held is news.
    expect(on('a', '(layer-while-held nav)')).toEqual({ main: 'nav' });
    expect(on('a', '(layer-switch nav)')).toEqual({ main: 'nav' });
    expect(on('a', '(one-shot 2000 (layer-while-held nav))')).toEqual({ main: '1× nav' });
    expect(on('a', '(tap-hold 200 200 (layer-switch nav) lalt)')).toEqual({ main: 'nav', corner: 'Alt' });
    expect(on('a', '(one-shot 2000 lsft)')).toEqual({ main: '1× Shift', signs: '1× ⇧' });
    expect(on('a', '(tap-dance 250 (a b))')).toEqual({ corner: '2×' });
    expect(on('f7', 'mute')).toEqual({ main: 'Mute', icon: 'mute' });
    expect(on('f7', 'C-mute')).toEqual({ main: 'Ctrl+Mute', signs: '^Mute' });
  });

  it('shows own actions on upper layers', () => {
    expect(summarize(project, 'nav', 'a')).toMatchObject({ main: '←', inherited: false });
  });
});

describe('actionText', () => {
  it('orders modifiers consistently', () => {
    expect(actionText({ kind: 'key', name: 'tab', mods: ['shift', 'ctrl'] })).toBe('Ctrl+Shift+Tab');
  });
});

describe('texts for people', () => {
  afterEach(() => {
    i18n.set('en');
    legends.printed = {};
  });

  const caps = project.layers[0]!.map['caps']!;

  it('names what a value in the editor row is set to', () => {
    expect(valueText({ kind: 'layer-while-held', layer: 'nav' })).toBe('nav');
    expect(valueText({ kind: 'layer-switch', layer: 'nav' })).toBe('Switching to layer nav');
    expect(valueText(project.layers[0]!.map['mbck']!, project)).toBe('Mouse back');
  });

  it('starts the spoken name with exactly the visible text', () => {
    const say = (layer: string, key: string) => spokenLabel(key, summarize(project, layer, key), 'base');
    expect(say('base', 'caps')).toBe('Caps Lock Esc. Changed: Esc when tapped, layer nav when held');
    expect(say('base', 'a')).toBe('A. Not changed');
    expect(say('nav', 'caps')).toBe('Caps Lock Esc. Same as on layer base');
  });

  it('follows the chosen language', () => {
    i18n.set('zh-CN');
    expect(actionPhrase(caps)).toBe('轻按为 Esc，按住为 nav 层');
    expect(keyLabel('spc')).toBe('空格');
    expect(actionPhrase({ kind: 'no-op' })).toBe('无动作');
  });

  it('uses the names printed on the chosen keyboard', () => {
    const abnt = LAYOUTS.get('abnt2_106');
    if (abnt?.kind !== 'keyboard') throw new Error('missing layout');
    legends.printed = abnt.labels;
    expect(keyLabel('scln')).toBe('Ç');
    expect(shortLabel('scln')).toBe('Ç');
  });
});

describe('isReachable', () => {
  it('finds layers opened by nested and custom actions', () => {
    expect(isReachable(project, 'nav')).toBe(true);
    expect(isReachable(project, 'base')).toBe(false);
    const raw = structuredClone(project);
    raw.layers[0]!.map = { a: { kind: 'raw', text: '(layer-toggle games)' } };
    expect(isReachable(raw, 'games')).toBe(true);
    expect(isReachable(raw, 'game')).toBe(false);
  });
});

describe('key capture mapping', () => {
  it('maps browser codes to kanata names', () => {
    expect(codeToName('KeyQ')).toBe('q');
    expect(codeToName('Digit7')).toBe('7');
    expect(codeToName('CapsLock')).toBe('caps');
    expect(codeToName('F11')).toBe('f11');
    expect(codeToName('Period')).toBe('.');
  });

  it('maps mouse buttons and wheel', () => {
    expect(mouseButtonToName(3)).toBe('mbck');
    expect(mouseButtonToName(4)).toBe('mfwd');
    expect(wheelToName({ deltaX: 0, deltaY: -120 })).toBe('mwu');
  });

  it('has a fixed short name in every language', () => {
    expect(['bspc', 'caps', 'pgup', 'mlft', 'q'].map(shortLabel)).toEqual(['Bksp', 'Caps', 'PgUp', 'L click', 'Q']);
    i18n.set('es');
    expect(['bspc', 'spc', 'mlft'].map(shortLabel)).toEqual(['Bksp', 'Esp.', 'Clic I']);
    i18n.set('en');
  });

  it('labels function keys and letters', () => {
    expect(keyLabel('f5')).toBe('F5');
    expect(keyLabel('q')).toBe('Q');
  });
});

describe('special actions', () => {
  const say = (code: string) => {
    const a = parseAction(code);
    const p: Project = { ...project, layers: [{ name: 'base', color: null, map: { f5: a } }, project.layers[1]!] };
    const { main, corner, dot } = summarize(p, 'base', 'f5');
    return [[main, corner, dot && 'layer'].filter(Boolean).join(' / '), valueText(a, p)];
  };

  it.each([
    ['(macro (unicode "H") i)', '“Hi”', 'Typing “Hi”'],
    ['(tap-dance 250 (a C-c))', 'A / 2×', 'A for one tap, Ctrl+C for two'],
    ['(tap-dance 250 (a b (layer-while-held nav)))', 'A / layer', 'A for one tap, B for two, layer nav for three'],
    ['(fork bspc (unmod (lsft rsft) del) (lsft rsft))', 'Backspace / ⇧', 'Backspace, or Del together with Shift'],
    ['(one-shot 2000 lsft)', '1× Shift', 'Shift for the next key'],
    ['(macro C-c 50 A-tab 50 C-v)', 'Ctrl+C / …', 'Pressing Ctrl+C, Alt+Tab, Ctrl+V'],
    ['(macro-repeat mltp 100)', '⟳ Left click', 'Left click again and again while held'],
    ['(movemouse-accel-up 10 700 1 14)', 'Mouse ↑', 'Moving the mouse pointer up'],
    ['(cmd something)', '(cmd something)'.slice(0, 13) + '…', '(cmd something)'],
  ])('explains %s', (code, cap, words) => {
    expect(say(code)).toEqual([cap, words]);
  });

  it('knows which layers combos, special actions and own code open', () => {
    const base = { ...project, layers: [{ name: 'base', color: null, map: {} }, project.layers[1]!] };
    expect(isReachable(base, 'nav')).toBe(false);
    const layer = { kind: 'layer-switch', layer: 'nav' } as const;
    expect(isReachable({ ...base, combos: [{ keys: ['j', 'k'], action: layer, timeoutMs: 50 }] }, 'nav')).toBe(true);
    expect(isReachable({ ...base, extra: '(defalias x (layer-switch nav))' }, 'nav')).toBe(true);
    expect(summarize({ ...base, layers: [{ name: 'base', color: null, map: { a: parseAction('(multi lctl (layer-while-held nav))') } }, base.layers[1]!] }, 'base', 'a').dot).toBe('#4f8cff');
  });
});
