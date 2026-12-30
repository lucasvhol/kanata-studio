import { describe, expect, it } from 'vitest';

import { appsUsing, freeLayerName, removeApp } from './layers';
import { isReachable } from './summary';
import type { AppProfile, Project } from './types';

const app = (name: string, layer?: string): AppProfile => ({
  name,
  programs: [{ exe: `${name}.exe`, name, game: false }],
  keys: layer ? { kind: 'layer', layer, combos: true } : { kind: 'off' },
});

const project = (apps: AppProfile[], capsOpens?: string): Project => ({
  layouts: [],
  defcfg: [],
  src: [],
  aliases: {},
  combos: [],
  extra: '',
  apps,
  layers: [
    { name: 'base', color: null, map: capsOpens ? { caps: { kind: 'layer-while-held', layer: capsOpens } } : {} },
    { name: 'work', color: null, map: {} },
  ],
});

describe('freeLayerName', () => {
  it('makes a name kanata accepts from any text', () => {
    const p = project([]);
    expect(freeLayerName(p, 'Google Chrome')).toBe('google-chrome');
    expect(freeLayerName(p, ' Word (64-bit)! ')).toBe('word-64-bit');
    expect(freeLayerName(p, '浏览器')).toBe('浏览器');
    expect(freeLayerName(p, '***')).toBe('app');
  });

  it('never reuses a name', () => {
    expect(freeLayerName(project([]), 'Work')).toBe('work-2');
  });
});

describe('programs with their own layer', () => {
  it('make the layer reachable', () => {
    expect(isReachable(project([]), 'work')).toBe(false);
    expect(isReachable(project([app('Word', 'work')]), 'work')).toBe(true);
    expect(appsUsing(project([app('Word', 'work'), app('Game')]), 'work').map((a) => a.name)).toEqual(['Word']);
  });

  it('take the layer with them unless something else opens it', () => {
    const kinds = (p: Project) => {
      const i = removeApp(p, 0);
      return i.kind === 'batch' && i.intents.map((x) => x.kind);
    };
    expect(kinds(project([app('Word', 'work')]))).toEqual(['set-apps', 'remove-layer']);
    expect(kinds(project([app('Word', 'work'), app('Excel', 'work')]))).toEqual(['set-apps']);
    expect(kinds(project([app('Word', 'work')], 'work'))).toEqual(['set-apps']);
    expect(kinds(project([app('Game')]))).toEqual(['set-apps']);
  });
});
