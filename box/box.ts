// The box: runs the server parts of people's apps. swif asks it to, with a secret only the two of them have. It wakes an app when
// somebody uses it and lets it sleep when nobody does. It knows nothing about people or groups.
import { createServer, request, type IncomingMessage, type ServerResponse } from "node:http";
import { createHash, timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import type { AddressInfo, Socket } from "node:net";
import { door, passOn } from "./door.ts";
import { local } from "./local.ts";
import { at as knownAt, docker_ } from "./docker.ts";
import type { Running, Spec } from "./kinds.ts";

const env = process.env, home = resolve(env.SWIF_BOX_DATA ?? "./box-data"), port = Number(env.SWIF_BOX_PORT ?? 8785), secret = env.SWIF_BOX_KEY ?? "";
const IDLE = Number(env.SWIF_BOX_IDLE ?? 10 * 60_000), MOST = Number(env.SWIF_BOX_MOST ?? 16), ROOM = Number(env.SWIF_BOX_ROOM ?? 500e6);
if (secret.length < 24) { console.error("The box needs SWIF_BOX_KEY."); process.exit(1); }
const unsealed = env.SWIF_BOX_UNSEALED === "only-for-testing";
const making = join(home, "making"); let slots = 2; const queue: (() => void)[] = [];
/** Building takes a lot of the computer, so two at a time. */
const slot = async <T>(f: () => Promise<T>): Promise<T> => { if (slots) slots--; else await new Promise<void>((ok) => queue.push(ok)); try { return await f(); } finally { const n = queue.shift(); if (n) n(); else slots++; } };
rmSync(making, { recursive: true, force: true });
const sets = join(home, "sets"), datas = join(home, "data"), snaps = join(home, "snaps");
for (const d of [sets, datas, snaps]) mkdirSync(d, { recursive: true });
/** Gone, or it says why not and the rest goes on. */
const away = (p: string) => { try { rmSync(p, { recursive: true, force: true }); } catch (e) { console.error(new Date().toISOString(), "Couldn't clear away", p, (e as Error).message); } };
// Copies it was in the middle of when it last stopped are somebody's data too, and nothing would ever come back for them.
for (const d of readdirSync(home)) if (/^(in|out)-/.test(d)) away(join(home, d));
for (const at of [datas, ...readdirSync(snaps).map((d) => join(snaps, d))]) for (const d of readdirSync(at)) if (d.endsWith(".new")) away(join(at, d));
const sure = (s: unknown) => { const t = String(s); if (!/^[@a-z0-9][a-z0-9._-]{0,80}$/i.test(t) || t.includes("..")) throw new No("That isn't a name.", 400); return t; };
class No extends Error { status: number; constructor(m: string, status = 400) { super(m); this.status = status; } }

type Live = { s: Spec; r: Running; used: number; busy: number; ready: boolean; dead?: string; /** It just hung up on somebody, so it may be on its way out. */ doubt?: boolean };
const live = new Map<string, Live>(), logs = new Map<string, string[]>(), turns = new Map<string, Promise<unknown>>();
/** One thing at a time for each app's data: starting, copying and putting back never overlap. */
function turn<T>(keep: string, f: () => Promise<T>): Promise<T> { const go = (turns.get(keep) ?? Promise.resolve()).catch(() => {}).then(f); turns.set(keep, go); void go.catch(() => {}).finally(() => { if (turns.get(keep) === go) turns.delete(keep); }); return go; }
const note = (keep: string) => (t: string) => { const l = logs.get(keep) ?? []; for (const x of t.split(/\r?\n/)) if (x.trim()) l.push(`${new Date().toISOString().slice(0, 19).replace("T", " ")}  ${x.slice(0, 500)}`); logs.set(keep, l.slice(-300)); };
const doorAt = await new Promise<string>((ok) => {
  const d = door((from, name) => {
    if (!unsealed) return knownAt.get(from);
    for (const l of live.values()) if (l.r.from === name) return { hosts: l.s.hosts, log: note(l.s.keep) };
  }, unsealed && env.SWIF_BOX_FIND ? async (h) => (h === env.SWIF_BOX_FIND ? ["93.184.215.14"] : []) : undefined);
  if (unsealed) d.listen(0, "127.0.0.1", () => ok(`127.0.0.1:${(d.address() as AddressInfo).port}`));
  else { const at = docker_(); void at.clean().then(() => d.listen(3128, at.door.split(":")[0], () => ok(at.door))).catch((e) => { console.error(`Docker isn't ready: ${e.message}`); process.exit(1); }); }
});
const driver = unsealed ? local(doorAt) : docker_();
/** Looked at before anything starts, and every few seconds. If somebody's firewall was loaded again, ours may be gone: then everything stops at once, and it's put back before anything starts again. */
let looking: Promise<void> | undefined, open = false, mended: string | undefined;
const guard = () => (looking ??= (async () => {
  if (!open && await driver.stands()) return;
  open = true; console.error(new Date().toISOString(), "THE WALL AROUND THE APPS WAS GONE OR CHANGED. Everything stops, and it's put back.");
  live.clear(); await driver.clean(); open = false; mended = new Date().toISOString(); console.error(mended, "The wall is back.");
})().finally(() => (looking = undefined)));
setInterval(() => void guard().catch((e) => console.error(new Date().toISOString(), "COULDN'T PUT THE WALL BACK, so no app runs:", (e as Error).message)), Number(env.SWIF_BOX_WATCH ?? 5000)).unref();

// ---- Files
const roomOf = (s: Spec) => Math.min(ROOM, Number(s.room) || ROOM);
/** What's left on the disk for apps. The last of it is for swif, which often lives on the same one and has to be able to save whatever apps do. */
const free = () => { const d = statfsSync(home); return Math.max(0, d.bavail * d.bsize - Number(env.SWIF_BOX_KEEP ?? Math.min(2e9, d.blocks * d.bsize / 20))); };
const FULL = "swif's disk is nearly full. Whoever runs it can make room.";
/** With plenty left, each app may fill its own room. When there isn't, what's left is divided between the ones that are running, and the system holds each to its part. */
let tight = false;
async function share(more = 0) {
  const on = [...live.values()], each = free() / Math.max(1, on.length + more), was = tight; tight = each < ROOM;
  if (tight || was) await Promise.all(on.map((l) => driver.hold(join(datas, l.s.keep), roomOf(l.s), tight ? each : undefined).catch((e) => console.error(new Date().toISOString(), "Couldn't hold", l.s.keep, (e as Error).message))));
  return tight ? each : undefined;
}
/** Not known is as good as nothing here: the disk itself stops an app at the most any of them may save. */
const weigh = async (d: string) => (await driver.sizes([d]))[d] ?? 0;
const body = (q: IncomingMessage, max: number) => new Promise<Buffer>((ok, no) => { if (q.destroyed) return no(new No("They left.")); const a: Buffer[] = []; let n = 0; q.on("data", (d: Buffer) => { if ((n += d.length) > max) { no(new No("Too big.", 413)); q.destroy(); } else a.push(d); }); q.on("end", () => ok(Buffer.concat(a))); q.on("error", no); q.on("close", () => no(new No("They left."))); });
/** Files, one after another behind a line of JSON that says what they are. Only ever written inside `to`. */
function unpack(b: Buffer, to: string) {
  const cut = b.indexOf(10), { files } = JSON.parse(b.subarray(0, cut).toString()) as { files: [string, number][] };
  let k = cut + 1;
  for (const [p, n] of files) { const at = resolve(to, p); if (!at.startsWith(to + sep)) throw new No("That path leads outside."); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, b.subarray(k, k + n)); k += n; }
}
const listIn = (d: string, at = ""): [string, number][] => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listIn(join(d, e.name), `${at}${e.name}/`) : e.isFile() ? [[`${at}${e.name}`, statSync(join(d, e.name)).size] as [string, number]] : [])) : []);
const swap = async (from: string, to: string) => { const tmp = `${to}.new`; if (await weigh(from) > free()) throw new No(FULL, 507); rmSync(tmp, { recursive: true, force: true }); mkdirSync(dirname(to), { recursive: true }); try { if (existsSync(from)) await driver.copy(from, tmp); else mkdirSync(tmp, { recursive: true }); } catch (e) { rmSync(tmp, { recursive: true, force: true }); throw e; } rmSync(to, { recursive: true, force: true }); renameSync(tmp, to); };

