// A code a phone's camera can read, drawn as one SVG path. Bytes only, at the lowest level of repair, which is plenty on a screen.
/** For each size, 1 to 9: how many bytes of repair a block has, and how many blocks. */
const EC = [7, 10, 15, 20, 26, 18, 20, 24, 30], BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2];
const EXP: number[] = [], LOG: number[] = [];
for (let k = 0, x = 1; k < 255; k++) { EXP[k] = x; LOG[x] = k; x <<= 1; if (x > 255) x ^= 285; }
const mul = (x: number, y: number) => (x && y ? EXP[(LOG[x] + LOG[y]) % 255] : 0);
/** How many bytes there's room for, repair and all. */
const room = (v: number) => { let n = (16 * v + 128) * v + 64; if (v > 1) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v > 6) n -= 36; } return n >> 3; };
/** Its last bits, worked out from the ones before, so a reader can tell when it misread them. */
const check = (x: number, by: number, n: number) => { let r = x; for (let k = 0; k < n; k++) r = (r << 1) ^ ((r >> (n - 1)) * by); return (x << n) | r; };
const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (_, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0, (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];
/** The squares, true for dark. Nothing when it's too long to fit. */
export function squares(text: string, only?: number): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1; while (v < 10 && room(v) - EC[v - 1] * BLOCKS[v - 1] < bytes.length + 2) v++;
  if (v > 9) return null;
  const n = 17 + 4 * v, ec = EC[v - 1], blocks = BLOCKS[v - 1], total = room(v), size = total - ec * blocks;
  // What it says: bytes, how many, and then the bytes. The rest is filler.
  const bits = (x: number, l: number) => Array.from({ length: l }, (_, k) => (x >> (l - 1 - k)) & 1), all = [0, 1, 0, 0, ...bits(bytes.length, 8), ...bytes.flatMap((b) => bits(b, 8)), 0, 0, 0, 0], data: number[] = [];
  for (let k = 0; k < all.length; k += 8) data.push(parseInt(all.slice(k, k + 8).join("").padEnd(8, "0"), 2));
  for (let k = 0; data.length < size; k++) data.push(k % 2 ? 17 : 236);
  // The repair for each block, and all of it woven together.
  let g = [1]; for (let k = 0; k < ec; k++) { const h = Array<number>(g.length + 1).fill(0); g.forEach((x, j) => { h[j] ^= x; h[j + 1] ^= mul(x, EXP[k]); }); g = h; }
  const short = Math.floor(size / blocks), long = size % blocks, parts: number[][] = [], fixes: number[][] = [];
  for (let b = 0, at = 0; b < blocks; b++) { const l = short + (b >= blocks - long ? 1 : 0), d = data.slice(at, (at += l)), r = [...d, ...Array<number>(ec).fill(0)]; for (let k = 0; k < l; k++) { const x = r[k]; if (x) g.forEach((c, j) => (r[k + j] ^= mul(c, x))); } parts.push(d); fixes.push(r.slice(l)); }
  const out: number[] = []; for (let k = 0; k <= short; k++) for (const p of parts) if (k < p.length) out.push(p[k]); for (let k = 0; k < ec; k++) for (const f of fixes) out.push(f[k]);
  const flow = out.flatMap((x) => bits(x, 8));
  // What's the same in every code this size: the corners, the lines between them and the small squares.
  const m: (boolean | null)[][] = Array.from({ length: n }, () => Array<boolean | null>(n).fill(null)), set = (r: number, c: number, on: boolean) => { if (r >= 0 && c >= 0 && r < n && c < n) m[r][c] = on; };
  for (let k = 0; k < n; k++) { set(6, k, k % 2 === 0); set(k, 6, k % 2 === 0); }
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const e = Math.max(Math.abs(y - 3), Math.abs(x - 3)); set(r + y, c + x, e < 4 && e !== 2); }
  if (v > 1) { const a = Math.floor(v / 7) + 2, step = Math.ceil((4 * v + 4) / (2 * a - 2)) * 2, spots = [6, ...Array.from({ length: a - 1 }, (_, k) => n - 7 - k * step).reverse()];
    for (const r of spots) for (const c of spots) if (!((r === 6 && c === 6) || (r === 6 && c === n - 7) || (r === n - 7 && c === 6))) for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) set(r + y, c + x, Math.max(Math.abs(y), Math.abs(x)) !== 1); }
  if (v > 6) { const x = check(v, 0x1f25, 12); for (let k = 0; k < 18; k++) { const on = !!((x >> k) & 1), a = Math.floor(k / 3), b = n - 11 + (k % 3); set(a, b, on); set(b, a, on); } }
  const says = (mask: number) => { const x = check((1 << 3) | mask, 0x537, 10) ^ 0x5412, on = (k: number) => !!((x >> k) & 1);
    for (let k = 0; k < 6; k++) set(k, 8, on(k)); set(7, 8, on(6)); set(8, 8, on(7)); set(8, 7, on(8)); for (let k = 9; k < 15; k++) set(8, 14 - k, on(k));
    for (let k = 0; k < 8; k++) set(8, n - 1 - k, on(k)); for (let k = 8; k < 15; k++) set(n - 15 + k, 8, on(k)); set(n - 8, 8, true); };
  says(0);
  const drawn = (mask: number) => { says(mask); const s = m.map((r) => [...r]) as boolean[][]; let k = 0, up = true;
    for (let c = n - 1; c > 0; c -= 2) { if (c === 6) c--; for (let j = 0; j < n; j++) { const r = up ? n - 1 - j : j; for (const x of [c, c - 1]) if (m[r][x] === null) s[r][x] = !!(flow[k++] ?? 0) !== MASKS[mask](r, x); } up = !up; } return s; };
  // The one with the fewest long runs and blobs reads best.
  const cost = (s: boolean[][]) => { let t = 0; for (let a = 0; a < n; a++) for (const line of [(k: number) => s[a][k], (k: number) => s[k][a]]) { let run = 1; for (let k = 1; k <= n; k++) if (k < n && line(k) === line(k - 1)) run++; else { if (run > 4) t += run - 2; run = 1; } }
    for (let r = 1; r < n; r++) for (let c = 1; c < n; c++) if (s[r][c] === s[r - 1][c] && s[r][c] === s[r][c - 1] && s[r][c] === s[r - 1][c - 1]) t += 3; return t + Math.floor(Math.abs((s.flat().filter(Boolean).length / (n * n)) * 20 - 10)) * 10; };
  if (only !== undefined) return drawn(only);
  return MASKS.map((_, k) => drawn(k)).map((s) => ({ s, c: cost(s) })).sort((a, b) => a.c - b.c)[0].s;
}
/** The same as a picture: how many squares across, and the path that fills them. */
export function qr(text: string): { n: number; d: string } | null {
  const s = squares(text); return s && { n: s.length, d: s.map((row, r) => row.map((on, c) => (on ? `M${c} ${r}h1v1h-1z` : "")).join("")).join("") };
}
