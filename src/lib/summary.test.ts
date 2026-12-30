import { afterEach, describe, expect, it } from 'vitest';

import { i18n } from './i18n/index.svelte';
import { codeToName, keyLabel, mouseButtonToName, wheelToName } from './keys';
import { parseAction } from './kbd';
import { LAYOUTS } from './layout';
import { legends } from './legends.svelte';
import { actionPhrase, actionText, isReachable, sentence, spokenLabel, summarize } from './summary';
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
  it('splits tap-hold and tags the target layer', () => {
    expect(summarize(project, 'base', 'caps')).toEqual({
      kind: 'tap-hold',
      inherited: false,
      layer: 'nav',
      main: 'Esc',
      sub: '▸ nav',
      phrase: 'Esc when tapped, layer nav when held',
    });
  });

  it('resolves aliases for display', () => {
    expect(summarize(project, 'base', 'mbck').main).toBe('Mouse back');
  });

  it('shows base actions as inherited on upper layers', () => {
    const s = summarize(project, 'nav', 'caps');
    expect(s.inherited).toBe(true);
    expect(s.main).toBe('Esc');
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

  const caps = project.layers[0]!.map['caps'];

  it('says what a key does in one sentence', () => {
    expect(sentence('caps', caps, project, 'base')).toBe('Tap Caps Lock for Esc, hold it for layer nav.');
    expect(sentence('a', undefined, project, 'base')).toBe('A works normally.');
    expect(sentence('a', undefined, project, 'nav')).toBe('A does the same as on layer base.');
    expect(sentence('mbck', project.layers[0]!.map['mbck'], project, 'base')).toBe('Mouse back acts as Mouse back.');
  });

  it('starts the spoken name with exactly the visible text', () => {
    const say = (layer: string, key: string) => spokenLabel(key, summarize(project, layer, key), 'base');
    expect(say('base', 'caps')).toBe('Caps Lock Esc ▸ nav. Changed: Esc when tapped, layer nav when held');
    expect(say('base', 'a')).toBe('A. Not changed');
    expect(say('nav', 'caps')).toBe('Caps Lock Esc ▸ nav. Same as on layer base');
  });

  it('follows the chosen language', () => {
    i18n.set('zh-CN');
    expect(sentence('caps', caps, project, 'base')).toBe('轻按 Caps Lock 为 Esc，按住为 nav 层。');
    expect(keyLabel('spc')).toBe('空格');
    expect(actionPhrase({ kind: 'no-op' })).toBe('无动作');
  });

  it('uses the names printed on the chosen keyboard', () => {
    const abnt = LAYOUTS.get('abnt2_106');
    if (abnt?.kind !== 'keyboard') throw new Error('missing layout');
    legends.printed = abnt.labels;
    expect(keyLabel('scln')).toBe('Ç');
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

  it('labels function keys and letters', () => {
    expect(keyLabel('f5')).toBe('F5');
    expect(keyLabel('q')).toBe('Q');
  });
});

describe('special actions', () => {
  const say = (code: string) => {
    const a = parseAction(code);
    const p: Project = { ...project, layers: [{ name: 'base', color: null, map: { f5: a } }, project.layers[1]!] };
    const { main, sub } = summarize(p, 'base', 'f5');
    return [[main, sub].filter(Boolean).join(' / '), sentence('f5', a, p, 'base')];
  };

  it.each([
    ['(macro (unicode "H") i)', '“Hi”', 'F5: typing “Hi”.'],
    ['(tap-dance 250 (a C-c))', 'A / 2× Ctrl+C', 'F5: A for one tap, Ctrl+C for two.'],
    ['(tap-dance 250 (a b (layer-while-held nav)))', 'A / 2× B', 'F5: A for one tap, B for two, layer nav for three.'],
    ['(fork bspc (unmod (lsft rsft) del) (lsft rsft))', 'Backspace / ⇧Del', 'F5: Backspace, or Del together with Shift.'],
    ['(one-shot 2000 lsft)', '1× Shift', 'F5: Shift for the next key.'],
    ['(macro C-c 50 A-tab 50 C-v)', 'Ctrl+C / … Ctrl+V', 'F5: pressing Ctrl+C, Alt+Tab, Ctrl+V.'],
    ['(macro-repeat mltp 100)', '⟳ Left click', 'F5: Left click again and again while held.'],
    ['(movemouse-accel-up 10 700 1 14)', 'Mouse ↑', 'F5: moving the mouse pointer up.'],
    ['(cmd something)', '(cmd something)'.slice(0, 13) + '…', 'F5 runs a custom action: (cmd something).'],
  ])('explains %s', (code, cap, words) => {
    expect(say(code)).toEqual([cap, words]);
  });

  it('knows which layers combos, special actions and own code open', () => {
    const base = { ...project, layers: [{ name: 'base', color: null, map: {} }, project.layers[1]!] };
    expect(isReachable(base, 'nav')).toBe(false);
    const layer = { kind: 'layer-switch', layer: 'nav' } as const;
    expect(isReachable({ ...base, combos: [{ keys: ['j', 'k'], action: layer, timeoutMs: 50 }] }, 'nav')).toBe(true);
    expect(isReachable({ ...base, extra: '(defalias x (layer-switch nav))' }, 'nav')).toBe(true);
    expect(summarize({ ...base, layers: [{ name: 'base', color: null, map: { a: parseAction('(multi lctl (layer-while-held nav))') } }, base.layers[1]!] }, 'base', 'a').layer).toBe('nav');
  });
});
