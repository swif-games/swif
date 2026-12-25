// The colours a picture ends in, so whatever is beside it carries on from it.
type Rgb = [number, number, number];
const small = document.createElement("canvas"); small.width = small.height = 12;
const ink = small.getContext("2d", { willReadFrequently: true })!;
const read = (i: HTMLImageElement, x: number, y: number, w: number, h: number) => { ink.clearRect(0, 0, 12, 12); ink.drawImage(i, x, y, w, h, 0, 0, 12, 12); return ink.getImageData(0, 0, 12, 12).data; };
const rgb = (c: number[]) => `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(" ")})`;

/** Down its left side, as it's cropped to w by h. */
export function side(i: HTMLImageElement, w: number, h: number, at = 0.4): string {
  const nw = i.naturalWidth, nh = i.naturalHeight, z = Math.max(w / nw, h / nh), sw = w / z, sh = h / z, d = read(i, (nw - sw) / 2, (nh - sh) * at, sw * 0.09, sh);
  const row = (y: number): Rgb => [0, 1, 2].map((v) => { let t = 0; for (let x = 0; x < 12; x++) t += d[(y * 12 + x) * 4 + v]; return t / 12; }) as Rgb, rows = Array.from({ length: 12 }, (_, y) => row(y));
  // Softened, so it's a wash of colour and not stripes.
  return `linear-gradient(180deg, ${rows.map((_, y) => `${rgb([0, 1, 2].map((v) => { let t = 0; for (let e = -4; e <= 4; e++) t += rows[Math.max(0, Math.min(11, y + e))][v]; return (t / 9) * 0.8; }))} ${((y + 0.5) / 12) * 100}%`).join(", ")})`;
}
/** Along the bottom, darker. */
export function foot(i: HTMLImageElement): string {
  const d = read(i, 0, i.naturalHeight * 0.85, i.naturalWidth, i.naturalHeight * 0.15), a = [0, 0, 0];
  for (let j = 0; j < d.length; j += 4) for (let v = 0; v < 3; v++) a[v] += d[j + v] / 144;
  return rgb(a.map((v, k) => v * 0.6 + [11, 17, 27][k] * 0.55));
}
/** Its liveliest colour, as dark as swif is. */
export function tint(i: HTMLImageElement): string {
  const d = read(i, 0, 0, i.naturalWidth, i.naturalHeight), a = [0, 0, 0]; let t = 0;
  for (let j = 0; j < d.length; j += 4) { const m = Math.max(d[j], d[j + 1], d[j + 2]), n = Math.min(d[j], d[j + 1], d[j + 2]), s = m ? ((m - n) * m) / 255 + 1 : 1; t += s; for (let v = 0; v < 3; v++) a[v] += d[j + v] * s; }
  const m = a.map((v) => v / t), hi = Math.max(...m), lo = Math.min(...m); return rgb(m.map((v) => 14 + ((v - lo * 0.55) / (hi - lo * 0.55 || 1)) * 34));
}
/** What an icon sits on: the colour round its edge, or all of it when that says nothing. */
export function ground(i: HTMLImageElement): string {
  const d = read(i, 0, 0, i.naturalWidth, i.naturalHeight), mean = (all: boolean) => { const a = [0, 0, 0]; let t = 0; for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const j = (y * 12 + x) * 4, p = d[j + 3] / 255; if (!all && x > 0 && x < 11 && y > 0 && y < 11) continue; const s = all ? p * (Math.max(d[j], d[j + 1], d[j + 2]) - Math.min(d[j], d[j + 1], d[j + 2]) + 1) : p; t += s; for (let v = 0; v < 3; v++) a[v] += d[j + v] * s; } return t < 4 ? null : a.map((v) => v / t); };
  const flat = (c: number[]) => Math.max(...c) - Math.min(...c) < 28; let c = mean(false); if (!c || flat(c)) c = mean(true) ?? [31, 60, 90];
  const hi = Math.max(...c); return rgb(c.map((v) => (v / (hi || 1)) * Math.min(hi, 150)));
}
