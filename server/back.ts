// Server parts, from swif's side: asks the box to run them, passes requests on, keeps their private values, and does what's on a schedule.
import { createHash } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, rmSync, statfsSync } from "node:fs";
import { request, type IncomingHttpHeaders, type IncomingMessage, type ServerResponse } from "node:http";
import type { Socket } from "node:net";
import { resolve } from "node:path";
import type { Back, Item, Job, Who } from "../src/lib/data.ts";
import * as r from "../src/lib/rules.ts";
import { box, data, site } from "./config.ts";
import { all, one, run } from "./db.ts";
import { filesOf, look, rawOf, unpack, type Files, type From } from "./intake.ts";
import { hide, show } from "./lock.ts";
import * as w from "./world.ts";

export const on = !!box;
// ---- Private values, like the password to somebody's weather service
export function putValue(app: string, name: string, v: string) {
  if (!v) return void run("delete from hush where app = ? and name = ?", app, name);
  run("insert or replace into hush values (?, ?, ?)", app, name, hide(v, `${app}:${name}`));
}
/** What it asks for. While trying something out, what was typed in for that comes before what's already there. */
const valuesFor = (f: Pick<For, "app" | "back" | "draft">) => ({ ...values(f.app, f.back.secrets), ...(f.draft ? values(f.draft, f.back.secrets) : {}) });
const values = (app: string, names: string[]) => Object.fromEntries(all<{ name: string; v: string }>("select name, v from hush where app = ?", app).filter((h) => names.includes(h.name)).map((h) => [h.name, show(h.v, `${app}:${h.name}`)]));

// ---- Talking to the box
/** Always the box, whatever the address says. Joining the two as one web address would let "//somewhere.else/" send the request, and the secret, there. */
const atBox = (path: string) => ({ host: box!.at.hostname, port: box!.at.port, path: path.startsWith("/") ? path : "/" });
type Say = { status: number; body: Buffer; headers: IncomingHttpHeaders };
const ask = (method: string, path: string, body?: Buffer, headers: Record<string, string> = {}, ms = 10 * 60_000) => new Promise<Say>((ok, no) => {
  const q = request({ ...atBox(path), method, headers: { ...headers, "x-box-key": box!.key, ...(body ? { "content-length": String(body.length) } : {}) }, timeout: ms }, (x) => { const a: Buffer[] = []; x.on("data", (d) => a.push(d)); x.on("end", () => ok({ status: x.statusCode ?? 502, body: Buffer.concat(a), headers: x.headers })); x.on("error", no); });
  q.on("error", no); q.on("timeout", () => q.destroy(new Error("It took too long"))); q.end(body);
});
const said = (x: Say): { error?: string } & Record<string, unknown> => { try { return JSON.parse(x.body.toString()); } catch { return {}; } };
/** Anything that touches an app's data goes one after another, and requests wait for it. */
const line = new Map<string, Promise<unknown>>();
function tell(keep: string, path: string) {
  if (!box) return;
  const go = (line.get(keep) ?? Promise.resolve()).then(() => ask("POST", path)).then((x) => { if (x.status >= 400 && x.status !== 404) console.error(new Date().toISOString(), "box", path, said(x).error); }, (e) => console.error(new Date().toISOString(), "box", path, e.message));
  line.set(keep, go); void go.finally(() => { if (line.get(keep) === go) line.delete(keep); });
}
w.onBack({ snap: (app, name) => tell(app, `/snap/${app}/${name}`), back: (app, name) => tell(app, `/back/${app}/${name}`), stop: (app) => tell(app, `/stop/${app}`), drop: (app) => tell(app, `/drop/${app}`), value: putValue, read: (app, name) => values(app, [name])[name] ?? "", size: (app) => held.get(app) ?? 0 });
/** What each app's server part has saved, as the box last said. */
const held = new Map<string, number>(); let heard = 0;
export async function heft() {
  if (!box || Date.now() - heard < 2000) return;
  heard = Date.now();
  try { const x = await ask("GET", "/sizes", undefined, {}, 4000); if (x.status === 200) for (const [k, n] of Object.entries(said(x))) held.set(k, Number(n) || 0); } catch { heard = 0; }
}
/** The same for a page somebody's looking at. When the box is slow to answer, it's what it last said, and the new numbers are there the next time. */
export const soon = () => Promise.race([heft(), new Promise<void>((ok) => setTimeout(ok, 200))]);
/** A copy of what it has saved, so trying an update can't spoil the real thing. */
export const copyFor = (app: string) => { tell(`${app}.try`, `/from/${app}.try/${app}`); return `${app}.try`; };

