// A drawn profile picture for each person: flat shapes that still read at 20 pixels.
import type { Who } from "./data";

type Face = { bg: string; skin: string; hair: string; top: string; lip?: string; brow?: string; back?: string; front: string; extra?: string; mouth?: string; neck?: string };
const shade = "rgba(20,10,30,.16)";
const glasses = (c: string) => `<g fill="rgba(255,255,255,.14)" stroke="${c}" stroke-width="1.3"><circle cx="27" cy="28.6" r="4"/><circle cx="37" cy="28.6" r="4"/><path d="M31 28.2q1-.8 2 0" fill="none"/></g>`;
const curls = (pts: [number, number, number][], c: string) => `<g fill="${c}">${pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`;

const faces: Record<string, Face> = {
  noah: {
    bg: "#5f86a8", skin: "#eebd98", hair: "#4a3224", top: "#26384d",
    front: `<path fill="#4a3224" d="M19.6 28C17.4 14 24 8.6 33 8.8 43 9 47 16 44.4 28 43.8 23 42.4 20.4 39.6 18.6 34 20.6 27 20 23.4 18.6 21.2 20.6 20.2 24 19.6 28Z"/>`,
    extra: `<path fill="#4a3224" opacity=".34" d="M21 30c.4 8 5 12.6 11 12.6S42.600 38 43 30c-1.4 4-3 4.6-5 4-3-1.4-9-1.4-12 0-2 .6-3.6 0-5-4Z"/><path fill="#1b2a3b" d="M22 47q10 9 20 0l3 2q-13 13-26 0Z"/>`,
  },
  mia: {
    bg: "#e0a24e", skin: "#f6cfae", hair: "#2a1d2b", top: "#7a3b56", lip: "#b8484f",
    back: `<path fill="#2a1d2b" d="M16.500 41C13.500 20 20 8 32 8s18.500 12 15.5 33c-3 2.4-7 2.4-9 1H25.500c-2 1.4-6 1.4-9-1Z"/>`,
    front: `<path fill="#2a1d2b" d="M20 27.5C19.500 15 25 11 32 11s12.500 4 12 16.5C43 24.5 42 23 41 22.6 35 24 29 24 23 22.6 22 23 21 24.5 20 27.5Z"/>`,
  },
  jonah: {
    bg: "#86a58a", skin: "#8a5638", hair: "#1c1514", top: "#e8dcc0", brow: "#1c1514", lip: "#5f2f26",
    front: `<path fill="#1c1514" d="M20 25C17 11 25 6.5 32 6.5S47 11 44 25C43.400 20.5 42 18.5 39.5 17.6 35 16.6 29 16.6 24.5 17.6 22 18.5 20.6 20.5 20 25Z"/>`,
    extra: glasses("#1d1a1a"),
  },
  priya: {
    bg: "#b5667a", skin: "#bd7d54", hair: "#21151a", top: "#e6b450", lip: "#8e3340", brow: "#21151a",
    back: `<path fill="#21151a" d="M17 50C11 36 14 8 32 8s21 28 15 42c-4 3-8 2-9-2H26c-1 4-5 5-9 2Z"/>`,
    front: `<path fill="#21151a" d="M19.600 30C18.500 16 25 10.5 32 11c-1 7-6 11-12.4 19ZM44.400 30C45.500 16 39 10.5 32 11c1 7 6 11 12.4 19Z"/>`,
    extra: `<g fill="#f3cf6b"><circle cx="20.6" cy="36" r="1.5"/><circle cx="43.4" cy="36" r="1.5"/></g>`,
  },
  tom: {
    bg: "#5b6f9e", skin: "#f5c6a5", hair: "#b8562a", top: "#3f6b4d", brow: "#9a4420",
    front: curls([[21, 20, 4.5], [24.5, 14.5, 5], [31, 11.8, 5.2], [37.5, 13, 5], [42, 18, 4.8], [43.5, 22.5, 3], [20, 24, 2.8]], "#b8562a"),
    extra: `<path fill="#b8562a" d="M20.600 29C20.400 39 25 45 32 45s11.600-6 11.4-16c-1.4 4-3 5.4-5 4.4-3-1.6-9.8-1.6-12.8 0-2 1-3.6-.4-5-4.4Z"/>`,
    mouth: `<path fill="#fff" d="M28.300 35.6h7.400q-.8 3.6-3.7 3.6t-3.7-3.6Z"/>`,
  },
  kai: {
    bg: "#4f9a94", skin: "#eac197", hair: "#17171c", top: "#d8d5cc", brow: "#17171c",
    back: `<path fill="#17171c" d="M18.500 33c-1-8 1-13 3-14h21c2 1 4 6 3 14l-3 1h-21Z"/>`,
    front: `<path fill="#d9643c" d="M18.600 22C18 11 24 6.5 32 6.5S46 11 45.4 22Z"/><path fill="#b94e2b" d="M17.600 19.5q14.400-3.6 28.8 0v5q-14.4-3.6-28.8 0Z"/>`,
  },
  sam: {
    bg: "#c96a4c", skin: "#d8a077", hair: "#6b4327", top: "#f0e6d2", lip: "#a0483f",
    back: `<circle cx="32" cy="7.5" r="5.5" fill="#5b3820"/>`,
    front: `<path fill="#6b4327" d="M19.800 28C18 14 25 9.5 32 9.5S46 14 44.2 28C43 21.5 39 17.5 32 17.3 25 17.5 21 21.5 19.8 28Z"/>`,
    extra: `<g fill="none" stroke="#f0cd72" stroke-width="1.2"><circle cx="20.4" cy="36" r="2"/><circle cx="43.6" cy="36" r="2"/></g>`,
  },
  ellie: {
    bg: "#7f79b4", skin: "#f8d3b8", hair: "#dcab5c", top: "#3c6e80", lip: "#bd5a58", brow: "#a97a38",
    back: `<path fill="#c9964a" d="M16 45C10 34 15 8.5 32 8.5S54 34 48 45c-3 3.4-7 2-8.5-1h-15c-1.5 3-5.5 4.4-8.5 1Z"/>`,
    front: `<path fill="#dcab5c" d="M19.400 30C17.500 15 26 10 33 10.5 43 11 46 18 44.6 30 43 23 39 19.5 35.5 16.5 32 21 25 23 19.4 30Z"/>`,
  },
  mum: {
    bg: "#8fa06a", skin: "#efc09c", hair: "#a49c98", top: "#8b4a66", lip: "#b14d4d", brow: "#7d7470",
    back: `<path fill="#8b8380" d="M17 38C13 20 20 8 32 8s19 12 15 30c-3 2-6 1-7-1H24c-1 2-4 3-7 1Z"/>`,
    front: `<path fill="#a49c98" d="M19.600 28C18 15 25 10 32 10s14 5 12.4 18C42.500 22 38 18 29 16.5 26 20 22 22 19.6 28Z"/>`,
    extra: glasses("#6b2f45"),
  },
  leo: {
    bg: "#e2c25c", skin: "#f3c49f", hair: "#5a3a22", top: "#c4483c",
    front: `<path fill="#5a3a22" d="M19.400 28C16.500 17 21 10 27 10.5 28 8 33 7.5 35 9.5 42 8.5 47.5 17 44.6 28 44 24.5 43 22.5 41.5 21.5L38 23.5 35.5 20.5 31.5 24 28.5 20.5 24.5 23.5 22.5 21.5C21 22.5 20 25 19.4 28Z"/>`,
    extra: `<g fill="#c98a60"><circle cx="25" cy="33" r=".6"/><circle cx="27" cy="33.8" r=".6"/><circle cx="37" cy="33.8" r=".6"/><circle cx="39" cy="33" r=".6"/></g>`,
    mouth: `<path fill="#fff" d="M27.500 35.4h9q-1 4-4.5 4t-4.5-4Z"/>`,
  },
};

