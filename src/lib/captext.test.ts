import { describe, expect, it } from 'vitest';

import { fitText, textWidth } from './captext';

describe('fitText', () => {
  it('keeps short text on one line at full size', () => {
    expect(fitText('Esc', 44, 17)).toEqual({ lines: ['Esc'], size: 17 });
  });

  it('breaks long text where words or shortcuts allow it', () => {
    expect(fitText('Middle click', 44, 17).lines).toEqual(['Middle', 'click']);
    expect(fitText('Ctrl+Shift+Tab', 44, 17).lines).toEqual(['Ctrl+', 'Shift+Tab']);
    expect(fitText('播放暂停键', 40, 17).lines).toHaveLength(2);
  });

  it('never gets wider than the key', () => {
    for (const text of ['Ctrl+Shift+Tab', 'Unbreakablelongname', '音量加', 'Mouse forward']) {
      const { lines, size } = fitText(text, 44, 17);
      for (const l of lines) expect(textWidth(l) * size).toBeLessThanOrEqual(44.001);
    }
  });

  it('shortens text that would become unreadable', () => {
    const { lines, size } = fitText('“me@mail.com”', 40, 13);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^“me@.*…$/);
    expect(size).toBeGreaterThan(7);
    expect(textWidth(lines[0]!) * size).toBeLessThanOrEqual(40.01);
  });

  it('breaks into lines of about the same length', () => {
    expect(fitText('单词大写', 34, 13).lines).toEqual(['单词', '大写']);
  });
});
