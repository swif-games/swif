// Setting words in our two fonts, for the pictures links turn into. Only draw.ts and what it uses should load this: it starts the drawing part up.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
// @ts-ignore It comes without types here.
import { initWasm, Resvg } from "./vendor/resvg/index.mjs";
export { Resvg };

const here = (f: string) => resolve(import.meta.dirname, "vendor", f);
await initWasm(readFileSync(here("resvg/index_bg.wasm")));
export const font = { fontBuffers: ["special-gothic-condensed-one-latin-400-normal.woff2", "figtree-narrow-latin-400-normal.woff2", "figtree-narrow-latin-600-normal.woff2"].map((f) => readFileSync(here(f))), loadSystemFonts: false };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const CREAM = "#f6f1d9", BG = "#05080e";
export const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
/** Names are in the tall face, and the line about who's asking is in the other one, with the person in bold. */
export type Face = "name" | "line" | "bold";
const set = (f: Face, size: number) => `font-family="${f === "name" ? "Special Gothic Condensed One" : "Figtree Narrow"}" font-weight="${f === "bold" ? 600 : 400}" font-size="${size.toFixed(2)}"${f === "name" ? ` letter-spacing="${(size * 0.002).toFixed(3)}"` : ""}`;
type Ink = { l: number; w: number; up: number; down: number };
const seen = new Map<string, Ink>();
/** Where the ink of some words is, for letters one pixel big: how far in it starts, how wide it is, and how far it goes above and below the line. */
export function ink(runs: Run[]): Ink {
  const k = JSON.stringify(runs), was = seen.get(k); if (was) return was;
  const b = new Resvg(svg(9000, 400, text(runs, 100, 100, 200, CREAM)), { font }).getBBox(), i = b ? { l: (b.x - 100) / 100, w: b.width / 100, up: (200 - b.y) / 100, down: (b.y + b.height - 200) / 100 } : { l: 0, w: 0, up: 0.7, down: 0 };
  seen.set(k, i); return i;
}
export type Run = [words: string, face: Face, seen?: number];
export const text = (runs: Run[], size: number, x: number, y: number, fill: string) => `<text xml:space="preserve" x="${x.toFixed(2)}" y="${y.toFixed(2)}" fill="${fill}">${runs.map(([t, f, o = 1]) => `<tspan ${set(f, size)}${o < 1 ? ` fill-opacity="${o}"` : ""}>${esc(t)}</tspan>`).join("")}</text>`;
/** A line with the middle of its ink at `x`, standing on `y`. */
export const mid = (runs: Run[], size: number, x: number, y: number, fill: string) => { const i = ink(runs); return text(runs, size, x - (i.l + i.w / 2) * size, y, fill); };
export const wide = (t: string, f: Face) => ink([[t, f]]).w;
export function cut(t: string, f: Face, size: number, room: number) { if (wide(t, f) * size <= room) return t; let s = [...t]; while (s.length > 1 && wide(`${s.join("").trimEnd()}…`, f) * size > room) s = s.slice(0, -1); return `${s.join("").trimEnd()}…`; }
/** Who is asking. A long name gives way to the first one before it gets cut. */
export const who = (t: string, size: number, room: number): Run => [wide(t, "bold") * size <= room ? t : cut(t.split(/\s+/)[0], "bold", size, room), "bold"];
export type Set = { l: string[]; size: number; lead: number; high: number; wide: number };
/** A name, as big as it can be in `w` by `h`. Short ones stay whole. Longer ones take the fewest lines that keep the letters big, broken where the lines come out most even, with no stub on a line of its own. Under `least` tall, one more line is tried. */
export function name(t: string, w: number, h: number, max: number, o: { lines?: number; least?: number } = {}): Set {
  const min = o.least ?? 60, floor = 44, cap = ink([["H", "name"]]).up, words = t.trim().split(/\s+/).slice(0, 9), n = words.join("").length, all: (Set & { bad: number })[] = [];
  if (words.length < t.trim().split(/\s+/).length) words[8] += "…";
  for (let b = 0; b < 1 << (words.length - 1); b++) {
    const l = [words[0]]; words.slice(1).forEach((x, i) => { if ((b >> i) & 1) l.push(x); else l[l.length - 1] += ` ${x}`; }); if (l.length > (o.lines ?? 3)) continue;
    const k = l.map((x) => ink([[x, "name"]])), most = Math.max(...k.map((x) => x.w));
    // What hangs under one line and stands up in the next keep some air between them.
    const lead = Math.max(0, ...k.slice(1).map((x, i) => (k[i].down > 0.06 ? k[i].down * 0.8 : 0) + x.up + 0.12));
    const size = Math.min(max, w / most, h / (cap + (l.length - 1) * lead)), stub = l.length > 1 && l.some((x) => x.replace(/\s/g, "").length < 4);
    all.push({ l, size, lead: lead * size, high: (k[0].up + (l.length - 1) * lead) * size, wide: most * size, bad: k.reduce((a, x) => a + (1 - x.w / most) ** 2, 0) / l.length + (stub ? 9 : 0) });
  }
  let best = n <= 10 || words.length === 1 || o.lines === 1 ? all.find((x) => x.l.length === 1) : undefined;
  if (!best) for (let k = n > 14 && words.length > 2 ? 2 : 1; k <= (o.lines ?? 3); k++) { const c = all.filter((x) => x.l.length === k && x.bad < 9).sort((a, b) => a.bad - b.bad)[0]; if (c && (!best || (best.size < min && c.size > best.size * 1.12))) best = c; }
  best ??= all.sort((a, b) => b.size - a.size)[0];
  if (best.size >= floor) return best;
  const l = best.l.map((x) => cut(x, "name", floor, w)), lead = (best.lead / best.size) * floor;
  return { l, size: floor, lead, high: ink([[l[0], "name"]]).up * floor + (l.length - 1) * lead, wide: Math.max(...l.map((x) => wide(x, "name"))) * floor };
}
export const LOGO = `<g fill="none" stroke="${CREAM}" stroke-width="23"><path d="M68 25C62 14 53 11 41 11C27 11 18 17 18 28C18 40 29 44 42 48C58 52 70 57 70 71C70 83 58 89 42 89C28 89 17 84 11 72"/><path d="M99 0V58C99 78 109 89 125 89C141 89 151 78 151 58V0M151 58C151 78 161 89 177 89C193 89 203 78 203 58V0"/><path d="M237 0V100"/><path d="M280 100V-8C280 -30 291 -41 312 -41H320M258 11H318"/></g><circle cx="125" cy="-23" r="14" fill="#8fdcf0"/><circle cx="177" cy="-23" r="14" fill="#ffb48a"/><circle cx="237" cy="-23" r="14" fill="#f2c14e"/>`;
export const mix = (a: string, b: string, t: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("")}`;
