import { describe, expect, it } from 'vitest';

import { fitLine, fitText, textWidth } from './captext';

describe('fitText', () => {
  it('keeps short text on one line at full size', () => {
    expect(fitText('Esc', 44, 17, 8)).toEqual({ lines: ['Esc'], size: 17 });
  });

  it('breaks long text where words or shortcuts allow it', () => {
    expect(fitText('Middle click', 44, 17, 8).lines).toEqual(['Middle', 'click']);
    expect(fitText('Ctrl+Shift+Tab', 44, 17, 8).lines).toEqual(['Ctrl+', 'Shift+Tab']);
    expect(fitText('播放暂停键', 40, 17, 8).lines).toHaveLength(2);
  });

  it('never gets wider than the key', () => {
    for (const text of ['Ctrl+Shift+Tab', 'Unbreakablelongname', '音量加', 'Mouse forward']) {
      const { lines, size } = fitText(text, 44, 17, 8);
      for (const l of lines) expect(textWidth(l) * size).toBeLessThanOrEqual(44.001);
    }
  });

  it('never gets smaller than allowed, and cuts text off instead', () => {
    const { lines, size } = fitText('“me@mail.com”', 40, 13, 11);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^“me.*…$/);
    expect(size).toBe(11);
    expect(textWidth(lines[0]!) * size).toBeLessThanOrEqual(40.01);
  });

  it('breaks into lines of about the same length', () => {
    expect(fitText('单词大写', 34, 13, 8).lines).toEqual(['单词', '大写']);
  });
});

describe('fitLine', () => {
  it('uses a shorter form before it cuts anything off', () => {
    const forms = ['Ctrl+Shift+T', '^⇧T'];
    expect(fitLine(forms, 100, 13, 11)).toEqual({ text: 'Ctrl+Shift+T', size: 13 });
    expect(fitLine(forms, 40, 13, 11)).toEqual({ text: '^⇧T', size: 13 });
    expect(fitLine(['Backspace'], 40, 13, 11).text).toMatch(/^Back.*…$/);
  });
});
