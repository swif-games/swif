// The four scenes a group's invite can come in. Each one holds up the group's icon: on a den's wall, as a boat's sail, on a film screen between two pines, and as a sign on a porch.
import { BG, CREAM, ink, LOGO, mix, name, Resvg, svg, text, who, wide, type Run } from "./lettering.ts";
type Its = { by: string; group: string; /** A square picture, as a data address. */ icon: string };
/** The words, placed by their middle or their bottom, and where they ended up. */
type Where = { top: number; bottom: number; right: number; body: string };
function words(c: Its, o: { x: number; room: number; high: number; max: number; middle?: number; bottom?: number; lines?: number; gap?: number; size?: number }): Where {
  const size = o.size ?? 48, n = name(c.group, o.room, o.high, o.max, { lines: o.lines, least: 92 }), gap = o.gap ?? 34, small = " invited you to";
  const runs: Run[] = [who(c.by, size, o.room - wide(small.trim(), "line") * size - 20), [small, "line", 0.86]], cap = ink([["H", "line"]]).up * size;
  const high = n.high + gap + cap, top = o.bottom !== undefined ? o.bottom - high : o.middle! - high / 2;
  const X = (r: Run[], s: number) => o.x - ink(r).l * s;
  return { top, bottom: top + high, right: o.x + Math.max(n.wide, ink(runs).w * size), body: text(runs, size, X(runs, size), top + cap, CREAM) + n.l.map((t, i) => text([[t, "name"]], n.size, X([[t, "name"]], n.size), top + high - (n.l.length - 1 - i) * n.lead, CREAM)).join("") };
}
/** `x` is its left edge, `y` its foot, `h` how tall. Twice as wide as tall. */
const logo = (x: number, y: number, h: number) => `<g transform="translate(${x} ${y - h}) scale(${h / 153}) translate(-7 53)">${LOGO}</g>`;
const rand = (s: number) => (a: number, b: number) => { s = (s * 16807) % 2147483647; return a + ((s - 1) / 2147483646) * (b - a); };
const f1 = (x: number) => String(Math.round(x * 10) / 10);
/** `off` is where the words are: no star goes there, or it looks like a stray dot in a letter. */
const stars = (seed: number, n: number, x0: number, x1: number, y0: number, y1: number, big: number[][] = [], off?: Where) => { const r = rand(seed), clear = (x: number, y: number) => !off || x > off.right + 26 || y < off.top - 26 || y > off.bottom + 30; big = big.filter(([x, y]) => clear(x, y)); return `<g fill="${CREAM}">${Array.from({ length: n }, () => [r(x0, x1), r(y0, y1), r(0.9, 2.1), r(0.3, 0.85)]).filter(([x, y]) => clear(x, y)).map(([x, y, z, o]) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(z)}" opacity="${o.toFixed(2)}"/>`).join("")}${big.map(([x, y, z = 9]) => `<path d="M${x} ${y - z}q.6 ${f1(z - 0.6)} ${z} ${z} -${f1(z - 0.6)} .6 -${z} ${z} -.6 -${f1(z - 0.6)} -${z} -${z} ${f1(z - 0.6)} -.6 ${z} -${z}Z" opacity=".85"/>`).join("")}</g>`; };
/** The same pine as in night.ts. */
const tree = (x: number, y: number, h: number) => {
  const w = h * 0.23, L: string[] = [], R: string[] = [], p = (a: number, b: number) => `L${f1(a)} ${f1(b)}`;
  for (let i = 1; i <= 4; i++) { const at = y - h + (h * 0.94 * i) / 4, out = w * (0.34 + i * 0.165), up = at - h * 0.045; R.push(p(x + out, at), p(x + out * 0.45, up)); L.unshift(p(x - out * 0.45, up), p(x - out, at)); }
  const top = `M${f1(x)} ${f1(y - h)}`, foot = `L${f1(x)} ${f1(y - h * 0.1)}`;
  return { all: `${top}${R.join("")}${p(x, y)}${L.join("")}Z`, lit: `${top}${R.join("")}${foot}Z`, dim: `${top}${foot}${L.join("")}Z` };
};
const pines = (l: number[][], dark: string, lit: string, side: "lit" | "dim" = "lit") => { const t = l.map(([x, y, h]) => tree(x, y, h)); return `<path fill="${dark}" d="${t.map((x) => x.all).join("")}"/><path fill="${lit}" d="${t.map((x) => x[side]).join("")}"/>`; };
/** What colour an icon mostly is, by its colourful pixels: a hue and how sure. */
function hue(icon: string) {
  const p = new Resvg(svg(24, 24, `<image width="24" height="24" xlink:href="${icon}"/>`)).render().pixels; let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < p.length; i += 4) { const m = Math.max(p[i], p[i + 1], p[i + 2]), n = Math.min(p[i], p[i + 1], p[i + 2]), k = (m - n) / 255; r += p[i] * k; g += p[i + 1] * k; b += p[i + 2] * k; w += k; }
  if (w / 576 < 0.08) return { h: 196, s: 0.25 };
  [r, g, b] = [r / w / 255, g / w / 255, b / w / 255]; const m = Math.max(r, g, b), n = Math.min(r, g, b), d = m - n || 1;
  return { h: ((m === r ? (g - b) / d : m === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360, s: 0.7 };
}
const hsl = (h: number, s: number, l: number) => { const f = (n: number) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return `#${f(0)}${f(8)}${f(4)}`; };
type Stop = [at: number, colour: string, seen?: number];
const lg = (id: string, stops: Stop[], x1 = 0, y1 = 0, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ""}/>`).join("")}</linearGradient>`;
const rg = (id: string, stops: Stop[]) => `<radialGradient id="${id}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ""}/>`).join("")}</radialGradient>`;
const blur = (id: string, d: number) => `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${d}"/></filter>`;
const img = (c: Its, x: number, y: number, s: number) => `<image x="${x}" y="${y}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid slice" xlink:href="${c.icon}"/>`;
/** Somebody seen from behind, sitting. `y` is where they sit. Drawn once in the light's colour and again in the dark, a little lower, so an edge is lit. */
const HEADS = {
  short: `<ellipse cx="0" cy="-86" rx="20" ry="23"/>`,
  bun: `<ellipse cx="0" cy="-85" rx="21" ry="23"/><circle cx="2" cy="-114" r="10"/>`,
  long: `<path d="M-23 -88a23 24 0 0 1 46 0c0 16 2 30 6 40h-58c4 -10 6 -24 6 -40Z"/>`,
  beanie: `<ellipse cx="0" cy="-84" rx="20" ry="22"/><path d="M-23 -86c0 -34 46 -34 46 0Z"/><circle cx="0" cy="-115" r="7"/>`,
  curly: `<circle cx="-13" cy="-88" r="14"/><circle cx="13" cy="-88" r="14"/><circle cx="0" cy="-100" r="16"/><circle cx="-14" cy="-76" r="10"/><circle cx="14" cy="-76" r="10"/><circle cx="0" cy="-82" r="18"/>`,
  cap: `<ellipse cx="0" cy="-84" rx="20" ry="22"/><path d="M-22 -86c0 -30 44 -30 44 0l18 3c2 5 -4 6 -8 6h-54Z"/>`,
};
const person = (x: number, y: number, s: number, head: keyof typeof HEADS, lean: number, rim: string, dark: string, by = 3) => { const b = `<path d="M-46 4c-4 -44 4 -62 36 -66v-10h20v10c32 4 40 22 36 66Z"/>${HEADS[head]}`, t = `translate(${x} ${y}) rotate(${lean}) scale(${s})`; return `<g transform="${t}" fill="${rim}">${b}</g><g transform="translate(0 ${by}) ${t}" fill="${dark}">${b}</g>`; };
/** Cut the hill open. Up top a hatch is propped open and somebody is climbing down into a warm room with the icon on its wall. */
function den(c: Its) {
  const w = words(c, { x: 640, room: 490, high: 232, max: 172, middle: 328 }), S = 226, x = 252, y = 214, r = rand(23), m = x + S / 2;
  const stones = Array.from({ length: 34 }, () => [r(0, 1200), r(190, 625), r(5, 15), r(4, 8)]).filter(([X, Y]) => X < 600 || Y < w.top - 40 && X > 640).map((a) => a.map((n) => n.toFixed(0))).map(([X, Y, a, b]) => `<ellipse cx="${X}" cy="${Y}" rx="${a}" ry="${b}"/>`).join("");
  const room = "M70 256Q70 186 140 186H496Q566 186 566 256V560Q566 580 546 580H90Q70 580 70 560Z", G = "M0 140Q260 108 560 126T1200 122";
  const rungs = Array.from({ length: 10 }, (_, i) => `M124 ${150 + i * 40}h72`).join("");
  const climber = `<g transform="translate(160 292)"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-12 40L-20 66L-14 96" stroke="#1d2b4a" stroke-width="17"/><path d="M12 40L22 58L16 76" stroke="#263a61" stroke-width="17"/><path d="M-20 -14L-37 -26L-33 -58M20 -14L37 -8L33 -24" stroke="#b9553d" stroke-width="13"/></g><path d="M-22 96h18v10h-18ZM8 76h18v10H8Z" fill="#3a2119"/><path d="M-27 44V-8q0 -18 18 -18H9q18 0 18 18V44Q0 52 -27 44Z" fill="#d9694f"/><rect x="-17" y="-16" width="34" height="44" rx="11" fill="#1f5a55"/><rect x="-17" y="-16" width="34" height="18" rx="9" fill="#2e7a6d"/><circle cx="-33" cy="-62" r="7.500" fill="#e8b58c"/><circle cx="33" cy="-28" r="7.500" fill="#e8b58c"/><circle cy="-44" r="17" fill="#5a3322"/><path d="M-19 -44a19 20 0 0 1 38 0q-19 6 -38 0Z" fill="#f2c14e"/><circle cy="-66" r="6" fill="#fff0c0"/></g>`;
  const cat = `<g transform="translate(${m + 70} 485) scale(.86)"><path d="M-34 2q-4 -30 24 -32 34 -2 38 32Z" fill="#e09a55"/><circle cx="-20" cy="-18" r="15" fill="#e09a55"/><path d="M-33 -24l1 -17 13 9ZM-20 -32l13 -8 1 17Z" fill="#e09a55"/><path d="M26 -4q18 6 14 24" fill="none" stroke="#e09a55" stroke-width="8" stroke-linecap="round"/><path d="M-28 -17q3 3 6 0M-18 -17q3 3 6 0" stroke="#4a2a1e" stroke-width="2.500" fill="none" stroke-linecap="round"/></g>`;
  return `<defs>${lg("sky", [[0, "#081329"], [1, "#22607a"]])}${lg("earth", [[0, "#1b1512"], [0.45, "#0d0c0e"], [1, BG]])}${lg("room", [[0, "#6d412b"], [0.6, "#9c5f38"], [1, "#8a4f30"]])}${rg("lamp", [[0, "#ffe2a0", 0.8], [0.4, "#ffc870", 0.28], [1, "#ffc870", 0]])}${rg("spill", [[0, "#ffb96a", 0.24], [1, "#ffb96a", 0]])}${lg("beam", [[0, "#ffdf9c", 0], [1, "#ffdf9c", 0.55]])}${lg("dark", [[0, "#1a0e0a", 0.45], [0.3, "#1a0e0a", 0]])}${blur("b10", 10)}${blur("b5", 5)}<clipPath id="ic"><rect x="${x}" y="${y}" width="${S}" height="${S}" rx="30"/></clipPath><clipPath id="rm"><path d="${room}"/></clipPath></defs>
  <rect width="1200" height="170" fill="url(#sky)"/>${stars(3, 60, 0, 1200, 0, 96, [[420, 40, 8], [900, 52, 9]])}
  <path fill="#1a4d60" d="M0 130L300 110 420 74 520 108 640 88 780 120 920 60 1040 112 1120 84 1200 110V170H0Z"/><path fill="#5fa0a8" opacity=".35" d="M920 60L1040 112 980 104 958 118 934 92ZM420 74L520 108 462 102Z"/>
  ${pines([[26, 146, 92], [64, 144, 62], [508, 130, 58], [548, 132, 92], [590, 132, 66], [1108, 130, 80], [1150, 130, 104], [1186, 128, 70]], "#0b2a35", "#14404c")}
  <path fill="url(#earth)" d="${G}V630H0Z"/><g fill="#2a201b">${stones}</g><ellipse cx="318" cy="390" rx="480" ry="330" fill="url(#spill)"/>
  <path fill="#1f5242" d="${G}V146Q860 160 560 150T0 164Z"/><path fill="#3b7a5a" d="${G}V130Q860 136 560 136T0 150Z"/>
  <path d="${room}" fill="none" stroke="#2b1d16" stroke-width="30"/><path d="M104 122h112v80H104Z" fill="#2b1d16"/><path d="M114 122h92v90h-92Z" fill="#6d412b"/><path fill="url(#beam)" d="M78 0h164l-36 124h-92Z" filter="url(#b5)"/>
  <path d="${room}" fill="url(#room)"/><g clip-path="url(#rm)"><path stroke="#5c3421" stroke-width="3" opacity=".55" d="M232 180V520M314 180V520M396 180V520M478 180V520M150 212V520"/><rect x="70" y="186" width="500" height="394" fill="url(#dark)"/><path fill="#3f241a" d="M60 522h520v70H60Z"/><path fill="#c98a56" opacity=".55" d="M60 522h520v4H60Z"/><circle cx="522" cy="352" r="190" fill="url(#lamp)"/><ellipse cx="390" cy="548" rx="150" ry="13" fill="#8f4a35"/><ellipse cx="390" cy="546" rx="118" ry="8" fill="#b9604a"/></g>
  <path d="M124 116V536M196 116V536" stroke="#e0ac7a" stroke-width="8" stroke-linecap="round"/><path d="${rungs}" stroke="#c98d5c" stroke-width="7"/>
  <path fill="#7d5338" d="M212 116L268 26l15 9 -56 90Z"/><path fill="#b98359" d="M212 116L268 26l5 3 -56 90Z"/><rect x="96" y="114" width="128" height="15" rx="4" fill="#5a3c2a"/><rect x="96" y="114" width="128" height="4" rx="2" fill="#c79068"/>
  ${climber}
  <rect x="${x - 10}" y="${y}" width="${S + 28}" height="${S + 24}" rx="42" fill="#1a0e0a" opacity=".55" filter="url(#b10)"/><rect x="${x - 15}" y="${y - 15}" width="${S + 30}" height="${S + 30}" rx="45" fill="#2e1a14"/><rect x="${x - 6}" y="${y - 6}" width="${S + 12}" height="${S + 12}" rx="36" fill="${CREAM}"/><g clip-path="url(#ic)">${img(c, x, y, S)}</g>
  <path d="M524 380V524" stroke="#2e1d15" stroke-width="6"/><path fill="#ffe7ae" d="M504 322h40l16 58h-72Z"/><path fill="#fff6dc" d="M504 322h16l-8 58h-24Z"/><ellipse cx="524" cy="526" rx="24" ry="5" fill="#2e1d15"/>
  <g><rect x="${m - 100}" y="478" width="200" height="50" rx="20" fill="#1f5a55"/>${cat}<rect x="${m - 108}" y="502" width="216" height="36" rx="15" fill="#2e7a6d"/><rect x="${m - 120}" y="488" width="34" height="54" rx="16" fill="#3c9080"/><rect x="${m + 86}" y="488" width="34" height="54" rx="16" fill="#3c9080"/></g>
  ${w.body}${logo(640, 574, 56)}`;
}
/** The icon is the sail. A friend at the bow is waving. */
function boat(c: Its) {
  const w = words(c, { x: 72, room: 800, high: 170, max: 158, lines: 2, bottom: 572, gap: 30, size: 46 });
  const S = 250, cx = 800, H = 342, x = cx - S / 2, y = 40, D = "#0d0a1c", R = "#ffc58a";
  const sail = `M${x} ${y}h${S}q16 ${S * 0.55} -3 ${S}q-${S / 2} -20 -${S - 6} 0q-19 -${S * 0.45} -3 -${S}Z`;
  const boat = `<path d="M${cx} 12V${H - 20}" stroke="#4a3120" stroke-width="11"/><path d="M${cx + 4} 14q34 -4 56 8 -24 12 -56 10Z" fill="#f0917a"/>
    <path d="${sail}" fill="none" stroke="${CREAM}" stroke-width="18" stroke-linejoin="round"/><g clip-path="url(#ic)">${img(c, x - 8, y - 2, S + 18)}<path d="${sail}" fill="url(#bil)"/></g><path d="M${x - 22} ${y - 5}H${x + S + 22}" stroke="#4a3120" stroke-width="12" stroke-linecap="round"/><path d="M${x - 20} ${y - 8}H${x + S + 20}" stroke="#a8754e" stroke-width="3" stroke-linecap="round"/>
    ${person(cx - 176, H - 22, 0.74, "bun", 3, R, D)}<g transform="translate(${cx - 176} ${H - 22})"><path d="M-26 -32L-52 -46L-50 -84" fill="none" stroke="${R}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><circle cx="-50" cy="-89" r="8.500" fill="${R}"/><path d="M-24 -29L-50 -43L-48 -81" fill="none" stroke="${D}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><circle cx="-48" cy="-86" r="8.500" fill="${D}"/></g>${person(cx + 160, H - 22, 0.74, "cap", -2, R, D)}${person(cx + 222, H - 26, 0.7, "curly", -4, R, D)}
    <path d="M${cx - 270} ${H - 66}Q${cx - 236} ${H - 34} ${cx - 150} ${H - 34}H${cx + 180}Q${cx + 260} ${H - 36} ${cx + 286} ${H - 58}Q${cx + 270} ${H + 26} ${cx + 200} ${H + 30}H${cx - 170}Q${cx - 240} ${H + 22} ${cx - 270} ${H - 66}Z" fill="url(#hull)"/><path d="M${cx - 270} ${H - 66}Q${cx - 236} ${H - 34} ${cx - 150} ${H - 34}H${cx + 180}Q${cx + 260} ${H - 36} ${cx + 286} ${H - 58}" fill="none" stroke="#e0a56f" stroke-width="7" stroke-linecap="round"/><path d="M${cx - 246} ${H - 16}Q${cx} ${H - 2} ${cx + 266} ${H - 12}M${cx - 228} ${H + 8}Q${cx} ${H + 18} ${cx + 246} ${H + 10}" fill="none" stroke="#2e1a18" stroke-width="3" opacity=".7"/>
    <circle cx="${cx - 300}" cy="${H - 88}" r="76" fill="url(#lamp)"/><path d="M${cx - 268} ${H - 62}Q${cx - 282} ${H - 122} ${cx - 300} ${H - 116}v8" fill="none" stroke="#2e1a18" stroke-width="5" stroke-linecap="round"/><path fill="#2e1a18" d="M${cx - 312} ${H - 100}l12 -9 12 9Z"/><rect x="${cx - 309}" y="${H - 100}" width="18" height="24" rx="4" fill="#ffe7ae"/><rect x="${cx - 311}" y="${H - 78}" width="22" height="5" rx="2" fill="#2e1a18"/>`;
  return `<defs>${lg("sky", [[0, "#0d0b22"], [0.5, "#2c1c48"], [0.8, "#74385c"], [1, "#d3795f"]])}${lg("sea", [[0, "#7c3f5c"], [0.1, "#3b2148"], [0.38, "#120d22"], [1, BG]])}${lg("hull", [[0, "#8d4d36"], [1, "#3b1f20"]])}${lg("bil", [[0, "#05080e", 0.2], [0.2, "#fff", 0.1], [0.55, "#fff", 0], [1, "#05080e", 0.28]], 0, 0, 1, 0)}${rg("lamp", [[0, "#ffcf7d", 0.75], [0.4, "#ffb96a", 0.2], [1, "#ffb96a", 0]])}${rg("sun", [[0, "#ffc58a", 0.6], [0.5, "#f0917a", 0.2], [1, "#f0917a", 0]])}${lg("fade", [[0, "#fff", 0.55], [1, "#fff", 0]])}${blur("b3", 3)}
  <clipPath id="ic"><path d="${sail}"/></clipPath><mask id="m" maskUnits="userSpaceOnUse" x="0" y="${H}" width="1200" height="300"><rect y="${H + 16}" width="1200" height="108" fill="url(#fade)"/></mask></defs>
  <rect width="1200" height="${H}" fill="url(#sky)"/>${stars(5, 80, 0, 1200, 0, 220, [[150, 70, 9], [430, 110, 7], [1090, 60, 8]], w)}<ellipse cx="${cx}" cy="${H}" rx="620" ry="230" fill="url(#sun)"/>
  <path fill="#54305c" d="M0 ${H}V270L90 210 160 262 260 190 350 268 420 240 520 310 640 290 760 ${H}ZM900 ${H}L1010 268 1090 300 1200 226V${H}Z"/><path fill="#c06a62" opacity=".45" d="M260 190L350 268 314 262 290 288 272 240ZM90 210L160 262 124 256ZM1200 226L1090 300 1150 288Z"/>
  ${pines(Array.from({ length: 30 }, (_, i) => [i * 42 + ((i * 29) % 17), H + 2, 22 + ((i * 47) % 30)]), "#23163a", "#3a2148")}
  <rect y="${H}" width="1200" height="${630 - H}" fill="url(#sea)"/><g mask="url(#m)"><g transform="translate(0 ${2 * H + 44}) scale(1 -1)" filter="url(#b3)">${boat}</g></g>
  <g fill="#ffc58a">${Array.from({ length: 20 }, (_, i) => i).filter((i) => H + 8 + ((i * 31) % 62) < w.top - 12 || (i * 173) % 1180 > w.right + 20).map((i) => `<rect x="${(i * 173) % 1180}" y="${H + 8 + ((i * 31) % 62)}" width="${40 + ((i * 37) % 80)}" height="2.500" rx="1.200" opacity="${0.3 - ((i * 31) % 62) / 260}"/>`).join("")}</g>
  ${boat}<path d="M${cx - 236} ${H + 31}H${cx + 250}" stroke="#ffc58a" stroke-width="3" stroke-linecap="round" opacity=".55"/>
  ${w.body}${logo(1200 - 72 - 136, 572, 68)}`;
}
/** The icon thrown on a sheet between two pines, friends on a log in front of it, and a place left on the log. */
function film(c: Its) {
  const { h, s } = hue(c.icon), g = hsl(h, s, 0.72), deep = mix("#0a1a30", hsl(h, s * 0.7, 0.13), 0.3), mid = mix("#143a52", hsl(h, s * 0.7, 0.24), 0.35), ground = mix("#07141f", hsl(h, s * 0.6, 0.08), 0.4);
  const w = words(c, { x: 72, room: 548, high: 300, max: 176, middle: 268 });
  const S = 316, x = 742, y = 76, dark = mix(ground, BG, 0.35), sag = `M${x} ${y}Q${x + S / 2} ${y + 9} ${x + S} ${y}Q${x + S - 7} ${y + S / 2} ${x + S} ${y + S}Q${x + S / 2} ${y + S - 9} ${x} ${y + S}Q${x + 7} ${y + S / 2} ${x} ${y}Z`;
  const M = 13, hem = `M${x - M} ${y - M}Q${x + S / 2} ${y - M + 9} ${x + S + M} ${y - M}Q${x + S + M - 7} ${y + S / 2} ${x + S + M} ${y + S + M}Q${x + S / 2} ${y + S + M - 9} ${x - M} ${y + S + M}Q${x - M + 7} ${y + S / 2} ${x - M} ${y - M}Z`;
  const bulbs = Array.from({ length: 11 }, (_, i) => { const t = (i + 0.5) / 11, X = -20 + t * 690, Y = 24 + 4 * 34 * t * (1 - t) + 10 * t; return [X, Y]; });
  return `<defs>${lg("sky", [[0, BG], [0.55, deep], [1, mid]])}${rg("glow", [[0, g, 0.5], [0.4, g, 0.17], [1, g, 0]])}${rg("pool", [[0, g, 0.55], [0.6, g, 0.14], [1, g, 0]])}${rg("bulb", [[0, "#ffcf7d", 0.5], [0.35, "#ffb96a", 0.17], [1, "#ffb96a", 0]])}${lg("land", [[0, ground], [1, BG]])}${lg("fold", [[0, "#fff", 0.1], [0.12, "#fff", 0], [0.88, "#05080e", 0], [1, "#05080e", 0.22]], 0, 0, 1, 0)}<clipPath id="ic"><path d="${sag}"/></clipPath></defs>
  <rect width="1200" height="630" fill="url(#sky)"/>${stars(19, 70, 0, 1200, 70, 380, [[1150, 150, 7]], w)}
  ${pines(Array.from({ length: 26 }, (_, i) => [i * 48 + ((i * 37) % 19), 512 + ((i * 13) % 9), 70 + ((i * 53) % 60)]), mix(deep, BG, 0.25), mix(mid, deep, 0.6))}
  <circle cx="900" cy="236" r="440" fill="url(#glow)"/>
  
  ${[[676, 640, 622, -3], [1128, 640, 606, 3]].map(([X, Y, T, d]) => { const rim = mix(dark, g, 0.4); return `${pines([[X, Y, T]], rim, rim)}<g transform="translate(${d} 1.500)">${pines([[X, Y, T]], dark, mix(dark, mid, 0.12), d < 0 ? "lit" : "dim")}</g>`; }).join("")}
  <path fill="url(#land)" d="M0 512Q600 476 1200 508V630H0Z"/><ellipse cx="900" cy="520" rx="390" ry="60" fill="url(#pool)"/>

  <path d="M676 48L${x - M + 6} ${y - M + 6}M1128 48L${x + S + M - 6} ${y - M + 6}M684 432L${x - M + 6} ${y + S + M - 6}M1120 432L${x + S + M - 6} ${y + S + M - 6}" stroke="#d9cfae" stroke-width="3.500"/>
  <path d="${hem}" fill="${CREAM}"/><g clip-path="url(#ic)">${img(c, x - 2, y - 2, S + 4)}<path d="${sag}" fill="url(#fold)"/></g>
  ${person(772, 536, 0.98, "curly", 2, g, dark)}${person(858, 536, 0.92, "beanie", -3, g, dark)}${person(1030, 536, 1, "bun", -2, g, dark)}
  <ellipse cx="904" cy="566" rx="230" ry="12" fill="#000" opacity=".45"/><rect x="706" y="527" width="396" height="34" rx="17" fill="${mix(g, dark, 0.5)}"/><rect x="706" y="530" width="396" height="34" rx="17" fill="${mix(dark, "#3a2a22", 0.5)}"/><ellipse cx="1088" cy="547" rx="12" ry="16" fill="#6e5140"/><ellipse cx="1088" cy="547" rx="6" ry="9" fill="none" stroke="#3a2a22" stroke-width="2"/>
  <path d="M-20 24Q325 102 676 34" fill="none" stroke="#000" stroke-width="3" opacity=".7"/>${bulbs.map(([X, Y]) => `<circle cx="${X.toFixed(1)}" cy="${(Y + 9).toFixed(1)}" r="34" fill="url(#bulb)"/><circle cx="${X.toFixed(1)}" cy="${(Y + 9).toFixed(1)}" r="6.500" fill="#ffe2a3"/>`).join("")}
  ${w.body}${logo(72, 574, 56)}`;
}
/** An iron arm off the side of a cabin, the icon on the board, one lamp over it. */
function porch(c: Its) {
  const w = words(c, { x: 72, room: 560, high: 300, max: 176, middle: 262 });
  const S = 296, x = 872 - S / 2, y = 208, F = 24;
  const chain = (cx: number) => Array.from({ length: 4 }, (_, i) => i % 2 ? `<path d="M${cx} ${140 + i * 13}v17" stroke="#39445a" stroke-width="6" stroke-linecap="round"/>` : `<rect x="${cx - 6}" y="${138 + i * 13}" width="12" height="19" rx="6" fill="none" stroke="#5b6880" stroke-width="4"/>`).join("");
  const bush = `<g fill="#143c36"><circle cx="1108" cy="612" r="42"/><circle cx="1162" cy="580" r="54"/><circle cx="1204" cy="600" r="50"/><circle cx="1066" cy="632" r="28"/></g><g fill="#1f5242"><circle cx="1114" cy="606" r="31"/><circle cx="1168" cy="572" r="42"/><circle cx="1072" cy="628" r="19"/></g><g fill="#2f6f54"><circle cx="1156" cy="556" r="23"/><circle cx="1108" cy="596" r="16"/><circle cx="1192" cy="584" r="18"/></g><g fill="#f0917a"><circle cx="1140" cy="572" r="5.500"/><circle cx="1176" cy="548" r="5.500"/><circle cx="1096" cy="608" r="5.500"/><circle cx="1182" cy="604" r="5.500"/></g><g fill="#ffe0b0"><circle cx="1160" cy="596" r="4"/><circle cx="1126" cy="614" r="4"/><circle cx="1190" cy="566" r="4"/></g>`;
  return `<defs>${lg("sky", [[0, "#060b17"], [0.6, "#0a1a2e"], [1, "#123a4c"]])}${lg("wood", [[0, "#a8754e"], [0.5, "#7d5338"], [1, "#4f3323"]])}${lg("wall", [[0, "#7a5239"], [0.55, "#5a3b2a"], [1, "#2a1c17"]])}${lg("cone", [[0, "#ffdf9c", 0.5], [1, "#ffcf7d", 0]])}${rg("glow", [[0, "#ffcf7d", 0.34], [0.45, "#ffb96a", 0.1], [1, "#ffb96a", 0]])}${lg("sheen", [[0, "#fff3d0", 0.22], [0.4, "#fff3d0", 0], [1, "#05080e", 0.22]])}${lg("shade", [[0, "#2e7a6d"], [1, "#174a47"]])}${lg("bot", [[0, BG, 0], [1, BG, 0.85]])}${blur("b18", 18)}
  <clipPath id="ic"><rect x="${x}" y="${y}" width="${S}" height="${S}" rx="34"/></clipPath></defs>
  <rect width="1200" height="630" fill="url(#sky)"/>${stars(7, 80, 0, 1100, 0, 420, [[640, 70, 9], [300, 60, 7]], w)}
  <path fill="#0f3142" d="M0 566L90 540 200 566 330 500 400 536 512 440 602 520 660 488 760 566 900 530 1010 580 1200 520V630H0Z"/><path fill="#2a6473" opacity=".5" d="M512 440L602 520 562 510 544 538 526 480ZM330 500L400 536 366 534Z"/>
  <path fill="#0a2230" d="M0 590q200 -40 480 -14t720 -10V630H0Z"/>${pines([[610, 604, 70], [650, 610, 104], [700, 612, 76], [748, 616, 120], [806, 620, 84], [560, 602, 52]], "#071a27", "#0c2a39")}
  <circle cx="872" cy="300" r="400" fill="url(#glow)"/>
  <g><path fill="url(#wall)" d="M1112 0h88v630h-88Z"/><path stroke="#34221a" stroke-width="4" d="M1112 62h88M1112 124h88M1112 186h88M1112 248h88M1112 310h88M1112 372h88M1112 434h88M1112 496h88M1112 558h88"/><path fill="#8f6345" d="M1092 0h30v630h-30Z"/><path fill="#b98359" d="M1092 0h6v630h-6Z"/><path fill="url(#bot)" d="M1088 200h112v430h-112Z"/></g>
  <path d="M1096 34H927q-55 0 -55 26" fill="none" stroke="#10151f" stroke-width="10"/><path d="M1096 31H927q-58 0 -58 26" fill="none" stroke="#5b6880" stroke-width="2.500"/>
  <path fill="url(#cone)" d="M836 92h72l110 330H726Z"/>
  <g fill="none" stroke-linecap="round"><path d="M1094 134H706q-24 0 -24 -22 0 -18 17 -18 13 0 13 12" stroke="#1d2534" stroke-width="13"/><path d="M1094 246C1080 180 1040 144 970 138" stroke="#10151f" stroke-width="10"/><path d="M1090 129H706q-19 0 -19 -17" stroke="#77869f" stroke-width="3"/><path d="M1086 226C1074 180 1040 150 990 142" stroke="#4a566c" stroke-width="2.500"/></g><rect x="1084" y="108" width="14" height="160" rx="5" fill="#10151f"/><rect x="1084" y="108" width="4" height="160" rx="2" fill="#4a566c"/>
  <g transform="rotate(-2.200 872 134)">${chain(780)}${chain(964)}
    <rect x="${x - F + 12}" y="${y - F + 18}" width="${S + 2 * F}" height="${S + 2 * F}" rx="56" fill="#000" opacity=".5" filter="url(#b18)"/>
    <rect x="${x - F + 7}" y="${y - F + 8}" width="${S + 2 * F}" height="${S + 2 * F}" rx="56" fill="#2e1d15"/>
    <rect x="${x - F}" y="${y - F}" width="${S + 2 * F}" height="${S + 2 * F}" rx="56" fill="url(#wood)"/><rect x="${x - F + 2}" y="${y - F + 2}" width="${S + 2 * F - 4}" height="${S + 2 * F - 4}" rx="54" fill="none" stroke="#e0ac7a" stroke-width="3" opacity=".7"/><path d="M${x + 34} ${y - F + 5}H${x + S - 34}" stroke="#ffe7ae" stroke-width="7" stroke-linecap="round" opacity=".75"/>
    <rect x="${x - 7}" y="${y - 7}" width="${S + 14}" height="${S + 14}" rx="41" fill="${CREAM}"/><g clip-path="url(#ic)">${img(c, x, y, S)}<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="url(#sheen)"/></g>
    ${[780, 964].map((q) => `<circle cx="${q}" cy="${y - 15}" r="5" fill="#10151f"/>`).join("")}</g>
  <g transform="translate(-33)"><path fill="url(#shade)" d="M888 58h34q4 0 5 5 6 22 30 34H853q24 -12 30 -34 1 -5 5 -5Z"/><path fill="#5fb39c" d="M888 58h8q-8 24 -30 39h-13q24 -12 30 -34 1 -5 5 -5Z" opacity=".6"/><ellipse cx="905" cy="98" rx="30" ry="8" fill="#fff0c0"/></g><circle cx="872" cy="104" r="120" fill="url(#glow)"/>
  ${bush}
  ${w.body}${logo(72, 574, 56)}`;
}
/** They take turns, in this order. */
export const scenes = [den, boat, film, porch];
