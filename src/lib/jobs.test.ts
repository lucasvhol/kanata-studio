import { describe, expect, it } from 'vitest';

import { countTaps, isOwnKey, readJobs, setJob, writeJobs } from './jobs';
import { parseAction } from './kbd';
import type { Action } from './types';

const key = (name: string): Action => ({ kind: 'key', name, mods: [] });
const nav: Action = { kind: 'layer-while-held', layer: 'nav' };
const raw = (text: string): Action => ({ kind: 'raw', text });

const read = (code: string) => readJobs(parseAction(code), 'caps');
const write = (jobs: ReturnType<typeof readJobs>) => writeJobs(jobs, 'caps', true);

describe('reading', () => {
  it('shows a normal key as itself, with nothing on hold', () => {
    const j = readJobs(undefined, 'caps');
    expect(isOwnKey(j.tap, 'caps')).toBe(true);
    expect(j.hold).toBeUndefined();
  });

  it('shows a key that only opens a layer as nothing on tap', () => {
    expect(readJobs(nav, 'caps')).toMatchObject({ hold: nav, counts: false });
    expect(readJobs(nav, 'caps').tap).toBeUndefined();
  });

  it('shows counted taps in their own rows, also next to a hold', () => {
    expect(read('(tap-dance 300 (a b c))')).toMatchObject({ tap: key('a'), twice: key('b'), thrice: key('c'), window: 300, counts: true });
    expect(read('(tap-hold 150 180 (tap-dance 300 (a b)) lctl)')).toMatchObject({
      tap: key('a'), twice: key('b'), thrice: undefined, hold: key('lctl'), tapMs: 150, holdMs: 180, window: 300,
    });
  });

  it('keeps hand-written tap and hold code in one row', () => {
    const code = raw('(tap-hold-press 200 200 esc lctl)');
    expect(readJobs(code, 'caps')).toMatchObject({ code, counts: false });
  });

  /** Opening the panel must never lose or change anything. */
  it('puts everything it reads together again unchanged', () => {
    for (const code of [
      'esc', 'C-c', 'XX', '(layer-while-held nav)', '(layer-switch nav)', '(one-shot 2000 lsft)', '(macro a b c)', '(macro a 50 b)',
      '(tap-hold 180 220 esc lctl)', '(tap-hold 200 200 XX lctl)', '(tap-hold 200 200 esc XX)', '(tap-hold 200 200 (macro a b) (layer-switch nav))',
      '(tap-dance 250 (a b))', '(tap-dance 250 (XX b c))', '(tap-dance 250 (a b c d))', '(tap-hold 200 200 (tap-dance 250 (a b)) lctl)',
      '(tap-hold-press 200 200 esc lctl)', '(tap-hold 200 200 a b c)', '(multi lctl lsft)', '(fork a b (lsft))', '(movemouse-accel-up 10 1000 1 6)',
      'rpt-any', '(cmd ls)', '@alias', '(switch ((and a)) b break)',
    ]) {
      const a = parseAction(code);
      expect(write(readJobs(a, 'caps')), code).toEqual(a);
    }
  });
});

describe('changing', () => {
  it('adds a hold and keeps the tap', () => {
    expect(write(setJob(readJobs(undefined, 'caps'), 'hold', nav, 'caps'))).toEqual({
      kind: 'tap-hold', tap: key('caps'), hold: nav, tapMs: 200, holdMs: 200,
    });
    expect(write(setJob(read('esc'), 'hold', key('lctl'), 'caps'))).toMatchObject({ tap: key('esc'), hold: key('lctl') });
  });

  it('keeps the timing when a job changes', () => {
    expect(write(setJob(read('(tap-hold 150 180 esc lctl)'), 'tap', key('a'), 'caps'))).toMatchObject({ tap: key('a'), tapMs: 150, holdMs: 180 });
  });

  it('is a plain key again without a hold', () => {
    expect(write(setJob(read('(tap-hold 200 200 esc lctl)'), 'hold', undefined, 'caps'))).toEqual(key('esc'));
    expect(write(setJob(read('(tap-hold 200 200 caps lctl)'), 'hold', undefined, 'caps'))).toBeNull();
  });

  it('stores the own key on other layers, where unchanged means like the first one', () => {
    expect(writeJobs(setJob(read('esc'), 'tap', key('caps'), 'caps'), 'caps', false)).toEqual(key('caps'));
  });

  it('opens a layer at once when a tap does nothing', () => {
    expect(write(setJob(read('(tap-hold 200 200 esc (layer-while-held nav))'), 'tap', { kind: 'no-op' }, 'caps'))).toEqual(nav);
    expect(write(setJob(readJobs(nav, 'caps'), 'tap', key('esc'), 'caps'))).toMatchObject({ tap: key('esc'), hold: nav });
  });

  it('turns a key off', () => {
    expect(write(setJob(readJobs(undefined, 'caps'), 'tap', { kind: 'no-op' }, 'caps'))).toEqual({ kind: 'no-op' });
  });

  it('counts taps once the second one is chosen', () => {
    const started = countTaps(read('(tap-hold 200 200 esc lctl)'));
    expect(write(started)).toBeUndefined();
    expect(write(setJob(started, 'twice', key('b'), 'caps'))).toMatchObject({ tap: raw('(tap-dance 250 (esc b))'), hold: key('lctl') });
  });

  it('stops counting when nothing is left to count, and loses no third tap', () => {
    const three = read('(tap-dance 250 (a b c))');
    const two = setJob(three, 'twice', undefined, 'caps');
    expect(write(two)).toEqual(raw('(tap-dance 250 (a c))'));
    expect(write(setJob(two, 'twice', undefined, 'caps'))).toEqual(key('a'));
  });

  it('takes code for the whole key in the tap row', () => {
    const typed = parseAction('(tap-hold 100 100 a b)');
    expect(write(setJob(read('(tap-hold 200 200 esc lctl)'), 'tap', typed, 'caps'))).toEqual(typed);
  });

  it('replaces code of its own as a whole', () => {
    expect(write(setJob(read('(tap-hold-press 200 200 esc lctl)'), 'tap', key('a'), 'caps'))).toEqual(key('a'));
  });
});
