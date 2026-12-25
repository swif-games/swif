// What the covers are drawn with: shapes, light and a few settings that many scenes share.
// The server draws these too, with a plain SVG renderer, so there's no text, no CSS and no filters in here.

export type Mood = { /** Top to bottom. */ sky: [string, string, string]; far: string; mid: string; near: string; deep: string; /** Sun, moon and lamps. */ light: string; a: string; b: string; paper: string; dark?: boolean };
export const moods = {
  dusk: { sky: ["#2a2152", "#84406f", "#f29a6b"], far: "#74406f", mid: "#4c2c62", near: "#2d1d49", deep: "#190f2c", light: "#ffd9a0", a: "#f4714f", b: "#5cbcb6", paper: "#fff0dc", dark: true },
  night: { sky: ["#0a1533", "#173b6c", "#3b7f9e"], far: "#28607f", mid: "#1a4465", near: "#102c49", deep: "#08172c", light: "#ffe3a6", a: "#ff9560", b: "#7bd3dd", paper: "#f3efdd", dark: true },
  dawn: { sky: ["#5da9bd", "#e8cfae", "#ffe2b8"], far: "#90b3ad", mid: "#5d9091", near: "#336873", deep: "#1a3f4e", light: "#fff3cf", a: "#ec6b4c", b: "#efb03e", paper: "#fff7e8" },
  wood: { sky: ["#123f41", "#3a7a5d", "#c9cf7c"], far: "#558f63", mid: "#2f6a4d", near: "#19483a", deep: "#0c2b25", light: "#fbe99e", a: "#ee7d40", b: "#e7bf4b", paper: "#f6f2d6", dark: true },
  ember: { sky: ["#35122c", "#9c2f38", "#f58a42"], far: "#8d3038", mid: "#672338", near: "#43172e", deep: "#260c1e", light: "#ffdc94", a: "#ffb23f", b: "#69bfb2", paper: "#fff0d8", dark: true },
  lagoon: { sky: ["#0c4560", "#1f8d99", "#9be2c4"], far: "#46a9a4", mid: "#217f88", near: "#125a6a", deep: "#0a3546", light: "#fff0b8", a: "#ff8460", b: "#ffcb57", paper: "#f7f7e4", dark: true },
  plum: { sky: ["#271440", "#6a3080", "#dc7ca6"], far: "#8a4590", mid: "#5d2f72", near: "#3a1d52", deep: "#1f0f31", light: "#ffe0b5", a: "#ff8d6b", b: "#73cfd0", paper: "#fdeef0", dark: true },
  sand: { sky: ["#ee9455", "#f8c98d", "#fdebc6"], far: "#dc875b", mid: "#b75a43", near: "#80383b", deep: "#4b1f2c", light: "#fff4d2", a: "#2f8f90", b: "#f4b942", paper: "#fff8ea" },
  mint: { sky: ["#7cc7b4", "#bfe3cb", "#f1f3d3"], far: "#8cc7a8", mid: "#549b85", near: "#2f6f67", deep: "#184548", light: "#fffbe0", a: "#f0705a", b: "#f3bc4a", paper: "#fffdf1" },
  ice: { sky: ["#31619e", "#86b7da", "#e4f0ee"], far: "#8db5cf", mid: "#5586ae", near: "#2f5a84", deep: "#183654", light: "#fff6d8", a: "#ee6f55", b: "#f5c252", paper: "#fbfaf0" },
  rose: { sky: ["#c25572", "#f2a08e", "#ffe0bd"], far: "#d9808a", mid: "#aa4f6c", near: "#743153", deep: "#421a37", light: "#fff2d3", a: "#2d8390", b: "#ffc65c", paper: "#fff5ea" },
  gold: { sky: ["#a55a1b", "#e6a637", "#ffe39a"], far: "#d18c33", mid: "#a55f25", near: "#6f3b1e", deep: "#3d1f16", light: "#fff5cd", a: "#cf4a35", b: "#2b7d80", paper: "#fff8e4" },
  slate: { sky: ["#222b3f", "#4c6079", "#a9b7bb"], far: "#6f8496", mid: "#4a5f77", near: "#2e3e56", deep: "#182236", light: "#ffe7b3", a: "#f28a55", b: "#8bd4bf", paper: "#f2f1e6", dark: true },
  sea: { sky: ["#12224e", "#2f58a6", "#83c4e0"], far: "#4c86bf", mid: "#2c5c9d", near: "#1b3d74", deep: "#0e2249", light: "#fff0bd", a: "#ff7d62", b: "#ffd05e", paper: "#f5f6ec", dark: true },
} satisfies Record<string, Mood>;
export type MoodName = keyof typeof moods;

