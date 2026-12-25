// What people share, on its way in and once it's here. The reading itself is in read.ts, which runs apart from the server, because somebody else wrote
// every word of what it reads. This keeps what came of it.
import { Worker } from "node:worker_threads";
import type { Who } from "../src/lib/data.ts";
import { blob, putBlob } from "./blobs.ts";
import { apps, site } from "./config.ts";
import { all, one, run, token, tx } from "./db.ts";
import { bytes, keyCheck, keyed, MAX, MAYBE, nice, sifted, strays, tidy, titled, type Files, type From, type Leak } from "./read.ts";
import type { Answer, Had, Job, Kept, Looked } from "./reader.ts";
import { clean, Nope, type Check, type Draft } from "./world.ts";

export { blob, blobAt, putBlob } from "./blobs.ts";
export { cutKeys, leaksIn, MAX, sifted, strays, unzip, type Files, type From, type Leak } from "./read.ts";

// ---- What's kept
/** How much more somebody can send today. What they may have in their apps is far less than this, and `fit` checks it. This only stops a flood of uploads nobody ever shares. */
const roomFor = (who: Who) => MAX.person - one<{ n: number }>("select coalesce(sum(size), 0) n from (select distinct f.hash, f.size from files f join sets s on s.id = f.sid where s.user = ?)", who)!.n;
/** Files that are there already, under a name of their own. */
function keepSet(who: Who, files: Kept[]): string {
  const id = `s${token(16)}`;
  tx(() => { run("insert into sets values (?, ?, ?, ?)", id, who, files.reduce((n, [, , size]) => n + size, 0), Date.now()); for (const [p, h, n] of files) run("insert into files values (?, ?, ?, ?)", id, p, h, n); });
  return id;
}
export function putSet(who: Who, files: Files): string {
  if ([...files.values()].reduce((n, b) => n + b.length, 0) > roomFor(who)) throw new Nope("You've sent more than swif can take in a day. Try again tomorrow.", 429);
  return keepSet(who, [...files].map(([p, b]) => [p, putBlob(b), b.length]));
}
export const fileIn = (set: string, path: string) => one<{ hash: string; size: number }>("select hash, size from files where sid = ? and path = ?", set, path);
const rowsOf = (set: string): Kept[] => all<{ path: string; hash: string; size: number }>("select path, hash, size from files where sid = ?", set).map((f) => [f.path, f.hash, f.size]);
export const filesOf = (set: string, only?: RegExp): Files => new Map(rowsOf(set).filter(([p]) => !only || only.test(p)).map(([p, h]) => [p, blob(h)]));

