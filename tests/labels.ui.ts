import { expect, test, type Page } from '@playwright/test';

import type { Locale } from '../src/lib/i18n/index.svelte';
import { open, setKeys, WINDOWS } from './app';

/** What every key is set to in turn: short, long, with and without something for holding. */
const ACTIONS = {
  'nothing': null,
  'Backspace, held Shift': '(tap-hold 200 200 bspc lsft)',
  'itself, held Ctrl': '(tap-hold 200 200 _ lctl)',
  'itself, held for a layer': '(tap-hold 200 200 _ (layer-while-held arrows))',
  'itself, held Page Down': '(tap-hold 200 200 _ pgdn)',
  'Caps Lock, held for a layer': '(tap-hold 200 200 caps (layer-while-held arrows))',
  'a letter, held Caps Lock': '(tap-hold 200 200 g caps)',
  'a mouse button, held Space': '(tap-hold 200 200 mmid spc)',
  'a shortcut with a long name': 'C-bspc',
  'a shortcut, held a shortcut': '(tap-hold 200 200 C-S-g C-A-pgup)',
  'a layer': '(layer-while-held arrows)',
  'an icon': 'mute',
  'an icon, held AltGr': '(tap-hold 200 200 volu ralt)',
  'an arrow, held Win': '(tap-hold 200 200 up lmet)',
  'three taps': '(tap-dance 250 (pgup b c))',
  'caps word': '(caps-word 2000)',
  'the mouse pointer': '(movemouse-accel-up 10 700 1 14)',
  'text': '(macro (unicode "g") j (unicode "Á") p q)',
  'code': '(cmd something)',
  'a problem': '(tap-hold 200 200 (cmd something) lctl)',
  'a problem, tapped it is itself': '(tap-hold 200 200 _ (cmd something))',
};

/** The texts, icons and dots that touch another one, or stick out of their key. */
const wrong = (page: Page) =>
  page.evaluate(async () => {
    const pen = document.createElement('canvas').getContext('2d')!;
    const texts = [...document.querySelectorAll<SVGTextElement>('#keyboard .keycap text')];
    const fontOf = (e: SVGTextElement) => `${getComputedStyle(e).fontWeight} 200px ${getComputedStyle(e).fontFamily}`;
    // A canvas measures with another font until this one is there for it.
    await Promise.all([...new Set(texts.map(fontOf))].map((font) => document.fonts.load(font)));
    /** Exactly what is drawn, without the empty space of the line. */
    const ink = (e: SVGGraphicsElement) => {
      if (!(e instanceof SVGTextElement)) return e.getBoundingClientRect();
      const { textAnchor } = getComputedStyle(e);
      const text = e.textContent.trim();
      // Large, because small text is measured in whole pixels.
      pen.font = fontOf(e);
      const m = pen.measureText(text);
      // Not the computed size, which is still the old one for a moment after a change.
      const k = (Number(e.getAttribute('font-size')) / 200) * e.getScreenCTM()!.a;
      const at = new DOMPoint(Number(e.getAttribute('x')), Number(e.getAttribute('y'))).matrixTransform(e.getScreenCTM()!);
      const start = at.x - m.width * k * { start: 0, middle: 0.5, end: 1 }[textAnchor as 'start' | 'middle' | 'end'];
      const [left, right] = [start - m.actualBoundingBoxLeft * k, start + m.actualBoundingBoxRight * k];
      const [top, bottom] = [at.y - m.actualBoundingBoxAscent * k, at.y + m.actualBoundingBoxDescent * k];
      return { left, right, top, bottom };
    };
    const lShaped = window.app.studio.keyboard.keys.filter((k) => k.extra).map((k) => k.name);
    const out: string[] = [];
    for (const key of document.querySelectorAll<SVGGElement>('#keyboard .keycap')) {
      const face = key.querySelector('.top')!.getBoundingClientRect();
      const parts = [...key.querySelectorAll<SVGGraphicsElement>('text, .icon, .dot, .sign')].map((e) => ({ name: e.textContent.trim() || e.classList[0], main: e.matches('.main, .icon'), ...ink(e) }));
      const where = key.dataset.key ?? 'fn';
      for (const [i, a] of parts.entries()) {
        if (a.left < face.left || a.right > face.right || a.top < face.top - 0.1 || a.bottom > face.bottom + 0.1) out.push(`${where}: ${a.name} sticks out`);
        for (const b of parts.slice(i + 1)) {
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(`${where}: ${a.name} touches ${b.name}`);
        }
      }
      // Two lines have their middle in the middle of the key as well.
      const main = parts.filter((p) => p.main);
      // The code is cut to 14 characters before it gets here. What is shorter had no room.
      const cut = parts.filter((p) => p.name?.endsWith('…') && [...p.name].length < 14).map((p) => p.name);
      if (cut.length && (key.querySelector('.sign') || !key.matches('.changed'))) out.push(`${where}: ${cut.join()} is cut off`);
      const middle = (Math.min(...main.map((p) => p.left)) + Math.max(...main.map((p) => p.right))) / 2;
      // An Enter key with two parts has it in the middle of the tall one.
      if (!lShaped.includes(where) && Math.abs(middle - (face.left + face.right) / 2) > 2) out.push(`${where}: ${main[0]?.name} is not in the middle`);
    }
    return out;
  });

