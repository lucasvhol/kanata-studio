/** Backend errors arrive as nested `{kind, detail}`. This explains them. */
import { hasMessage, t } from './i18n/index.svelte';

interface Tagged {
  kind?: unknown;
  detail?: unknown;
}

const isObject = (v: unknown): v is Tagged => typeof v === 'object' && v !== null;

/** An `Error` whose message can be shown to the user as is. */
export function toError(e: unknown): Error {
  if (e instanceof Error) return e;
  if (!isObject(e)) return new Error(String(e));
  // `{kind: 'edit', detail: {kind: 'duplicate-layer', …}}`: the inner one says more.
  if (isObject(e.detail)) return toError(e.detail);
  const detail = e.detail === undefined ? '' : String(e.detail);
  const message = `error.${String(e.kind)}`;
  if (hasMessage(message)) return new Error(t(message, { detail }));
  return new Error(detail || String(e.kind).replaceAll('-', ' '));
}
