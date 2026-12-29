import { describe, expect, it } from 'vitest';

import { IDEAS, ideaIntent, isIdeaUsed } from './ideas';
import { KEY_NAMES } from './kbd';
import { KEYBOARDS } from './layout';
import { previewBackend } from './preview';
import type { Action } from './types';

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
