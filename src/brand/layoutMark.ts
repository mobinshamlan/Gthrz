import glyphData from "./markGlyphs.json";

/**
 * Sets a name the way the Gthrz logo is set: one to three rows of heavy capitals, each row
 * stretched to the full width. The letters are not scaled sideways; every letter is drawn at
 * three widths (narrow, normal, wide) and the row uses the width in between that fits.
 */

type Glyph = [ops: string, advances: number[], points: number[][]];

const GLYPHS = glyphData.glyphs as unknown as Record<string, Glyph>;
const CAP = glyphData.cap;
const SPACE = glyphData.space;

/** 0 = narrow, 1 = normal, 2 = wide. Rows look best a little wider than normal. */
const BEST_WIDTH = 1.15;
/** A short name in a big box may stretch a little past the widest drawn letters. */
const MAX_EXTRA_STRETCH = 1.3;
const ROW_GAP = 0.09;

export type MarkRow = { d: string; y: number; height: number };
export type Mark = { rows: MarkRow[]; height: number };

const mix = (values: number[], t: number) => {
  const i = t >= 1 ? 1 : 0;
  return values[i] + (values[i + 1] - values[i]) * (t - i);
};

export function normalizeMarkText(text: string): string {
  return text.trim().replace(/\s+/g, " ").toUpperCase();
}

/** False for Arabic, emoji and anything else the heavy letters do not cover. */
export function canSetAsMark(text: string): boolean {
  const upper = normalizeMarkText(text);
  return upper.length > 0 && [...upper].every((ch) => ch === " " || GLYPHS[ch] !== undefined);
}

const edges = new Map<string, { left: number[]; right: number[] }>();
function edgesOf(ch: string) {
  let found = edges.get(ch);
  if (!found) {
    const [, , points] = GLYPHS[ch];
    const xs = points.map((list) => list.filter((_, i) => i % 2 === 0));
    found = { left: xs.map((x) => Math.min(...x)), right: xs.map((x) => Math.max(...x)) };
    edges.set(ch, found);
  }
  return found;
}

/** Width of the ink of a row, in font units, at each of the three drawn widths. */
function rowWidths(row: string): number[] {
  const chars = [...row];
  const last = chars[chars.length - 1];
  return [0, 1, 2].map((i) => {
    const total = chars.reduce((sum, ch) => sum + (ch === " " ? SPACE[i] : GLYPHS[ch][1][i]), 0);
    return total - edgesOf(chars[0]).left[i] - (GLYPHS[last][1][i] - edgesOf(last).right[i]);
  });
}

/** The letter width at which a row of this height is exactly `width` wide. */
function fitWidth(widths: number[], width: number, height: number): { t: number; stretch: number } {
  const need = (width * CAP) / height;
  if (need <= widths[0]) return { t: 0, stretch: need / widths[0] };
  if (need >= widths[2]) return { t: 2, stretch: Math.min(need / widths[2], MAX_EXTRA_STRETCH) };
  const i = need > widths[1] ? 1 : 0;
  return { t: i + (need - widths[i]) / (widths[i + 1] - widths[i]), stretch: 1 };
}

/** A line break already does the job of a comma. */
const endRow = (words: string[]) => words.join(" ").replace(/[,;:]$/, "") || words.join(" ");

function splits(words: string[], count: number): string[][] {
  if (count === 1) return [[endRow(words)]];
  const out: string[][] = [];
  for (let i = 1; i <= words.length - count + 1; i++) {
    for (const rest of splits(words.slice(i), count - 1)) out.push([endRow(words.slice(0, i)), ...rest]);
  }
  return out;
}

function drawRow(row: string, t: number, scaleX: number, scaleY: number, top: number, height: number): string {
  let pen = -mix(edgesOf(row[0]).left, t);
  let d = "";
  const baseline = top + height;
  for (const ch of row) {
    if (ch === " ") {
      pen += mix(SPACE, t);
      continue;
    }
    const [ops, advances, points] = GLYPHS[ch];
    let at = 0;
    const next = () => {
      const x = (pen + mix([points[0][at], points[1][at], points[2][at]], t)) * scaleX;
      const y = baseline - mix([points[0][at + 1], points[1][at + 1], points[2][at + 1]], t) * scaleY;
      at += 2;
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    };
    for (const op of ops) {
      if (op === "Z") d += "Z";
      else if (op === "Q") d += `Q${next()} ${next()}`;
      else d += op + next();
    }
    pen += mix(advances, t);
  }
  return d;
}

/**
 * Fits `text` into a block `width` wide and between `minHeight` and `maxHeight` tall.
 * With both the same, every name fills the same block, which keeps lists of events even.
 */
export function layoutMark(
  text: string,
  { width, minHeight, maxHeight, maxRows = 3 }: { width: number; minHeight: number; maxHeight: number; maxRows?: number },
): Mark {
  const words = normalizeMarkText(text).split(" ");
  let best: { score: number; rows: string[]; widths: number[][]; heights: number[]; gap: number } | null = null;

  for (let count = 1; count <= Math.min(maxRows, words.length); count++) {
    for (const rows of splits(words, count)) {
      const widths = rows.map(rowWidths);
      const steps = maxHeight > minHeight ? 6 : 0;
      for (let step = 0; step <= steps; step++) {
        const total = steps ? minHeight + ((maxHeight - minHeight) * step) / steps : maxHeight;
        const gap = (total / count) * ROW_GAP;
        const room = total - gap * (count - 1);
        // Each row can be this tall before its letters run out of narrow or wide.
        const limits = widths.map((w) => [(width * CAP) / (w[2] * MAX_EXTRA_STRETCH), (width * CAP) / w[0]]);
        let low = 0;
        let high = room;
        for (let i = 0; i < 24; i++) {
          const mid = (low + high) / 2;
          const sum = limits.reduce((s, [min, max]) => s + Math.min(Math.max(mid, min), max), 0);
          if (sum > room) high = mid;
          else low = mid;
        }
        let heights = limits.map(([min, max]) => Math.min(Math.max(low, min), max));
        const used = heights.reduce((s, h) => s + h, 0);
        if (used > room) heights = heights.map((h) => (h * room) / used);
        const fits = heights.map((h, i) => fitWidth(widths[i], width, h));
        const offWidth = fits.reduce((s, f) => s + Math.abs(f.t - BEST_WIDTH) + Math.max(0, 0.45 - f.t) * 3 + Math.abs(f.stretch - 1) * 4, 0) / count;
        const uneven = (Math.max(...heights) - Math.min(...heights)) / Math.max(...heights);
        const unfilled = Math.max(0, room - used) / room + Math.max(0, used - room) / room;
        const score = offWidth + uneven * 0.7 + unfilled * 1.5;
        if (!best || score < best.score) best = { score, rows, widths, heights, gap };
      }
    }
  }

  const { rows, widths, heights, gap } = best!;
  let y = 0;
  const drawn = rows.map((row, i) => {
    const height = heights[i];
    const { t, stretch } = fitWidth(widths[i], width, height);
    const scaleY = height / CAP;
    const result = { d: drawRow(row, t, scaleY * stretch, scaleY, y, height), y, height };
    y += height + gap;
    return result;
  });
  return { rows: drawn, height: y - gap };
}
