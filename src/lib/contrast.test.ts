/**
 * WCAG contrast of the theme tokens in app.css, in both themes.
 * Text pairs need 4.5:1 (AA); large text and UI indicators need 3:1.
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

type Rgb = [number, number, number];

/** OKLCH (CSS) to linear-light sRGB, clamped to gamut. */
function oklchToLinearSrgb(l: number, c: number, hDeg: number): Rgb {
  const h = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb: Rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return rgb.map((v) => Math.min(1, Math.max(0, v))) as Rgb;
}

const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function tokens(block: string): Map<string, Rgb> {
  const out = new Map<string, Rgb>();
  for (const m of block.matchAll(/--([\w-]+):\s*oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/g)) {
    out.set(m[1]!, oklchToLinearSrgb(Number(m[2]) / 100, Number(m[3]), Number(m[4])));
  }
  return out;
}

const css = readFileSync(new URL('../app.css', import.meta.url), 'utf8');
const light = tokens(css.slice(css.indexOf(':root {'), css.indexOf(":root[data-theme='dark']")));
const dark = new Map([...light, ...tokens(css.slice(css.indexOf(":root[data-theme='dark']"), css.indexOf('@theme')))]);

const encode = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** `--fill` and `--fill-hover` are see-through, so they look different on every ground. */
const FILLS = [...css.matchAll(/--(fill[\w-]*): color-mix\(in srgb, var\(--tint\) (\d+)%, transparent\)/g)].map(
  (m) => [m[1]!, Number(m[2]) / 100] as const,
);

function withFills(t: Map<string, Rgb>): Map<string, Rgb> {
  const out = new Map(t);
  const tint = t.get('tint')!;
  for (const ground of ['bg', 'panel', 'panel-2']) {
    for (const [fill, share] of FILLS) {
      const mixed = t.get(ground)!.map((v, i) => decode(encode(tint[i]!) * share + encode(v) * (1 - share)));
      out.set(`${fill} over ${ground}`, mixed as Rgb);
    }
  }
  return out;
}

const GROUNDS = ['bg', 'panel', 'panel-2'];
const ON_FILLS = ['fill over bg', 'fill over panel', 'fill over panel-2', 'fill-hover over bg', 'fill-hover over panel', 'fill-hover over panel-2'];

/** [foreground, background, minimum ratio] */
const PAIRS: [string, string, number][] = [
  ...[...GROUNDS, ...ON_FILLS].map((g): [string, string, number] => ['fg', g, 4.5]),
  ...[...GROUNDS, 'fill over bg', 'fill over panel'].map((g): [string, string, number] => ['muted', g, 4.5]),
  ...GROUNDS.map((g): [string, string, number] => ['link', g, 4.5]),
  ...GROUNDS.map((g): [string, string, number] => ['ok', g, 4.5]),
  ...GROUNDS.map((g): [string, string, number] => ['err', g, 4.5]),
  ['accent-fg', 'accent', 4.5],
  ['ink-fg', 'ink', 4.5],
  ['ink', 'bg', 3],
  ['ink', 'panel', 3],
  ['border-strong', 'panel', 3],
  // keys
  ['key-label', 'key-top', 4.5],
  ['key-legend', 'key-top', 4.5],
  ['key-legend', 'case', 4.5],
  ['key-legend', 'key-faded', 4.5],
  ...ON_FILLS.map((g): [string, string, number] => ['key-legend', g, 4.5]),
  ['key-changed-label', 'key-changed', 4.5],
  ['err-fg', 'err', 4.5],
  ['err', 'case', 3],
  ['key-selected', 'case', 3],
  ['key-selected', 'bg', 3],
  ['key-transparent', 'case', 3],
];

describe.each([
  ['light', withFills(light)],
  ['dark', withFills(dark)],
])('%s theme contrast', (_name, t) => {
  it('knows the see-through fills', () => {
    expect(FILLS.map(([name]) => name)).toEqual(['fill', 'fill-hover']);
  });

  it.each(PAIRS)('%s on %s ≥ %s:1', (fg, bg, min) => {
    const a = t.get(fg);
    const b = t.get(bg);
    expect(a, `missing --${fg}`).toBeDefined();
    expect(b, `missing --${bg}`).toBeDefined();
    expect(contrast(a!, b!)).toBeGreaterThanOrEqual(min);
  });
});
