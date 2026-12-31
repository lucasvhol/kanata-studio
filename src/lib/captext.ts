/**
 * Fits text on a keycap and finds a place for each. It never gets smaller than
 * the size the caller gives: a shorter form is used first, then the end is cut off.
 */

export interface CapText {
  lines: string[];
  size: number;
}

const WIDE = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7ff\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffe6]/;

/** Width in em of the characters of the app's font at weight 600. */
const WIDTHS = new Map(
  Object.entries({
    20: "'", 25: ',.:;`j|´', 30: ' !()ilí¡·', 35: '"-[]frt{}', 40: '/I\\_Íºª¨', 45: '1“”', 50: '*csvxyzç¿↑↓', 55: '27<>?FJL^aehknou~áéóúãõâêôñü×',
    60: '$+345689=EPSTZbdgpqÉ⇧−', 65: '0ABCKRVXYÁÃÇ●', 70: 'DGHNUwÚÑ', 75: '#&OQÓ…', 80: '@✕', 85: 'Mm▶', 90: 'W⇥', 95: '%⟳', 100: '←→⊞',
  }).flatMap(([w, chars]) => [...chars].map((c) => [c, Number(w) / 100] as const)),
);

/** SVG text has no layout, so its width in em has to be added up. */
export function textWidth(text: string): number {
  let w = 0;
  for (const c of text) w += WIDTHS.get(c) ?? (WIDE.test(c) ? 1 : c === '\u200a' ? 0.1 : 0.65);
  return w;
}

const heights = (table: Record<number, string>) =>
  new Map(Object.entries(table).flatMap(([h, chars]) => [...chars].map((c) => [c, Number(h) / 100] as const)));

/** How far characters reach up and down from the baseline, in em. Capitals and digits are not listed. */
const UP = heights({
  15: '.,…_', 51: 'acegmnopqrsuvwxyz:;<>+-−=~×⇥·¡¿ç', 54: '●', 59: '→←', 62: 't', 72: '`´¨bdfhklíáéóúâêôãõñü()[]{}/\\⇧⊞%', 74: 'ij✕⟳', 78: '$▶',
  81: '↑↓', 88: '|ÁÉÍÓÚÂÊÔÃÕÑ',
});
const DOWN = heights({ 5: 'Q⇧↑↓✕⟳', 8: '▶', 11: '/\\_$@⊞', 15: ',;', 17: 'jpqy()[]{}|§', 18: 'çÇ¿¡', 20: 'g' });

/** How far the text reaches up and down from its baseline, in em. */
export function reach(text: string): { up: number; down: number } {
  let up = 0;
  let down = 0.01;
  for (const c of text) {
    if (c === ' ' || c === '\u200a') continue;
    up = Math.max(up, UP.get(c) ?? (WIDE.test(c) ? 0.845 : 0.68));
    down = Math.max(down, DOWN.get(c) ?? (WIDE.test(c) ? 0.14 : 0.01));
  }
  return { up, down };
}

/** Positions where a line may break: after a space, `+` or `/`, or between CJK characters. */
function breaks(text: string): number[] {
  const out: number[] = [];
  for (let i = 1; i < text.length; i++) {
    const before = text[i - 1]!;
    if (/[ +/]/.test(before) || (WIDE.test(before) && WIDE.test(text[i]!))) out.push(i);
  }
  return out;
}

function shorten(text: string, width: number): string {
  let out = '';
  for (const c of text) {
    if (textWidth(`${out}${c}…`) > width) break;
    out += c;
  }
  return `${out.trimEnd()}…`;
}

const sizeFor = (text: string, room: number, max: number) => Math.min(max, room / Math.max(textWidth(text), 0.1));

/** One line. `texts` says the same in several ways, longest first. */
export function fitLine(texts: readonly string[], room: number, max: number, smallest: number): { text: string; size: number } {
  for (const text of texts) {
    const size = sizeFor(text, room, max);
    if (size >= smallest) return { text, size };
  }
  return { text: shorten(texts.at(-1)!, room / smallest), size: smallest };
}

