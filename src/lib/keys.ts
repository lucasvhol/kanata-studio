/**
 * Key naming helpers. Canonical names are kanata's (`caps`, `bspc`, `mbck`).
 * Rust tests check every layout legend against kanata's parser.
 */
import { hasMessage, t, type MessageKey, type Params } from './i18n/index.svelte';
import { legends } from './legends.svelte';
import type { KeyboardLayout } from './layout';
import type { Mod } from './types';

/** As printed on the keys. Keys named with words are translated (`key.*`). */
const LABELS: Record<string, string> = {
  esc: 'Esc', grv: '`', min: '-', eql: '=', bspc: 'Backspace', tab: 'Tab', lbrc: '[', rbrc: ']',
  bksl: '\\', caps: 'Caps Lock', scln: ';', apos: "'", ret: 'Enter', lsft: 'Shift', rsft: 'Shift',
  comm: ',', '.': '.', '/': '/', lctl: 'Ctrl', rctl: 'Ctrl', lmet: 'Win', rmet: 'Win',
  lalt: 'Alt', ralt: 'AltGr', menu: 'Menu', prnt: 'PrtSc', slck: 'ScrLk', fn: 'Fn',
  pause: 'Pause', ins: 'Ins', home: 'Home', pgup: 'PgUp', del: 'Del', end: 'End',
  pgdn: 'PgDn', up: '↑', down: '↓', left: '←', rght: '→', right: '→',
  nlck: 'Num Lock', 'kp/': 'Num /', 'kp*': 'Num *', 'kp-': 'Num −', 'kp+': 'Num +',
  kprt: 'Num Enter', 'kp.': 'Num .',
};

/** Human label for a kanata key name, in the user's language and keyboard. */
export function keyLabel(name: string): string {
  const printed = legends.printed[name];
  if (printed) return printed;
  const message = `key.${name}`;
  if (hasMessage(message)) return t(message);
  const known = LABELS[name];
  if (known) return known;
  if (/^f\d{1,2}$/.test(name)) return name.toUpperCase();
  if (/^kp\d$/.test(name)) return `Num ${name.slice(2)}`;
  if (name.length === 1) return name.toUpperCase();
  return name;
}

/** The same in every language, like the names they stand for. The others are `short.*`. */
const SHORT: Record<string, string> = { bspc: 'Bksp', caps: 'Caps', nlck: 'Num', kprt: 'Enter' };

/** The fixed short name of a key, for places too small for the whole one. */
export function shortLabel(name: string): string {
  const message = `short.${name}`;
  if (legends.printed[name]) return keyLabel(name);
  return hasMessage(message) ? t(message) : (SHORT[name] ?? keyLabel(name));
}

/** Buttons and wheel of a mouse. */
export const isMouseKey = (name: string): boolean => /^m(lft|rgt|mid|bck|fwd|w[udlr])$/.test(name);
export const isWheel = (name: string): boolean => /^mw[udlr]$/.test(name);

/**
 * Keys are tapped, mouse buttons clicked and the wheel scrolled. A text that is
 * different for them has a version that ends in `.mouse` or `.wheel`.
 */
export function messageFor(key: string, message: MessageKey): MessageKey {
  const versions = isWheel(key) ? ['.wheel', '.mouse'] : isMouseKey(key) ? ['.mouse'] : [];
  return versions.map((v) => message + v).find(hasMessage) ?? message;
}
export const tFor = (key: string, message: MessageKey, params?: Params): string => t(messageFor(key, message), params);

export const MOD_LABEL: Record<Mod, string> = {
  ctrl: 'Ctrl',
  shift: 'Shift',
  alt: 'Alt',
  altgr: 'AltGr',
  meta: 'Win',
};

export const MOD_ORDER: readonly Mod[] = ['ctrl', 'shift', 'alt', 'altgr', 'meta'];

/** `KeyboardEvent.code` → kanata name, for in-window capture. */
const CODE_TO_NAME: Record<string, string> = {
  Escape: 'esc', Backquote: 'grv', Minus: 'min', Equal: 'eql', Backspace: 'bspc', Tab: 'tab',
  BracketLeft: 'lbrc', BracketRight: 'rbrc', Backslash: 'bksl', CapsLock: 'caps',
  Semicolon: 'scln', Quote: 'apos', Enter: 'ret', ShiftLeft: 'lsft', ShiftRight: 'rsft',
  Comma: 'comm', Period: '.', Slash: '/', ControlLeft: 'lctl', ControlRight: 'rctl',
  MetaLeft: 'lmet', MetaRight: 'rmet', OSLeft: 'lmet', OSRight: 'rmet', AltLeft: 'lalt',
  AltRight: 'ralt', ContextMenu: 'menu', Space: 'spc', PrintScreen: 'prnt',
  ScrollLock: 'slck', Pause: 'pause', Insert: 'ins', Home: 'home', PageUp: 'pgup',
  Delete: 'del', End: 'end', PageDown: 'pgdn', ArrowUp: 'up', ArrowDown: 'down',
  ArrowLeft: 'left', ArrowRight: 'rght', IntlBackslash: '102d', IntlRo: 'ro', NumLock: 'nlck',
  NumpadDivide: 'kp/', NumpadMultiply: 'kp*', NumpadSubtract: 'kp-', NumpadAdd: 'kp+',
  NumpadEnter: 'kprt', NumpadDecimal: 'kp.', AudioVolumeMute: 'mute', AudioVolumeDown: 'vold',
  AudioVolumeUp: 'volu', MediaPlayPause: 'pp', MediaTrackPrevious: 'prev', MediaTrackNext: 'next',
};

export function codeToName(code: string): string | undefined {
  const direct = CODE_TO_NAME[code];
  if (direct) return direct;
  let m = /^Key([A-Z])$/.exec(code);
  if (m?.[1]) return m[1].toLowerCase();
  m = /^Digit(\d)$/.exec(code);
  if (m?.[1]) return m[1];
  m = /^Numpad(\d)$/.exec(code);
  if (m?.[1]) return `kp${m[1]}`;
  m = /^F(\d{1,2})$/.exec(code);
  if (m?.[1]) return `f${m[1]}`;
  return undefined;
}

/** `MouseEvent.button` → kanata name. */
export function mouseButtonToName(button: number): string | undefined {
  return ['mlft', 'mmid', 'mrgt', 'mbck', 'mfwd'][button];
}

export function wheelToName(e: { deltaX: number; deltaY: number }): string | undefined {
  if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
    if (e.deltaY < 0) return 'mwu';
    if (e.deltaY > 0) return 'mwd';
    return undefined;
  }
  return e.deltaX < 0 ? 'mwl' : 'mwr';
}

/** For example "No number pad (TKL), American (ANSI)". */
export const keyboardName = (k: KeyboardLayout): string =>
  t('keyboard.name', { size: t(`size.${k.size}`), standard: t(`standard.${k.standard}`) });
