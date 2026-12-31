/**
 * What a key does, as the values in the editor row: tap and hold, or one, two and
 * three taps. Reads them from the stored action and puts them together again.
 * Pure, so it is unit-tested.
 */
import { parseAction } from './kbd';
import { recipe, recognise } from './recipes';
import type { Action } from './types';

export type Slot = 'tap' | 'hold' | 'twice' | 'thrice' | 'code';

export interface Jobs {
  /** A tap, or one tap. Undefined where nothing happens, here and below. */
  tap?: Action | undefined;
  hold?: Action | undefined;
  /** Whether taps are counted. Then there are these two as well. */
  counts: boolean;
  twice?: Action | undefined;
  thrice?: Action | undefined;
  /** Hand-written code that decides about tap and hold by itself. */
  code?: Action | undefined;
  tapMs: number;
  holdMs: number;
  /** Longest time between two taps. */
  window: number;
}

const NOTHING: Action = { kind: 'no-op' };
/** Variants such as `tap-hold-press`, which only their author can read. */
const DECIDES_ITSELF = /^\(\s*tap-hold/;

export const ownKey = (key: string): Action => ({ kind: 'key', name: key, mods: [] });
export const isOwnKey = (a: Action | undefined, key: string): boolean => a?.kind === 'key' && a.name === key && !a.mods.length;

function readTap(a: Action, key: string): Pick<Jobs, 'tap' | 'twice' | 'thrice' | 'counts'> & { window?: number } {
  if (a.kind === 'transparent') return { tap: ownKey(key), counts: false };
  if (a.kind === 'no-op') return { counts: false };
  const known = recognise(a);
  if (known?.recipe.id !== 'taps') return { tap: a, counts: false };
  const v = known.values as { once: Action; twice: Action; thrice?: Action; window: number };
  return { tap: v.once.kind === 'no-op' ? undefined : v.once, twice: v.twice, thrice: v.thrice, counts: true, window: v.window };
}

/** `action` is undefined for a key that was never changed. */
export function readJobs(action: Action | undefined, key: string): Jobs {
  const times = { tapMs: 200, holdMs: 200, window: 250 };
  const a = action ?? ownKey(key);
  if (a.kind === 'raw' && DECIDES_ITSELF.test(a.text)) return { ...times, counts: false, code: a };
  if (a.kind === 'layer-while-held') return { ...times, counts: false, hold: a };
  if (a.kind === 'tap-hold') return { ...times, ...readTap(a.tap, key), hold: a.hold, tapMs: a.tapMs, holdMs: a.holdMs };
  return { ...times, ...readTap(a, key) };
}

/** Change one row. */
export function setJob(jobs: Jobs, slot: Slot, action: Action | undefined, key: string): Jobs {
  const a = action?.kind === 'no-op' ? undefined : action;
  // Code of its own is replaced as a whole. There is nothing to keep of it.
  const j = jobs.code ? readJobs(undefined, key) : jobs;
  switch (slot) {
    case 'code':
      return readJobs(action, key);
    case 'tap': {
      if (!a) return { ...j, tap: undefined };
      // Typed as code, it can also say what holding does.
      const all = readJobs(a, key);
      return all.hold || all.code || all.counts ? all : { ...j, tap: a };
    }
    case 'hold':
      return { ...j, hold: a };
    case 'twice':
      if (a) return { ...j, twice: a };
      return j.thrice ? { ...j, twice: j.thrice, thrice: undefined } : { ...j, twice: undefined, counts: false };
    case 'thrice':
      return { ...j, thrice: a };
  }
}

/** Count taps from now on. What a tap does stays, as what one tap does. */
export const countTaps = (j: Jobs): Jobs => ({ ...j, code: undefined, counts: true, twice: undefined, thrice: undefined });

/**
 * The action to store. `null` puts the key back to normal, and undefined means
 * that something is still missing. On the first layer, `base`, a key that only
 * does its own job is a normal key.
 */
export function writeJobs(j: Jobs, key: string, base: boolean): Action | null | undefined {
  if (j.code) return j.code;
  let tap = j.tap;
  if (j.counts) {
    const code = recipe('taps').build({ once: j.tap ?? NOTHING, twice: j.twice, thrice: j.thrice, window: j.window });
    if (!code) return undefined;
    tap = parseAction(code);
  }
  if (!j.hold) return tap ? (base && isOwnKey(tap, key) ? null : tap) : NOTHING;
  // A key with no tap opens its layer at once, without waiting for a hold.
  if (!tap && j.hold.kind === 'layer-while-held') return j.hold;
  return { kind: 'tap-hold', tap: tap ?? NOTHING, hold: j.hold, tapMs: j.tapMs, holdMs: j.holdMs };
}
