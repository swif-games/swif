// The pictures an app can bring: a tall cover, the same art cut landscape, a wide banner, a small icon, and a wordmark that takes the place of its typed name. One too small for its place is turned away, so nothing gets stretched.
import { kindOf } from "./cards.ts";
import { putBlob } from "./intake.ts";
import { readPng, writePng } from "./png.ts";
import { Nope } from "./world.ts";

export type Art = { pic?: string; land?: string; wide?: string; icon?: string; mark?: string };
export const parts = { cover: "pic", landscape: "land", banner: "wide", icon: "icon", wordmark: "mark" } as const;
export const isPart = (s: unknown): s is keyof typeof parts => typeof s === "string" && Object.hasOwn(parts, s);

/** How many pixels it has, read from the start of the file. */
export function sizeOf(b: Buffer): [number, number] {
  const t = kindOf(b);
  try {
    if (t === "image/png") return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (t === "image/gif") return [b.readUInt16LE(6), b.readUInt16LE(8)];
    if (t === "image/webp") {
      const k = b.toString("latin1", 12, 16);
      if (k === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
      if (k === "VP8L") { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >>> 14) & 0x3fff) + 1]; }
      return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    }
    if (t === "image/jpeg") for (let k = 2; k < b.length - 9;) {
      if (b[k] !== 0xff) { k++; continue; }
      const m = b[k + 1]; if (m === 0xff) { k++; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(k + 7), b.readUInt16BE(k + 5)];
      k += m === 0x01 || (m >= 0xd0 && m <= 0xd9) ? 2 : 2 + b.readUInt16BE(k + 2);
    }
  } catch {}
  return [0, 0];
}
/** As many as swif opens. A tiny file can say it has far more, and drawing one like that takes all the memory there is. */
export const DOTS = 4e7;
/** Keeps it, and says where it is. */
export function keepArt(b: Buffer, as: keyof typeof parts | "you" | /** Across the top of a group. */ "top"): string {
  if (!kindOf(b)) throw new Nope("swif can't open that picture. Use a PNG, JPEG, WebP or GIF.");
  const [x, y] = sizeOf(b), it = `That one is ${x} by ${y}.`;
  if (!x || !y) throw new Nope("swif can't open that picture. Try saving it again as a PNG.");
  if (x * y > DOTS) throw new Nope(`${it} That's more than swif can open. Make it 6000 by 6000 or smaller.`);
  if (as === "cover" && Math.min(x, y) < 480) throw new Nope(`${it} A cover has to be at least 480 on its short side, or it looks blurry.`);
  if (as === "landscape" && (x < 960 || y < 540 || x / y < 1.2)) throw new Nope(`${it} A landscape cover has to be wider than it's tall, and at least 960 by 720.`);
  if (as === "banner" && (x < 1200 || y < 320 || x / y < 1.6)) throw new Nope(`${it} A banner has to be wide, and at least 1200 by 320.`);
  if (as === "icon" && (Math.min(x, y) < 96 || Math.max(x, y) / Math.min(x, y) > 1.1)) throw new Nope(`${it} An icon has to be square, and at least 96 by 96.`);
  if (as === "you" && Math.min(x, y) < 128) throw new Nope(`${it} Yours has to be at least 128 on its short side, or it looks blurry.`);
  if (as === "top" && (x < 594 || y < 396)) throw new Nope(`${it} A group's banner has to be at least 600 by 400.`);
  return `/pic/${putBlob(as === "wordmark" ? cutOut(b) : b)}`;
}
/** A wordmark goes straight on top of a picture, so it has to be see-through and light. The empty edges come off, so every one lines up. */
function cutOut(b: Buffer): Buffer {
  const p = kindOf(b) === "image/png" ? readPng(b) : undefined; if (!p) throw new Nope("A wordmark has to be an ordinary PNG with a see-through background, up to 4000 by 4000.");
  let left = p.w, top = p.h, right = -1, foot = -1, clear = 0, solid = 0, light = 0;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const k = (y * p.w + x) * 4, a = p.px[k + 3];
    if (a < 24) { clear++; continue; }
    if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > foot) foot = y;
    if (a > 128) { solid++; if (p.px[k] * 0.21 + p.px[k + 1] * 0.72 + p.px[k + 2] * 0.07 > 95) light++; }
  }
  if (!solid) throw new Nope("There's nothing to see in that one.");
  if (clear / (p.w * p.h) < 0.05) throw new Nope("That one has a background. A wordmark has to be see-through around the letters.");
  if (light / solid < 0.2) throw new Nope("That one is too dark to read on swif. Use a light version of it.");
  const w = right - left + 1, h = foot - top + 1; if (w < 400 && h < 200) throw new Nope(`The lettering is only ${w} by ${h}. A wordmark has to be at least 400 across, or it looks blurry.`);
  return writePng(p, left, top, w, h);
}