// ---- Running
const key = (s: Spec) => `${s.keep}:${s.set}`, same = (a: Spec, b: Spec) => JSON.stringify([a.start, a.lang, a.hosts, a.env]) === JSON.stringify([b.start, b.lang, b.hosts, b.env]);
async function halt(k: string) { const l = live.get(k); if (!l) return; live.delete(k); await l.r.stop(); }
/** Lets whatever is being answered finish first, for a few seconds. */
const haltAll = async (keep: string) => { for (let k = 0; k < 50 && [...live.values()].some((l) => l.s.keep === keep && l.busy); k++) await new Promise((ok) => setTimeout(ok, 100)); await Promise.all([...live].filter(([, l]) => l.s.keep === keep).map(([k]) => halt(k))); };
/** Who gives up a place when they're all taken. First whatever nobody has used for a minute. After that it comes from whoever has the most running, counting the one that wants in, so nobody can hold every place by leaving windows open. Somebody with nothing running can have any place that isn't in use right now. */
function gives(by: string) {
  const n = new Map([[by, 1]]), mine = (l: Live) => l.s.by ?? "", old = (f: (l: Live) => boolean) => [...live].filter(([, l]) => l.ready && f(l)).sort((a, b) => a[1].used - b[1].used)[0]?.[0];
  for (const l of live.values()) n.set(mine(l), (n.get(mine(l)) ?? 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1] || (a[0] === by ? -1 : 1))[0][0];
  return old((l) => !l.busy && Date.now() - l.used > 60_000) ?? old((l) => !l.busy && mine(l) === top) ?? (top === by ? undefined : old((l) => mine(l) === top)) ?? (n.get(by) === 1 ? old((l) => !l.busy) : undefined);
}
let starting = 0;
async function wake(s: Spec): Promise<Live> {
  const have = live.get(key(s));
  // One that's still starting isn't ready to be asked, so whoever comes second waits with the first.
  if (have?.ready && !have.dead && !have.doubt && same(have.s, s)) { have.s.room = s.room; return have; }
  return turn(s.keep, async () => {
    let now = live.get(key(s));
    if (now?.doubt) { await Promise.race([now.r.ended, new Promise((ok) => setTimeout(ok, 1500))]); now.doubt = false; now = live.get(key(s)); }
    if (now && !now.dead && same(now.s, s)) return now;
    if (now) await halt(key(s));
    const dir = join(sets, sure(s.set));
    if (!existsSync(join(dir, ".ready"))) throw new No("need", 409);
    // Marked as wanted at once, so it isn't cleared out from under it.
    const t = new Date(); utimesSync(join(dir, ".ready"), t, t);
    const data = join(datas, sure(s.keep)); mkdirSync(data, { recursive: true });
    if (await weigh(data) > roomOf(s) * 1.1) throw new No(`It has saved as much as it can, ${Math.round(roomOf(s) / 1e6)} MB.`, 507);
    await guard();
    while (live.size + starting >= MOST) { const old = gives(s.by ?? ""); if (!old) throw new No("swif is very busy. Try again in a minute.", 503); await halt(old); }
    // Its place is taken from here on, or many starting together would all find the same one free.
    starting++; let l: Live, log: ReturnType<typeof note>;
    try {
    utimesSync(data, t, t);
    // Its older version can still be running for somebody, and then the folder is its own already.
    if (![...live.values()].some((l) => l.s.keep === s.keep)) await driver.own(data);
    await driver.hold(data, roomOf(s), await share(1)); caps.set(s.keep, roomOf(s));
    log = note(s.keep); l = { s, r: await driver.run(s, join(dir, "app"), data, log), used: Date.now(), busy: 0, ready: false };
    live.set(key(s), l);
    } finally { starting--; }
    const r = l.r; void r.ended.then((code) => { l.dead = `It stopped by itself${code ? ` (${code})` : ""}`; if (live.get(key(s)) === l) { log(l.dead); live.delete(key(s)); } });
    for (const end = Date.now() + 25_000; ;) {
      if (l.dead) throw new No(why(s.keep) || l.dead, 502);
      if (await new Promise<boolean>((ok) => { const q = request({ host: r.host, port: r.port, path: "/", method: "HEAD", timeout: 2000 }, (x) => { x.resume(); ok(true); }); q.on("error", () => ok(false)); q.on("timeout", () => { q.destroy(); ok(true); }); q.end(); })) break;
      if (Date.now() > end) { await halt(key(s)); throw new No("It didn't start listening. Make it listen on process.env.PORT, on every address and not only localhost.", 502); }
      await new Promise((ok) => setTimeout(ok, 60));
    }
    l.ready = true; return l;
  });
}
/** How much each may save, for telling its maker. */
const caps = new Map<string, number>();
/** The line that says what went wrong, out of everything it printed. */
const why = (keep: string) => { const l = (logs.get(keep) ?? []).map((x) => x.slice(21)); const line = [...l].reverse().find((x) => /^\s*(\w*Error|\w*Exception)\b.*:|^error:/i.test(x))?.trim().slice(0, 200) ?? ""; return /-122\b|quota exceeded|SQLITE_FULL|database or disk is full/i.test(l.slice(-14).join("\n")) ? (tight ? FULL : `It has saved as much as it can, ${Math.round((caps.get(keep) ?? ROOM) / 1e6)} MB.`) : line; };
setInterval(() => { const now = Date.now(); for (const [k, l] of live) if (!l.busy && l.ready && now - l.used > IDLE) void turn(l.s.keep, () => (!l.busy && now - l.used > IDLE ? halt(k) : Promise.resolve())); }, Math.min(IDLE, 15_000)).unref();
/** One app at a time, so whatever is wrong with one is only its own. */
let weighing = false;
async function weighAll() {
  if (weighing) return; weighing = true;
  for (const [k, l] of [...live]) try { if (await weigh(join(datas, l.s.keep)) > roomOf(l.s) * 1.1 && live.get(k) === l) { note(l.s.keep)("It saved more than it may, so swif stopped it."); await halt(k); } } catch (e) { console.error(new Date().toISOString(), "Couldn't measure", l.s.keep, (e as Error).message); }
  weighing = false; await share();
}
setInterval(() => void weighAll(), Number(env.SWIF_BOX_WEIGH ?? 60_000)).unref();