for (const lang of ['en', 'es', 'pt-BR', 'zh-CN'] satisfies Locale[]) {
  for (const size of WINDOWS) {
    test(`texts on a key never touch, in ${lang} at ${size.width}x${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      await open(page, lang);
      const ids = await page.evaluate(async () => {
        await window.app.studio.apply({ kind: 'add-layer', name: 'arrows', color: '#0072B2' });
        return window.app.KEYBOARDS.map((k) => k.id);
      });
      expect(ids).toHaveLength(18);
      const found: string[] = [];
      for (const id of ids) {
        for (const [name, code] of Object.entries(ACTIONS)) {
          await page.evaluate(
            async ([id, code]) => {
              const { studio, parseAction, LAYOUTS } = window.app;
              const keyboard = LAYOUTS.get(id);
              if (keyboard?.kind !== 'keyboard' || !studio.project) throw new Error(id);
              const keys = keyboard.keys.filter((k) => !k.fixed).map((k) => k.name);
              // All keys at once, which no single edit does.
              const map = code ? Object.fromEntries(keys.map((k) => [k, parseAction(code.replace(' _ ', ` ${k} `))])) : {};
              studio.hasProblem = () => !!code?.includes('(cmd');
              const [base, ...rest] = studio.project.layers;
              studio.project = { ...studio.project, layouts: [id], layers: [{ ...base!, map }, ...rest] };
              await new Promise(requestAnimationFrame);
              await new Promise(requestAnimationFrame);
            },
            [id, code] as const,
          );
          found.push(...(await wrong(page)).map((w) => `${id}, ${name}: ${w}`));
        }
      }
      expect(found).toEqual([]);
    });
  }
}

test('texts on a mouse button never touch, and all buttons are equally high', async ({ page }) => {
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    await open(page, 'pt-BR');
    await page.evaluate(() => {
      window.app.ui.view = 'mouse';
      return window.app.studio.apply({ kind: 'add-layer', name: 'arrows', color: '#0072B2' });
    });
    await setKeys(page, { mfwd: '(tap-hold 200 200 bspc lsft)', mbck: '(tap-hold 200 200 C-c caps)', mrgt: '(tap-hold 200 200 volu (layer-while-held arrows))', mmid: 'mute' });
    const { touching, heights } = await page.evaluate(() => {
      const keys = [...document.querySelectorAll('#mouse button[data-key]')];
      const touching = keys.flatMap((key) => {
        const parts = [...key.querySelectorAll('.old, .new, .corner, .dot, .sign')].map((e) => ({ name: e.textContent.trim(), ...e.getBoundingClientRect().toJSON() }));
        return parts.flatMap((a, i) => parts.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5).map((b) => `${a.name} touches ${b.name}`));
      });
      return { touching, heights: [...new Set(keys.map((k) => Math.round(k.getBoundingClientRect().height)))] };
    });
    expect(touching).toEqual([]);
    expect(heights).toHaveLength(1);
  }
});

for (const [lang, short, whole] of [
  ['en', 'L click', 'Left click'],
  ['es', 'Clic I', 'Clic izquierdo'],
  ['pt-BR', 'Clq E', 'Clique esquerdo'],
  ['zh-CN', '上滚', '滚轮向上'],
] as const) {
  test(`a small key has the short name, and the whole one in its tooltip, in ${lang}`, async ({ page }) => {
    await page.setViewportSize(WINDOWS[0]);
    await open(page, lang);
    await setKeys(page, { a: lang === 'zh-CN' ? 'mwu' : 'mlft', b: 'bspc', tab: 'bspc' });
    const key = (name: string) => page.locator(`#keyboard [data-key="${name}"]`);
    await expect(key('a').locator('.main')).toHaveText(short);
    await expect(key('a').locator('title')).toContainText(whole);
    await expect(key('a')).toHaveAttribute('aria-label', new RegExp(whole));
    await expect(key('b').locator('.main')).toHaveText('Bksp');
    // There is room for all of it.
    await expect(key('tab').locator('.main')).toHaveText('Backspace');
  });
}

test('a key with a problem shows only its name if the rest does not fit', async ({ page }) => {
  await page.setViewportSize(WINDOWS[0]);
  await open(page);
  await page.evaluate(() => (window.app.studio.hasProblem = () => true));
  await setKeys(page, { a: '(cmd something)', s: '(tap-hold 200 200 esc (cmd something))', d: 'esc', spc: '(cmd something)' });
  const texts = (name: string) => page.locator(`#keyboard [data-key="${name}"] text`).allTextContents().then((all) => all.map((text) => text.trim()));
  expect(await texts('a')).toEqual(['A']);
  expect(await texts('s')).toEqual(['S']);
  expect(await texts('d')).toEqual(['D', 'Esc']);
  expect(await texts('spc')).toEqual(['Space', '(cmd somethin…']);
  await expect(page.locator('#keyboard [data-key="a"] .sign')).toBeVisible();
  await expect(page.locator('#keyboard [data-key="a"] title')).toContainText('(cmd something)');
});
