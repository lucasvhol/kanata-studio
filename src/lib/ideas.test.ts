import { describe, expect, it } from 'vitest';

import { IDEAS, ideaIntent, isIdeaUsed, replaced } from './ideas';
import { KEY_NAMES, parseAction } from './kbd';
import { KEYBOARDS } from './layout';
import { previewBackend } from './preview';
import type { Action, Intent } from './types';

const keysOf = (id: string) => new Set(KEYBOARDS.find((k) => k.id === id)!.keys.map((k) => k.name));

describe('ideas', () => {
  it.each(IDEAS.map((i) => [i.id, i] as const))('%s is one undo step and is then shown as used', async (_id, idea) => {
    const b = previewBackend();
    const before = (await b.snapshot()).project;
    expect(isIdeaUsed(idea, before, 'x')).toBe(false);

    const after = await b.apply(ideaIntent(idea, before, 'x'));
    expect(isIdeaUsed(idea, after.project, 'x')).toBe(true);
    expect(after.dirty).toBe(true);

    // Adding it again reuses the layer instead of failing on a duplicate name.
    await b.apply(ideaIntent(idea, after.project, 'x'));

    const undone = await b.undo();
    expect(undone.project).toEqual(before);
    expect(undone.canUndo).toBe(false);
  });

  describe('what would be lost', () => {
    const idea = (id: string) => IDEAS.find((i) => i.id === id)!;
    const set = (key: string, code: string, layer = 'base'): Intent => ({ kind: 'set-action', layer, key, action: parseAction(code) });
    const after = async (...intents: Intent[]) => (await previewBackend().apply({ kind: 'batch', intents })).project;

    it('is nothing in a new setup, and nothing of what stays as it is', async () => {
      for (const i of IDEAS) expect(replaced(i, await after(), 'x'), i.id).toEqual({ keys: [], combos: [] });
      // Other keys, the same action already, and a key set to its own job.
      const project = await after(set('a', 'b'), set('caps', 'caps'), set('lmet', 'XX'));
      expect(replaced(idea('capsEsc'), project, '')).toEqual({ keys: [], combos: [] });
      expect(replaced(idea('winOff'), project, '')).toEqual({ keys: [], combos: [] });
    });

    it('is every key that does something else now', async () => {
      const project = await after(set('caps', 'tab'), set('s', 'x'), set('d', '(tap-hold 200 200 d lsft)'));
      expect(replaced(idea('capsEsc'), project, '').keys).toEqual([{ layer: 'base', keys: ['caps'] }]);
      expect(replaced(idea('homeRow'), project, '').keys).toEqual([{ layer: 'base', keys: ['s'] }]);
    });

    it('includes the layer it adds to and combos with the same keys', async () => {
      const project = await after(
        { kind: 'add-layer', name: 'x', color: null }, set('j', 'home', 'x'), set('l', 'rght', 'x'),
        { kind: 'set-combos', combos: [{ keys: ['k', 'j'], action: parseAction('tab'), timeoutMs: 50 }, { keys: ['d', 'f'], action: parseAction('tab'), timeoutMs: 50 }] },
      );
      expect(replaced(idea('arrows'), project, 'x').keys).toEqual([{ layer: 'x', keys: ['j'] }]);
      expect(replaced(idea('combo'), project, '').combos.map((c) => c.keys)).toEqual([['j', 'k']]);
    });
  });

  // `cargo test` checks the names in the layout files against kanata's parser.
  it('only sends keys kanata knows', () => {
    const sent = (a: Action): string[] =>
      a.kind === 'key' ? [a.name] : a.kind === 'tap-hold' ? [...sent(a.tap), ...sent(a.hold)] : [];
    for (const idea of IDEAS) {
      const maps = [idea.base('x'), idea.extra ?? {}];
      const names = [
        ...maps.flatMap((m) => [...Object.keys(m), ...Object.values(m).flatMap(sent)]),
        ...(idea.combos ?? []).flatMap((c) => [...c.keys, ...sent(c.action)]),
      ];
      expect(names.filter((n) => !KEY_NAMES.has(n)), idea.id).toEqual([]);
    }
  });

  it('only offers changes the keyboard can use', () => {
    for (const kb of KEYBOARDS) {
      const keys = keysOf(kb.id);
      const offered = IDEAS.filter((i) => i.fits?.(keys) ?? true);
      for (const idea of offered) {
        const used = [...Object.keys(idea.base('x')), ...Object.keys(idea.extra ?? {})];
        // Mouse buttons are not on the keyboard picture.
        for (const k of used.filter((u) => !/^m(bck|fwd)$/.test(u))) expect(keys.has(k), `${idea.id} on ${kb.id}: ${k}`).toBe(true);
      }
    }
    expect(IDEAS.find((i) => i.id === 'small')!.fits!(keysOf('ansi_60'))).toBe(true);
    expect(IDEAS.find((i) => i.id === 'small')!.fits!(keysOf('ansi_104'))).toBe(false);
  });
});