/** What's left from trying things out goes after a week. Code nobody has started for a month does too: swif sends it again if it's wanted. */
function tidyUp() {
  const old = (p: string, days: number) => Date.now() - statSync(p).mtimeMs > days * 864e5, used = new Set([...live.values()].flatMap((l) => [l.s.keep, l.s.set]));
  /** One that can't be cleared away doesn't keep the rest, or the box itself, from going on. */
  const each = (dir: string, over: (d: string) => boolean) => { for (const d of readdirSync(dir)) try { if (!used.has(d) && over(d)) away(join(dir, d)); } catch (e) { console.error(new Date().toISOString(), "Couldn't look at", d, (e as Error).message); } };
  each(datas, (d) => /^d[a-z0-9]+$|\.try$/.test(d) && old(join(datas, d), 7));
  each(sets, (d) => (!existsSync(join(sets, d, ".ready")) ? old(join(sets, d), 1) : old(join(sets, d, ".ready"), 30)));
}
tidyUp(); setInterval(tidyUp, 864e5).unref();

/** What a server part's packages may take, on top of what was sent. Most need far less than 100 MB, and the biggest ones people really use, like Next.js or pandas, stay under this. */
const PACKS = Number(env.SWIF_BOX_PACKS ?? 400e6);
/** Code can always be sent again and its packages fetched again, so it makes way before anything anybody saved. It goes when a quarter of the disk isn't free any more: the oldest that isn't running, from whoever has the most. */
async function clear(need: number) {
  const d = statfsSync(home), goal = need + d.blocks * d.bsize / 4; if (free() >= goal) return;
  const on = new Set([...live.values()].map((l) => l.s.set)), whose = (x: string) => readFileSync(join(sets, x, ".ready"), "utf8"), all = readdirSync(sets).filter((x) => existsSync(join(sets, x, ".ready")));
  const size = await driver.sizes(all.map((x) => join(sets, x))), n = new Map<string, number>(); for (const x of all) n.set(whose(x), (n.get(whose(x)) ?? 0) + (size[join(sets, x)] ?? 0));
  const idle = all.map((x) => ({ x, by: whose(x), at: statSync(join(sets, x, ".ready")).mtimeMs })).filter((x) => !on.has(x.x) && Date.now() - x.at > 60_000).sort((a, b) => a.at - b.at);
  while (idle.length && free() < goal) { const most = idle.reduce((a, b) => ((n.get(b.by) ?? 0) > (n.get(a.by) ?? 0) ? b : a)); idle.splice(idle.indexOf(most), 1); n.set(most.by, (n.get(most.by) ?? 0) - (size[join(sets, most.x)] ?? 0)); away(join(sets, most.x)); }
  if (free() < need) throw new No(FULL, 507);
}
/** Building takes a lot of the computer, so nobody has more than one going at a time, and others get their turn. What was sent is only read when its turn comes, or a queue of them would fill the memory. */
const build = <T>(by: string, f: () => Promise<T>) => (by ? turn(`by-${by}`, () => slot(f)) : slot(f));

