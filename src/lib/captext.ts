/**
 * Fits text on a keycap. It never gets smaller than the size the caller gives:
 * a shorter form is used first, then the end is cut off.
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
