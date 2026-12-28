// Reads what somebody shared: what it is, what it wants, and whether there's a password left in it. Somebody else wrote every word of it, so this
// runs in reader.ts, apart from the server, where it can be stopped when it takes too long. That's why nothing in here knows about the database.
import { createHash } from "node:crypto";
import { posix } from "node:path";
import { inflateRawSync } from "node:zlib";
import type { Cap, CapKey, Job, Kind, Suits } from "../src/lib/data.ts";
import { list } from "../src/lib/rules.ts";
import { apps, box, site } from "./config.ts";
import { leaving, never, secret, sift, some, stores, without } from "./sift.js";
import type { Check, Draft } from "./world.ts";

/** Why it can't be read, said the way the page will say it. */
export class No extends Error { status: number; constructor(m: string, status = 400) { super(m); this.status = status; } }
/** Told which file is being read, so one that's too much can be named. */
export const reading = { now: (_: string) => {} };
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
/** The same as in world.ts, which can't be used in here because it opens the database. */
const clean = (s: unknown, max: number) => [...String(s ?? "").replace(/[\p{Cc}\p{Co}\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();

export type Files = Map<string, Buffer>;
/** `once` is what one request can carry, and anything bigger comes in pieces. */
export const MAX = { once: 95e6, piece: 25e6, body: 500e6, open: 500e6, files: 4000, person: 20e9 };
/** A plain path inside the folder, or nothing. */
export function tidy(p: string): string {
  const parts = p.replace(/\\/g, "/").split("/").filter((x) => x && x !== ".");
  return !parts.length || parts.some((x) => x === ".." || /[\u0000-\u001f:]/.test(x)) || p.length > 400 ? "" : parts.join("/").normalize("NFC");
}
/** Opens a zip, and gives up on one that's made to blow up. */
export function unzip(b: Buffer): Files {
  const out: Files = new Map();
  let end = b.length - 22;
  while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new No("That zip can't be opened.");
  let k = b.readUInt32LE(end + 16), total = 0;
  const n = b.readUInt16LE(end + 10);
  if (n > MAX.files * 3) throw new No("There are too many files in that zip.", 413);
  try {
    for (let f = 0; f < n; f++) {
      if (b.readUInt32LE(k) !== 0x02014b50) break;
      const how = b.readUInt16LE(k + 10), packed = b.readUInt32LE(k + 20), size = b.readUInt32LE(k + 24), nl = b.readUInt16LE(k + 28), xl = b.readUInt16LE(k + 30), cl = b.readUInt16LE(k + 32), from = b.readUInt32LE(k + 42);
      const path = tidy(b.subarray(k + 46, k + 46 + nl).toString("utf8")), dir = b[k + 45 + nl] === 47;
      k += 46 + nl + xl + cl;
      if (!path || dir || (never.test(path) && !secret(path))) continue;
      if ((total += size) > MAX.open || size > MAX.body) throw new No("That zip is too big once it's opened.", 413);
      const start = from + 30 + b.readUInt16LE(from + 26) + b.readUInt16LE(from + 28), raw = b.subarray(start, start + packed);
      if (how !== 0 && how !== 8) continue;
      out.set(path, how ? inflateRawSync(raw, { maxOutputLength: Math.max(1, size) }) : raw);
      if (out.size > MAX.files) throw new No("There are too many files in that zip.", 413);
    }
  } catch (e) { if (e instanceof No) throw e; throw new No("That zip can't be opened."); }
  return out;
}

const isText = /\.(html?|[mc]?js|ts|jsx|tsx|css|json[c5l]?|txt|md|ya?ml|py|toml|svg|xml|webmanifest|map|env|bak|old|conf|config|cfg|ini|log|properties|sql|csv|tsv|sh|ps1|bat|php|rb|go|rs|vue|svelte|astro)$|(^|\/)[^./]+$/i;
const media = /\.(png|jpe?g|gif|webp|avif|ico|bmp|mp[34]|m4a|og[gv]|opus|wav|flac|webm|mov|woff2?|ttf|otf|eot|glb|wasm|pdf|zip|gz|br|unityweb|ktx2?|basis|dds|hdr|exr)$/i;
/** Windows writes some text two bytes to a letter. Says which way round. */
const wide16 = (b: Buffer): "" | "le" | "be" => { if (b.length < 4) return ""; const [p, q, x, y] = b; return (p === 255 && q === 254 && (x || y)) || (p && !q && x && !y) ? "le" : (p === 254 && q === 255) || (!p && q && !x && y) ? "be" : ""; };
/** Text, whatever it's called. One with an ending nobody knows is told by what's in it. */
const wordy = (p: string, b: Buffer) => b.length <= 2e7 && (isText.test(p) || (!media.test(p) && (!b.subarray(0, 8000).includes(0) || !!wide16(b))));
export const textIn = (b: Buffer): string => { const k = wide16(b); return !k ? b.toString("utf8") : (k === "le" ? b.subarray(0, b.length & ~1) : Buffer.from(b.subarray(0, b.length & ~1)).swap16()).toString("utf16le"); };
/** And back the way it was. */
const textOut = (t: string, was: Buffer) => { const k = wide16(was); return !k ? Buffer.from(t) : k === "le" ? Buffer.from(t, "utf16le") : Buffer.from(t, "utf16le").swap16(); };
/** Everything but code and tables. In the rest, settings and notes and endings nobody knows, a password can sit on a line of its own without quotes. */
const loose_ = { test: (p: string) => !/\.(html?|xhtml|[mc]?js|ts|jsx|tsx|css|json[c5l]?|geojson|gltf|py|svg|xml|webmanifest|map|sql|csv|tsv|php|rb|go|rs|vue|svelte|astro|glsl|vert|frag|wgsl|atlas|fnt|mtl|obj)$/i.test(p) };
/** Keys that say what they are. Anything else only looks like a password, and its maker can say it isn't one. */
const keyLike = /(?<![\w-])sk-(?=[A-Za-z0-9_-]{0,80}\d)[A-Za-z0-9_-]{16,}|\b[srp]k_(?:live|test)_[A-Za-z0-9]{10,}|\bwhsec_[A-Za-z0-9]{20,}|\bglpat-[\w-]{18,}|\bhf_[A-Za-z0-9]{30,}|\bnpm_[A-Za-z0-9]{34,}|\bSG\.[\w-]{16,32}\.[\w-]{30,60}|hooks\.slack\.com\/services\/T\w+\/B\w+\/\w{16,}|AKIA[0-9A-Z]{16}|gh[pous]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|xox[abp]-[\w-]{10,}|\b[MNO][\w-]{23,27}\.[\w-]{6}\.[\w-]{27,}|discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
/** A password written into the code, or in an address. */
const passLike = /(\b(?:(?:client|db|database|admin|app|user|root|master|service|session|signing|webhook|smtp|mail|jwt|aws|my|private)[_-]?)?(?:password|passwd|secret|api_?key|access_?(?:token|key)|auth_?token|secret_?key)["']?\s*[:=]\s*["'])(?!\s*(?:password|your|enter|type|\*+|x{4,}))[^"'\s<>{}$]{8,}(?=["'])|(\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|https?|amqp):\/\/[^\s:@/"']+:)[^\s@/"'<>{}$]+(?=@)/i;
/** Some editors on Windows put a mark nobody sees at the start of a file, so the first line can begin with one. */
const lineLike = /^([\ufeff\u200b\u2060]{0,3}[ \t]{0,40}(?:(?:export|set)[ \t]{1,9})?[\w.-]{0,60}(?:password|passwd|secret|api_?key|token)\w{0,40}[ \t]{0,20}[:=][ \t]{0,20})(?!(?:your|enter|type|change|\*+|x{4,}))(?=\S{0,3000}[\d!@%^&*+=-])[^\s"'#<>{}$()]{8,3000}[ \t]{0,20}\r?$/im;
/** Google's. Some are meant to be in a page and some aren't, and they all look the same. */
const googles = /AIza[\w-]{20,}/;
/** Every one in a file, where it starts and ends. `cut` is where the password itself starts, after its name. `all` is what its maker gets to see, to the end of what it's part of. */
type Spot = { n: number; end: number; cut: number; sure: boolean; id: string; all: string };
/** What it's called, when that's right in front of it. */
const calledIt = /[\w$.-]{1,60}["']?[ \t]{0,20}[:=][ \t]{0,20}["'`]?$/;
function spots(p: string, t: string, okay: Set<string>): Spot[] {
  const raw: Omit<Spot, "id" | "all">[] = [];
  for (const [re, flags, sure] of [[keyLike, "g", true], [passLike, "gi", false], ...(loose_.test(p) ? [[lineLike, "gim", false]] : []), [googles, "g", false]] as [RegExp, string, boolean][]) {
    for (const m of t.matchAll(new RegExp(re, flags))) {
      const pre = m[1] ?? m[2] ?? "", named = pre ? 0 : calledIt.exec(t.slice(Math.max(0, m.index - 90), m.index))?.[0].length ?? 0; let n = m.index - named, end = m.index + m[0].trimEnd().length, cut = m.index + pre.length;
      // It ends at the quote it began with, not at the first one.
      const q = /["']$/.exec(pre)?.[0]; if (q && t[end] !== q) { const rest = t.slice(end, end + 2000), k = rest.search(q === '"' ? /["\n]/ : /['\n]/); if (rest[k] === q) end += k; }
      raw.push({ n, end, cut, sure });
    }
  }
  // Two that overlap are one, so a yes to it is a yes to all of it.
  const out: typeof raw = [];
  for (const x of raw.sort((a, b) => a.n - b.n)) { const had = out.at(-1); if (had && x.n < had.end) { had.end = Math.max(had.end, x.end); had.cut = Math.min(had.cut, x.cut); had.sure ||= x.sure; } else out.push(x); }
  return out.map((x) => {
    const more = /^[^\s"'`<>]{0,2000}/.exec(t.slice(x.end, x.end + 2000))![0], all = `${t.slice(x.n, x.end)}${more}${/["'`]/.test(t[x.end + more.length] ?? "") ? t[x.end + more.length] : ""}`.trim();
    return { ...x, all, id: hash(Buffer.from(all)).slice(0, 16) };
  }).filter((x) => x.sure || !okay.has(x.id));
}
/** On one line, with nothing hidden: the gaps closed up, and both ends of a long one. */
const shown = (all: string) => { const t = all.replace(/\p{Cf}/gu, "").replace(/\s+/g, " "); return t.length <= 300 ? t : `${t.slice(0, 180)} … ${(t.length - 280).toLocaleString("en-US")} more characters … ${t.slice(-100)}`; };
/** Right beside the rest of Firebase's settings. Another of Google's keys in the same file isn't. */
const firebase = (t: string, x: Spot) => { if (!/^["']?api_?key\b/i.test(x.all)) return false; const a = t.slice(Math.max(0, x.n - 300), x.n), b = t.slice(x.end, x.end + 300); return /\bauthDomain\b/.test(a.slice(Math.max(a.lastIndexOf("{"), a.lastIndexOf("}")) + 1) + b.split(/[{}]/)[0]); };
/** Past this many it isn't asked about, only turned away. */
const MANY = 1000;
export function cutKeys(files: Files, okay: string[] = []): Files {
  const fine = new Set(okay);
  return new Map([...files].map(([p, b]) => {
    if (!wordy(p, b)) return [p, b];
    reading.now(p);
    const t = textIn(b); let n = "", at = 0; for (const x of spots(p, t, fine)) { n += t.slice(at, x.cut); at = x.end; }
    return [p, at ? textOut(n + t.slice(at), b) : b];
  }));
}
export type Leak = { at: string; /** What it says there, for its maker's eyes only. */ text: string; id: string; /** It says what it is, so there's no asking. */ sure: boolean; /** Only its server part has it. */ inside?: boolean; tip?: string };
/** Tests, notes and lists of packages. Made-up passwords are ordinary in those, so only ones that say what they are count. */
const aside = (p: string) => /(^|\/)(test|tests|__tests__)\/|\.(lock|map|md|txt)$|lock\.(json|yaml)$|tsconfig/.test(p);
/** Every one there is. `okay` is what its maker has said isn't a password, and `back` is for files only a server part has. */
export function leaksIn(files: Files, okay: string[] = [], back = false): Leak[] {
  const out: Leak[] = [], fine = new Set(okay);
  for (const [p, b] of files) {
    if (!wordy(p, b)) continue;
    reading.now(p);
    const t = textIn(b), l = spots(p, t, fine).filter((x) => x.sure || !back || !aside(p)); let line = 1, at = 0;
    for (const x of l) {
      for (let k = t.indexOf("\n", at); k >= 0 && k < x.n; k = t.indexOf("\n", k + 1)) line++; at = x.n;
      out.push({ at: `${p}, line ${line}`, text: shown(x.all), id: x.id, sure: x.sure, ...(back ? { inside: true } : {}), tip: googles.test(x.all) && firebase(t, x) ? "It looks like a Firebase key. Google says those can be in a page" : undefined });
      if (out.length > MANY) return out;
    }
  }
  return out;
}
/** What a draft says about them. */
export const keyed = (l: Leak[]) => { const back = [...new Set(l.filter((x) => x.inside).map((x) => x.at))], leaks = [...new Set(l.map((x) => x.at))], guess = l.length && l.length <= MANY && !l.some((x) => x.sure) ? [...new Set(l.map((x) => x.id))] : undefined; return { leaks, inside: back.length ? back : undefined, guess }; };
const hostOk = (h: string) => /^(?=.{4,200}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(h) && !h.endsWith(site.hostname) && !h.endsWith(apps.split(":")[0]) && !/\.(local|internal|localhost|lan|home)$/.test(h);
/** Every address some code connects to. Nothing in here looks past the next < or a few thousand letters, or a file made only of beginnings takes hours. */
const hostsIn = (code: string) => [...new Set([...code.matchAll(/(?:src\s*=|fetch\(|get\(|post\(|request\(|axios\(|import\(|from|import|@import|url\(|WebSocket\(|EventSource\(|open\(\s*["']\w+["'],)\s*["'`]?(?:https?|wss?):\/\/([a-z0-9.-]+\.[a-z]{2,})|<link[^<>]{1,2000}href\s{0,20}=\s{0,20}["']?https?:\/\/([a-z0-9.-]+)/gi)].map((m) => (m[1] ?? m[2]).toLowerCase()))].filter(hostOk);
const asks: [CapKey, string, RegExp][] = [
  ["mic", "Asks before it listens", /getUserMedia\([^)]{0,200}audio/], ["cam", "Asks before it looks", /getUserMedia\([^)]{0,200}video/], ["place", "Asks before it checks where you are", /geolocation\.(get|watch)/],
];
const named: Record<string, CapKey> = { microphone: "mic", camera: "cam", location: "place" };
/** What a page calls itself. */
export const titled = /<title[^<>]{0,500}>([^<]{1,60})<\/title>/i;
const noise = /^(web|html5?|release|build|dist|final|v?\d+)$/i;
export function nice(raw: string): string {
  const words = raw.replace(/\.(zip|html?|[a-z][a-z0-9]{0,4})$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2").split(/[-_.\s]+/).filter(Boolean), kept = words.filter((w) => !noise.test(w));
  return (kept.length ? kept : words).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ").slice(0, 40).trim() || "Untitled";
}
export const bytes = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB` : `${Math.max(1, Math.round(n / 1000))} KB`);
const dir = (p: string) => p.split("/").slice(0, -1).join("/");
type Said = { name?: string; suits?: string; uses?: Record<string, string>; connects?: string[]; kind?: string; server?: string; jobs?: unknown[]; secrets?: string[]; files?: unknown; leave?: unknown; version?: unknown };
const startOf = /^(?:cross-env\s+)?(?:NODE_ENV=\w+\s+)?node\s+(?:--[\w=-]+\s+)*([\w./-]+\.[mc]?[jt]s)$/;
const serves = /\.listen\(|\bserve\(|createServer\(|Flask\(|FastAPI\(|HTTPServer\(|uvicorn\.run|Bottle\(/;
const DAY: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
/** Reads what it should do by itself. Says what's wrong instead of guessing. */
function jobsIn(raw: unknown): Job[] | string {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 20) return "Its jobs have to be a list, with up to 20 in it";
  const out: Job[] = [];
  for (const x of raw as Record<string, unknown>[]) {
    const call = String(x?.call ?? "");
    if (!/^\/[\w./-]{1,120}$/.test(call)) return "Each job needs a \"call\", like \"/jobs/morning\"";
    if (x.every !== undefined) { const m = /^(\d+)\s*(minutes?|hours?|m|h)$/.exec(String(x.every)), n = m ? Number(m[1]) * (m[2][0] === "h" ? 60 : 1) : 0; if (n < 5 || n > 1440) return "\"every\" can be \"5 minutes\" up to \"24 hours\""; out.push({ call, every: n }); continue; }
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(String(x.at ?? ""))) return "Each job needs an \"at\", like \"08:00\", or an \"every\", like \"30 minutes\"";
    const days = x.days === undefined ? undefined : String(x.days).toLowerCase().split(/[\s,]+/).filter(Boolean).map((d) => DAY[d.slice(0, 3)]);
    if (days?.some((d) => d === undefined)) return "\"days\" goes like \"mon, thu\"";
    out.push({ call, at: String(x.at).padStart(5, "0"), days: days?.length ? [...new Set(days)].sort() : undefined });
  }
  return out;
}
/** A time zone somebody's page or AI said it is in, or this computer's when that is no zone. */
export const zone = (z: unknown) => { try { return new Intl.DateTimeFormat("en-US", { timeZone: String(z) }).resolvedOptions().timeZone; } catch { return Intl.DateTimeFormat().resolvedOptions().timeZone; } };
/** What a server part asks for by name. */
const WANTS = /process\.env\.([A-Z][A-Z0-9_]{2,60})\b(?!\s*(?:\|\||\?\?))|os\.environ\[\s*["']([A-Z][A-Z0-9_]{2,60})["']\s*\]|os\.getenv\(\s*["']([A-Z][A-Z0-9_]{2,60})["']\s*\)/g;
/** Names every computer sets by itself, or that swif does. */
const given = /^(PORT|HOST|HOSTNAME|DATA_DIR|NODE_ENV|HOME|PATH|TZ|PWD|USER|TMPDIR|NODE_OPTIONS|HTTPS?_PROXY|NO_PROXY|DEBUG|CI)$/;

export type From = { folder?: string; from: Draft["from"]; group: string; tz?: unknown; /** Its build has been run, so what's here is all there is. */ made?: boolean; /** What its maker has said isn't a password. */ okay?: string[]; /** What its maker left out before. */ out?: string[] };
/** Opens a zip and takes the wrapping off: other people's code, and folders with only one folder in them. */
export function tidied(raw: Files, o: { folder?: string }): { files: Files; /** Files made to hold passwords, which were in there. */ hid: string[] } {
  let files = raw;
  if (files.size === 1 && /\.zip$/i.test([...files.keys()][0])) { o.folder ??= [...files.keys()][0]; files = unzip([...files.values()][0]); }
  const hid = [...files.keys()].filter(secret);
  files = new Map([...files].filter(([p]) => !never.test(p)));
  // Everything sitting in one folder is the same as that folder.
  for (;;) { const tops = new Set([...files.keys()].map((p) => p.split("/")[0])); if (tops.size !== 1 || [...files.keys()].some((p) => !p.includes("/"))) break; const [t] = tops; o.folder ??= t; files = new Map([...files].map(([p, b]) => [p.slice(t.length + 1), b])); }
  return { files, hid };
}
/** The code in there, a file at a time. The very big ones don't count, and neither does what comes after 30 million letters. */
function* codeIn(files: Files): Generator<string> { let room = 3e7; for (const [p, b] of files) if (isText.test(p) && !/\.(map|md|txt)$/.test(p) && b.length < 1e7 && room > 0) { reading.now(p); const t = textIn(b); room -= t.length; yield t; } }
/** A draft before it has a name, and before its files are kept. */
export type Draft_ = Draft;
/** What has to be kept of it. `both` and `under` are the same two with what its maker left out before still in them. */
export type Keep = { page?: Files; back?: Files; both?: Files; under?: Files };
/** Looks through a folder and says what's in it, truthfully. Nothing in it is run. */
export function look(raw: Files, o: From): { d: Draft; keep: Keep } { const keep: Keep = {}; return { d: read(raw, o, keep), keep }; }
function read(raw: Files, o: From, keep: Keep): Draft {
  const { files, hid } = tidied(raw, o);
  const total = [...files.values()].reduce((a, b) => a + b.length, 0), names = [...files.keys()];
  const found = files.size === 1 ? `${names[0]}, ${bytes(total)}` : `${o.folder ?? "A folder"}, ${files.size} files, ${bytes(total)}`;
  const d: Draft = { id: "", group: o.group, from: o.from, name: nice(o.folder ?? names[0] ?? ""), kind: "App", found, what: "", note: "", host: { on: "here" }, hosts: [], caps: [], saves: false, together: true, checks: [], leaks: [] };
  const no = (what: string, tip: string): Draft => ({ ...d, what, tip, stop: true, checks: [{ id: "what", label: "Work out what it is", state: "bad", result: what }] });
  if (!total) return no("There's nothing in it", "Check it's the right one.");
  const big = [...files].find(([, b]) => b.length > MAX.body);
  if (big) return no(`${big[0]} is too big`, `One file can be up to ${bytes(MAX.body)}.`);
  // The page people open. A finished build beats the code it was built from.
  const pages = names.filter((p) => /(^|\/)index\.html?$/i.test(p)), depth = (p: string) => p.split("/").length;
  const loose = names.filter((p) => /\.html?$/i.test(p) && !p.includes("/"));
  const pkg = plain(files.get("package.json")), builds = /"build"\s*:/.test(pkg);
  const known = new Map<string, boolean>(), isSource = (p: string) => { let x = known.get(p); if (x === undefined) { reading.now(p); known.set(p, (x = /<script[^<>]{1,1000}src=["']?\/?(src\/|\.\/src\/)[^"'<>]{1,200}\.(ts|tsx|jsx|js|mjs|svelte|vue)|%PUBLIC_URL%|%sveltekit/i.test(textIn(files.get(p)!)))); } return x; };
  const page = pages.filter((p) => /^(dist|build|out|www|docs|\.output\/public|exports?|web)(\/|$)/i.test(dir(p))).sort((a, b) => depth(a) - depth(b)).find((p) => !isSource(p)) ?? pages.sort((a, b) => depth(a) - depth(b)).find((p) => !isSource(p)) ?? (loose.length === 1 && !isSource(loose[0]) ? loose[0] : undefined);
  // The part that runs on swif, if it has one: named in swif.json, started by package.json, or called what they're usually called.
  // Its page is still code. swif can run its build, and then there's a page to look at.
  const raw_ = pages.some((p) => isSource(p)), done = !!page && /^(dist|build|out|\.output)(\/|$)/i.test(dir(page));
  if (builds && box && !o.made && (!page || (raw_ && (!done || o.from === "github")))) return { ...no("This needs building first", "swif couldn't build it."), build: true };
  let own: Said = {};
  const conf = files.get("swif.json") ?? (page && files.get(`${dir(page)}/swif.json`)) ?? undefined;
  if (conf) { try { own = JSON.parse(plain(conf)); if (!own || typeof own !== "object") throw 0; } catch { return no("swif.json isn't written right", "It has to be proper JSON. Your AI can fix it."); } }
  // What swif.json says to leave out goes before anything else is looked at. The helper already does it, but not everything comes that way.
  reading.now("swif.json");
  const said_ = leaving(names, own.leave, page ? dir(page) : "").out.filter((p) => p !== page); for (const p of said_) files.delete(p);
  const says = own.server === undefined ? undefined : tidy(String(own.server)), script = startOf.exec(String(JSON.parse(safeJson(pkg)).scripts?.start ?? "").trim())?.[1];
  const part = says ?? [script && tidy(script), ...["server.js", "server.mjs", "server.ts", "app.py", "server.py", "main.py"]].find((p): p is string => !!p && files.has(p) && serves.test(textIn(files.get(p)!)));
  if (says !== undefined && (!says || !files.has(says) || !/\.([mc]?[jt]s|py)$/.test(says))) return no(`swif.json says its server part is ${says || "nothing"}, and that isn't here`, "Name the file that starts it, like server.js or app.py.");
  if (part && !box && (!page || says)) return no(page ? "This has a server part" : "This only has a server part", "This swif only runs pages and games. To run server parts too, it has to be set up on a server.");
  if (part && box && page && (!dir(page) || part.startsWith(`${dir(page)}/`))) return no("Its page is mixed in with its server part", "Friends could read the server part's code. Put the page in a folder of its own, called public. Your AI can do it.");
  const jobs = jobsIn(own.jobs);
  if (typeof jobs === "string") return no(jobs, "It's in swif.json. Your AI can fix it.");
  if (jobs.length && !part) return no("It has jobs and nothing to do them", "Jobs call its server part, and it doesn't have one.");
  if (!page && !part) {
    if (names.some((p) => /\.pck$/i.test(p))) return no("This is a Godot game made to be installed", "Export it for the web in Godot. Your AI can do that and send it here.");
    if (names.some((p) => /\.(exe|msi|dmg|pkg|appimage|deb|apk)$/i.test(p))) return no("This is a program to install", "swif is for things that open in a browser. If it's a Unity or Godot game, export it for the web. Your AI can do that and send it here.");
    if (o.made) return no("Its build ran, and there's no page in what it made", /"next"\s*:/.test(pkg) ? "For Next.js, set output to 'export' in its config. Your AI can do it." : "swif looks for an index.html in dist, build or out. Your AI can sort it out.");
    if (builds || pages.length) return no("This needs building first", "Your AI can do that and send it here.");
    if (names.some((p) => /(^|\/)(requirements\.txt|dockerfile|go\.mod|server\.\w+|main\.py|app\.py)$/i.test(p)) || pkg) return no("swif can't work out how to start this", "Your AI can fix it. It needs to name the file that starts it in swif.json.");
    return no("There's no web page in here", "swif looks for an index.html. Your AI can sort it out.");
  }
  const root = page ? dir(page) : "", inside: Files = !page ? new Map() : new Map([...files].filter(([p]) => !root || p.startsWith(`${root}/`)).map(([p, b]) => [root ? p.slice(root.length + 1) : p, b]));
  if (!root && inside.size > 1) for (const p of ["package.json", "package-lock.json", "pnpm-lock.yaml", "yarn.lock", "tsconfig.json"]) inside.delete(p);
  const main = page?.split("/").pop();
  if (main && main !== "index.html") { inside.set("index.html", inside.get(main)!); inside.delete(main); }
  inside.delete("swif.json");
  // Notes, lists and databases only go along if the app uses them. Friends could open anything that's in there.
  let room = 6e7; const { left: idle, only: listed, loose: loose__, wide } = sift([...inside.keys()], (p) => { const b = inside.get(p)!; return b.length < 2e7 && (room -= b.length) > 0 ? textIn(b) : ""; }, own.files, root);
  // What its maker left out before stays out, till the app uses it. One that swif.json asks for since then is asked about again.
  const full = (p: string) => (root ? `${root}/${p}` : p), was = new Set(o.out), chose = [...listed.filter((p) => was.has(`=${full(p)}`)), ...loose__.filter((p) => was.has(full(p)))], no_ = new Set(chose), left = [...idle, ...chose], only = listed.filter((p) => !no_.has(p)), stray = loose__.filter((p) => !no_.has(p)), chosen: Files = new Map(chose.map((p) => [p, inside.get(p)!]));
  if (o.out?.length) d.out = o.out;
  if (chose.length) d.chose = chose.map(full);
  for (const p of left) inside.delete(p);
  if (hid.length || left.length || said_.length) d.left = [...said_, ...hid, ...left.map((p) => (root ? `${root}/${p}` : p))].slice(0, 500);
  if (said_.length) d.leave = said_.slice(0, 500);
  if (only.length) d.only = only;
  if (stray.length) d.loose = stray;
  if (wide.length) d.wide = wide;
  if (root) d.root = root;
  const front = inside.get("index.html"), html = front ? textIn(front) : "";
  const called = html.match(titled)?.[1].trim();
  d.name = clean(own.name, 40) || (called && !/^(document|untitled|index|vite.*|react app|my app)$/i.test(called) ? clean(called.replace(/&amp;/g, "&").replace(/&#39;/g, "'"), 40) : d.name);
  const hosts = new Set<string>(), able = new Set<CapKey>(); let game = false, beat = false;
  for (const t of codeIn(inside)) {
    for (const h of hostsIn(t)) hosts.add(h);
    for (const [k, , re] of asks) if (re.test(t)) able.add(k);
    game ||= /<canvas|getContext\(|game ?over|high ?score|best score|play again|<(?:title|h1)[^<>]{0,1000}>[^<]*\bgame\b/i.test(t);
    d.saves ||= /localStorage|swif\.data/.test(t);
    // Only what's really a game to beat keeps a copy each. A list of scores is for everybody. Its maker sees the choice either way.
    beat ||= /<canvas|getContext\(|game ?over|high ?scores?\b|best (?:score|time)|personal best|play again/i.test(t);
  }
  d.kind = (["Game", "App"] as Kind[]).find((k) => k.toLowerCase() === String(own.kind).toLowerCase()) ?? (game ? "Game" : "App");
  if (own.kind && d.kind.toLowerCase() === String(own.kind).toLowerCase()) d.kinded = d.kind;
  d.suits = (["phone", "computer", "both"] as Suits[]).find((k) => k === String(own.suits).toLowerCase().trim());
  d.hosts = [...new Set([...hosts, ...(Array.isArray(own.connects) ? own.connects : []).map((h) => String(h).replace(/^\w+:\/\//, "").split("/")[0].toLowerCase()).filter(hostOk)])].slice(0, 30);
  const caps = new Map<CapKey, Cap>(asks.filter(([k]) => able.has(k)).map(([k, text]) => [k, { k, text }]));
  for (const [k, text] of Object.entries(own.uses && typeof own.uses === "object" ? own.uses : {})) if (named[k]) caps.set(named[k], { k: named[k], text: clean(text, 90) });
  d.caps = [...caps.values()];
  d.together = !beat;
  const leaks = leaksIn(inside, o.okay);
  const page_ = new Set([...files].filter(([p]) => page && (!root || p.startsWith(`${root}/`))).map(([p]) => p));
  if (part && box) {
    // The helper leaves these at home already. From GitHub or an older helper they're only left out here.
    const dbs = new Set(stores([...files.keys()], (p) => (files.get(p)!.length < 2e7 ? textIn(files.get(p)!) : ""), own.files, root)); if (dbs.size) d.left = [...new Set([...(d.left ?? []), ...dbs])].slice(0, 500);
    const whole: Files = new Map([...files].filter(([p]) => p !== "swif.json" && !dbs.has(p))), only_: Files = new Map([...whole].filter(([p]) => !page_.has(p))), theirs = new Set<string>(), wants = new Set<string>(), idle_ = new Map(left.map((p) => [p, p.split("/").pop()!]));
    for (const t of codeIn(new Map([...only_].filter(([p]) => !aside(p))))) {
      for (const h of hostsIn(t)) theirs.add(h);
      for (const m of t.matchAll(WANTS)) wants.add(m[1] ?? m[2] ?? m[3]);
      for (const [p, n] of idle_) if (t.includes(n)) idle_.delete(p);
    }
    // Its server part could hand these out too, unless it needs them itself.
    for (const p of idle_.keys()) whole.delete(full(p));
    const secrets = [...new Set([...(Array.isArray(own.secrets) ? own.secrets.map(String) : []), ...wants])].filter((n) => /^[A-Z][A-Z0-9_]{1,60}$/.test(n) && !given.test(n)).slice(0, 20);
    const said = (Array.isArray(own.connects) ? own.connects : []).map((h) => String(h).replace(/^\w+:\/\//, "").split("/")[0].toLowerCase()).filter(hostOk);
    keep.back = whole; d.back = { lang: part.endsWith(".py") ? "python" : "node", start: part, hosts: [...new Set([...theirs, ...said])].slice(0, 30), jobs, tz: zone(o.tz), secrets };
    leaks.push(...leaksIn(only_, o.okay, true));
  }
  // What the page asks for that isn't there. A picture, sound or font from outside its own folder comes along, if it was sent at all.
  const gone: string[] = [];
  for (const u of asksFor(inside)) {
    if (!u.at || inside.has(u.at) || inside.has(`${u.at}/index.html`) || /^(favicon\.ico|vite\.svg)$/.test(u.at)) continue;
    const far = tidy(posix.normalize(posix.join(root, dir(u.from), u.raw))), b = isMedia.test(far) ? files.get(far) : undefined;
    if (b) inside.set(u.at, b); else if (gone.length < 200 && !gone.includes(u.at)) gone.push(u.at);
  }
  Object.assign(d, keyed(leaks)); if (o.okay?.length) d.okay = o.okay;
  keep.page = inside;
  // They can still be put back while it's being looked over.
  if (chose.length) { keep.both = new Map([...inside, ...chosen]); if (keep.back) keep.under = new Map([...keep.back, ...chose.map((p): [string, Buffer] => [full(p), chosen.get(p)!])]); d.undo = { set: "", only: listed, loose: loose__, left: [...said_, ...hid, ...idle.map(full)].slice(0, 500), out: (o.out ?? []).filter((x) => !d.chose!.includes(x.replace(/^=/, ""))) }; }
  // What goes, not everything that was sent.
  const goes = keep.back ?? inside, went = goes.size, weight = [...goes.values()].reduce((n, b) => n + b.length, 0);
  if (files.size > 1) d.found = `${o.folder ?? "A folder"}, ${went} file${went === 1 ? "" : "s"}, ${bytes(weight)}`;
  const version = String(JSON.parse(safeJson(pkg)).version ?? "").match(/^\d+(\.\d+){1,2}$/)?.[0];
  if (version && version !== "0.0.0" && version !== "1.0.0") d.version = version;
  // The one in swif.json is there on purpose, so it counts whatever it is, as long as it's a number.
  const says_ = own.version === undefined || own.version === null || own.version === "" ? undefined : clean(String(own.version), 24), num = says_?.match(/^v?(\d{1,5}(?:\.\d{1,5}){0,2})$/i)?.[1];
  if (num) { d.version = num; d.numbered = true; }
  d.what = own.kind || d.back ? (d.kind === "Game" ? "A web game" : "A web app") + (d.back ? " with a server part" : "") : d.kind === "Game" ? "It looks like a web game" : "It looks like a web app";
  d.checks = [
    { id: "what", label: "Work out what it is", state: "ok", result: d.what },
    keyCheck(d.leaks, d.inside, !!d.guess),
    { id: "run", label: "Look for missing files", state: (gone.length && !d.back) || (part && !box) ? "warn" : "ok", result: part && !box ? `swif can't run its server part, ${part}, yet, so parts of it won't work` : gone.length && !d.back ? `${list(gone)} ${gone.length > 1 ? "aren't" : "isn't"} in it, so parts of it won't work` : left.length ? MAYBE : "None found" },
  ];
  if (says_ && !num) d.checks.push({ id: "number", label: "Read its version number", state: "warn", result: `swif.json says it's version ${says_}, but swif only takes numbers, like 0.4 or 0.4.2, so it counts by itself` });
  d.checks.push(...sifted(d));
  return d;
}
/** What goes along though swif can't see the app using it. */
export const strays = (d: Pick<Draft, "only" | "loose">) => [...(d.only ?? []), ...(d.loose ?? [])];
/** What stayed behind, and what goes along that its maker might not expect. */
export function sifted(d: Draft): Check[] {
  const l = strays(d), it = l.length > 1 ? "them" : "it", gone = d.undo ? strays(d.undo).filter((p) => !l.includes(p)).length : 0, own = d.leave?.length ?? 0, idle = (d.left?.length ?? 0) - gone - own, no = new Set(d.leave);
  return [
    ...(idle > 0 ? [{ id: "left", label: "Leave out what it doesn't use", state: "ok" as const, result: some(d.left!.filter((p) => !no.has(p)), 8), n: idle }] : []),
    ...(own ? [{ id: "said", label: "Leave out what your project says to", state: "ok" as const, result: some(d.leave!, 8), n: own }] : []),
    ...(l.length ? [{ id: "goes", label: `swif can't see the app using ${l.length > 3 ? `${l.length} files` : some(l)}`, state: "warn" as const, result: `swif can miss some. If ${l.length > 1 ? "they're" : "it's"} part of your app, keep ${it}, or parts of it won't work. Anybody who can open the app could open ${it} too`, n: l.length }] : []),
    ...(gone ? [{ id: "gone", label: `You left out ${gone === 1 ? "a file" : `${gone} files`}`, state: "ok" as const, result: "Try it first, to see that nothing's missing", n: gone }] : []),
  ];
}
export const MAYBE = "None that swif can see. If something's missing when you try it, it may be one that was left out";
export const keyCheck = (leaks: string[], back: string[] = [], guess = false): Check => ({ id: "keys", label: "Look for passwords left in it", state: leaks.length ? "bad" : "ok", result: leaks.length ? guess ? `It's in ${some(leaks)}` : back.length === leaks.length ? `It's in ${some(leaks)}. Its server part should ask for it instead, and you type it in here` : `It's in ${some(leaks)}. Friends could read it and use it` : "None spotted" });
const isMedia = /\.(png|jpe?g|webp|avif|gif|svg|ico|mp3|wav|ogg|opus|m4a|aac|mp4|webm|woff2?|ttf|otf)$/i;
/** Every file its page and its styles name outright, where a browser would look for it: going up past the top stays at the top. */
function asksFor(files: Files): { raw: string; at: string; from: string }[] {
  const out: { raw: string; at: string; from: string }[] = [], html = without(files.get("index.html")?.toString("utf8") ?? "", "<!--", "-->");
  const add = (from: string, u: string) => { if (!u || /^([a-z][a-z0-9+.-]*:|\/\/|#)|[{}$<>]/i.test(u)) return; try { const raw = decodeSafe(u.replace(/[?#].*$/, "")); out.push({ raw, from, at: tidy(decodeSafe(new URL(u, `http://x/${from}`).pathname)) }); } catch {} };
  reading.now("index.html");
  for (const m of html.matchAll(/<(?:script|link|img|audio|video|source)\b[^<>]{0,4000}?\s(?:src|href)\s{0,20}=\s{0,20}(?:"([^"]+)"|'([^']+)')/gi)) add("index.html", m[1] ?? m[2]);
  const styles: [string, string][] = [];
  for (const start = /<style\b[^<>]{0,1000}>/gi, end = /<\/style>/gi; ; ) { const a = start.exec(html); if (!a) break; end.lastIndex = start.lastIndex; const b = end.exec(html); if (!b) break; styles.push(["index.html", html.slice(start.lastIndex, b.index)]); start.lastIndex = end.lastIndex; }
  for (const [p, b] of files) if (/\.css$/i.test(p) && b.length < 5e6) styles.push([p, b.toString("utf8")]);
  for (const [from, css] of styles) { reading.now(from); for (const m of without(css, "/*", "*/").matchAll(/url\(\s{0,20}(?:"([^"]+)"|'([^']+)'|([^"'()\s]+))\s{0,20}\)/gi)) add(from, m[1] ?? m[2] ?? m[3]); }
  return out;
}
const decodeSafe = (u: string) => { try { return decodeURIComponent(u); } catch { return u; } };
/** Windows puts a mark nobody sees in front of some files, and JSON doesn't allow it. */
const plain = (b?: Buffer) => (b ? textIn(b).replace(/^\ufeff/, "") : "");
const safeJson = (s: string) => { try { return JSON.parse(s) && s.trim()[0] === "{" ? s : "{}"; } catch { return "{}"; } };
