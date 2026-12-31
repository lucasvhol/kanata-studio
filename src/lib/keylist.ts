/** The keys and shortcuts to choose from, in groups, for the picker. */
import { i18n, MESSAGES, t, type MessageKey } from './i18n/index.svelte';
import { keyLabel, MOD_ORDER, shortLabel } from './keys';
import { EXTRA_KEYS, keyboardFor, type ExtraGroup, type Standard } from './layout';
import { os } from './platform';
import type { Mod } from './types';

/** Titles are the messages `picker.group.<group>`. */
export type KeyGroup = 'common' | 'navigation' | 'letters' | 'numbers' | 'symbols' | 'right' | ExtraGroup;

/** What people look for most, led by the keys that are usually held. */
const COMMON = ['lctl', 'lsft', 'lalt', 'lmet', 'esc', 'tab', 'caps', 'ret', 'spc', 'bspc', 'del'];
const NAVIGATION = ['left', 'up', 'down', 'rght', 'home', 'end', 'pgup', 'pgdn', 'ins', 'menu', 'prnt', 'slck', 'pause'];
const RIGHT = ['ralt', 'rctl', 'rsft', 'rmet'];
const extra = (group: ExtraGroup) => EXTRA_KEYS.find((g) => g.group === group)?.keys ?? [];

/** Every key kanata can send that is offered in the app, each of them once. */
export function keyGroups(standard: Standard): { group: KeyGroup; keys: string[] }[] {
  // Not the user's own keyboard, because small ones lack keys worth sending.
  const board = keyboardFor(standard, 'tkl').keys.filter((k) => !k.fixed).map((k) => k.name);
  const isLetter = (k: string) => /^[a-z]$/.test(k);
  const isDigit = (k: string) => /^\d$/.test(k);
  const known = new Set([...COMMON, ...NAVIGATION, ...RIGHT]);
  const symbols = board.filter((k) => !known.has(k) && !isLetter(k) && !isDigit(k) && !/^f\d/.test(k));
  return [
    { group: 'common', keys: COMMON },
    { group: 'navigation', keys: NAVIGATION },
    { group: 'letters', keys: board.filter(isLetter).sort() },
    { group: 'numbers', keys: board.filter(isDigit) },
    { group: 'symbols', keys: symbols },
    { group: 'media', keys: [...extra('media')] },
    { group: 'mouse', keys: [...extra('mouse')] },
    { group: 'function', keys: [...board.filter((k) => /^f\d/.test(k)), ...extra('function')] },
    { group: 'numpad', keys: [...extra('numpad')] },
    { group: 'right', keys: RIGHT },
    { group: 'international', keys: extra('international').filter((k) => !symbols.includes(k)) },
  ].filter((g): g is { group: KeyGroup; keys: string[] } => g.keys.length > 0);
}

export interface Shortcut {
  label: MessageKey;
  name: string;
  mods: Mod[];
}

const main: Mod = os === 'macos' ? 'meta' : 'ctrl';
export const SHORTCUTS: readonly Shortcut[] = [
  { label: 'shortcut.copy', name: 'c', mods: [main] },
  { label: 'shortcut.paste', name: 'v', mods: [main] },
  { label: 'shortcut.cut', name: 'x', mods: [main] },
  { label: 'shortcut.undo', name: 'z', mods: [main] },
  { label: 'shortcut.selectAll', name: 'a', mods: [main] },
  { label: 'shortcut.find', name: 'f', mods: [main] },
  { label: 'shortcut.switchWindow', name: 'tab', mods: [os === 'macos' ? 'meta' : 'alt'] },
  ...(os === 'windows' ? [{ label: 'shortcut.screenshot', name: 's', mods: ['shift', 'meta'] } satisfies Shortcut] : []),
];

const MOD_NAMES: Readonly<Record<string, Mod>> = {
  ctrl: 'ctrl', control: 'ctrl', shift: 'shift', alt: 'alt', option: 'alt', altgr: 'altgr',
  win: 'meta', windows: 'meta', super: 'meta', cmd: 'meta', command: 'meta',
};

/** A shortcut typed as text, such as "win+l". Windows keeps some to itself, so they cannot be pressed. */
export function readShortcut(keys: readonly string[], text: string): { name: string; mods: Mod[] }[] {
  const parts = text.toLowerCase().split('+').map((p) => p.trim());
  const last = parts.pop()!;
  const mods = parts.map((p) => MOD_NAMES[p]);
  if (!mods.length || mods.includes(undefined)) return [];
  const sorted = MOD_ORDER.filter((m) => mods.includes(m));
  const found = findKeys(keys, last);
  const exact = found.filter((k) => namesOf(k).includes(last));
  return (exact.length ? exact : found).map((name) => ({ name, mods: sorted }));
}

const RIGHT_SIDE = new Set(['rctl', 'rsft', 'rmet']);
/** What a key is called in the list, where both Shift keys are. */
export const keyName = (k: string) => (RIGHT_SIDE.has(k) ? t('picker.right', { key: keyLabel(k) }) : keyLabel(k));

/** The English name too, which many people know. */
const english = (id: string) => (i18n.locale === 'en' ? '' : ((MESSAGES.en as Record<string, string>)[id] ?? ''));

const namesOf = (k: string) => [k, keyLabel(k), shortLabel(k), keyName(k), english(`key.${k}`)].map((s) => s.toLowerCase());

/** Keys whose name contains the text. Those that are called exactly that come first. */
export function findKeys(keys: readonly string[], text: string): string[] {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const exact = (k: string) => (namesOf(k).includes(q) ? 0 : 1);
  return keys.filter((k) => namesOf(k).some((n) => n.includes(q))).sort((a, b) => exact(a) - exact(b));
}

export function findShortcuts(text: string): Shortcut[] {
  const q = text.trim().toLowerCase();
  return q ? SHORTCUTS.filter((s) => `${t(s.label)}\n${english(s.label)}`.toLowerCase().includes(q)) : [];
}
