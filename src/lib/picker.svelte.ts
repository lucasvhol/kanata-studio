/**
 * The one window in which everything is chosen: what a tap or a hold does, the
 * keys of a combo, the steps of a special action. A form in it can ask for
 * another key. That request then lies on top, and the form waits below.
 */
import { tick } from 'svelte';

import type { RecipeId } from './recipes';
import type { Action } from './types';

export type PickTab = 'key' | 'layer' | 'special';

/** A time that belongs to what is chosen. */
export interface Timing {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onchange: (ms: number) => unknown;
}

export interface Request {
  title: string;
  /** The key it is for. Texts about mouse buttons use other words. */
  key?: string;
  /** What is set now. */
  value?: Action | undefined;
  onpick: (action: Action) => unknown;
  /** A button that leaves the place empty. */
  none?: { label: string; run: () => unknown } | undefined;
  /** Only one key, without Ctrl, Shift and so on. */
  single?: boolean;
  /** How a layer opens from here. Layers are not offered if left out. */
  layers?: 'hold' | 'switch' | 'either';
  /** Offer the special actions, not only code. */
  recipes?: boolean;
  /** Start counting taps. Only offered where this is given. */
  oncount?: (() => unknown) | undefined;
  /** Read again after every change. */
  timing?: () => Timing[];
  /** Where to start. Follows from `value` if left out. */
  tab?: PickTab | undefined;
  recipe?: RecipeId | undefined;
}

export interface Level extends Request {
  id: number;
  opener: Element | null;
}

class Picker {
  /** The last one is in front. */
  levels = $state.raw<Level[]>([]);
  #id = 0;

  show(request: Request) {
    this.levels = [...this.levels, { ...request, id: ++this.#id, opener: document.activeElement }];
  }

  pick(action: Action) {
    const level = this.back();
    void level?.onpick(action);
  }

  leaveEmpty() {
    const level = this.back();
    void level?.none?.run();
  }

  /** Close what is in front, and go back to where it was opened. */
  back(): Level | undefined {
    const level = this.levels.at(-1);
    this.levels = this.levels.slice(0, -1);
    // The window itself takes care of the last one.
    if (this.levels.length && level?.opener instanceof HTMLElement) void tick().then(() => (level.opener as HTMLElement).focus());
    return level;
  }

  close() {
    this.levels = [];
  }
}

export const picker = new Picker();