/** One line if it stays readable, otherwise two. */
export function fitText(text: string, room: number, max: number, smallest: number, twoLineMax = max): CapText {
  const one = sizeFor(text, room, max);
  // Only split when one line would be clearly smaller than intended.
  if (one >= Math.max(max * 0.75, smallest)) return { lines: [text], size: one };
  let best: CapText = { lines: [text], size: one };
  let widest = Infinity;
  for (const i of breaks(text)) {
    const lines = [text.slice(0, i).trim(), text.slice(i).trim()];
    if (lines.some((l) => !l)) continue;
    const size = Math.min(...lines.map((l) => sizeFor(l, room, twoLineMax)));
    // Among equally large ones, the lines should be about equally long.
    const longest = Math.max(...lines.map(textWidth));
    if (size > best.size || (size === best.size && longest < widest)) {
      best = { lines, size };
      widest = longest;
    }
  }
  if (best.size >= smallest) return best;
  return { lines: best.lines.map((l) => fitLine([l], room, smallest, smallest).text), size: smallest };
}

/** One text at its place. `x` is its left end, its middle or its right end, `y` its baseline. */
export interface Placed {
  text: string;
  size: number;
  x: number;
  y: number;
}

export interface CapWanted {
  /** The part of the key that text may cover. */
  face: { left: number; right: number; top: number; bottom: number };
  /** In the middle: the same in several ways, longest first, or an icon of this size. */
  main: { texts: readonly string[]; max: number; /** Two lines of at most this size are fine. */ wrap?: number } | { icon: number };
  /** Top left: what is printed on the key. */
  old?: string | undefined;
  /** Bottom right: the same in several ways, longest first, or the dot of a layer. */
  corner?: readonly string[] | 'dot' | undefined;
  /** Top right: the sign of a problem. */
  sign?: boolean | undefined;
  /** Size of the text in the corners. */
  small: number;
  smallest: number;
  /** One CSS pixel. */
  pixel: number;
}

interface Round {
  x: number;
  y: number;
  r: number;
}

