// Reads and writes a plain PNG, so swif can look at the pixels of a wordmark without a picture library.
import { crc32, deflateSync, inflateSync } from "node:zlib";

export type Pixels = { w: number; h: number; /** Red, green, blue and how solid, four bytes a pixel. */ px: Buffer };
/** Nothing if it's a kind this can't read, or if it's broken. */
export function readPng(b: Buffer): Pixels | undefined {
  try {
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20), depth = b[24], type = b[25];
    const n = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type]; if (!n || b[28] || !w || !h || w * h > 16e6 || !(depth === 8 || (depth === 16 && type !== 3))) return undefined;
    const data: Buffer[] = []; let colours = Buffer.alloc(0), clear = Buffer.alloc(0);
    for (let k = 8; k + 12 <= b.length;) { const size = b.readUInt32BE(k), name = b.toString("latin1", k + 4, k + 8), d = b.subarray(k + 8, k + 8 + size); if (name === "IDAT") data.push(d); else if (name === "PLTE") colours = d; else if (name === "tRNS") clear = d; else if (name === "IEND") break; k += 12 + size; }
    const step = (n * depth) / 8, row = w * step, raw = inflateSync(Buffer.concat(data), { maxOutputLength: (row + 1) * h + 64 }), px = Buffer.alloc(w * h * 4), wide = depth / 8;
    if (raw.length < (row + 1) * h) return undefined;
    let last = Buffer.alloc(row);
    for (let y = 0; y < h; y++) {
      const how = raw[y * (row + 1)], l = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
      for (let x = 0; x < row; x++) {
        const a = x >= step ? l[x - step] : 0, up = last[x], c = x >= step ? last[x - step] : 0;
        if (how === 1) l[x] += a; else if (how === 2) l[x] += up; else if (how === 3) l[x] += (a + up) >> 1;
        else if (how === 4) { const p = a + up - c, da = Math.abs(p - a), db = Math.abs(p - up), dc = Math.abs(p - c); l[x] += da <= db && da <= dc ? a : db <= dc ? up : c; }
      }
      for (let x = 0; x < w; x++) {
        const at = x * step, to = (y * w + x) * 4;
        if (type === 3) { const c = l[at]; px[to] = colours[c * 3]; px[to + 1] = colours[c * 3 + 1]; px[to + 2] = colours[c * 3 + 2]; px[to + 3] = clear[c] ?? 255; }
        else { const grey = n < 3; px[to] = l[at]; px[to + 1] = l[at + (grey ? 0 : wide)]; px[to + 2] = l[at + (grey ? 0 : 2 * wide)]; px[to + 3] = type === 4 ? l[at + wide] : type === 6 ? l[at + 3 * wide] : 255; }
      }
      last = l;
    }
    return { w, h, px };
  } catch { return undefined; }
}
/** One part of it, as a new PNG. */
export function writePng(p: Pixels, x: number, y: number, w: number, h: number): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let k = 0; k < h; k++) p.px.copy(raw, k * (w * 4 + 1) + 1, ((y + k) * p.w + x) * 4, ((y + k) * p.w + x + w) * 4);
  const part = (name: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(name), d]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), b.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(raw)), part("IEND", Buffer.alloc(0))]);
}
