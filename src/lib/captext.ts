/** Fits text on a keycap: one line if it stays readable, otherwise two, and shortened if even that is too small. */

export interface CapText {
  lines: string[];
  size: number;
}

const WIDE = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7ff\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffe6]/;

/** Approximate width in em. SVG text has no layout, so this has to be guessed. */
export function textWidth(text: string): number {
  let w = 0;
  for (const c of text) w += WIDE.test(c) ? 1 : /[MWmw@%]/.test(c) ? 0.9 : /[A-Z]/.test(c) ? 0.66 : /[ .,:;|'il/]/.test(c) ? 0.32 : 0.56;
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

/** Nobody can read smaller text. */
const SMALLEST = 8;

function shorten(text: string, width: number): string {
  let out = '';
  for (const c of text) {
    if (textWidth(`${out}${c}…`) > width) break;
    out += c;
  }
  return `${out.trimEnd()}…`;
}

export function fitText(text: string, room: number, max: number, twoLineMax = max): CapText {
  const sizeFor = (t: string, cap: number) => Math.min(cap, room / Math.max(textWidth(t), 0.1));
  const one = sizeFor(text, max);
  // Only split when one line would be clearly smaller than intended.
  if (one >= max * 0.75) return { lines: [text], size: one };
  let best: CapText = { lines: [text], size: one };
  let widest = Infinity;
  for (const i of breaks(text)) {
    const lines = [text.slice(0, i).trim(), text.slice(i).trim()];
    if (lines.some((l) => !l)) continue;
    const size = Math.min(...lines.map((l) => sizeFor(l, twoLineMax)));
    // Among equally large ones, the lines should be about equally long.
    const longest = Math.max(...lines.map(textWidth));
    if (size > best.size || (size === best.size && longest < widest)) {
      best = { lines, size };
      widest = longest;
    }
  }
  if (best.size >= SMALLEST) return best;
  return { lines: best.lines.map((l) => (sizeFor(l, SMALLEST) < SMALLEST ? shorten(l, room / SMALLEST) : l)), size: SMALLEST };
}
