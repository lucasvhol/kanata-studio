import { describe, expect, it } from 'vitest';

import { toError } from './errors';

describe('toError', () => {
  it('explains nested backend errors instead of showing only their detail', () => {
    expect(toError({ kind: 'edit', detail: { kind: 'duplicate-layer', detail: 'nav' } }).message).toBe(
      'There is already a layer called “nav”. Choose another name.',
    );
    expect(toError({ kind: 'runner', detail: { kind: 'reload-failed', detail: 'bad layer' } }).message).toBe(
      'Kanata did not accept the setup: bad layer',
    );
  });

  it('explains errors without details', () => {
    expect(toError({ kind: 'kanata-not-found' }).message).toBe('Kanata was not found. Set it up first.');
    expect(toError({ kind: 'runner', detail: { kind: 'not-running' } }).message).toBe('Kanata is not running.');
  });

  it('falls back to the technical text for unknown kinds', () => {
    expect(toError({ kind: 'brand-new', detail: 'why' }).message).toBe('why');
    expect(toError({ kind: 'brand-new' }).message).toBe('brand new');
  });

  it('passes through strings and errors', () => {
    expect(toError('x').message).toBe('x');
    const e = new Error('y');
    expect(toError(e)).toBe(e);
  });
});
