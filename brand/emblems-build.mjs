// Writes src/lib/emblems.ts from the drawings. Run: node brand/emblems-build.mjs
import { writeFileSync } from "node:fs"; import { emblems } from "./emblems.mjs"; import { banners } from "./banners.mjs";
const tidy = (s) => s.replace(/(\.\d*?)0+(?=\D)/g, (_, d) => (d === "." ? "" : d));
writeFileSync("src/lib/emblems.ts", `// Made by brand/emblems-build.mjs from brand/emblems.mjs and brand/banners.mjs. Change the drawings there.
/** What each emblem is called, and its drawing on a 40 by 40 square. */
export const emblems: Record<string, [string, string]> = {
${Object.entries(emblems).map(([k, [n, s]]) => `  ${k}: [${JSON.stringify(n)}, ${JSON.stringify(tidy(s))}],`).join("\n")}
};
/** The wide version of each, for the top of the sidebar: its sky, and its drawing at 248 by 176. */
export const banners: Record<string, [string, string]> = {
${Object.entries(banners).map(([k, [sky, s]]) => `  ${k}: [${JSON.stringify(sky)}, ${JSON.stringify(tidy(s))}],`).join("\n")}
};

const hints: [string, RegExp][] = [
  ["dice", /\\b(dice|board|dnd|d&d|d20|tabletop|poker|cards?\\b)/i], ["pizza", /\\b(pizza|food|dinner|supper|eat|cook|bake|curry)/i], ["dog", /\\b(dog|pup|pet|vet)/i], ["ghost", /\\b(ghost|spook|horror|hallow|haunt)/i], ["rocket", /\\b(space|rocket|launch|cosm|orbit)/i],
  ["pad", /\\b(gam|play|pixel|arcade|lan\\b|raid|guild|quest)/i], ["book", /\\b(book|read|stud|class|school|writ|library)/i], ["music", /\\b(band|music|song|choir|jam|record|radio)/i],
  ["peak", /\\b(climb|hik|mountain|ski|trail|run)/i], ["home", /\\b(famil|home|house|flat|room|cousin|neighbo)/i], ["mug", /\\b(work|office|team|coffee|tea\\b|cafe|lunch)/i],
  ["fire", /\\b(camp|scout|fire|cabin|bbq)/i], ["wave", /\\b(surf|beach|sea|swim|sail|lake|boat)/i], ["cat", /\\b(cat|kitt)/i], ["leaf", /\\b(garden|plant|allotment|grow|green)/i], ["shroom", /\\b(mushroom|forage|forest|druid)/i], ["moon", /\\b(night|moon|star|astro|late)/i], ["hut", /\\b(hut|shrub|tree)/i],
];
/** One that suits the name, or else one none of your other groups has. */
export function emblemFor(name: string, taken: string[]) {
  const free = Object.keys(emblems).filter((k) => !taken.includes(k));
  return hints.find(([k, r]) => r.test(name) && free.includes(k))?.[0] ?? free[0] ?? "moon";
}
`);
