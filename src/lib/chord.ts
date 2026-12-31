/**
 * Turns what is pressed on the real keyboard into one key or shortcut. Knows
 * nothing about the page, so it is unit-tested.
 */
import { MOD_ORDER } from './keys';
import type { Mod } from './types';

const MOD_OF: Readonly<Record<string, Mod>> = {
  lctl: 'ctrl', rctl: 'ctrl', lsft: 'shift', rsft: 'shift', lalt: 'alt', ralt: 'altgr', lmet: 'meta', rmet: 'meta',
};

/** Windows reports AltGr as the left Ctrl and AltGr at the same moment. No finger is this fast. */
const SAME_MOMENT_MS = 10;

export interface Pressed {
  name: string;
  mods: Mod[];
}

export class Chord {
  #held: { name: string; at: number }[] = [];

  /** Modifier keys that are down right now. */
  get mods(): Mod[] {
    const held = new Set(this.#held.map((h) => MOD_OF[h.name]));
    return MOD_ORDER.filter((m) => held.has(m));
  }

  /** A key goes down. Modifier keys wait, because another key may follow. */
  down(name: string, at: number): Pressed | undefined {
    if (!MOD_OF[name]) return this.press(name);
    const last = this.#held.at(-1);
    if (name === 'ralt' && last?.name === 'lctl' && at - last.at <= SAME_MOMENT_MS) this.#held.pop();
    if (!this.#held.some((h) => h.name === name)) this.#held.push({ name, at });
    return undefined;
  }

  /** A key goes up. A modifier key without another key counts as itself. */
  up(name: string): Pressed | undefined {
    // Windows does not tell the page when Print Screen goes down.
    if (name === 'prnt') return this.press(name);
    if (!this.#held.some((h) => h.name === name)) return undefined;
    const key = this.#held.at(-1)!.name;
    const own = MOD_OF[key];
    return { name: key, mods: this.mods.filter((m) => m !== own) };
  }

  /** Anything that is not a modifier key, together with those held now. */
  press(name: string): Pressed {
    return { name, mods: this.mods };
  }
}