const spec = (f: For) => Buffer.from(JSON.stringify({ app: f.app, keep: f.keep, set: f.back.set, lang: f.back.lang, start: f.back.start, hosts: f.back.hosts, env: valuesFor(f), room: w.roomFor(f.app), by: byOf(f) })).toString("base64url");
/** Whose it is, as a name that means nothing to the box. It only shares its places and its disk out fairly with it. */
const holder = (u?: Who) => (u ? idIn("box", u) : "");
const byOf = (f: For) => holder(one<{ by: Who }>("select json_extract(doc, '$.by') by from apps where id = ?", f.app)?.by ?? f.user);
const sending = new Map<string, Promise<void>>();
/** Code that nothing uses any more goes from there too, instead of waiting out its month. */
export const drop = (set: string) => { if (box) void ask("POST", `/unset/${set}`).catch(() => {}); };
/** Sends its files over the first time, and gets the packages it needs. */
export function ready(b: Back): Promise<void> {
  const had = sending.get(b.set!); if (had) return had;
  const files = [...filesOf(b.set!)], head = Buffer.from(`${JSON.stringify({ files: files.map(([p, x]) => [p, x.length]) })}\n`);
  const go = ask("PUT", `/set/${b.set}/${b.lang}/${holder(one<{ user: Who }>("select user from sets where id = ?", b.set!)?.user)}`, Buffer.concat([head, ...files.map(([, x]) => x)])).then((x) => { if (x.status !== 200) throw new w.Nope(String(said(x).error ?? "Its server part couldn't be put in place."), 502); });
  sending.set(b.set!, go); void go.catch(() => {}).finally(() => sending.delete(b.set!)); return go;
}
/** Looks something over, and runs its build first when it's still code. That happens sealed off, like everything else that's somebody's. */
export async function lookOver(who: Who, files: Files, o: From): Promise<w.Draft> {
  const { d: first, make, raw, folder } = await look(who, rawOf(files), o); if (!make || !box) return first;
  o = { ...o, folder, made: true };
  const x = await ask("PUT", `/make/${first.id}/${holder(who)}`, Buffer.from(make.buffer, make.byteOffset, make.length)).catch(() => { throw new w.Nope("The part of swif that builds things is off for a moment. Try again soon.", 503); });
  if (x.status === 200) return { ...(await look(who, rawOf(unpack(x.body).files), o)).d, found: first.found };
  // One that already works without its build isn't held up by it.
  const { d: plain } = await look(who, raw, o); if (!plain.stop) return plain;
  return { ...first, build: undefined, what: "Its build stopped", tip: String(said(x).error ?? "Something went wrong."), checks: [{ id: "what", label: "Build it", state: "bad", result: "Its build stopped" }] };
}
export type For = { /** The app, or the one a try is a new version of. */ app: string; draft?: string; keep: string; back: Back; user?: Who; name?: string; maker?: boolean; people?: string[] };
/** The same person is the same in one app, and nobody recognisable in another. */
const idIn = (app: string, u: Who) => createHash("sha256").update(`${app}:${u}`).digest("hex").slice(0, 16);
/** Who that is to the app. Somebody who came over from another account is still who they were there. Trying something out isn't meeting it. */
function asIn(f: For): Who {
  const had = one<{ was: Who }>("select was from known where app = ? and user = ?", f.app, f.user!);
  if (!had && !f.draft && f.keep === f.app) run("insert or ignore into known values (?, ?, ?)", f.app, f.user!, f.user!);
  return had?.was ?? f.user!;
}
const mine = (f: For): Record<string, string> => ({ "x-box": spec(f), "x-box-key": box!.key, ...(f.user ? { "x-swif-user": idIn(f.app, asIn(f)), "x-swif-name": encodeURIComponent(f.name ?? ""), "x-swif-maker": f.maker ? "1" : "0" } : {}) });
const hidden = /^(cookie|host|connection|x-box.*|x-swif.*|x-forwarded.*|cf-.*|cdn-loop|true-client-ip|keep-alive|upgrade|transfer-encoding|te|trailer|proxy-.*|sec-fetch-.*)$/i;
/** x_swif_user is x-swif-user to a lot of servers, Python's own among them. */
const hides = (k: string) => hidden.test(k.replace(/[^a-z0-9]/gi, "-"));
/** However it's written, it's the same address to most servers. */
const plain = (p: string) => { let s = p; for (let k = 0; k < 3; k++) try { const t = decodeURIComponent(s); if (t === s) break; s = t; } catch { break; } return `/${s.toLowerCase().split(/[\\/;]+/).reduce<string[]>((a, x) => { if (x === "..") a.pop(); else if (x && x !== ".") a.push(x); return a; }, []).join("/")}`; };
/** Addresses only swif may call, and ones that say one thing to swif and another to the app: many servers read "//any/jobs/x" as "/jobs/x", and so they do with what comes before a "#". Says why not. */
export function keptOut(b: Back, url: string): string | undefined {
  if (/^\/[\\/]|#/.test(url.split("?")[0]) || !url.startsWith("/")) return "An address in an app starts with one slash, and has no # in it.";
  // As it came, and as most servers read it: "/jobs//../x" is "/x" one way and "/jobs/x" the other.
  const ways = [plain(url.split("?")[0]), plain(new URL(url, "http://app").pathname)]; return b.jobs.some((j) => ways.includes(plain(j.call))) ? "Only swif calls that, when it's time." : undefined;
}
/** What an app may know about a request. Its own cookies, never swif's. */
function headersFor(q: IncomingMessage, f: For, addr: string): Record<string, string> {
  const own = String(q.headers.cookie ?? "").split(/;\s*/).filter((c) => c && !/^(__Host-|__Secure-)?swif/i.test(c)).join("; ");
  return { ...Object.fromEntries(Object.entries(q.headers).filter(([k]) => !hides(k)).map(([k, v]) => [k, String(v)])), ...(own ? { cookie: own } : {}), ...mine(f), "x-forwarded-host": addr, "x-forwarded-proto": site.protocol.slice(0, -1) };
}
const wait = async (f: For) => { await line.get(f.keep); };
/** Passes a request on. Gives back the answer to send, and says when the box itself had to answer. */
export async function through(q: IncomingMessage, f: For, addr: string, body: Buffer | undefined, page: boolean): Promise<{ x: IncomingMessage; error?: string }> {
  await wait(f);
  const once = () => new Promise<IncomingMessage>((ok, no) => {
    const h = headersFor(q, f, addr); if (page) h["accept-encoding"] = "identity"; delete h["content-length"]; if (body?.length) h["content-length"] = String(body.length);
    const out = request({ ...atBox(q.url ?? "/"), method: q.method, headers: h, timeout: 5 * 60_000 }, ok); out.on("error", no); out.on("timeout", () => out.destroy(new Error("It took too long"))); out.end(body);
  });
  let x = await once().catch(() => { throw new w.Nope("The part of swif that runs server parts is off for a moment.", 503); });
  if (x.headers["x-box-says"] && x.statusCode === 409) { x.resume(); await ready(f.back); x = await once(); }
  if (!x.headers["x-box-says"]) return { x };
  const a: Buffer[] = []; for await (const d of x) a.push(d as Buffer);
  return { x, error: String(JSON.parse(Buffer.concat(a).toString() || "{}").error ?? "Its server part isn't answering") };
}
export async function socket(q: IncomingMessage, s: Socket, first: Buffer, f: For, addr: string) {
  // A server that doesn't know about live connections answers one like any other request.
  const no = keptOut(f.back, q.url ?? "/"); if (no) throw new w.Nope(no, 403);
  await wait(f); await ready(f.back);
  const out = request({ ...atBox(q.url ?? "/"), headers: { ...headersFor(q, f, addr), connection: "Upgrade", upgrade: "websocket" } });
  out.on("upgrade", (r_, t, more) => { t.on("error", () => t.destroy()); s.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(r_.headers).filter(([k]) => /^(upgrade|connection|sec-websocket-(accept|protocol|extensions))$/.test(k)).map(([k, v]) => `${k}: ${v}`).join("\r\n")}\r\n\r\n`); if (more.length) s.write(more); if (first.length) t.write(first); t.pipe(s); s.pipe(t); for (const e of ["end", "close"]) { s.on(e, () => t.destroySoon()); t.on(e, () => s.destroySoon()); } });
  out.on("response", (x) => { x.resume(); s.end("HTTP/1.1 502 No\r\nconnection: close\r\n\r\n"); }); out.on("error", () => s.destroy()); out.end();
}
export const logs = async (keep: string) => { try { return said(await ask("GET", `/logs/${keep}`)) as { lines?: string[]; why?: string }; } catch { return { lines: [] }; } };

// ---- What happens by itself
/** What the clock says somewhere else: the day, and minutes since midnight. */
export function clock(tz: string, t: number) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(t).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, day: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday), min: Number(p.hour) * 60 + Number(p.minute) };
}
/** The turn it should have had by now, as something that's different every time. Nothing when there wasn't one, or it's hours late. */
export function due(j: Job, tz: string, now: number): string | undefined {
  if (j.every) return `n${Math.floor(now / (j.every * 60_000))}`;
  const c = clock(tz, now), [h, m] = j.at!.split(":").map(Number), late = c.min - (h * 60 + m);
  return late >= 0 && late < 360 && (!j.days?.length || j.days.includes(c.day)) ? c.date : undefined;
}
const busy = new Set<string>();
export async function runJobs(now = Date.now()) {
  if (!box) return;
  for (const a of all<{ id: string }>("select id from apps where gone is null and json_extract(doc, '$.back') is not null")) {
    if (owed().includes(a.id)) continue;
    const { i } = w.app(a.id), v = r.ver(i), b = r.buildAt(i, v).back;
    if (b) for (const j of b.jobs) {
      const k = `${i.id} ${j.call} ${j.at ?? j.every}`, turn = due(j, b.tz, now), last = one<{ turn: string }>("select turn from jobs where k = ?", k)?.turn;
      if (!turn || turn === last || busy.has(k)) continue;
      run("insert or replace into jobs values (?, ?, ?)", k, i.id, turn);
      // New here, so it starts with the next turn, not one from before it was shared.
      if (last === undefined && (j.every || due(j, b.tz, (i.versions.find((x) => x.v === v)?.at ?? now)) === turn)) continue;
      busy.add(k); void doJob(i, b, v, j).finally(() => busy.delete(k));
    }
  }
}
async function doJob(i: Item, b: Back, v: string, j: Job) {
  const f: For = { app: i.id, keep: i.id, back: b };
  try {
    await wait(f);
    const go = () => ask("POST", j.call, Buffer.from("{}"), { "content-type": "application/json", "x-swif-job": "1", "x-box": spec(f) });
    let x = await go(); if (x.headers["x-box-says"] && x.status === 409) { await ready(b); x = await go(); }
    if (x.status >= 400) throw new Error(x.headers["x-box-says"] ? String(said(x).error) : (await logs(i.id)).why || `${j.call} answered ${x.status}`);
  } catch (e) {
    // It can have been stopped for good while its job ran, and then there's nobody left to tell. Nothing waits for this, so an error here would end all of swif.
    try { w.broke(i.id, i.by, v, `${r.jobWord(j)}: ${(e as Error).message}`); } catch (x) { console.error(new Date().toISOString(), "job", i.id, (x as Error).message); }
  }
}
/** Only the server keeps time. Commands that borrow this code don't, or things would happen twice. */
export const keepTime = () => { if (box) { void heft(); setInterval(() => void heft(), 5 * 6e4).unref(); } void (box && setInterval(() => void runJobs().catch((e) => console.error(new Date().toISOString(), "jobs", e)), Number(process.env.SWIF_JOBS_EVERY ?? 20_000)).unref()); };

/** Puts one app's data back the way it was in a backup. What it has now is kept beside it, as the copy called @newer. */
export async function putBack(app: string, file: string) {
  const s = await ask("POST", `/snap/${app}/@newer`); if (s.status !== 200) throw new Error(String(said(s).error));
  const x = await ask("POST", `/put/${app}`, readFileSync(file)); if (x.status !== 200) throw new Error(String(said(x).error));
}
/** What apps had saved on the computer this swif moved from. deploy/take.mjs leaves it here, because only a running box can take it in. */
const waiting = resolve(data, "waiting"), owed = () => (existsSync(waiting) ? readdirSync(waiting).filter((f) => f.endsWith(".data")).map((f) => f.slice(0, -5)) : []);
/** Puts all of it back, and says whether that's done. One the box won't take is set aside, so it isn't tried for ever. */
export async function moveIn(): Promise<boolean> {
  if (!box || !owed().length) return true;
  if ((await ask("GET", "/ok", undefined, {}, 4000).catch(() => undefined))?.status !== 200) return false;
  for (const id of owed()) {
    const at = resolve(waiting, `${id}.data`);
    try { await putBack(id, at); rmSync(at); console.log(`${new Date().toISOString()} ${id} has what it had saved before the move`); }
    catch (e) { console.error(new Date().toISOString(), "COULDN'T PUT BACK", id, (e as Error).message); if ((e as { code?: string }).code) return false; renameSync(at, `${at}.failed`); }
  }
  return true;
}
/** The last of the disk a backup is on. swif often saves on the same one, and a copy that fills it would stop everything else. */
const LAST = Number(process.env.SWIF_BACKUP_LEAVES ?? 1e9);
/** What's left of apps that aren't in swif at all any more, like when their group was taken out. It goes when it's as old as any other backup would be. */
function forget(to: string, keep: number) {
  const dir = resolve(to, "apps"); if (!existsSync(dir)) return;
  const before = new Date(Date.now() - keep * 864e5).toISOString().slice(0, 10);
  for (const id of readdirSync(dir)) if (/^own[a-z0-9]+$/.test(id) && !one("select 1 from apps where id = ?", id)) try {
    for (const f of readdirSync(resolve(dir, id))) if (/^\d{4}-\d\d-\d\d\.data$/.test(f) && f.slice(0, 10) < before) rmSync(resolve(dir, id, f));
    if (!readdirSync(resolve(dir, id)).length) rmdirSync(resolve(dir, id));
  } catch (e) { console.error(new Date().toISOString(), "Couldn't clear away the backups of", id, (e as Error).message); }
}
/** Every app's own data, in the daily backup beside everything else. One that doesn't work never keeps the others from being copied, and `only` tries just those again. */
export async function backUpData(to: string, only?: string[], keep = 14): Promise<{ n: number; failed: { id: string; why: string }[] }> {
  const failed: { id: string; why: string }[] = [];
  if (!box) return { n: 0, failed };
  if (!only) { forget(to, keep); await heft(); }
  let n = 0; const day = new Date().toISOString().slice(0, 10);
  for (const a of all<{ id: string }>("select id from apps where json_extract(doc, '$.back') is not null")) {
    // Its box is still empty, and that would go over the good copy.
    if (owed().includes(a.id) || (only && !only.includes(a.id))) continue;
    const dir = resolve(to, "apps", a.id), file = resolve(dir, `${day}.data`);
    try {
      mkdirSync(dir, { recursive: true });
      const { bavail, bsize } = statfsSync(dir); if (bavail * bsize - (held.get(a.id) ?? 0) < LAST) throw new Error("the disk is nearly full");
      await new Promise<void>((ok, no) => { const q = request({ ...atBox(`/copy/${a.id}`), headers: { "x-box-key": box!.key } }, (x) => { if (x.statusCode !== 200) { let t = ""; x.on("data", (d) => (t += d)); x.on("error", no); x.on("end", () => no(new Error(`the box answered ${x.statusCode}: ${t.slice(0, 200)}`))); return; } const f = createWriteStream(`${file}.part`); x.pipe(f); f.on("finish", ok); f.on("error", no); x.on("aborted", () => { f.destroy(); no(new Error("cut off")); }); x.on("error", no); }); q.setTimeout(20 * 60_000, () => q.destroy(new Error("it took too long"))); q.on("error", no); q.end(); });
      rmSync(file, { force: true }); renameSync(`${file}.part`, file); n++;
      for (const f of readdirSync(dir).filter((f) => f.endsWith(".data")).sort().slice(0, -keep)) rmSync(resolve(dir, f));
    } catch (e) { failed.push({ id: a.id, why: (e as Error).message }); try { rmSync(`${file}.part`, { force: true }); } catch {} }
  }
  return { n, failed };
}
