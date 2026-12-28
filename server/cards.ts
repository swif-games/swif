// The picture a chat shows for an invite: the group's emblem, or the app's cover, and who's asking.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
import { data } from "./config.ts";
import { one } from "./db.ts";
import { blobAt } from "./intake.ts";
import { DOTS, sizeOf } from "./art.ts";
import { nightWords } from "./nightwords.ts";
import { sharedNight } from "./plans.ts";
import { inGroup, itemsIn, readLink, user } from "./world.ts";

export type Card = { kind: "plain"; say: string; hut: boolean } | { kind: "group"; group: string; by: string; /** Which drawn icon. */ emblem: string; /** Which of the four scenes it comes in. */ scene: number; /** Their own icon, if they have one. */ pic?: string; type?: string; size?: [number, number] } | { kind: "app"; by: string; name: string; /** The name its cover is drawn from, when that's another. */ drawn?: string; /** A game is to play. Anything else is to try. */ game: boolean; /** Where their own picture is, and what it is. */ pic?: string; type?: string; size?: [number, number]; /** Its wordmark, and how big that is. */ mark?: { pic: string; w: number; h: number } } | { kind: "night"; name: string; drawn?: string; /** What it asks, or when it is. */ big: string; /** The nights to pick from, when there's more than one. */ line: string; date: string; pic?: string; type?: string; size?: [number, number] };
export const kindOf = (b: Buffer) => (b.length < 12 ? "" : b.readUInt32BE(0) === 0x89504e47 ? "image/png" : b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b.subarray(0, 4).toString() === "GIF8" ? "image/gif" : b.subarray(8, 12).toString() === "WEBP" ? "image/webp" : "");
/** What an invite is to: one app everybody in the group can open, or all of it. */
export function invited(code: string) {
  const x = readLink(code); if (x.link !== "ok" || !x.g) return undefined;
  const app = x.doc!.thing ? itemsIn(x.g.id).find((i) => i.id === x.doc!.thing && !i.only && !i.asking) : undefined;
  return { group: x.g.name, by: x.by, emblem: x.g.emblem, icon: x.g.icon, scene: turn(x.g.id, code), app };
}
/** The four scenes take turns, in the order a group's links were made, and a link keeps the one it got. The link that's for everybody has one of its own. */
function turn(group: string, code?: string) {
  const x = code ? one<{ at: number }>("select rowid at from invites where code = ?", code) : undefined;
  return code && !x ? [...code].reduce((n, c) => n + c.charCodeAt(0), 0) : one<{ n: number }>("select count(*) n from invites where grp = ? and rowid < ?", group, x?.at ?? Number.MAX_SAFE_INTEGER)!.n;
}
/** One of their pictures, if it can be used. */
function own(p?: string): { pic: string; type: string; size: [number, number] } | undefined {
  const at = p && blobAt(p.slice(5)); if (!at || !existsSync(at) || statSync(at).size > 12e6) return undefined;
  const b = readFileSync(at), type = kindOf(b), size = sizeOf(b); return type && size[0] * size[1] <= DOTS ? { pic: at, type, size } : undefined;
}
const markOf = (p?: string) => { const m = own(p); if (!m) return undefined; const [w, h] = sizeOf(readFileSync(m.pic)); return { pic: m.pic, w, h }; };
/** Our two fonts only have Latin letters. For anything else the plain picture is better than empty boxes. */
const drawable = (s: string) => /^[\u0020-\u007e\u00a0-\u00ff\u0131\u0152\u0153\u02c6\u02da\u02dc\u2013\u2014\u2018-\u201e\u2022\u2026\u20ac]+$/.test(s);
type Invited = NonNullable<ReturnType<typeof invited>>;
function cardOf(x: Invited | undefined): Card | undefined {
  if (!x || !drawable(x.by + (x.app?.name ?? x.group))) return undefined;
  if (!x.app) return { kind: "group", group: x.group, by: x.by, emblem: x.emblem, scene: x.scene % 4, ...own(x.icon) };
  return { kind: "app", by: x.by, name: x.app.name, drawn: x.app.drawn, game: x.app.kind === "Game", ...(own(x.app.land) ?? own(x.app.pic)), mark: markOf(x.app.mark) };
}
const cardFor = (code: string) => cardOf(invited(code));
/** What the next invite would look like, for whoever is about to send one, or the link for everybody. */
export function cardAhead(me: string, group: unknown, thing: unknown, all: boolean) {
  const g = inGroup(group, me);
  return drawn(cardOf({ group: g.name, by: user(me)!.name, emblem: g.emblem, icon: g.icon, scene: turn(g.id, all ? g.code : undefined), app: thing ? itemsIn(g.id).find((i) => i.id === thing && !i.only && !i.asking) : undefined }));
}
/** What a chat shows for a game night's link: its title, a line about it, and the picture. */
export function nightCard(id: string): [string, string, string] | undefined {
  const x = sharedNight(id); if (!x) return undefined;
  const c = nightFor(id), { one } = nightWords(x.nights, x.tz, x.set), where = "where your friends share the games they make";
  return [x.set ? "The game night is set" : one ? "Can you make it?" : x.nights.length === 1 ? "Help pick a time" : "Help pick a game night", x.set ? `Tell them on swif if you're coming. It's ${where}.` : `Answer on swif, ${where}.`, c ? `/card/night/${id}/${nameOf(c)}.png` : "/cards/site.png"];
}
function nightFor(id: string): Card | undefined {
  const x = sharedNight(id), i = x?.game; if (!i || !drawable(i.name)) return undefined;
  const { one: _, ...said } = nightWords(x.nights, x.tz, x.set); return { kind: "night", name: i.name, drawn: i.drawn, ...said, ...(own(i.land) ?? own(i.pic)) };
}
export const drawNight = (id: string) => drawn(nightFor(id));
/** Goes up when the drawing changes, so chats fetch new ones. */
const LOOK = 9, dir = resolve(data, "cards");
const nameOf = (c: Card) => createHash("sha256").update(JSON.stringify([LOOK, c])).digest("hex").slice(0, 24);
/** Where the picture for this link is, for the page's own words. It changes when what's in it does. */
export const cardPath = (code: string) => { const c = cardFor(code); return c ? `/card/${code}/${nameOf(c)}.png` : undefined; };
let last: Promise<unknown> = Promise.resolve();
/** The picture itself, drawn once and kept. One at a time, so a burst of links can't fill the computer. */
export const drawCard = (code: string) => drawn(cardFor(code));
async function drawn(c: Card | undefined): Promise<string | undefined> {
  if (!c) return undefined;
  const at = resolve(dir, `${nameOf(c)}.png`); if (existsSync(at)) return at;
  const mine = last.then(() => existsSync(at) ? undefined : make(c, at)); last = mine.catch(() => {});
  try { await mine; return at; } catch (e) { console.error(new Date().toISOString(), "card", (e as Error).message); return undefined; }
}
const make = (c: Card, at: string) => new Promise<void>((ok, no) => {
  const w = new Worker(new URL("./draw.ts", import.meta.url), { workerData: c, resourceLimits: { maxOldGenerationSizeMb: 256 }, stdout: false, stderr: false });
  const t = setTimeout(() => { void w.terminate(); no(new Error("too slow")); }, 15_000);
  w.once("message", (png: Uint8Array) => { clearTimeout(t); try { mkdirSync(dir, { recursive: true }); tidy(); writeFileSync(at, png); ok(); } catch (e) { no(e); } });
  w.once("error", (e) => { clearTimeout(t); no(e); }); w.once("exit", (n) => { clearTimeout(t); if (n) no(new Error(`ended with ${n}`)); });
});
/** They can always be drawn again, so only the newest few hundred stay. */
function tidy() { const all = readdirSync(dir); if (all.length > 400) for (const f of all.map((f) => ({ f, at: statSync(resolve(dir, f)).mtimeMs })).sort((a, b) => a.at - b.at).slice(0, 200)) unlinkSync(resolve(dir, f.f)); }