/** Hair for somebody new. H is its colour, S a darker one of it, T the colour of what they wear. */
const styles: { front: string; back?: string; bare?: boolean }[] = [
  ...["priya", "leo", "jonah", "mia", "noah", "ellie", "mum"].map((k) => { const f = faces[k], own = (s?: string) => s?.replaceAll(f.hair, "H").replace(/#(c9964a|8b8380)/g, "S"); return { front: own(f.front)!, back: own(f.back) }; }),
  // Short curls.
  { front: curls([[21, 20, 4.5], [24.5, 14.5, 5], [31, 11.8, 5.2], [37.5, 13, 5], [42, 18, 4.8], [43.5, 22.5, 3], [20, 24, 2.8]], "H") },
  // A big round one.
  { back: curls([[32, 20, 17], [16.5, 25, 6.5], [47.5, 25, 6.5], [19, 14, 7], [45, 14, 7], [27, 8.5, 6], [38, 8.5, 6]], "H"), front: curls([[22, 19, 3.8], [26.5, 15.8, 4], [32, 14.8, 4], [37.5, 15.8, 4], [42, 19, 3.8]], "H") },
  // Long curls.
  { back: curls([[32, 15, 12], [20, 18, 7], [44, 18, 7], [16.5, 27, 6], [47.5, 27, 6], [16, 36, 6], [48, 36, 6], [19, 44, 5.5], [45, 44, 5.5]], "S"), front: curls([[21, 22, 3.8], [23.5, 16.5, 4.5], [29, 13, 4.8], [35.5, 13, 4.8], [40.5, 16.5, 4.5], [43, 22, 3.8]], "H") },
  // Up in a bun.
  { back: `<circle cx="32" cy="8.5" r="6" fill="S"/><path fill="none" stroke="H" stroke-width="1.2" stroke-linecap="round" d="M28.500 7.5q3-3 6.5-1"/>`, front: `<path fill="H" d="M19.800 28C18 14 25 9.5 32 9.5S46 14 44.2 28C43 21.5 39 17.5 32 17.3 25 17.5 21 21.5 19.8 28Z"/>` },
  // Two buns.
  { back: `<circle cx="20" cy="11.5" r="6" fill="S"/><circle cx="44" cy="11.5" r="6" fill="S"/>`, front: `<path fill="H" d="M19.500 28C17.500 14 25 9 32 9S46.500 14 44.5 28C43.500 21 39 18 32 13.5 25 18 20.5 21 19.5 28Z"/>` },
  // A ponytail.
  { back: `<path fill="S" d="M40 9c9-3 15 3 14 13-.6 7-2 12-6 17 1-7-1-14-4-18Z"/>`, front: `<path fill="H" d="M19.600 27C17.800 13 25 8.5 32.5 8.8 41 9 46 15 44.5 27 43 20.5 39.5 17 35 15.5 30 19 23.5 20 19.6 27Z"/><path fill="T" d="M41.500 8.5l4 3.5-2.5 3-4-3.5Z"/>` },
  // Two braids.
  { back: `<g fill="S"><ellipse cx="17.5" cy="35" rx="4" ry="4.5"/><ellipse cx="16.8" cy="42" rx="3.6" ry="4.2"/><ellipse cx="16.5" cy="48.5" rx="3.1" ry="3.8"/><ellipse cx="46.5" cy="35" rx="4" ry="4.5"/><ellipse cx="47.2" cy="42" rx="3.6" ry="4.2"/><ellipse cx="47.5" cy="48.5" rx="3.1" ry="3.8"/><path d="M17 36C13 20 20 8 32 8s19 12 15 28Z"/></g>`, front: `<path fill="H" d="M19.500 30C18 16 24.5 10.3 32 10.5c-.6 5-5 10-12.5 19.5ZM44.500 30C46 16 39.5 10.3 32 10.5c.6 5 5 10 12.5 19.5Z"/>` },
  // Cropped close.
  { front: `<path fill="H" d="M20.200 25.5C18.600 13.5 25 10 32 10s13.400 3.5 11.8 15.5C43 20.5 41.5 18.4 39 17.6q-7-1.8-14 0C22.500 18.4 21 20.5 20.2 25.5Z"/>` },
  // Swept up, short at the sides.
  { front: `<path fill="S" d="M20 27C19 19 20.5 15.5 24 14h16c3.500 1.5 5 5 4 13-.6-4-1.6-6-3-7H23c-1.4 1-2.4 3-3 7Z"/><path fill="H" d="M21.500 18.5C20 12 23 6 31 5.5c4-.3 6 1 8 .3 6 2.2 6 8.7 3.5 12.7C38 16 35 16.5 31 17.5s-6.5 1.5-9.5 1Z"/>` },
  // A short cut with a side fringe.
  { back: `<path fill="S" d="M18.500 34C16 18 22 9 32 9s16 9 13.5 25l-3 2h-21Z"/>`, front: `<path fill="H" d="M19.300 31C17 15 24 8.5 33 8.8 43 9 47 17 44.8 31 44 26 43.5 23 42 20.5 36 21.5 29 19.5 26.5 15.5 25.5 21 22 24.5 19.3 31Z"/>` },
  // Locs, tied back at the top.
  { back: `<g stroke="H" stroke-width="4.2" stroke-linecap="round"><path d="M19 20Q14 32 16.5 45M45 20Q50 32 47.5 45M22.500 16Q17 30 21.5 47M41.500 16Q47 30 42.5 47" fill="none"/></g>`, front: `<path fill="H" d="M19.800 27C18 13.5 25 9 32 9s14 4.5 12.2 18C43 21 40 18 36.5 17L32 19l-4.5-2C24 18 21 21 19.8 27Z"/><path fill="none" stroke="S" stroke-width="1.2" stroke-linecap="round" d="M25.500 11.5Q23 14.5 22 19M32 10v7M38.500 11.5Q41 14.5 42 19"/>` },
  // A knitted hat.
  { back: `<path fill="H" d="M18.500 34c-1-8 1-13 3-14h21c2 1 4 6 3 14l-3 2h-21Z"/>`, front: `<path fill="T" d="M18.600 21C18 11 24 7.5 32 7.5S46 11 45.4 21Z"/><path fill="#f6f1d9" opacity=".9" d="M17.600 18.8q14.400-3.6 28.8 0v4.800q-14.4-3.6-28.8 0Z"/>`, bare: true },
  // A headscarf.
  { back: `<path fill="T" d="M15.500 48C12 26 17 7 32 7s20 19 16.5 41q-16.5 9-33 0Z"/>`, front: `<path fill="T" d="M17.500 34C14.500 16 22 7.5 32 7.5S49.500 16 46.5 34C46 42 41 47 32 47.5 23 47 18 42 17.5 34ZM32 14c-7 0-10.5 5-10.5 12.5C21.500 36 26 42 32 42s10.500-6 10.5-15.5C42.500 19 39 14 32 14Z" fill-rule="evenodd"/><path fill="none" stroke="rgba(20,10,30,.18)" stroke-width="1.4" stroke-linecap="round" d="M20 37q3 8 12 9.5 8-.5 11.5-6M21 15q3.500-4.5 9-5.3"/>`, bare: true },
  // A cap.
  { back: `<path fill="H" d="M19 32c-1-7 0-12 2-13h22c2 1 3 6 2 13l-3 1h-20Z"/>`, front: `<path fill="T" d="M19 20.5C18.500 11 24 7.5 32 7.5S45.500 11 45 20.5q-13-3-26 0Z"/><path fill="rgba(20,10,30,.28)" d="M18.500 19.5Q32 15 45.5 19.5q4 1.3 5.5 4Q32 17.5 18 23Z"/><circle cx="32" cy="12.8" r="2.6" fill="#f6f1d9"/>`, bare: true },
];
/** What some people have on. */
const wears = [
  () => glasses("#2b2326"), () => glasses("#a8783a"),
  () => `<g fill="rgba(255,255,255,.14)" stroke="#2b2326" stroke-width="1.4"><rect x="22.8" y="25.3" width="8" height="6.6" rx="1.9"/><rect x="33.2" y="25.3" width="8" height="6.6" rx="1.9"/><path d="M30.800 27.8h2.400" fill="none"/></g>`,
  () => `<g fill="#f3cf6b"><circle cx="20.3" cy="35" r="1.5"/><circle cx="43.7" cy="35" r="1.5"/></g>`,
  () => `<g fill="none" stroke="#f0cd72" stroke-width="1.2"><circle cx="20.3" cy="35.5" r="2"/><circle cx="43.7" cy="35.5" r="2"/></g>`,
  (skin: string) => `<g fill="${deep(skin, 0.72)}"><circle cx="24.5" cy="33" r=".65"/><circle cx="26.6" cy="34" r=".65"/><circle cx="37.4" cy="34" r=".65"/><circle cx="39.5" cy="33" r=".65"/></g>`,
];
const mouths = [
  undefined, undefined,
  `<path fill="#fff" d="M28.200 35.6h7.600q-.8 3.8-3.8 3.8t-3.8-3.8Z"/>`,
  `<path fill="#7c2f35" d="M28.400 35.5h7.200q-.6 4.3-3.6 4.3t-3.6-4.3Z"/><path fill="#fff" d="M28.900 35.5h6.200v1.400h-6.2Z"/>`,
  `<path d="M29 36.8q3.600 1.6 6.4-1" fill="none" stroke="#8a4038" stroke-width="1.3" stroke-linecap="round"/>`,
];
/** Over the shoulders: a round neck, a collar, a hood, stripes, a shirt under a jumper. */
const necks = [
  (t: string) => `<path fill="none" stroke="${deep(t, 0.72)}" stroke-width="1.6" d="M25 46.8q7 7.5 14 0"/>`,
  (t: string) => `<path fill="${pale(t)}" d="M25.500 45.5l6.500 7-5.5 4.5-5-9ZM38.500 45.5l-6.5 7 5.5 4.5 5-9Z"/>`,
  (t: string) => `<path fill="${deep(t, 0.78)}" d="M20.500 48.5q2-4.5 5.5-3.8 6 7.8 12 0 3.5-.7 5.5 3.8-5.5 7.5-11.5 7.5t-11.5-7.5Z"/><path fill="none" stroke="${pale(t)}" stroke-width="1.1" stroke-linecap="round" d="M28.500 53.5v5M35.500 53.5v5"/>`,
  (t: string) => `<path fill="none" stroke="${pale(t)}" stroke-width="2.2" d="M12.500 52.5Q32 59 51.5 52.5M10 57.5Q32 64 54 57.5"/>`,
  (t: string) => `<path fill="#f6f1d9" d="M26 45.5q6 8 12 0l1.500 1.3-7.5 9-7.5-9Z"/><path fill="none" stroke="${deep(t, 0.72)}" stroke-width="1.2" d="M24.500 47l7.500 9 7.5-9"/>`,
];
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const deep = (c: string, by: number) => `rgb(${rgb(c).map((v) => Math.round(v * by)).join(",")})`;
const pale = (c: string) => `rgb(${rgb(c).map((v) => Math.round(v + (255 - v) * 0.45)).join(",")})`;

/** A portrait for somebody new: hair, skin, clothes and background picked by their id and the look they chose, so it never changes. */
function make(who: Who, look: number): Face {
  let s = 2166136261;
  for (const c of `${who} ${look}`) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0;
  s = Math.imul(s ^ (s >>> 15), 0x85ebca6b) >>> 0; s = ((s ^ (s >>> 13)) >>> 0) % 2147483646 + 1;
  const of = <T>(a: T[]) => { s = (s * 16807) % 2147483647; return a[Math.floor((s / 2147483647) * a.length)]; };
  of([0]); of([0]);
  const bgs = ["#6f8fa8", "#b98a55", "#7d9a74", "#a2708f", "#5d8f92", "#8b7bb0", "#c07a5c", "#d3a94f", "#5f78a8", "#b5667a", "#4f9a94"], skins = ["#f6cfae", "#f2c7a4", "#eebd98", "#d9a47c", "#c98d63", "#b77a52", "#9a6241", "#7d4d33", "#643f2c"], tops = ["#26384d", "#7a3b56", "#3f6b4d", "#e6d9bd", "#c4583c", "#41407a", "#2f7280", "#e0b04e", "#8c4a3a"], hairs = ["#1f1820", "#2a1d2b", "#3b2a22", "#5a3a22", "#8a5a34", "#a8502c", "#c98f45", "#dcab5c", "#6d6a70", "#b9b2ac"];
  const style = of(styles), skin = of(skins), dark = skins.indexOf(skin) > 4, hair = of(dark ? hairs.slice(0, skins.indexOf(skin) > 6 ? 2 : 4) : hairs), fair = hair === "#c98f45" || hair === "#dcab5c", bg = of(bgs.filter((b) => !fair || (b !== "#b98a55" && b !== "#d3a94f" && b !== "#c07a5c")));
  const top = of(tops.filter((t) => t !== "#e0b04e" || bg !== "#d3a94f")), wear = of([true, false]) ? of(wears.filter((_, i) => !style.bare || i < 3))(skin) : undefined;
  const dye = (x?: string) => x?.replaceAll('"H"', `"${hair}"`).replaceAll('"S"', `"${deep(hair, 0.8)}"`).replaceAll('"T"', `"${top}"`);
  return { bg, skin, hair, top, brow: hair === "#b9b2ac" || hair === "#dcab5c" ? deep(hair, 0.75) : dark ? "#1f1820" : hair, lip: dark ? "#5f2f26" : undefined, back: dye(style.back), front: dye(style.front)!, extra: wear, mouth: of(mouths), neck: of(necks)(top) };
}

export function face(who: Who, look = 0): string {
  const f = faces[who] ?? make(who, look), brow = f.brow ?? f.hair;
  return `<rect x="4" y="2" width="56" height="56" fill="${f.bg}"/><circle cx="24" cy="18" r="25" fill="#fff" opacity=".1"/>${f.back ?? ""}
<path fill="${f.top}" d="M9 62C9 50 19 46.5 32 46.5S55 50 55 62Z"/>
<path fill="${f.skin}" d="M26.500 38h11v8.500q-5.5 6-11 0Z"/><path fill="${shade}" d="M26.500 40.5q5.500 5 11 0v3q-5.5 4-11 0Z"/>${f.neck ?? ""}
<ellipse cx="20.3" cy="30" rx="2.2" ry="3" fill="${f.skin}"/><ellipse cx="43.7" cy="30" rx="2.2" ry="3" fill="${f.skin}"/>
<path fill="${f.skin}" d="M20.500 25C20.500 16 25 12 32 12s11.500 4 11.5 13c0 11-5 17.5-11.5 17.5S20.500 36 20.5 25Z"/>
<path fill="${shade}" opacity=".6" d="M37 12.9c4.300 1.6 6.5 5.6 6.5 12.1 0 11-5 17.5-11.5 17.5 5-3 7.5-9 7.5-17 0-5-.8-9.6-2.5-12.6Z"/>
<g fill="#e2574c" opacity=".17"><ellipse cx="24.4" cy="33.4" rx="2.5" ry="1.7"/><ellipse cx="39.6" cy="33.4" rx="2.5" ry="1.7"/></g>
<g fill="#24181a"><ellipse cx="27.2" cy="28.8" rx="1.35" ry="1.7"/><ellipse cx="36.8" cy="28.8" rx="1.35" ry="1.7"/></g><g fill="#fff" opacity=".85"><circle cx="26.8" cy="28.2" r=".45"/><circle cx="36.4" cy="28.2" r=".45"/></g>
<g fill="none" stroke-linecap="round"><path d="M24.900 24.9q2.200-1.3 4.3-.3M39.100 24.9q-2.2-1.3-4.3-.3" stroke="${brow}" stroke-width="1.2"/><path d="M32 29.5q-.9 2.6.6 3" stroke="${shade}" stroke-width="1.1"/>${f.mouth ? "" : `<path d="M28.400 36.3q3.600 2.8 7.2 0" stroke="${f.lip ?? "#8a4038"}" stroke-width="1.3"/>`}</g>
${f.extra ?? ""}${f.mouth ?? ""}${f.front}`;
}
