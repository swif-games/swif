// Draws one link picture and ends. It runs apart from the server, so a broken picture somebody uploaded can't take swif down with it.
import { readFileSync } from "node:fs";
import { parentPort, workerData } from "node:worker_threads";
import { art } from "../src/lib/art.ts";
import { emblems } from "../src/lib/emblems.ts";
import { night } from "../src/lib/night.ts";
import { CREAM, cut, font, ink, LOGO, mid, name, Resvg, svg, text, who, type Run, type Set } from "./lettering.ts";
import { scenes } from "./invites.ts";
import type { Card } from "./cards.ts";

/** Its lines, the last one standing on `y`. */
const put = (s: Set, x: number, y: number, fill: string) => s.l.map((t, i) => mid([[t, "name"]], s.size, x, y - (s.l.length - 1 - i) * s.lead, fill)).join("");
const logo = (y: number, h: number) => `<g transform="translate(${600 - (h * 324) / 312} ${y}) scale(${h / 156}) translate(0 54)">${LOGO}</g>`;
const EDGE = 64, LOGO_H = 82, LOGO_W = (LOGO_H * 312) / 156, ROOM = 1200 - EDGE * 2 - LOGO_W - 76;
/** The black under a picture of theirs: the name or its wordmark on the left with the line about who's asking, and our logo on the right, level with the middle of them. `over` puts the line above the name. */
function words(what: { high: number; put: (y: number) => string }, runs: Run[], over = false) {
  const size = Math.min(38, ROOM / ink(runs).w), line = size * 0.72, gap = 42, high = what.high + gap + line, foot = 630 - 64, top = foot - high;
  const small = (y: number) => text(runs, size, EDGE - ink(runs).l * size, y, CREAM), middle = top + high / 2;
  return { top, body: `${over ? small(top + line) + what.put(foot - what.high) : what.put(top) + small(foot)}<g transform="translate(${1200 - EDGE - LOGO_W} ${middle - LOGO_H / 2}) scale(${LOGO_H / 156}) translate(-11 54)">${LOGO}</g>` };
}
const said = (s: Set) => ({ high: s.high, put: (y: number) => s.l.map((t, i) => text([[t, "name"]], s.size, EDGE - ink([[t, "name"]]).l * s.size, y + s.high - (s.l.length - 1 - i) * s.lead, CREAM)).join("") });
/** One of theirs, filling its place. One that can't be read draws nothing at all, and then this is empty. */
function picture(c: { pic?: string; type?: string; size?: [number, number] }, x: number, y: number, w: number, h: number) {
  if (!c.pic) return "";
  const tall = c.size?.[0] ? (w * c.size[1]) / c.size[0] : 0;
  // What matters in a landscape cover is in its middle. A tall one keeps its bottom quiet for the name, so there it's higher up.
  const spot = tall > h * 1.5 ? `y="${y + Math.min(0, Math.max(h - tall, h / 2 - tall * (tall > w ? 0.38 : 0.5)))}" height="${tall}"` : `y="${y}" height="${h}"`;
  const own = `<image x="${x}" ${spot} width="${w}" preserveAspectRatio="xMidYMid slice" xlink:href="data:${c.type};base64,${readFileSync(c.pic).toString("base64")}"/>`;
  return new Resvg(svg(1200, 630, own), { fitTo: { mode: "width", value: 60 } }).render().pixels.some((v: number) => v) ? own : "";
}
const at = (y: number) => (y / 630).toFixed(3);
const fade = (top: number) => `<defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="${at(top - 190)}" stop-color="#05080e" stop-opacity="0"/><stop offset="${at(top - 50)}" stop-color="#05080e"/></linearGradient></defs>`;
function app(c: Extract<Card, { kind: "app" }>) {
  const m = c.mark, k = m ? Math.min(560 / m.w, 154 / m.h, 1.2) : 1;
  const w = words(m ? { high: m.h * k, put: (y) => `<image x="${EDGE}" y="${y}" width="${m.w * k}" height="${m.h * k}" xlink:href="data:image/png;base64,${readFileSync(m.pic).toString("base64")}"/>` } : said(name(c.name, ROOM, 166, 160, { lines: 2 })), [who(c.by, 38, 320), [c.game ? " invited you to play" : " invited you to try it", "line"]]);
  // The cover's middle goes in the middle of what the words leave free.
  const high = Math.round(w.top);
  // Without one, or if it can't be read, it gets a cover made from its name.
  const cover = picture(c, 0, 0, 1200, high) || `<g transform="translate(0 ${Math.max(high / 2 - 450, -270)})">${art(c.drawn ?? c.name, "k")}</g>`;
  return `${fade(w.top)}<rect width="1200" height="630" fill="#05080e"/>${cover}<rect width="1200" height="630" fill="url(#shade)"/>${w.body}`;
}
/** A game night: the cover on top, then the game, what it asks or when it is, the nights and the dates. */
function plan(c: Extract<Card, { kind: "night" }>) {
  const one = name(c.big, ROOM, 130, 112, { lines: 1 }), big = said(one.size >= 84 ? one : name(c.big, ROOM, 200, 104, { lines: 2 }));
  const line = (t: string, size: number, seen = 1) => { const fit = Math.min(size, Math.max(size * 0.7, (ROOM / ink([[t, "line"]]).w))), s = cut(t, "line", fit, ROOM); return { high: fit * 0.72, put: (y: number) => text([[s, "line", seen]], fit, EDGE - ink([[s, "line"]]).l * fit, y + fit * 0.72, CREAM) }; };
  const all = [line(c.name, 54), big, ...(c.line ? [line(c.line, 54)] : []), line(c.date, 44, 0.8)], gap = 28, high = all.reduce((a, x) => a + x.high + gap, -gap), top = 630 - EDGE - high; let y = top;
  const body = all.map((x) => { const at = y; y += x.high + gap; return x.put(at); }).join(""), room = Math.round(top);
  const cover = picture(c, 0, 0, 1200, room) || `<g transform="translate(0 ${Math.max(room / 2 - 450, -270)})">${art(c.drawn ?? c.name, "k")}</g>`;
  return `${fade(top)}<rect width="1200" height="630" fill="#05080e"/>${cover}<rect width="1200" height="630" fill="url(#shade)"/>${body}<g transform="translate(${1200 - EDGE - LOGO_W} ${630 - EDGE - LOGO_H}) scale(${LOGO_H / 156}) translate(-11 54)">${LOGO}</g>`;
}
/** The group's icon in one of four scenes. One that can't be read gives way to a drawn one. */
function group(c: Extract<Card, { kind: "group" }>) {
  const tile = (body: string, box: number) => `data:image/png;base64,${Buffer.from(new Resvg(svg(box, box, body), { fitTo: { mode: "width", value: 480 } }).render().asPng()).toString("base64")}`;
  const own = c.pic ? picture(c, 0, 0, 480, 480) : "";
  return scenes[c.scene % scenes.length]({ by: c.by, group: c.group, icon: own ? tile(own, 480) : tile((emblems[c.emblem] ?? emblems.hut)[1], 40) });
}
/** Ours, for links that aren't an invite. */
function plain(c: Extract<Card, { kind: "plain" }>) {
  const n = name(c.say, 640, 120, 74, { lines: 1 });
  return `<g transform="${c.hut ? "translate(0 -135) scale(.85)" : "translate(0 -45) scale(.75)"}">${night(c.hut)}</g>${c.hut ? "" : `<rect width="1200" height="630" fill="#05080e" opacity=".3"/>`}${logo(150, 214)}${put(n, 600, 432 + n.high, CREAM)}`;
}
const c = workerData as Card;
const png = new Resvg(svg(1200, 630, c.kind === "app" ? app(c) : c.kind === "night" ? plan(c) : c.kind === "plain" ? plain(c) : group(c)), { font, imageRendering: 0 }).render().asPng();
parentPort!.postMessage(png);
