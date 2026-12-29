/**
 * Kanata's syntax for a single action. Mirrors `render_action` in
 * `crates/core/src/render.rs`, and reads the same syntax back, so an action
 * typed as code can still be edited with the buttons.
 */
import { EXTRA_KEYS, KEYBOARDS } from './layout';
import type { Action, Mod } from './types';

/** An atom, or a list in parentheses. */
export type Expr = string | Expr[];

const PREFIX: Record<Mod, string> = { ctrl: 'C-', shift: 'S-', alt: 'A-', altgr: 'AG-', meta: 'M-' };
const PREFIX_ORDER = Object.keys(PREFIX) as Mod[];

export function renderAction(a: Action): string {
  switch (a.kind) {
    case 'key':
      return PREFIX_ORDER.filter((m) => a.mods.includes(m)).map((m) => PREFIX[m]).join('') + a.name;
    case 'tap-hold':
      return `(tap-hold ${a.tapMs} ${a.holdMs} ${renderAction(a.tap)} ${renderAction(a.hold)})`;
    case 'layer-while-held':
    case 'layer-switch':
      return `(${a.kind} ${a.layer})`;
    case 'one-shot':
      return `(one-shot ${a.timeoutMs} ${renderAction(a.action)})`;
    case 'macro':
      return `(macro ${a.steps.map(renderAction).join(' ')})`;
    case 'alias':
      return `@${a.name}`;
    case 'transparent':
      return '_';
    case 'no-op':
      return 'XX';
    case 'raw':
      return a.text;
  }
}

/** `r#"…"#`, `"…"`, parentheses, or anything up to the next space. */
const TOKEN = /\s*(r#"[\s\S]*?"#|"[^"]*"|[()]|[^\s()"]+)/y;

/** Reads one expression. Undefined for anything else, comments included. */
export function parseExpr(text: string): Expr | undefined {
  if (/;;|#\|/.test(text)) return undefined;
  const tokens: string[] = [];
  const end = text.trimEnd().length;
  for (TOKEN.lastIndex = 0; TOKEN.lastIndex < end; ) {
    const m = TOKEN.exec(text);
    if (!m) return undefined;
    tokens.push(m[1]!);
  }
  let i = 0;
  const read = (): Expr | undefined => {
    const token = tokens[i++];
    if (token !== '(') return token === ')' ? undefined : token;
    const list: Expr[] = [];
    while (tokens[i] !== ')') {
      const item = i < tokens.length ? read() : undefined;
      if (item === undefined) return undefined;
      list.push(item);
    }
    i++;
    return list;
  };
  const expr = read();
  return i === tokens.length ? expr : undefined;
}

export const printExpr = (x: Expr): string => (typeof x === 'string' ? x : `(${x.map(printExpr).join(' ')})`);

/** Every key that can be chosen in the app. */
export const KEY_NAMES: ReadonlySet<string> = new Set([
  ...KEYBOARDS.flatMap((k) => k.keys.filter((x) => !x.fixed).map((x) => x.name)),
  ...EXTRA_KEYS.flatMap((g) => g.keys),
]);

/** A whole number, as kanata writes times. */
export function readNumber(x: Expr | undefined): number | undefined {
  return typeof x === 'string' && /^\d{1,5}$/.test(x) ? Number(x) : undefined;
}

function readKey(atom: string): Action | undefined {
  const mods: Mod[] = [];
  let name = atom;
  for (;;) {
    const m = PREFIX_ORDER.find((x) => name.startsWith(PREFIX[x]));
    if (!m || name.length === PREFIX[m].length) break;
    mods.push(m);
    name = name.slice(PREFIX[m].length);
  }
  return KEY_NAMES.has(name) ? { kind: 'key', name, mods } : undefined;
}

export function toAction(x: Expr): Action {
  const raw: Action = { kind: 'raw', text: printExpr(x) };
  if (typeof x === 'string') {
    if (x === 'XX') return { kind: 'no-op' };
    if (x === '_') return { kind: 'transparent' };
    if (/^@./.test(x)) return { kind: 'alias', name: x.slice(1) };
    return readKey(x) ?? raw;
  }
  const [name, a, b, c, d] = x;
  if ((name === 'layer-while-held' || name === 'layer-switch') && x.length === 2 && typeof a === 'string') {
    return { kind: name, layer: a };
  }
  const first = readNumber(a);
  if (first === undefined || b === undefined) return raw;
  if (name === 'one-shot' && x.length === 3) return { kind: 'one-shot', timeoutMs: first, action: toAction(b) };
  const second = readNumber(b);
  if (name === 'tap-hold' && x.length === 5 && second !== undefined && c !== undefined && d !== undefined) {
    return { kind: 'tap-hold', tapMs: first, holdMs: second, tap: toAction(c), hold: toAction(d) };
  }
  return raw;
}

/** What the user typed, as an action the app knows if possible. */
export function parseAction(text: string): Action {
  const x = parseExpr(text);
  return x === undefined ? { kind: 'raw', text: text.trim() } : toAction(x);
}
