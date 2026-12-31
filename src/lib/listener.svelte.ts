/**
 * Waits for the next key, shortcut, mouse button or turn of the wheel, wherever
 * the user asked for it. Only one place listens at a time.
 *
 * It never starts by itself and always ends: with the first press, with Cancel,
 * with a click anywhere else, when the window loses focus, or after a while. So
 * nobody can get stuck in it, even though it also takes Tab and Escape.
 */
import { Chord, type Pressed } from './chord';
import { t } from './i18n/index.svelte';
import { codeToName, mouseButtonToName, wheelToName } from './keys';
import type { Mod } from './types';
import { ui } from './ui.svelte';

export const LISTEN_SECONDS = 10;

/** Marks the button that stops it, so that a click there is not "anywhere else". */
export const LISTENING = 'data-listening';

/** What follows a mouse button that was just chosen: menus, scrolling, going back. */
const AFTER_CLICK = ['mousedown', 'mouseup', 'auxclick', 'contextmenu'] as const;

class Listener {
  #owner = $state<string | null>(null);
  /** Held right now, to show them while the user decides. */
  mods = $state<Mod[]>([]);
  #end: (() => void) | null = null;

  isFor(owner: string) {
    return this.#owner === owner;
  }

  start(owner: string, onpick: (pressed: Pressed) => unknown) {
    this.stop();
    const chord = new Chord();
    const events = new AbortController();
    const how = { capture: true, passive: false, signal: events.signal } as const;

    const take = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const done = (pressed: Pressed | undefined) => {
      this.mods = chord.mods;
      if (!pressed) return;
      this.stop();
      void onpick(pressed);
    };

    const onkey = (e: KeyboardEvent) => {
      const name = codeToName(e.code);
      take(e);
      // Held down since before, like the Enter that started this.
      if (!name || e.repeat) return;
      done(e.type === 'keydown' ? chord.down(name, e.timeStamp) : chord.up(name));
    };
    window.addEventListener('keydown', onkey, how);
    window.addEventListener('keyup', onkey, how);
    window.addEventListener(
      'pointerdown',
      (e) => {
        const name = mouseButtonToName(e.button);
        // A left click always works the page, so there is a way out with the mouse.
        if (e.button === 0) {
          if (!(e.target as Element | null)?.closest?.(`[${LISTENING}]`)) this.stop();
        } else if (name) {
          take(e);
          swallowClick();
          done(chord.press(name));
        }
      },
      how,
    );
    window.addEventListener(
      'wheel',
      (e) => {
        take(e);
        const name = wheelToName(e);
        if (name) done(chord.press(name));
      },
      how,
    );
    window.addEventListener('blur', () => this.stop(), { signal: events.signal });
    const timer = setTimeout(() => {
      this.stop();
      ui.notify(t('press.stopped'));
    }, LISTEN_SECONDS * 1000);

    this.#owner = owner;
    this.#end = () => {
      clearTimeout(timer);
      events.abort();
    };
  }

  stop() {
    this.#end?.();
    this.#end = null;
    this.#owner = null;
    this.mods = [];
  }
}

function swallowClick() {
  const events = new AbortController();
  for (const type of AFTER_CLICK) {
    window.addEventListener(
      type,
      (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      { capture: true, signal: events.signal },
    );
  }
  setTimeout(() => events.abort(), 600);
}

export const listener = new Listener();
