import { describe, expect, it } from 'vitest';

import { fitLine, layoutCap, measureSigns, reach, textWidth, ways } from './captext';
import { i18n, LOCALES } from './i18n/index.svelte';
import { keyLabel, shortLabel } from './keys';
import { EXTRA_KEYS, KEYBOARDS } from './layout';

describe('ways to write a name', () => {
  const first = (texts: string[], room: number, max = 13.5, smallest = 9) => ways({ texts, max, wrap: 12.5 }, room, smallest)[0];

  it('keeps short text on one line at full size', () => {
    expect(first(['Esc'], 44)).toEqual({ lines: ['Esc'], size: 13.5 });
    expect(first(['Backspace', 'Bksp'], 80)?.lines).toEqual(['Backspace']);
  });

  it('uses the fixed short name before anything else', () => {
    expect(first(['Backspace', 'Bksp'], 43)).toEqual({ lines: ['Bksp'], size: 13.5 });
    expect(first(['Left click', 'L click'], 43)).toEqual({ lines: ['L click'], size: 13.5 });
  });

  it('then breaks into two lines where words or shortcuts allow it', () => {
    expect(first(['Middle click'], 43)).toEqual({ lines: ['Middle', 'click'], size: 12.5 });
    // Not even the short name fits.
    expect(first(['Middle click', 'M click'], 38)?.lines).toEqual(['M', 'click']);
    expect(first(['播放暂停键'], 40)?.lines).toHaveLength(2);
    // About the same length.
    expect(first(['单词大写'], 34, 13)?.lines).toEqual(['单词', '大写']);
  });

  it('then gets smaller, as large as possible', () => {
    const { lines, size } = first(['Ctrl+Shift+Tab'], 50)!;
    expect(lines).toEqual(['Ctrl+', 'Shift+Tab']);
    expect(size).toBeLessThan(12.5);
    expect(textWidth(lines[1]!) * size).toBeGreaterThan(44);
  });

  it('uses signs only when nothing else is left', () => {
    const words = { texts: ['Shift+A'], signs: '⇧\u200aA', max: 13.5 };
    expect(ways(words, 41, 9)[0]).toMatchObject({ lines: ['Shift+A'] });
    expect(ways(words, 28, 9)[0]).toEqual({ lines: ['⇧\u200aA'], size: 13.5 });
  });

  it('never gets wider than the key or smaller than allowed', () => {
    for (const text of ['Ctrl+Shift+Tab', 'Unbreakablelongname', '音量加', 'Mouse forward']) {
      for (const { lines, size } of ways({ texts: [text], max: 13.5, wrap: 12.5 }, 44, 9)) {
        expect(size).toBeGreaterThanOrEqual(9);
        // The tolerance is a fraction of a pixel.
        for (const l of lines) expect(textWidth(l) * size).toBeLessThanOrEqual(44 * 1.04);
      }
    }
    expect(ways({ texts: ['Unbreakablelongname'], max: 13.5, wrap: 12.5 }, 44, 9)).toEqual([]);
  });
});

describe('fixed short names', () => {
  const names = [...new Set([...KEYBOARDS.flatMap((k) => k.keys.map((key) => key.name)), ...EXTRA_KEYS.flatMap((g) => g.keys)])];

  it.each(LOCALES.map((l) => l.id))('fit on the smallest key of the smallest window, in %s', (locale) => {
    i18n.set(locale);
    // One unit wide, without a number pad, 960 pixels: 11 pixels are 12.1 units there.
    const cut = names.map(shortLabel).filter((name) => ways({ texts: [name], max: 13.5 }, 42, 12.1)[0]?.lines[0] !== name);
    const longer = names.filter((name) => textWidth(shortLabel(name)) > textWidth(keyLabel(name)));
    i18n.set('en');
    expect(cut).toEqual([]);
    expect(longer).toEqual([]);
  });
});

