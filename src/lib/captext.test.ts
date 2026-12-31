import { describe, expect, it } from 'vitest';

import { fitLine, fitText, layoutCap, textWidth } from './captext';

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

describe('layoutCap', () => {
  const face = (units: number, height = 54) => ({ left: 6.5, right: units * 54 - 6.5, top: 4.5, bottom: height - 8 });
  /** A key on the widest keyboard in the smallest window, where text is largest compared with the keys. */
  const tight = { small: 14.9, smallest: 14.9, pixel: 1.356 };
  const roomy = { small: 11.5, smallest: 9, pixel: 0.8 };

  it('keeps the main label in the middle, whatever is in the corners', () => {
    const main = { texts: ['Esc'], max: 13.5 };
    const alone = layoutCap({ face: face(1), main, ...roomy });
    for (const rest of [{ old: 'Tab' }, { corner: ['Shift'] }, { old: 'Tab', corner: 'dot' as const }]) {
      expect(layoutCap({ face: face(1), main, ...rest, ...roomy }).main).toEqual(alone.main);
    }
    expect(alone.main[0]).toMatchObject({ text: 'Esc', x: 27 });
  });

  it('shortens the text for holding first', () => {
    const wanted = { main: { texts: ['Backspace'], max: 14.9 }, old: 'Shift', corner: ['Shift', '⇧', '…'] };
    expect(layoutCap({ face: face(2.25), ...wanted, ...tight })).toMatchObject({ main: [{ text: 'Backspace', size: 14.9 }], corner: { text: 'Shift' } });
    // Lower keys: no room for it below the "p".
    expect(layoutCap({ face: face(2.25, 50), ...wanted, ...tight })).toMatchObject({ main: [{ text: 'Backspace', size: 14.9 }], corner: { text: '⇧' } });
  });

  it('then makes the main label smaller', () => {
    const two = { main: { texts: ['Num Lock'], max: 14.9, wrap: 14.9 }, ...tight };
    expect(layoutCap({ face: face(1), ...two, corner: ['Ctrl', '^', '…'] })).toMatchObject({ main: [{ text: 'Num' }, { text: 'Lock' }], corner: { text: '…' } });
    expect(layoutCap({ face: face(1, 50), ...two, corner: 'dot' })).toMatchObject({ main: [{ text: 'Num…' }], dot: {} });
  });

  it('has room for the sign of a problem on every key', () => {
    for (const height of [54, 57]) {
      const { main, old, sign } = layoutCap({ face: face(1, height), main: { texts: ['PgDn'], max: 14.9 }, old: 'F12', sign: true, ...tight });
      expect([main[0]?.text, old?.text]).toEqual(['PgDn', 'F12']);
      expect((sign!.r * 2) / tight.pixel).toBeGreaterThan(10);
    }
  });

  it('makes an icon smaller, too', () => {
    expect(layoutCap({ face: face(1), main: { icon: 20 }, ...tight }).icon?.size).toBe(20);
    expect(layoutCap({ face: face(1), main: { icon: 20 }, old: 'F7', ...tight }).icon?.size).toBeLessThan(20);
  });
});
