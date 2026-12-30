import { describe, expect, it } from 'vitest';

import { parseNotes } from './notes';

describe('parseNotes', () => {
  it('reads the forms used in the changelog', () => {
    expect(parseNotes('Intro with a [link](https://example.com).\n\n### New\r\n\n- **Bold.** Uses `code`.\n* Other')).toEqual([
      { kind: 'text', text: 'Intro with a link.' },
      { kind: 'heading', text: 'New' },
      { kind: 'item', text: '**Bold.** Uses code.' },
      { kind: 'item', text: 'Other' },
    ]);
    expect(parseNotes('')).toEqual([]);
  });
});