// ---- Reading, apart from the server
/** How long one may take to read, and how long to put away once it's read. Most take less than a second. */
const LONG = Number(process.env.SWIF_READ_FOR) || 30_000, SAVING = 180_000;
/** Something that was too much to read, and which file it was. */
class Slow extends Error { file: string; constructor(file: string) { super(`${file || "Something in there"} was too much for swif to read`); this.file = file; } }
const on = new Set<Who>(), queue: { who: Who; big: boolean; go: () => void }[] = []; let large = false;
const next = () => { for (let k = 0; k < queue.length && on.size < 2;) { const t = queue[k]; if (on.has(t.who) || (t.big && large)) { k++; continue; } queue.splice(k, 1); on.add(t.who); large ||= t.big; t.go(); } };
/** Everything that's been sent and isn't done with is in memory, so only so much of it is let in at a time, and only so much of one person's. The rest waits outside, unread. */
const ROOMY = 800e6, waits: { who: Who; size: number; go: () => void }[] = [], held = new Map<Who, number>(); let holding = 0;
const letIn = () => { for (let k = 0; k < waits.length;) { const t = waits[k], had = held.get(t.who) ?? 0; if ((holding && holding + t.size > ROOMY) || (had && had + t.size > ROOMY / 4)) { k++; continue; } waits.splice(k, 1); holding += t.size; held.set(t.who, had + t.size); t.go(); } };
export async function hold<T>(who: Who, size: number, go: () => Promise<T>): Promise<T> {
  if (waits.filter((t) => t.who === who).length >= 5) throw new Nope("swif is still reading what you sent before. Try again in a minute.", 429);
  await new Promise<void>((ok, no) => { const t = { who, size, go: () => { clearTimeout(late); ok(); } }, late = setTimeout(() => { const k = waits.indexOf(t); if (k >= 0) { waits.splice(k, 1); no(new Nope("swif is busy reading what others sent. Try again in a minute.", 503)); } }, 80_000); waits.push(t); letIn(); });
  try { return await go(); } finally { holding -= size; const n = held.get(who)! - size; if (n > 0) held.set(who, n); else held.delete(who); letIn(); }
}
/** One at a time for each person, and two at once in all but only one big one, so nobody's files keep everybody else's waiting for long. */
async function turn<T>(who: Who, big: boolean, go: () => Promise<T>): Promise<T> {
  if (queue.filter((t) => t.who === who).length >= 5) throw new Nope("swif is still reading what you sent before. Try again in a minute.", 429);
  await new Promise<void>((ok) => { queue.push({ who, big, go: ok }); next(); });
  try { return await go(); } finally { on.delete(who); if (big) large = false; next(); }
}
/** Has it read, and stops it when it takes too long. */
const hand = <T extends Answer>(who: Who, job: Job, move: ArrayBuffer[] = []): Promise<T> => turn(who, job.do === "look" ? job.body.byteLength > 100e6 || (job.at.length === 1 && /\.zip$/i.test(job.at[0][0])) : [...job.page, ...job.back].reduce((n, [, , s]) => n + s, 0) > 100e6, () => new Promise<T>((ok, no) => {
  const k = new Worker(new URL("./reader.ts", import.meta.url), { workerData: job, transferList: move, resourceLimits: { maxOldGenerationSizeMb: 768 } }); let file = "", saving = false;
  const end = (then: () => void) => { clearTimeout(t); void k.terminate(); then(); }, late = () => end(() => no(new Slow(file))); let t = setTimeout(late, LONG);
  k.on("message", (x: Answer) => {
    if ("file" in x) file = x.file;
    else if ("saving" in x) { saving = true; clearTimeout(t); t = setTimeout(late, SAVING); }
    else end(() => ("sorry" in x ? no(new Nope(x.sorry, x.status)) : ok(x as T)));
  });
  k.on("error", (e: Error & { code?: string }) => end(() => {
    if (e.code === "ERR_WORKER_OUT_OF_MEMORY") return no(new Slow(file));
    // Putting it away went wrong, so it isn't the files. Anything else is, and it would be the same the next time.
    if (saving) return no(e);
    console.error(new Date().toISOString(), "reading", file, e); no(new Nope(`swif can't make sense of ${file || "what was sent"}.`));
  }));
  k.on("exit", () => end(() => no(new Error("The reading ended early"))));
})).catch((e) => { throw e instanceof Slow && job.do !== "look" ? new Nope(`${e.message}.`) : e; });

/** What was sent, in one piece, with where each file is in it. */
export type Raw = { body: ArrayBuffer; at: [path: string, from: number, size: number][] };
/** Big ones are handed over instead of copied, so `files` can't be used after this. */
export function rawOf(files: Files): Raw {
  const l = [...files], b = l[0]?.[1].buffer as ArrayBuffer | undefined, size = l.reduce((n, [, x]) => n + x.length, 0);
  if (b && size > 1e6 && b.byteLength < size * 1.5 && l.every(([, x]) => x.buffer === b)) return { body: b, at: l.map(([p, x]) => [p, x.byteOffset, x.length]) };
  const body = new Uint8Array(size); let k = 0;
  return { body: body.buffer, at: l.map(([p, x]) => { body.set(x, k); k += x.length; return [p, k - x.length, x.length]; }) };
}
/** Looks through what somebody sent and keeps what goes. `raw` comes back, for when it's looked at again. */
export async function look(who: Who, raw: Raw, o: From): Promise<{ d: Draft; make?: Uint8Array; raw: Raw; folder?: string }> {
  let x: Looked;
  try { x = (await hand<{ looked: Looked }>(who, { do: "look", body: raw.body, at: raw.at, o, room: roomFor(who) }, [raw.body])).looked; } catch (e) {
    if (!(e instanceof Slow)) throw e;
    const tip = "Make it smaller, or split it up. If the app doesn't need it, name it under \"leave\" in swif.json.";
    return { raw, d: { id: `d${token(12)}`, group: o.group, from: o.from, name: nice(o.folder ?? ""), kind: "App", found: o.folder ?? "A folder", what: e.message, tip, stop: true, note: "", host: { on: "here" }, hosts: [], caps: [], saves: false, together: true, leaks: [], checks: [{ id: "what", label: "Work out what it is", state: "bad", result: e.message }] } };
  }
  const { d, kept: k } = x; d.id = `d${token(12)}`;
  if (k.page) d.set = keepSet(who, k.page);
  if (k.back) d.back!.set = keepSet(who, k.back);
  if (k.both) d.undo = { ...d.undo!, set: keepSet(who, k.both), back: k.under && { set: keepSet(who, k.under) } };
  return { d, make: x.make, raw: { body: x.body, at: raw.at }, folder: x.folder };
}
type Inside = { set?: string; back?: { set?: string } };
const hadIn = (b: Inside): Had => ({ page: b.set ? rowsOf(b.set) : [], back: b.back?.set ? rowsOf(b.back.set) : [] });
/** Looks for passwords in something swif already has. `no` is what's about to be left out of its page and its server part. */
export const findsIn = async (who: Who, b: Inside, okay?: string[], no: { page: string[]; back: string[] } = { page: [], back: [] }): Promise<Leak[]> => { const h = hadIn(b); return (await hand<{ finds: Leak[] }>(who, { do: "finds", page: h.page.filter(([p]) => !no.page.includes(p)), back: h.back.filter(([p]) => !no.back.includes(p)), okay })).finds; };

