/**
 * Where a problem that kanata found belongs in the app. Kanata only knows the
 * line and column in the generated file, which `crates/core/src/render.rs`
 * writes in a fixed order.
 */
import type { Problem, Project } from './types';

export type Place =
  | { kind: 'key'; layer: string; key: string }
  | { kind: 'layer'; layer: string }
  | { kind: 'combo'; index: number }
  /** The user's own code or options. */
  | { kind: 'code' };

/** Comments, texts, parentheses, and anything up to the next space. */
const TOKEN = /;;[^\n]*|#\|[\s\S]*?\|#|r#"[\s\S]*?"#|"[^"]*"|[()]|[^\s()"]+/g;

/** Keys, action, time, `first-release` and the layers without the combo. */
const COMBO_PARTS = 5;
/** Comment above the user's own code. */
const OWN_CODE = '\n;; ---- your own code ----\n';

/** Position in the text. Columns count characters, not UTF-16 units. */
function offsetOf(text: string, line: number, column: number): number {
  const lines = text.split('\n');
  const before = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0);
  return before + [...(lines[line - 1] ?? '')].slice(0, column - 1).join('').length;
}

export function locate(project: Project, kbd: string, problem: Problem): Place | null {
  if (!problem.line) return null;
  const at = offsetOf(kbd, problem.line, problem.column ?? 1);
  const own = kbd.indexOf(OWN_CODE);
  if (own >= 0 && at > own) return { kind: 'code' };

  // The list at the top level that contains the place, and the part of it.
  let depth = 0;
  let parts: string[] = [];
  let part = -1;
  for (const m of kbd.matchAll(TOKEN)) {
    const token = m[0];
    if (token.startsWith(';;') || token.startsWith('#|')) continue;
    if (token === ')') {
      depth--;
      if (depth === 0) {
        if (at < m.index + 1 && parts.length) return placeOf(project, parts, part);
        parts = [];
        part = -1;
      }
      continue;
    }
    if (depth === 1) {
      parts.push(token);
      if (m.index <= at) part = parts.length - 1;
    }
    if (token === '(') depth++;
  }
  return null;
}

function placeOf(project: Project, parts: readonly string[], part: number): Place | null {
  const [head, name] = parts;
  if (head === 'defcfg') return { kind: 'code' };
  if (head === 'defchordsv2') {
    const index = Math.floor((part - 1) / COMBO_PARTS);
    return project.combos[index] ? { kind: 'combo', index } : null;
  }
  if (head === 'deflayer') {
    const layer = project.layers.find((l) => l.name === name);
    if (!layer) return null;
    const key = project.src[part - 2];
    if (!key) return { kind: 'layer', layer: layer.name };
    // A layer of a program also contains what the first layer does.
    const from = layer.map[key] ? layer : (project.layers[0] ?? layer);
    return { kind: 'key', layer: from.name, key };
  }
  if (head === 'defalias') {
    const alias = parts[part % 2 === 1 ? part : part - 1];
    for (const l of project.layers)
      for (const [key, a] of Object.entries(l.map)) if (a.kind === 'alias' && a.name === alias) return { kind: 'key', layer: l.name, key };
  }
  return null;
}