export const f1 = (x: number) => String(Math.round(x * 10) / 10);
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Somewhere between two colours. */
export const mix = (a: string, b: string, t = 0.5) => { const x = hex(a), y = hex(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };
export const up = (c: string, t = 0.2) => mix(c, "#fff6e0", t);
export const down = (c: string, t = 0.25) => mix(c, "#1a0f2e", t);
export const many = (n: number, f: (i: number) => string) => { let s = ""; for (let i = 0; i < n; i++) s += f(i); return s; };
export const each = <T,>(l: readonly T[], f: (x: T, i: number) => string) => l.map(f).join("");

// ---- Shapes
export const P = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}"${more && ` ${more}`}/>`;
export const C = (x: number, y: number, r: number, fill: string, more = "") => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fill}"${more && ` ${more}`}/>`;
export const E = (x: number, y: number, rx: number, ry: number, fill: string, more = "") => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${fill}"${more && ` ${more}`}/>`;
export const R = (x: number, y: number, w: number, h: number, fill: string, rx = 0, more = "") => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"${rx ? ` rx="${f1(rx)}"` : ""} fill="${fill}"${more && ` ${more}`}/>`;
/** A line, round at the ends. */
export const L = (d: string, stroke: string, w: number, more = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${f1(w)}" stroke-linecap="round" stroke-linejoin="round"${more && ` ${more}`}/>`;
export const G = (at: string, inside: string, more = "") => `<g${at && ` transform="${at}"`}${more && ` ${more}`}>${inside}</g>`;
export const at = (x: number, y: number, s = 1, turn = 0) => `translate(${f1(x)} ${f1(y)})${turn ? ` rotate(${f1(turn)})` : ""}${s !== 1 ? ` scale(${Math.round(s * 1000) / 1000})` : ""}`;
export const o = (v: number) => `opacity="${Math.round(v * 100) / 100}"`;
export const turned = (deg: number, x: number, y: number) => `transform="rotate(${f1(deg)} ${f1(x)} ${f1(y)})"`;

export type Kit = {
  m: Mood; r: () => number;
  /** A number between two others. */ n: (a: number, b: number) => number;
  /** One of a list. */ of: <T>(l: readonly T[]) => T;
  /** A gradient: down the shape, unless told otherwise. */ lin: (stops: string[], way?: "down" | "across" | "slant") => string;
  /** Round light, brightest up and to the left. */ rad: (stops: string[], x?: number, y?: number, r?: number) => string;
  /** Light that fades out to nothing. */ glow: (x: number, y: number, r: number, c: string, strong?: number, ry?: number) => string;
  /** Fades from a colour to nothing, or the other way. */ fade: (c: string, from: number, to: number, way?: "down" | "across") => string;
  clip: (shape: string, inside: string) => string;
  defs: () => string;
};
export function kit(u: string, m: Mood, r: () => number): Kit {
  const made = new Map<string, string>(); let body = "";
  const keep = (k: string, tag: (id: string) => string) => { let id = made.get(k); if (!id) { id = `${u}${made.size}`; made.set(k, id); body += tag(id); } return `url(#${id})`; };
  const stops = (l: string[]) => l.map((c, i) => `<stop offset="${Math.round((i / (l.length - 1)) * 100) / 100}" stop-color="${c}"/>`).join("");
  return {
    m, r, n: (a, b) => a + r() * (b - a), of: (l) => l[Math.floor(r() * l.length)],
    lin: (l, way = "down") => keep(`l${way}${l}`, (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="${way === "down" ? 0 : 1}" y2="${way === "across" ? 0 : 1}">${stops(l)}</linearGradient>`),
    rad: (l, x = 0.36, y = 0.3, s = 0.75) => keep(`r${x},${y},${s}${l}`, (id) => `<radialGradient id="${id}" cx="${x}" cy="${y}" r="${s}">${stops(l)}</radialGradient>`),
    glow: (x, y, s, c, strong = 0.5, ry = s) => E(x, y, s, ry, keep(`g${c}${strong}`, (id) => `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${strong}"/><stop offset=".45" stop-color="${c}" stop-opacity="${Math.round(strong * 38) / 100}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`)),
    fade: (c, from, to, way = "down") => keep(`f${way}${c}${from}${to}`, (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="${way === "down" ? 0 : 1}" y2="${way === "down" ? 1 : 0}"><stop offset="0" stop-color="${c}" stop-opacity="${from}"/><stop offset="1" stop-color="${c}" stop-opacity="${to}"/></linearGradient>`),
    clip: (shape, inside) => `<g clip-path="${keep(`c${shape}`, (id) => `<clipPath id="${id}">${shape}</clipPath>`)}">${inside}</g>`,
    defs: () => (body ? `<defs>${body}</defs>` : ""),
  };
}

// ---- Settings
export const sky = (k: Kit, l: string[] = k.m.sky) => R(0, 0, 1200, 900, k.lin(l));
export const stars = (k: Kit, n = 60, low = 460) => many(n, () => { const x = k.n(0, 1200), y = k.n(0, low); return C(x, y, k.n(1.2, 3.6), k.m.paper, o(k.n(0.25, 0.9) * (1 - y / (low * 1.6)))); });
/** A sun or a moon, with its light around it. */
export const orb = (k: Kit, x: number, y: number, r: number, c = k.m.light, strong = 0.55) => k.glow(x, y, r * 4.2, c, strong) + C(x, y, r * 1.5, c, o(0.13)) + C(x, y, r, k.rad([up(c, 0.7), c], 0.4, 0.35, 0.8));
export const crescent = (k: Kit, x: number, y: number, r: number, c = k.m.light) => k.glow(x, y, r * 3.6, c, 0.4) + P(`M${f1(x + r * 0.3)} ${f1(y - r)}A${f1(r)} ${f1(r)} 0 1 0 ${f1(x + r)} ${f1(y + r * 0.35)}A${f1(r * 0.84)} ${f1(r * 0.84)} 0 0 1 ${f1(x + r * 0.3)} ${f1(y - r)}Z`, k.lin([up(c, 0.5), c]));
/** A soft cloud, flat underneath. */
export const cloud = (k: Kit, x: number, y: number, s: number, c = k.m.paper, strong = 0.9) => {
  const f = k.lin([up(c, 0.35), mix(c, k.m.sky[1], 0.3)]);
  return G(at(x, y, s), P("M-150 0C-196 0-200-56-156-62-154-104-98-120-72-92-52-150 40-154 58-96 86-122 134-102 132-62 180-60 180 0 138 0Z", f), o(strong));
};
/** One band of rolling hills, across the whole picture and down to the bottom. */
export const hills = (k: Kit, y: number, high: number, fill: string, step = 240) => {
  let d = `M-40 ${f1(y + k.n(-high, high) / 2)}`; let x = -40, up_ = k.r() < 0.5;
  while (x < 1240) { const w = step * k.n(0.75, 1.3), e = y + (up_ ? -1 : 1) * high * k.n(0.25, 0.6); d += `C${f1(x + w * 0.4)} ${f1(e - (up_ ? high : -high) * 0.35)} ${f1(x + w * 0.6)} ${f1(e)} ${f1(x + w)} ${f1(e)}`; x += w; up_ = !up_; }
  return P(`${d}V900H-40Z`, fill);
};
/** A mountain: one side in the light, one in the shade, snow on top. */
export const peak = (k: Kit, x: number, y: number, w: number, h: number, c: string, snow = true) => {
  const t = y - h, l = x - w / 2, r = x + w / 2, lit = k.lin([up(c, 0.3), c]), dim = k.lin([down(c, 0.12), mix(c, down(c, 0.3), 0.4)]), p = f1;
  return P(`M${p(l)} ${p(y)}L${p(x)} ${p(t)}L${p(r)} ${p(y)}Z`, lit) + P(`M${p(x)} ${p(t)}L${p(x + w * 0.05)} ${p(t + h * 0.3)} ${p(x - w * 0.04)} ${p(t + h * 0.5)} ${p(x + w * 0.09)} ${p(y)}H${p(r)}Z`, dim)
    + (snow ? P(`M${p(x)} ${p(t)}L${p(x - w * 0.15)} ${p(t + h * 0.3)} ${p(x - w * 0.09)} ${p(t + h * 0.27)} ${p(x - w * 0.05)} ${p(t + h * 0.37)} ${p(x + w * 0.02)} ${p(t + h * 0.26)}L${p(x + w * 0.03)} ${p(t + h * 0.17)}Z`, k.m.paper) + P(`M${p(x)} ${p(t)}L${p(x + w * 0.03)} ${p(t + h * 0.17)} ${p(x + w * 0.02)} ${p(t + h * 0.27)} ${p(x + w * 0.08)} ${p(t + h * 0.34)} ${p(x + w * 0.11)} ${p(t + h * 0.25)} ${p(x + w * 0.16)} ${p(t + h * 0.32)}Z`, mix(k.m.paper, k.m.mid, 0.35)) : "");
};
export const pine = (x: number, y: number, s: number, c: string, lit = up(c, 0.14)) => G(at(x, y, s), R(-6, -10, 12, 22, down(c, 0.4)) + P("M0-160L36-96H20L54-50H34L70 0H-70L-34-50H-54L-20-96H-36Z", c) + P("M0-160L-36-96H-20L-54-50H-34L-70 0H-22L-8-50H-20L-4-96H-12Z", lit));
export const pines = (k: Kit, y: number, n: number, c: string, s = 1, spread = 14, gap = 0) => many(n, (i) => { const x = (i + 0.5) * (1200 / n) + k.n(-20, 20); return gap && Math.abs(x - 600) < gap ? "" : pine(x, y + k.n(-spread, spread), s * k.n(0.75, 1.25), c); });
export const waves = (y: number, high: number, long: number, fill: string, shift = 0) => { let d = `M${-long + shift} ${y}`; for (let x = -long + shift; x < 1200 + long; x += long) d += `q${long / 4}-${high} ${long / 2} 0t${long / 2} 0`; return P(`${d}V900H-${long * 2}Z`, fill); };
/** A lit wall and a table to put things on. `y` is the back edge of the table. */
export const table = (k: Kit, y = 590, o_: { wall?: string; top?: string; glow?: number; window?: boolean; dado?: boolean } = {}) => {
  const w = o_.wall ?? k.m.mid, t = o_.top ?? mix("#8f5236", k.m.near, 0.28);
  return R(0, 0, 1200, 900, k.lin([down(w, 0.2), up(w, 0.05)])) + k.glow(600, 380, 640, k.m.light, o_.glow ?? 0.42, 470)
    + (o_.window === false ? "" : G("", P("M770 0H920L640 590H470Z", k.m.light) + P("M960 0H1110L850 590H680Z", k.m.light), o(0.07)))
    + (o_.dado === false ? "" : R(0, y - 58, 1200, 58, down(w, 0.2), 0, o(0.5)) + R(0, y - 62, 1200, 5, up(w, 0.2), 0, o(0.45)))
    + R(0, y, 1200, 900 - y, k.lin([up(t, 0.14), down(t, 0.35)])) + R(0, y, 1200, 6, up(t, 0.42)) + k.glow(600, y + 80, 520, k.m.light, 0.32, 130);
};
/** What a thing standing on a table casts. */
export const cast = (k: Kit, x: number, y: number, rx: number, ry = rx * 0.13, strong = 0.6) => k.glow(x, y, rx * 1.35, k.m.deep, strong, ry * 1.9) + E(x, y, rx * 0.9, ry * 0.6, k.m.deep, o(strong * 0.55));
export const puffs = (k: Kit, x: number, y: number, s = 1, c = k.m.paper) => G(at(x, y, s), L("M-46 0C-76-40-16-70-46-116-66-150-40-176-34-190M4-6C-30-52 34-86 4-138-14-172 8-200 16-216M52 0C26-38 82-66 54-108 40-134 56-160 64-170", c, 13), o(0.34));
/** A string of lights that hangs between two points. */
export const bulbs = (k: Kit, x1: number, y1: number, x2: number, y2: number, dip: number, n: number, colours: string[], s = 1) => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + dip * 2, p = (t: number) => [(1 - t) ** 2 * x1 + 2 * t * (1 - t) * mx + t * t * x2, (1 - t) ** 2 * y1 + 2 * t * (1 - t) * my + t * t * y2];
  return L(`M${x1} ${y1}Q${f1(mx)} ${f1(my)} ${x2} ${y2}`, k.m.deep, 4) + many(n, (i) => { const [x, y] = p((i + 0.5) / n), c = colours[i % colours.length]; return k.glow(x, y + 16 * s, 44 * s, c, 0.55) + R(x - 5 * s, y - 2, 10 * s, 10 * s, k.m.deep) + E(x, y + 18 * s, 9 * s, 12 * s, up(c, 0.45)); });
};
export const flags = (x1: number, y1: number, x2: number, y2: number, dip: number, n: number, colours: string[], line: string) => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + dip * 2, p = (t: number) => [(1 - t) ** 2 * x1 + 2 * t * (1 - t) * mx + t * t * x2, (1 - t) ** 2 * y1 + 2 * t * (1 - t) * my + t * t * y2];
  return many(n, (i) => { const [ax, ay] = p((i + 0.12) / n), [bx, by] = p((i + 0.88) / n), c = colours[i % colours.length], h = Math.abs(bx - ax) * 0.95; return P(`M${f1(ax)} ${f1(ay)}L${f1(bx)} ${f1(by)} ${f1((ax + bx) / 2 + 3)} ${f1((ay + by) / 2 + h)}Z`, c) + P(`M${f1((ax + bx) / 2)} ${f1((ay + by) / 2)}L${f1(bx)} ${f1(by)} ${f1((ax + bx) / 2 + 3)} ${f1((ay + by) / 2 + h)}Z`, down(c, 0.2)); }) + L(`M${x1} ${y1}Q${f1(mx)} ${f1(my)} ${x2} ${y2}`, line, 5);
};
/** A house or two for the background. Lit windows are picked by chance. */
export const block = (k: Kit, x: number, y: number, w: number, h: number, c: string, lit = k.m.light, share = 0.45) => {
  const cols = Math.max(2, Math.floor(w / 34)), rows = Math.floor(h / 44), gx = w / cols;
  return R(x, y - h, w, h, k.lin([up(c, 0.1), down(c, 0.12)])) + R(x + w * 0.72, y - h, w * 0.28, h, down(c, 0.35), 0, o(0.35)) + many(cols * rows, (i) => (k.r() < share ? R(x + (i % cols) * gx + gx * 0.26, y - h + 18 + Math.floor(i / cols) * 44, gx * 0.48, 22, lit, 2, o(k.n(0.55, 1))) : ""));
};
/** Points on a circle. */
export const spot = (x: number, y: number, r: number, turn: number): [number, number] => [x + r * Math.cos(turn), y + r * Math.sin(turn)];
export const poly = (l: readonly (readonly number[])[]) => `M${l.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}Z`;
export const star = (x: number, y: number, r: number, inner = 0.45, n = 5, turn = -Math.PI / 2) => poly(Array.from({ length: n * 2 }, (_, i) => spot(x, y, i % 2 ? r * inner : r, turn + (i * Math.PI) / n)));

/** A scene, and the moods it looks good in. */
export type Scene = { draw: (k: Kit) => string; in: MoodName[]; /** Some things can't be mirrored. */ still?: boolean };

/** Something turned on a lathe: a list of [half its width, how high], from the bottom up. Say a point twice for a sharp edge. */
export const lathe = (k: Kit, pts: readonly (readonly [number, number])[], c: string, shine = 0.35) => {
  const l = [...pts.map(([w, y]) => [w, y]), ...[...pts].reverse().map(([w, y]) => [-w, y])], half = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = half(l[l.length - 1], l[0]);
  let d = `M${f1(s[0])} ${f1(s[1])}`;
  l.forEach((p, i) => { const e = half(p, l[(i + 1) % l.length]); d += `Q${f1(p[0])} ${f1(p[1])} ${f1(e[0])} ${f1(e[1])}`; });
  return P(`${d}Z`, k.lin([down(c, 0.3), c, up(c, shine), c, down(c, 0.42)], "across"));
};