describe('fitLine', () => {
  it('uses a shorter form before it cuts anything off', () => {
    const forms = ['Ctrl+Shift+T', '^⇧T'];
    expect(fitLine(forms, 100, 13, 11)).toEqual({ text: 'Ctrl+Shift+T', size: 13 });
    expect(fitLine(forms, 40, 13, 11)).toEqual({ text: '^⇧T', size: 13 });
    expect(fitLine(['Backspace'], 40, 13, 11).text).toMatch(/^Back.*…$/);
    const { text, size } = fitLine(['“me@mail.com”'], 40, 13, 11);
    expect(text).toMatch(/^“me.*…$/);
    expect(size).toBe(11);
    expect(textWidth(text) * size).toBeLessThanOrEqual(40.01);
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
    for (const rest of [{ old: ['Tab'] }, { corner: ['Shift'] }, { old: ['Tab'], corner: 'dot' as const }]) {
      expect(layoutCap({ face: face(1), main, ...rest, ...roomy }).main).toEqual(alone.main);
    }
    expect(alone.main[0]).toMatchObject({ text: 'Esc', x: 27 });
  });

  it('shortens the text for holding first', () => {
    const wanted = { main: { texts: ['Backspace'], max: 14.9 }, old: ['Shift'], corner: ['Shift', '⇧', '…'] };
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
      const { main, old, sign } = layoutCap({ face: face(1, height), main: { texts: ['PgDn'], max: 14.9 }, old: ['F12'], sign: true, ...tight });
      expect([main[0]?.text, old?.text]).toEqual(['PgDn', 'F12']);
      expect((sign!.r * 2) / tight.pixel).toBeGreaterThan(10);
    }
  });

  it('shows only the name and the sign if the text of a problem does not fit', () => {
    const wanted = { name: { texts: ['Caps Lock', 'Caps'], max: 14.9, wrap: 14.9 }, old: ['Caps Lock', 'Caps'], sign: true, ...tight };
    const code = { texts: ['(cmd somethin…'], max: 14.9 };
    const small = layoutCap({ face: face(1.25), main: code, ...wanted });
    expect(small.main.map((m) => m.text)).toEqual(['Caps']);
    expect(small.old).toBeUndefined();
    expect(small.sign).toBeDefined();
    // The same if it is what holding does.
    const held = layoutCap({ face: face(1.25), main: { texts: ['Esc'], max: 14.9 }, ...wanted, corner: ['(cmd somethin…', '…'] });
    expect([held.main[0]?.text, held.corner]).toEqual(['Caps', undefined]);
    // With enough room it is there.
    expect(layoutCap({ face: face(2.75, 60), main: code, ...wanted })).toMatchObject({ main: [{ text: '(cmd somethin…' }], old: { text: 'Caps Lock' } });
    // Without a problem it is cut.
    expect(layoutCap({ face: face(1.25), main: code, ...wanted, sign: false }).main[0]?.text).toMatch(/^\(cm.*…$/);
  });

  it('makes an icon smaller, too', () => {
    expect(layoutCap({ face: face(1), main: { icon: 20 }, ...tight }).icon?.size).toBe(20);
    expect(layoutCap({ face: face(1), main: { icon: 20 }, old: ['F7'], ...tight }).icon?.size).toBeLessThan(20);
  });
});

describe('signs from a font of the system', () => {
  const pen = (width: number, up: number, down: number) => ({ font: '', measureText: () => ({ width: width * 200, actualBoundingBoxAscent: up * 200, actualBoundingBoxDescent: down * 200 }) as TextMetrics });

  it('keep the size in the tables if theirs is smaller or nearly the same', () => {
    const before = [textWidth('⇧'), reach('⇧')];
    for (const like of [pen(0.5, 0.6, 0), pen(0.613, 0.715, 0.045)]) measureSigns('sans-serif', like);
    expect([textWidth('⇧'), reach('⇧')]).toEqual(before);
  });

  it('take the space they need if they are larger', () => {
    measureSigns('sans-serif', pen(1.1, 0.95, 0.2));
    for (const sign of '⇧↑⟳') {
      expect(textWidth(sign)).toBeCloseTo(1.1);
      expect(reach(sign)).toEqual({ up: 0.95, down: 0.2 });
    }
    // The app's own font is the same everywhere.
    expect(textWidth('A')).toBe(0.65);
  });
});