export interface CapLayout {
  main: Placed[];
  icon?: { x: number; y: number; size: number };
  old?: Placed;
  corner?: Placed;
  dot?: Round;
  sign?: Round;
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const LINE = 1.1;
/** From the baseline up to the middle of capitals. */
const MIDDLE = 0.35;
/** What there is to see of an icon in its square. */
const ICON_INK = 0.9;
const DOTS = [4.5, 3.75, 3];
/** Radius of the sign of a problem, for the size of the text beside it. */
const SIGN = 0.46;

function inkOf({ text, size, x, y }: Placed, from: 'left' | 'middle' | 'right'): Box {
  const width = textWidth(text) * size;
  const left = from === 'left' ? x : from === 'middle' ? x - width / 2 : x - width;
  const { up, down } = reach(text);
  return { left, right: left + width, top: y - up * size, bottom: y + down * size };
}

const around = ({ x, y, r }: Round): Box => ({ left: x - r, right: x + r, top: y - r, bottom: y + r });

const apart = (a: Box, b: Box, gap: number) =>
  a.bottom + gap <= b.top || b.bottom + gap <= a.top || a.right + 4 * gap <= b.left || b.right + 4 * gap <= a.left;

/**
 * The main label is always in the middle of the key. If something in a corner
 * would touch it, the text for holding gets shorter first. Only then the main
 * label takes less room: smaller, in a shorter form, or cut off.
 */
export function layoutCap({ face, main, old, corner, sign, small, smallest, pixel }: CapWanted): CapLayout {
  const room = face.right - face.left;
  const x = (face.left + face.right) / 2;
  const y = (face.top + face.bottom) / 2;

  type Middle = Pick<CapLayout, 'main' | 'icon'> & { ink: Box[] };
  const middles: Middle[] = [];
  const lines = ({ lines, size }: CapText) => {
    const placed = lines.map((text, i) => ({ text, size, x, y: y + size * (MIDDLE + (i - (lines.length - 1) / 2) * LINE) }));
    middles.push({ main: placed, ink: placed.map((p) => inkOf(p, 'middle')) });
  };
  /** From the largest size down to the smallest. */
  const sizes = (from: number, to: number) => {
    const out: number[] = [];
    for (let size = from; size > to; size *= 0.94) out.push(size);
    return from >= to ? [...out, to] : [];
  };
  if ('icon' in main) {
    for (const size of sizes(main.icon, smallest)) {
      const r = (size * ICON_INK) / 2;
      middles.push({ main: [], icon: { x, y, size }, ink: [around({ x, y, r })] });
    }
  } else {
    // The names of the keys themselves may be a little wider: nothing is beside them.
    const wide = main.wrap === undefined ? room : room + 2;
    if (main.wrap !== undefined) lines(fitText(main.texts[0]!, wide, main.max, smallest, main.wrap));
    for (const text of main.texts) for (const size of sizes(sizeFor(text, wide, main.max), smallest)) lines({ lines: [text], size });
    for (const part of [1, 0.8, 0.6, 0.4]) lines({ lines: [fitLine(main.texts, wide * part, smallest, smallest).text], size: smallest });
  }

  const fits = (m: Middle, others: Box[], gap: number) => m.ink.every((a) => others.every((b) => apart(a, b, gap)));
  // With room around the texts if possible, and close to the edges in the smallest windows.
  const tries = ([[1, 0.5 * pixel, 0.72, small * SIGN], [0.1, 0.15 * pixel, 0, smallest * SIGN]] as const).map(([edge, gap, level, r]) => {
    const top: Box[] = [];
    const above: Pick<CapLayout, 'old' | 'sign'> = {};
    if (sign) {
      above.sign = { x: face.right - r, y: face.top + edge + r, r };
      top.push(around(above.sign));
    }
    if (old) {
      const { text, size } = fitLine([old], sign ? room - 2 * r - 5 * gap : room + 1, small, smallest);
      above.old = { text, size, x: face.left, y: face.top + edge + Math.max(reach(text).up, level) * size };
      top.push(inkOf(above.old, 'left'));
    }
    const corners: { result: Pick<CapLayout, 'corner' | 'dot'>; ink: Box[] }[] = [];
    if (corner === 'dot') {
      for (const r of DOTS) {
        const at = { x: face.right - edge - r, y: face.bottom - 2 * edge - r, r };
        corners.push({ result: { dot: at }, ink: [around(at)] });
      }
    } else if (corner) {
      for (const text of corner)
        for (const size of new Set([small, smallest])) {
          if (textWidth(text) * size > room) continue;
          const placed = { text, size, x: face.right, y: face.bottom - edge - reach(text).down * size };
          corners.push({ result: { corner: placed }, ink: [inkOf(placed, 'right')] });
        }
    } else corners.push({ result: {}, ink: [] });
    return { gap, above, top, corners, possible: middles.filter((m) => fits(m, top, gap)) };
  });
  const result = ({ main, icon }: Middle, rest: Omit<CapLayout, 'main' | 'icon'>): CapLayout => ({
    main,
    ...(icon ? { icon } : {}),
    ...rest,
  });

  for (const { gap, above, corners, possible } of tries) {
    const [usual] = possible;
    const beside = usual && corners.find((c) => fits(usual, c.ink, gap));
    if (beside) return result(usual, { ...beside.result, ...above });
  }
  for (const { gap, above, corners, possible } of tries) {
    const last = corners.at(-1);
    const smaller = last && possible.find((m) => fits(m, last.ink, gap));
    if (smaller) return result(smaller, { ...last.result, ...above });
  }
  // Not even the shortest forms fit: what a tap does matters most.
  const { sign: mark } = tries.at(-1)!.above;
  return result(middles.at(-1)!, mark ? { sign: mark } : {});
}