/** What comes up from a page or an agent: a line of JSON saying what follows, then every file one after another. */
export function unpack(body: Buffer): { head: Record<string, unknown>; files: Files } {
  const cut = body.indexOf(10);
  let head: Record<string, unknown> & { files?: [string, number][] };
  try { head = JSON.parse(body.subarray(0, cut).toString("utf8")); } catch { throw new Nope("That didn't arrive in one piece. Try again."); }
  const files: Files = new Map();
  let k = cut + 1;
  if (!Array.isArray(head.files) || head.files.length > MAX.files) throw new Nope(`That's too many files. swif takes up to ${MAX.files}.`, 413);
  for (const [path, size] of head.files) {
    if (!Number.isInteger(size) || size < 0 || k + size > body.length) throw new Nope("That didn't arrive in one piece. Try again.");
    const p = tidy(String(path));
    if (p) files.set(p, body.subarray(k, k + size));
    k += size;
  }
  return { head, files };
}
/** What a page calls itself. */
const calls = (set?: string) => { const f = set && fileIn(set, "index.html"); return (f && f.size < 5e6 && titled.exec(blob(f.hash).toString("utf8"))?.[1].trim()) || ""; };
/** An update that calls itself something else may be the wrong folder. */
export function sameApp(d: Draft, name: string, was?: string): Check | undefined {
  const a = calls(d.set), b = calls(was), flat = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""), like = (x: string, y: string) => flat(x).includes(flat(y)) || flat(y).includes(flat(x));
  return !a || !b || like(a, b) || like(a, name) ? undefined : { id: "same", label: `Is this still ${name}?`, state: "warn", result: `It calls itself ${clean(a, 40)}` };
}
const checked = (d: Draft): Draft => ({ ...d, checks: [...d.checks.filter((c) => !["left", "said", "goes", "gone"].includes(c.id)), ...sifted(d)] });
/** Looks for passwords again, after what's in it changed or its maker said what isn't one. */
async function rekey(who: Who, d: Draft): Promise<Draft> {
  if (!d.set) return d;
  const x = { ...d, ...keyed(await findsIn(who, { set: d.set, back: d.back }, d.okay)) };
  return { ...x, checks: d.checks.map((c) => (c.id !== "keys" ? c : x.leaks.length || !d.okay?.length ? (c.label === "Password taken out" && !x.leaks.length ? c : keyCheck(x.leaks, x.inside, !!x.guess)) : { id: "keys", label: "Look for passwords left in it", state: "ok", result: d.okay.length > 1 ? "You said they aren't any" : "You said it isn't one" })) };
}
const recount = (d: Draft): Draft => { const n = one<{ n: number; b: number }>("select count(*) n, coalesce(sum(size), 0) b from files where sid = ?", d.back?.set ?? d.set!)!; return { ...d, found: d.found.replace(/, [\d,]+ files?, .*$/, `, ${n.n} file${n.n === 1 ? "" : "s"}, ${bytes(n.b)}`) }; };
/** What was left out, the way it's remembered. One that swif.json asked for is marked, so asking for it doesn't bring it back. */
export const outs = (was: string[] | undefined, gone: string[], named: string[], root?: string) => [...new Set([...(was ?? []), ...gone.flatMap((p) => { const f = root ? `${root}/${p}` : p; return named.includes(p) ? [f, `=${f}`] : [f]; })])].slice(-2000);
/** The same files without some of them. */
export const cutSet = (who: Who, set: string, gone: string[]) => { const no = new Set(gone); return keepSet(who, rowsOf(set).filter(([p]) => !no.has(p))); };
/** Takes those out of the copy that's being shared, or just the ones that were picked. */
export async function dropStrays(who: Who, d: Draft, picked?: unknown): Promise<Draft> {
  const all = strays(d), out = Array.isArray(picked) ? all.filter((p) => picked.includes(p)) : all, no = new Set(out), rest = (l?: string[]) => { const x = l?.filter((p) => !no.has(p)); return x?.length ? x : undefined; }, under = out.map((p) => (d.root ? `${d.root}/${p}` : p));
  if (!out.length) return d;
  return checked(await rekey(who, recount({ ...d, set: cutSet(who, d.set!, out), back: d.back && { ...d.back, set: cutSet(who, d.back.set!, under) }, left: [...(d.left ?? []), ...under], only: rest(d.only), loose: rest(d.loose), out: outs(d.out, out, d.only ?? [], d.root),
    undo: d.undo ?? { set: d.set!, back: d.back && { set: d.back.set! }, only: d.only, loose: d.loose, left: d.left, out: d.out },
    checks: d.checks.map((c) => (c.id === "run" && c.result === "None found" ? { ...c, result: MAYBE } : c)) })));
}
/** The other way round, when it turned out the app needed them. */
export async function putBack(who: Who, d: Draft): Promise<Draft> {
  if (!d.undo) return d;
  const u = d.undo; return checked(await rekey(who, recount({ ...d, set: u.set, back: d.back && { ...d.back, set: u.back?.set ?? d.back.set }, only: u.only, loose: u.loose, left: u.left, out: u.out ?? [], chose: undefined, undo: undefined })));
}
/** Its maker says these aren't passwords. One that says what it is can't be waved through. */
export async function notKeys(who: Who, d: Draft, ids: unknown): Promise<Draft> {
  const l = Array.isArray(ids) ? (d.guess ?? []).filter((x) => ids.includes(x)) : []; if (!l.length) return d;
  return rekey(who, { ...d, okay: [...new Set([...(d.okay ?? []), ...l])].slice(-2000) });
}
/** Everything that's in it, by name. */
export const namesIn = (set: string): string[] => all<{ path: string }>("select path from files where sid = ? order by path", set).map((f) => f.path);
/** Takes the passwords out of the copy that's being shared. */
export async function fixKeys(who: Who, d: Draft): Promise<Draft> {
  const cut = await hand<{ cut: { page: Kept[]; back: Kept[] } }>(who, { do: "cut", ...hadIn(d), okay: d.okay });
  // Looked at again afterwards, so it only says so when it's true.
  return rekey(who, { ...d, set: keepSet(who, cut.cut.page), back: d.back && { ...d.back, set: keepSet(who, cut.cut.back) }, undo: undefined, inside: undefined, leaks: [], guess: undefined, checks: d.checks.map((c) => (c.id === "keys" ? { id: "keys", label: "Password taken out", state: "ok", result: "Only from the copy you share. If anybody's seen it, change it" } : c)) });
}
/** Something that's already online, and stays where it is. */
export function lookLink(raw: unknown, group: string): Draft {
  const text = String(raw ?? "").trim(), local = "That only opens on your own computer. Have your AI add it instead, and friends can open it.";
  let u: URL;
  try { u = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`); } catch { throw new Nope("That isn't a link. Try something like yoursite.com."); }
  const h = u.hostname;
  if (/^\d{2,5}$/.test(text) || h === "localhost" || /^(127|10|192\.168|169\.254|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.|\.(local|localhost)$/.test(h)) throw new Nope(local);
  if (!/^https?:$/.test(u.protocol) || !h.includes(".") || u.username || h === site.hostname || h.endsWith(`.${apps.split(":")[0]}`)) throw new Nope("That isn't a link. Try something like yoursite.com.");
  if (/^[\d.]+$/.test(h) || h.startsWith("[")) throw new Nope("swif needs an address with a name, like yoursite.com. Or have your AI add it.");
  if (/^(www\.)?github\.com$/.test(h)) throw new Nope("That isn't a link to a project. It looks like github.com/somebody/project.");
  const url = `${u.host}${u.pathname.replace(/\/+$/, "")}${u.search}`.slice(0, 500);
  return { id: `d${token(12)}`, group, from: "link", name: nice(h.replace(/^www\./, "").split(".")[0]), kind: "App", found: url, what: "It's a website, so it stays where it is", note: "", host: { on: "web", url }, hosts: [], caps: [], saves: false, together: false, leaks: [], checks: [{ id: "what", label: "Work out what it is", state: "ok", result: "It's a website, so it stays where it is" }, { id: "keys", label: "Look for passwords left in it", state: "skip", result: "Not checked. swif only sees the address, not the code" }] };
}
