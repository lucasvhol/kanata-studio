/** Shared state for the large key picker window. */
import type { Action } from './types';

interface Options {
  /** Offer Ctrl, Shift and so on together with the key. Starts with those of `value`. */
  mods?: boolean;
  /** Offer layers too. */
  layers?: boolean;
  value?: Action | undefined;
}

class Picker {
  open = $state(false);
  title = $state('');
  options = $state<Options>({});
  #onpick: ((action: Action) => unknown) | null = null;

  show(title: string, onpick: (action: Action) => unknown, options: Options = {}) {
    this.title = title;
    this.options = options;
    this.#onpick = onpick;
    this.open = true;
  }

  /** Only a key, without anything held. */
  showKey(title: string, onpick: (key: string) => unknown) {
    this.show(title, (a) => a.kind === 'key' && onpick(a.name));
  }

  pick(action: Action) {
    const onpick = this.#onpick;
    this.close();
    void onpick?.(action);
  }

  close() {
    this.open = false;
    this.#onpick = null;
  }
}

export const picker = new Picker();