// ---- What swif asks for
const spec = (q: IncomingMessage): Spec => { const s = JSON.parse(Buffer.from(String(q.headers["x-box"] ?? ""), "base64url").toString()) as Spec; sure(s.app); sure(s.keep); sure(s.set); if (s.by) sure(s.by); if (!/^[\w./-]{1,200}$/.test(s.start) || s.start.startsWith("-") || s.start.includes("..") || !["node", "python"].includes(s.lang)) throw new No("That can't be started."); return s; };
const json = (res: ServerResponse, x: unknown, status = 200) => { res.writeHead(status, { "content-type": "application/json", "x-box-says": "1" }); res.end(JSON.stringify(x)); };
const known = (q: IncomingMessage) => { const h = (s: string) => createHash("sha256").update(s).digest(); return timingSafeEqual(h(String(q.headers["x-box-key"] ?? "")), h(secret)); };
/** Only the box speaks for the box. */
const own = ({ "x-box-says": _, ...h }: IncomingMessage["headers"]) => h;
const pass = (q: IncomingMessage, l: Live) => { const { "x-box": _, "x-box-key": __, host: ___, ...h } = q.headers; return { host: l.r.host, port: l.r.port, method: q.method, path: q.url, headers: { ...h, host: String(q.headers["x-forwarded-host"] ?? "app") } }; };
/** The last ten copies of what an app saved, or as many as fit in twice its room. The newest always stays. */
async function thin(keep: string) {
  const dir = join(snaps, keep), all = readdirSync(dir).filter((n) => !n.startsWith("@") && !n.endsWith(".new")).sort((x, y) => statSync(join(dir, y)).ctimeMs - statSync(join(dir, x)).ctimeMs), size = await driver.sizes(all.map((n) => join(dir, n)));
  let sum = 0; all.forEach((n, k) => { sum += size[join(dir, n)] ?? 0; if (k && (k > 9 || sum > ROOM * 2)) away(join(dir, n)); });
}
async function admin(q: IncomingMessage, res: ServerResponse, [what, a, b, c]: string[]) {
  if (what === "ok") return json(res, { ok: !open, driver: driver.name, seal: driver.seal, wall: open ? "missing" : "up", mended, running: live.size, tight }, open ? 503 : 200);
  if (what === "set" && q.method === "PUT") {
    const set = sure(a), dir = join(sets, set), lang = sure(b) as Spec["lang"], by = c ? sure(c) : "";
    return turn(`set-${set}`, () => build(by, async () => {
      const got = await body(q, 550e6); if (existsSync(join(dir, ".ready"))) return json(res, { ok: true });
      await clear(got.length + PACKS); await guard();
      rmSync(dir, { recursive: true, force: true }); mkdirSync(join(dir, "app"), { recursive: true });
      unpack(got, join(dir, "app"));
      try { await driver.own(join(dir, "app")); await driver.hold(join(dir, "app"), got.length + PACKS, free() / 2); await driver.build(join(dir, "app"), lang, () => {}); } catch (e) { rmSync(dir, { recursive: true, force: true }); throw new No(/ENOSPC|EDQUOT|-122\b|quota exceeded|no space left|UNKNOWN: unknown error/i.test((e as Error).message) ? `Its packages take more than ${Math.round(PACKS / 1e6)} MB, which is more than swif has room for.` : `Its packages didn't install. ${(e as Error).message}`.slice(0, 400), 422); }
      writeFileSync(join(dir, ".ready"), by); json(res, { ok: true });
    }));
  }
  if (what === "unset" && q.method === "POST") { const set = sure(a); return turn(`set-${set}`, async () => { const on = [...live.values()].some((l) => l.s.set === set); if (!on) rmSync(join(sets, set), { recursive: true, force: true }); json(res, { ok: !on }); }); }
  // Runs a project's build, and sends back everything that's there afterwards. Nothing stays here.
  if (what === "make" && q.method === "PUT") {
    const dir = join(making, sure(a));
    return build(b ? sure(b) : "", async () => {
      try {
        const got = await body(q, 550e6); await clear(1.5e9); await guard();
        rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); unpack(got, dir); await driver.own(dir); await driver.hold(dir, 1.5e9, free() / 2);
        await driver.make(dir, () => {}).catch((e) => { throw new No((e as Error).message.slice(0, 400), 422); });
        const files = listIn(dir).filter(([p]) => !/(^|\/)(node_modules|\.git|\.cache|\.next|\.svelte-kit|\.turbo|\.parcel-cache)\//.test(p));
        if (files.length > 4000 || files.reduce((n, [, x]) => n + x, 0) > 500e6) throw new No("What it made is too big for swif.", 422);
        res.writeHead(200, { "content-type": "application/octet-stream", "x-box-says": "1" }); res.write(`${JSON.stringify({ files })}\n`);
        for (const [p] of files) for await (const d of createReadStream(join(dir, p))) if (!res.write(d)) await new Promise((ok) => { res.once("drain", ok); res.once("close", ok); });
        res.end();
      } finally { rmSync(dir, { recursive: true, force: true }); }
    });
  }
  if (what === "sizes") return json(res, Object.fromEntries(Object.entries(await driver.sizes(readdirSync(datas).filter((d) => !/^d[a-z0-9]+$|\.(try|new)$/.test(d)).map((d) => join(datas, d)))).map(([d, n]) => [basename(d), n])));
  const keep = sure(a), at = join(datas, keep), snap = (n: string) => join(snaps, keep, sure(n));
  if (what === "logs") return json(res, { lines: logs.get(keep) ?? [], why: why(keep) });
  if (q.method !== "POST" && what !== "copy") return json(res, { error: "No." }, 405);
  if (what === "stop") return turn(keep, async () => { await haltAll(keep); json(res, { ok: true }); });
  // A copy is only good if nothing is writing, so it's stopped first. The next visit starts it again.
  if (what === "snap") return turn(keep, async () => { await haltAll(keep); await swap(at, snap(b)); await thin(keep); json(res, { ok: true }); });
  if (what === "back") return turn(keep, async () => { if (!existsSync(snap(b))) throw new No("There's no copy from then.", 404); await haltAll(keep); await swap(snap(b), at); json(res, { ok: true }); });
  if (what === "from") { const src = join(datas, sure(b)); await turn(b, async () => { await haltAll(b); await turn(keep, async () => { await haltAll(keep); await swap(src, at); }); }); return json(res, { ok: true }); }
  if (what === "put") { const got = await body(q, ROOM * 1.2); return turn(keep, async () => { if (got.length * 2 > free()) throw new No(FULL, 507); const tmp = join(home, `in-${keep}`); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true }); try { unpack(got, tmp); await haltAll(keep); await swap(tmp, at); } finally { rmSync(tmp, { recursive: true, force: true }); } json(res, { ok: true }); }); }
  if (what === "drop") return turn(keep, async () => { await haltAll(keep); rmSync(at, { recursive: true, force: true }); rmSync(join(snaps, keep), { recursive: true, force: true }); logs.delete(keep); caps.delete(keep); json(res, { ok: true }); });
  if (what === "copy") {
    // Everything it has saved, for the daily backup. Copied first, so the app isn't kept waiting while it's sent.
    const tmp = join(home, `out-${keep}`);
    try {
      // Only what an app may save. One file can have thousands of names, or a size it doesn't take up, and would fill the disk the backup goes to.
      const over = () => { throw new No("It holds more than an app may save, so it isn't copied.", 413); };
      await turn(keep, async () => { await haltAll(keep); if (await weigh(at) > ROOM * 1.1) over(); await swap(at, tmp); });
      const files = listIn(tmp); if (files.reduce((n, [, x]) => n + x, 0) > ROOM * 1.1) over(); res.writeHead(200, { "content-type": "application/octet-stream", "x-box-says": "1" }); res.write(`${JSON.stringify({ files })}\n`);
      for (const [p] of files) for await (const d of createReadStream(join(tmp, p))) if (!res.write(d) && !res.destroyed) await new Promise((ok) => { res.once("drain", ok); res.once("close", ok); });
      res.end();
    } finally { rmSync(tmp, { recursive: true, force: true }); }
    return;
  }
  json(res, { error: "Not here." }, 404);
}
const server = createServer((q, res) => {
  const go = async () => {
    if (!known(q)) return json(res, { error: "No." }, 403);
    if (!q.headers["x-box"]) return admin(q, res, (q.url ?? "").split("/").slice(1).map(decodeURIComponent));
    const l = await wake(spec(q)); l.busy++; l.used = Date.now();
    const done = () => { l.busy--; l.used = Date.now(); };
    let over = false, over_ = false; const once = () => { if (!over) { over = true; done(); } };
    const out = request(pass(q, l), (r) => passOn(r, res, own(r.headers), () => json(res, { error: "Its server part gave an answer that isn't one." }, 502)));
    // Nobody asked it to change over to something else, and Node would leave whoever asked waiting.
    out.on("upgrade", (_, t) => { t.destroy(); if (!res.headersSent) json(res, { error: "Its server part gave an answer that isn't one." }, 502); });
    out.on("error", (e) => { once(); if (!over_) l.doubt = true; if (res.headersSent) res.destroy(); else setTimeout(() => json(res, { error: why(l.s.keep) || `Its server part stopped answering (${(e as Error).message})` }, 502), 150); });
    res.on("close", () => { over_ = true; once(); out.destroy(); }); q.pipe(out);
  };
  go().catch((e) => { if (!(e instanceof No)) console.error(new Date().toISOString(), q.url, e); if (res.headersSent) res.destroy(); else json(res, { error: e instanceof No ? e.message : "The box had a problem." }, e instanceof No ? e.status : 500); });
});
server.on("upgrade", async (q, s: Socket, first: Buffer) => {
  s.on("error", () => s.destroy());
  try {
    if (!known(q)) throw new No("No.", 403);
    const l = await wake(spec(q)); l.busy++; let over = false; const once = () => { if (!over) { over = true; l.busy--; l.used = Date.now(); } };
    s.on("close", once);
    const o = pass(q, l), out = request({ ...o, headers: { ...o.headers, connection: "Upgrade", upgrade: q.headers.upgrade ?? "websocket" } });
    out.on("upgrade", (r, t, more) => { t.on("error", () => t.destroy()); s.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`).join("\r\n")}\r\n\r\n`); if (more.length) s.write(more); if (first.length) t.write(first); s.on("data", () => (l.used = Date.now())); t.pipe(s); s.pipe(t); for (const e of ["end", "close"]) { s.on(e, () => t.destroySoon()); t.on(e, () => s.destroySoon()); } });
    out.on("response", (r) => { r.resume(); s.end(`HTTP/1.1 ${r.statusCode} No\r\nconnection: close\r\n\r\n`); }); out.on("error", () => { once(); s.destroy(); }); out.end();
  } catch { s.end("HTTP/1.1 502 No\r\nconnection: close\r\n\r\n"); }
});
server.requestTimeout = 11 * 60_000;
server.listen(port, env.SWIF_BOX_BIND ?? "127.0.0.1", () => {
  // Everybody's apps are behind this one program. Whatever one of them manages to upset, the others go on. Not before now, though: a box that can't start should say so and stop.
  process.on("uncaughtException", (e) => console.error(new Date().toISOString(), "SOMETHING WENT WRONG, and it goes on:", e));
  console.log(`${new Date().toISOString()} The box is on ${port}, ${driver.name}${unsealed ? ", NOTHING SEALED OFF" : ""}`);
});
const bye = async () => { await Promise.all([...live.keys()].map(halt)); process.exit(0); };
process.on("SIGINT", () => void bye()); process.on("SIGTERM", () => void bye());
