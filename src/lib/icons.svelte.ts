/**
 * Icons of programs. Windows only tells them for open programs, so the ones in
 * use are kept in localStorage: they are decoration, not project data.
 */
import type { AppProfile } from './types';

const KEY = 'ks-icons';
const id = (exe: string) => exe.toLowerCase();

function load(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {}; // storage unavailable or corrupt
  }
}

class Icons {
  #known = $state<Record<string, string>>(load());

  of = (exe: string): string | undefined => this.#known[id(exe)];

  learn(programs: readonly { exe: string; icon: string | null }[]) {
    for (const p of programs) if (p.icon) this.#known[id(p.exe)] = p.icon;
  }

  /** Remember the icons of these entries for the next start, and only those. */
  keep(apps: readonly AppProfile[]) {
    const used = apps.flatMap((a) => a.programs).map((p) => id(p.exe));
    const icons = Object.fromEntries(used.flatMap((exe) => (this.#known[exe] ? [[exe, this.#known[exe]]] : [])));
    try {
      localStorage.setItem(KEY, JSON.stringify(icons));
    } catch {
      /* ignore */
    }
  }
}

export const icons = new Icons();
