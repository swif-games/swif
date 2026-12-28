// Everything people can do in swif. Each one checks who's asking. The pages only ask, and never decide.
import type { Git } from "../src/lib/hub.ts";
import type { Back, Build, Cap, CapKey, Group, Host, Item, Kind, Role, Suits, Version, Who } from "../src/lib/data.ts";
import * as r from "../src/lib/rules.ts";
import { emblems } from "../src/lib/emblems.ts";
import { all, crowded, db, fits, hash, lock, one, run, secret, setSetting, setting, token, tx } from "./db.ts";
import { apps, groupSize, site } from "./config.ts";
import { some } from "./sift.js";

/** Something you can't do, said the way the page will say it. */
export class Nope extends Error { status: number; constructor(m: string, status = 400) { super(m); this.status = status; } }
export const nope = (m: string, status?: number): never => { throw new Nope(m, status); };
const WEEK = 7 * 864e5;

// ---- Who heard about it. The web part listens, and tells every open page to look again.
type Ear = (users: Who[]) => void;
let ear: Ear = () => {};
export const onChange = (f: Ear) => { ear = f; };
/** Somebody was signed out everywhere but one place, so what they had open anywhere else closes. */
let outEar: (u: Who, keep?: string) => void = () => {};
export const onOut = (f: typeof outEar) => { outEar = f; };
/** An open app: its saves changed, or it should start again. */
type AppEar = (app: string, msg: { k?: string; v?: string | null; owner?: string; from?: string; again?: boolean }) => void;
let appEar: AppEar = () => {};
export const onApp = (f: AppEar) => { appEar = f; };
/** An app's server part and what it keeps. The part that talks to the box does it. */
type BackEar = { snap: (app: string, name: string) => void; back: (app: string, name: string) => void; stop: (app: string) => void; drop: (app: string) => void; value: (app: string, name: string, v: string) => void; read: (app: string, name: string) => string; size: (app: string) => number };
let box: BackEar = { snap() {}, back() {}, stop() {}, drop() {}, value() { nope("swif can't keep that yet."); }, read: () => "", size: () => 0 };
export const onBack = (f: BackEar) => { box = f; };
export const filled = (app: string) => all<{ name: string }>("select name from hush where app = ? order by name", app).map((h) => h.name);
export const told = (g: string) => ear(all<{ user: string }>("select user from members where grp = ? and gone is null", g).map((m) => m.user));

// ---- People
export type User = { id: Who; name: string; look: number; /** Their own picture, instead of the drawn one. */ pic?: string; /** They turned AI features off. */ noai?: boolean; /** Joined from a link, so opening things comes first. */ came?: boolean; seen: string[]; off: string[]; yes: string[]; /** How far through each group's news they'd got. */ left: Record<string, number>; /** Whoever runs a group was given a link that signs them in. */ helped?: boolean; /** What they asked, on a phone, to be reminded of on a computer, and when. */ later?: Record<string, number>; /** The order they keep their groups in, once they've moved one. */ order?: string[] };
export type Row = { id: string; email: string | null; pass: string | null; doc: string; seen: number };
export const user = (id: Who): User | undefined => { const u = one<Row>("select * from users where id = ?", id); return u && { ...JSON.parse(u.doc), id }; };
export const saveUser = ({ id, ...doc }: User) => run("update users set doc = ? where id = ?", JSON.stringify(doc), id);
const clean = (s: unknown, max: number) => [...String(s ?? "").replace(/[\p{Cc}\p{Co}\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu, " ").replace(/\s+/g, " ").trim()].slice(0, max).join("").trim();
/** What changed in a version, at most. */
export const NOTE = 300;
/** Like clean, but one that's too long ends at a word. */
export const short = (s: unknown, max: number) => { const t = clean(s, max + 1); if ([...t].length <= max) return t; const c = clean(t, max - 1), k = c.lastIndexOf(" "); return `${(k > max / 2 ? c.slice(0, k) : c).replace(/[\s.,;:]+$/, "")}…`; };
/** Several lines, with nothing in it that can't be seen. */
const cleanText = (s: unknown, max: number) => [...String(s ?? "").replace(/\r/g, "").replace(/[^\P{Cc}\n]|[\p{Co}\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu, "").trim()].slice(0, max).join("");
export function newUser(name: string, came = false): Who {
  const id = `u${Math.floor(1e8 + Math.random() * 9e8)}`, now = Date.now();
  if (user(id)) return newUser(name, came);
  run("insert into users values (?, null, null, ?, ?, ?)", id, JSON.stringify({ name, look: 0, came: came || undefined, seen: [], off: [], yes: [], left: {} }), now, now);
  return id;
}
const mailOk = (m: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(m) && m.length < 200;
const dummy = `${"0".repeat(32)}:${"0".repeat(64)}`;
const roomy = () => { if (crowded()) nope("Too many people are signing in right now. Try again in a minute.", 429); };
export async function signIn(email: string, pass: string): Promise<Who> {
  roomy();
  const u = one<Row>("select * from users where email = ?", email.trim());
  // The same work either way, so nobody can time it to find out who's here.
  const ok = await fits(pass.slice(0, 200), u?.pass ?? dummy);
  // Checking takes a moment. One that was changed meanwhile isn't right any more.
  return u?.pass && ok && one<Row>("select * from users where id = ?", u.id)?.pass === u.pass ? u.id : nope("That email or password isn't right.", 401);
}
/** An email and a password that will do, with the slow part done, so they can be put on an account in one go. */
export type Ready = { m: string; kept: string };
export async function ready(email: unknown, pass: unknown, id?: Who): Promise<Ready> {
  const m = String(email ?? "").trim(), p = String(pass ?? "");
  if (!mailOk(m)) nope("That doesn't look like an email.");
  if (p.length < 8) nope("Make the password at least 8 characters.");
  if (p.length > 200) nope("That password is too long.");
  free(m, id); roomy();
  return { m, kept: await lock(p) };
}
const free = (m: string, id = "") => { if (one("select 1 from users where email = ? and id <> ?", m, id)) nope("Somebody already uses that email here. Is it you? Sign in instead.", 409); };
function setPass(id: Who, { m, kept }: Ready) { free(m, id); run("update users set email = ?, pass = ? where id = ?", m, kept, id); }
/** Anything short-lived that could sign somebody in as them, or lets an app think it's them, stops working. */
export const unpass = (id: Who, keep = "none") => run("delete from passes where ? in (json_extract(doc, '$.user'), json_extract(doc, '$.signin'), json_extract(doc, '$.hub'), json_extract(doc, '$.fold')) and json_extract(doc, '$.by') is not ?", id, keep);
/** Nobody is signed in as them any more, not even an AI, except where they are now. */
function allOut(id: Who, keep = "none") { run("delete from sessions where user = ? and hash <> ?", id, keep); unpass(id, keep); outEar(id, keep); }
export const mailOf = (id: Who) => one<Row>("select * from users where id = ?", id)?.email ?? nope("There's no email on that account.");
/** Their email and password, new or changed. When they had a password, or somebody else was given a link to sign in as them, everywhere else is signed out. */
export async function keepPass(me: Who, a: Args, by: string) {
  const had = one<Row>("select * from users where id = ?", me)!; roomy();
  if (had.pass && !(await fits(String(a.now ?? "").slice(0, 200), had.pass))) nope("That isn't your current password.");
  const x = await ready(a.email, a.pass, me);
  tx(() => { const u = user(me) ?? nope("Sign in first.", 401); if (!one("select 1 from sessions where hash = ? and user = ?", by, me)) nope("Sign in first.", 401); if (one<Row>("select * from users where id = ?", me)!.pass !== had.pass) nope("Your password was just changed somewhere else. Try again.", 409); setPass(me, x); if (had.pass || u.helped) allOut(me, by); if (u.helped) { u.helped = undefined; saveUser(u); } });
  ear([me]);
}
/** They lost their password and chose another. Whoever was signed in as them isn't any more. */
export function renew(id: Who, x: Ready) { setPass(id, x); allOut(id); }
export function session(id: Who, kind: "web" | "agent", label = ""): string {
  const s = secret(), now = Date.now();
  run("insert into sessions values (?, ?, ?, ?, ?, ?)", hash(s), id, kind, label.slice(0, 60), now, now);
  return s;
}
export function whose(s: string, kind: "web" | "agent"): Who | undefined {
  const x = one<{ user: string; seen: number }>("select user, seen from sessions where hash = ? and kind = ?", hash(s), kind), now = Date.now();
  if (!x) return;
  if (now - x.seen > 60 * 864e5) return void run("delete from sessions where hash = ?", hash(s));
  if (now - x.seen > 36e5) run("update sessions set seen = ? where hash = ?", now, hash(s));
  return x.user;
}
/** Something short-lived that lets whoever holds it do one thing. */
export function pass(doc: object, ms: number, s = secret()) { run("delete from passes where until < ?", Date.now()); run("insert or replace into passes values (?, ?, ?)", hash(s), JSON.stringify(doc), Date.now() + ms); return s; }
export function passFor<T>(s: string, take = false): T | undefined {
  const p = one<{ doc: string }>("select doc from passes where hash = ? and until > ?", hash(s), Date.now());
  if (p && take) run("delete from passes where hash = ?", hash(s));
  return p && JSON.parse(p.doc);
}

// ---- Groups
type GroupDoc = Omit<Group, "id" | "members" | "invited" | "code">;
export function group(id: string): Group {
  const g = one<{ code: string; doc: string }>("select * from groups where id = ?", id) ?? nope("That group isn't here any more.", 404);
  return { ...(JSON.parse(g.doc) as GroupDoc), id, code: g.code, members: all<{ user: string }>("select user from members where grp = ? and gone is null order by joined, rowid", id).map((m) => m.user), invited: [] };
}
const saveGroup = ({ id, members: _, invited: __, code, ...doc }: Group) => run("update groups set code = ?, doc = ? where id = ?", code, JSON.stringify(doc), id);
export const groupsOf = (w: Who) => all<{ grp: string }>("select grp from members where user = ? and gone is null order by joined, rowid", w).map((m) => group(m.grp));
/** The same, in the order they keep them in. That's for what they see: nothing here is decided by it. */
export const theirGroups = (w: Who) => r.inOrder(groupsOf(w), user(w)?.order);
const inGroup = (id: unknown, w: Who) => { const g = group(String(id)); return g.members.includes(w) ? g : nope("You're not in that group.", 403); };
const running = (id: unknown, w: Who) => { const g = inGroup(id, w); return r.runs(g, w) ? g : nope("Only whoever runs the group can do that.", 403); };
export const slug = (name: string, max = 14) => name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, max).replace(/-+$/, "") || "app";
// ---- The host: whoever runs this swif. Until there is one, nobody can start a group.
export const host = (): Who | undefined => { const w = setting("host"); return w && user(w) ? w : undefined; };
/** How many groups each person the host invites may start. Nothing until the host has said, and then nobody can. */
export const friendsMay = () => { const n = setting("friends"); return n === undefined ? undefined : Number(n); };
/** It goes one step out: only for people in a group that belongs to the host. Handing a group to somebody else doesn't make room for another. */
export function mayStart(w: Who) {
  const h = host(); if (!h) return false; if (w === h) return true;
  const n = friendsMay() ?? 0;
  return n > 0 && groupsOf(w).some((g) => g.owner === h) && one<{ n: number }>("select count(*) n from groups where coalesce(json_extract(doc, '$.from'), json_extract(doc, '$.owner')) = ?", w)!.n < n;
}
/** A link that makes whoever opens it the host, once, within a week. Only the newest one works. */
export function hostLink() { const code = token(32); setSetting("hostlink", JSON.stringify([hash(code), Date.now() + WEEK])); return `${site.origin}/host/${code}`; }
export function hostCode(code: unknown) { const [h, until] = JSON.parse(setting("hostlink") ?? "[]") as [string?, number?]; if (!h || h !== hash(String(code ?? "")) || until! < Date.now()) nope("That link has been used, or has run out. Whoever set this swif up can make a new one.", 404); }
export function beHost(w: Who, code: unknown) {
  tx(() => { hostCode(code); run("delete from settings where k = 'hostlink'"); if (host() !== w) { run("delete from settings where k = 'friends'"); setSetting("host", w); } });
  for (const g of all<{ id: string }>("select id from groups")) told(g.id); ear([w]);
}

const drawn = (e: unknown) => (Object.hasOwn(emblems, String(e)) ? String(e) : "hut");
export function startGroup(me: Who, name: unknown, emblem: unknown, who: unknown[] = []) {
  if (!mayStart(me)) nope("You can't start a group here. Whoever runs this swif decides who can.", 403);
  const n = clean(name, 48) || nope("Give your group a name first.");
  if (groupsOf(me).some((g) => g.name.toLowerCase() === n.toLowerCase())) nope(`You already have a ${n}.`);
  const id = `g${token(10)}`;
  run("insert into groups values (?, ?, ?)", id, token(), JSON.stringify({ name: n, slug: `${slug(n, 30)}-${token(4)}`, owner: me, roles: {}, start: "share", pins: [], open: false, emblem: drawn(emblem) } satisfies GroupDoc));
  join(id, me);
  invite(group(id), me, who, "", undefined);
  return id;
}
function join(g: string, w: Who) {
  run("insert into members values (?, ?, ?, null) on conflict (grp, user) do update set joined = excluded.joined, gone = null", g, w, Date.now());
  const u = user(w)!; u.left[g] ??= last(g); /* Back in one they left, it's new again, so it goes last. */ u.order = u.order?.filter((x) => x !== g); saveUser(u);
}
const last = (g: string) => one<{ n: number }>("select coalesce(max(n), 0) n from log where grp = ?", g)!.n;
export type Invite = { by: Who; line: string; thing?: string };
type InviteRow = { code: string; grp: string; name: string; doc: string; until: number; used: string | null; off: number };
function invite(g: Group, by: Who, who: unknown[], line: unknown, thing: unknown) {
  const names = [...new Map((Array.isArray(who) ? who : []).slice(0, 200).map((n) => clean(n, 24)).filter(Boolean).map((n) => [n.toLowerCase(), n])).values()];
  const doc: Invite = { by, line: clean(line, 90), thing: thing ? String(thing) : undefined };
  return names.map((name) => {
    const had = one<InviteRow>("select * from invites where grp = ? and name = ? collate nocase and used is null and off = 0", g.id, name), code = had?.code ?? token();
    run("insert into invites values (?, ?, ?, ?, ?, null, 0) on conflict (code) do update set doc = excluded.doc, until = excluded.until", code, g.id, name, JSON.stringify(doc), Date.now() + WEEK);
    return { name, code };
  });
}
export const invitedTo = (g: string) => all<InviteRow>("select * from invites where grp = ? and used is null and off = 0 order by until", g);
/** What a link turns out to be, for somebody who hasn't joined. */
export function readLink(code: string, w?: Who) {
  const x = one<InviteRow>("select * from invites where code = ?", code);
  const g = x ? one("select 1 from groups where id = ?", x.grp) && group(x.grp) : (() => { const y = one<{ id: string }>("select id from groups where code = ?", code); return y && group(y.id); })();
  if (!g) return { link: "bad" as const };
  const doc: Invite = x ? JSON.parse(x.doc) : { by: g.owner, line: "" };
  const who = doc.by, by = user(who)?.name ?? "Somebody", inside = !!w && g.members.includes(w);
  if (inside) return { link: "in" as const, g, doc, by, name: "" };
  const link = x ? (x.off ? "off" : x.used ? "used" : x.until < Date.now() ? "old" : "ok") : g.open ? "ok" : "off";
  return { link: link as "ok" | "off" | "used" | "old", g, doc, by, name: x?.name ?? "", one: !!x };
}
/** Somebody who was taken out can't come back with a link from before that. */
const before = (g: string, w: Who, code: string) => !!one("select 1 from members m, invites i where m.grp = ? and m.user = ? and i.code = ? and m.gone > i.until - ?", g, w, code, WEEK);
export function useLink(code: string, name: unknown, known?: Who): { user: Who; group: string; thing?: string } {
  return tx(() => {
    const x = readLink(code, known);
    if (x.link === "in") return { user: known!, group: x.g!.id, thing: x.doc!.thing };
    if (x.link !== "ok" || (known && x.one && before(x.g!.id, known, code))) nope("That link doesn't work any more. Ask your friend for a new one.", 410);
    const g = x.g!, n = known ? user(known)!.name : clean(name, 24);
    if (!n) nope("Add your name first.");
    const same = g.members.find((w) => user(w)?.name.toLowerCase() === n.toLowerCase());
    // Told apart by the 409, so the page can offer "That's me".
    if (same) nope(`There's already a ${user(same)!.name} here. ${known ? "Change your name in Settings first." : "Not you? Add a last initial."}`, known ? 400 : 409);
    if (g.members.length >= groupSize) nope("This group is full.");
    const w = known ?? newUser(n, true);
    join(g.id, w);
    if (x.one) {
      run("update invites set used = ? where code = ?", w, code);
      if (x.name && x.name.toLowerCase() !== n.toLowerCase()) ask(g.id, { kind: "other", name: x.name, who: w });
    }
    told(g.id);
    return { user: w, group: g.id, thing: x.doc!.thing };
  });
}
export type Asked = { id: string; kind: "old" | "other" | "stolen" | "lost"; name: string; who?: Who };
const ask = (g: string, a: Omit<Asked, "id">) => { if (!askedIn(g).some((x) => x.kind === a.kind && x.name === a.name && x.who === a.who)) run("insert into asked values (?, ?, ?)", token(12), g, JSON.stringify(a)); };
export const askedIn = (g: string): Asked[] => all<{ id: string; doc: string }>("select * from asked where grp = ?", g).map((a) => ({ ...JSON.parse(a.doc), id: a.id }));
/** Who a link let in, and whether a name is all they gave. */
export function usedBy(code: string) { const w = one<{ used: Who | null }>("select used from invites where code = ?", code)?.used, u = w ? one<Row>("select * from users where id = ?", w) : undefined; return u && { id: u.id, name: user(u.id)!.name, just: !u.email && !u.pass }; }
/** Whoever joined with a link and just a name can't get back to it. Whoever runs the group can sign them back in. */
export function askBack(code: string) { const x = readLink(code), u = usedBy(code); if (x.link !== "used" || !u?.just || !x.g!.members.includes(u.id)) return; ask(x.g!.id, { kind: "lost", name: u.name, who: u.id }); told(x.g!.id); }
/** Somebody with a dead link wants whoever sent it to know. */
export function askAbout(code: string, stolen: boolean) {
  const x = readLink(code);
  if ((x.link !== "old" && x.link !== "used") || !x.name) return;
  ask(x.g!.id, { kind: stolen ? "stolen" : "old", name: x.name });
  told(x.g!.id);
}

// ---- What people made
export type AppRow = { id: string; grp: string; addr: string; doc: string; project: string | null };
type ItemDoc = Omit<Item, "id" | "addr">;
const read = (a: AppRow): Item => ({ ...(JSON.parse(a.doc) as ItemDoc), id: a.id, addr: a.addr });
export const itemsIn = (g: string) => all<AppRow>("select * from apps where grp = ? and gone is null order by rowid desc", g).map(read);
export function app(id: unknown): { i: Item; g: Group; project: string | null } {
  const a = one<AppRow>("select * from apps where id = ? and gone is null", String(id)) ?? nope("That isn't shared any more.", 404);
  return { i: read(a), g: group(a.grp), project: a.project };
}
export const byAddr = (addr: string) => one<AppRow>("select * from apps where addr = ? and gone is null", addr);
/** When apps get a domain of their own, or another one, every app that's already here goes with it. The first part of its address stays. */
export function settle(): number { let n = 0; tx(() => { for (const a of all<{ id: string; addr: string }>("select id, addr from apps")) { const to = `${a.addr.split(".")[0]}.${apps}`; if (to !== a.addr) { run("update apps set addr = ? where id = ?", to, a.id); n++; } } }); return n; }
export const save = ({ id, addr: _, ...doc }: Item) => run("update apps set doc = ? where id = ?", JSON.stringify(doc), id);
export const canSee = (id: unknown, w: Who) => { const a = app(id); return r.maySee(a.i, a.g, w) ? a : nope("That isn't shared with you.", 404); };
const mine = (id: unknown, w: Who) => { const a = canSee(id, w); return a.i.by === w ? a : nope("Only whoever looks after it can do that.", 403); };
const said = (g: string, who: Who, id: string, what: string) => { run("delete from log where grp = ? and who = ? and app = ? and what = ?", g, who, id, what); run("insert into log (grp, who, app, what, at) values (?, ?, ?, ?, ?)", g, who, id, what, Date.now()); };

// ---- What they save. One row for each thing kept, so two people changing different things never wipe each other out.
export const ownerOf = (i: Item, w: Who) => (i.together ? "all" : w);
export const saves = (id: string, owner: string): Record<string, string> => Object.fromEntries(all<{ k: string; v: string }>("select k, v from saves where app = ? and owner = ?", id, owner).map((s) => [s.k, s.v]));
type Snap = [owner: string, k: string, v: string, by: string, at: number][];
const takeSnap = (id: string, name: string, owner?: string) => run("insert or replace into snaps values (?, ?, ?)", id, name, JSON.stringify(all<{ owner: string; k: string; v: string; by: string; at: number }>(`select * from saves where app = ? ${owner ? "and owner = ?" : ""}`, ...(owner ? [id, owner] : [id])).map((s) => [s.owner, s.k, s.v, s.by, s.at])));
const snap = (id: string, name: string): Snap | undefined => { const s = one<{ doc: string }>("select doc from snaps where app = ? and name = ?", id, name); return s && JSON.parse(s.doc); };
function putSnap(id: string, rows: Snap, owner?: string) {
  if (owner) run("delete from saves where app = ? and owner = ?", id, owner); else run("delete from saves where app = ?", id);
  for (const [o, k, v, by, at] of rows) run("insert into saves values (?, ?, ?, ?, ?, ?)", id, o, k, v, by, at);
  appEar(id, { again: true });
}
export function keep(id: string, w: Who, ch: [string, string | null][], from: string) {
  tx(() => {
    const { i, g } = app(id), owner = ownerOf(i, w), now = Date.now();
    if (!r.maySee(i, g, w)) nope("That isn't shared with you.", 403);
    if (i.together && i.touched !== w) { takeSnap(id, "@before", "all"); i.touched = w; i.before = true; save(i); said(g.id, w, id, "used"); told(g.id); }
    if (i.together === undefined) { i.together = i.kind !== "Game"; save(i); told(g.id); return keep(id, w, ch, from); }
    for (const [k, v] of ch.slice(0, 500)) {
      if (typeof k !== "string" || k.length > 300 || (v !== null && (typeof v !== "string" || v.length > 1_000_000))) nope("That's too big to save.", 413);
      if (v === null) run("delete from saves where app = ? and owner = ? and k = ?", id, owner, k);
      else run("insert into saves values (?, ?, ?, ?, ?, ?) on conflict (app, owner, k) do update set v = excluded.v, by = excluded.by, at = excluded.at", id, owner, k, v, w, now);
      appEar(id, { k, v, owner, from });
    }
    const n = one<{ n: number }>("select coalesce(sum(length(v)), 0) n from saves where app = ? and owner = ?", id, owner)!.n;
    if (n > 8_000_000 || (ch.some(([, v]) => v !== null) && (savedFor(i.by) > ROOM.saved || savedEver(i.by) > 2 * ROOM.saved))) nope("This app has saved as much as it can.", 413);
  });
}

// ---- How much room there is, for each person
export const ROOM = { /** For apps, as they are now. Old versions don't count. */ apps: Number(process.env.SWIF_ROOM_APPS ?? 1000e6), /** For what friends save in them. */ saved: Number(process.env.SWIF_ROOM_SAVED ?? 500e6), /** How many versions keep their files. */ keep: 5 };
/** Everything somebody looks after, in every group. */
export const madeBy = (u: Who): Item[] => all<AppRow>("select * from apps where gone is null and json_extract(doc, '$.by') = ? order by rowid desc", u).map(read);
/** The same app in its maker's other groups. Each keeps its own saves and notes, and gets the same updates. */
const others = (i: Item): { i: Item; g: Group }[] => (!i.kin ? [] : all<AppRow>("select * from apps where gone is null and id <> ? and json_extract(doc, '$.kin') = ? and json_extract(doc, '$.by') = ?", i.id, i.kin, i.by).map((a) => ({ i: read(a), g: group(a.grp) })).filter((x) => x.g.members.includes(i.by)));
/** It and every copy it's kept the same as. */
const family = (i: Item) => [{ i, g: group(one<AppRow>("select * from apps where id = ?", i.id)!.grp) }, ...others(i)];
/** Whether two versions are the very same thing, whatever each group calls it. */
const alike = (a: Build, b: Build) => { const k = (x: Build) => JSON.stringify([x.set, x.back?.set, x.set || x.host.on === "here" ? "" : x.host.url]); return k(a) === k(b); };
/** The same files, asking for the same things, even if they were sent twice. */
const twin = (a: Build, b: Build) => { const k = (x: Build) => JSON.stringify([all<{ path: string; hash: string }>("select path, hash from files where sid in (?, ?) order by path, hash", x.set ?? "", x.back?.set ?? ""), x.host, [...(x.hosts ?? [])].sort(), x.caps.map((c) => c.k).sort(), x.back && { ...x.back, set: "" }]); return alike(a, b) || k(a) === k(b); };
/** One of each, however many groups it's in: its files are only kept once. */
export const oneEach = (items: Item[]) => { const had = new Set<string>(); return items.filter((i) => !i.kin || (!had.has(i.kin) && had.add(i.kin))); };
/** Everything in a group, for its owner. What isn't shared with them stays out, so it isn't given away. */
export const inThe = (id: unknown, u: Who): Item[] => { const g = inGroup(id, u); if (g.owner !== u) nope("Only the group's owner can see that.", 403); return itemsIn(g.id).filter((i) => r.maySee(i, g, u)); };
/** Its files, biggest first. One that's in both its page and its server part is only there once. */
export const filesIn = (b: { set?: string; back?: Back }) => all<{ path: string; size: number }>("select min(path) path, max(size) size from files where sid in (?, ?) group by hash order by size desc", b.set ?? "", b.back?.set ?? "");
const weigh = (b: { set?: string; back?: Back }) => filesIn(b).reduce((a, f) => a + f.size, 0);
const mb = (n: number) => `${n >= 1e7 ? Math.round(n / 1e6) : Math.max(0.1, Math.round(n / 1e5) / 10)} MB`;
/** Why this doesn't fit, if it doesn't. Something that got smaller always does. */
export function tooBig(u: Who, b: { set?: string; back?: Back }, old?: Item): [what: string, tip: string] | undefined {
  const size = weigh(b), left = ROOM.apps - oneEach(madeBy(u).filter((i) => i.id !== old?.id && (!old?.kin || i.kin !== old.kin))).reduce((a, i) => a + weigh(i), 0);
  if (!size || size <= left || (old && size <= weigh(old))) return undefined;
  return ["There isn't room for this", `It's ${mb(size)}, and you have ${left > 0 ? `${mb(left)} of your ${ROOM.apps / 1e6} MB left` : `used your ${ROOM.apps / 1e6} MB`}. Make it smaller, or stop sharing something else. Usage, in Settings, shows what takes the most.`];
}
/** Says so before anybody looks it over, not after. */
export function fit(u: Who, d: Draft, of?: string): Draft {
  if (d.stop) return d;
  const x = tooBig(u, d, itemsIn(d.group).find((i) => i.by === u && (of ? i.id === of : i.name.toLowerCase() === d.name.toLowerCase())) ?? madeBy(u).find((i) => i.id === d.same || i.name.toLowerCase() === d.name.toLowerCase()));
  if (x) Object.assign(d, { stop: true, what: x[0], tip: x[1], set: undefined, back: undefined, checks: [{ id: "what", label: "Find room for it", state: "bad", result: x[0] }] });
  return d;
}
const kept = new Map<string, { n: number; at: number }>();
/** What's been saved in one app. Counted again after a minute, since it's asked about every time something's saved. */
export function savedIn(app: string): number {
  const had = kept.get(app); if (had && Date.now() - had.at < 6e4) return had.n + box.size(app);
  const n = one<{ n: number }>("select coalesce(sum(octet_length(v) + octet_length(k)), 0) n from saves where app = ?", app)!.n; kept.set(app, { n, at: Date.now() });
  return n + box.size(app);
}
const savedFor = (u: Who, but?: string) => madeBy(u).reduce((a, i) => a + (i.id === but ? 0 : savedIn(i.id)), 0);
/** Ones that were stopped keep what they saved for a while, in case they come back. So there's a limit with those too, or stopping and starting over would never fill up. */
const savedEver = (u: Who, but?: string) => all<{ id: string }>("select id from apps where json_extract(doc, '$.by') = ?", u).reduce((a, x) => a + (x.id === but ? 0 : savedIn(x.id)), 0);
/** How much a server part may save. One with little in it is never stopped because of the others. */
export const roomFor = (id: string) => { const a = one<AppRow>("select * from apps where id = ?", id); if (!a) return undefined; const u = read(a).by, ever = 2 * ROOM.saved - savedEver(u, id); return Math.max(ever > 0 ? 50e6 : 1e6, Math.min(ROOM.saved - savedFor(u, id), ever)); };

// ---- Putting things out
export type Check = { id: string; label: string; state: "ok" | "warn" | "bad" | "skip"; /** For a review: the files it was about, as `readIn` has them. */ of?: string; result?: string; /** How many files it's about. */ n?: number };
export type Draft = {
  id: string; group: string; from: "link" | "agent" | "github"; name: string; kind: Kind; /** What swif.json says it is, when it does. */ kinded?: Kind; suits?: Suits; found: string; what: string; note: string; version?: string; /** It says so in swif.json, so it's on purpose. */ numbered?: boolean;
  set?: string; host: Host; hosts: string[]; caps: Cap[]; back?: Back; saves: boolean; together: boolean; checks: Check[]; tip?: string; stop?: boolean; /** It has to be built before there's anything to look at. */ build?: boolean; leaks: string[]; /** The ones only its server part has, which friends can't read. */ inside?: string[]; /** What stayed behind, by name. */ left?: string[]; /** What the page doesn't lead to, and only goes along because swif.json says so. */ only?: string[]; /** Pictures, pages and code it doesn't lead to either. */ loose?: string[]; /** What swif.json lists that says nothing. */ wide?: string[]; /** The folder its page is in. */ root?: string;
  /** Nothing in `leaks` is surely a password, so its maker can say these aren't. */ guess?: string[]; /** The ones that aren't. */ okay?: string[]; /** What its maker left out, now or before. One that swif.json asked for has = in front. */ out?: string[]; /** The ones that were in it again this time, and stayed out. */ chose?: string[]; /** What swif.json says to leave out. These are in `left` too. */ leave?: string[];
  /** How it was before anything was left out. */ undo?: { set: string; back?: { set: string }; only?: string[]; loose?: string[]; left?: string[]; out?: string[] }; /** When its maker threw it away. */ dropped?: number;
  /** A new version of this one. */ of?: string; /** The one it was sent from the same project as, in another group. */ same?: string; /** The one it became. */ app?: string; via?: string; pic?: string; /** The same art, cut landscape. */ land?: string; wide?: string; icon?: string; mark?: string; git?: Git;
  /** Why its maker should look before it goes out by itself, and the part of that the AI review found. */ worry?: string; flaw?: string; /** The AI review should have run on it and couldn't. */ missed?: boolean;
  /** The line about it, when AI wrote it. */ wrote?: string;
};
export const draft = (id: unknown, w: Who): Draft => { const d = one<{ doc: string }>("select doc from drafts where id = ? and user = ?", String(id), w) ?? nope("That one's gone. Start again.", 404); return { ...JSON.parse(d.doc), id: String(id) }; };
/** What AI made of it, unless its maker already said in swif.json. */
export function pickFor(w: Who, id: string, p: { kind: Kind; together: boolean }) { const d = one<{ doc: string }>("select doc from drafts where id = ? and user = ?", id, w); if (!d) return undefined; const x = JSON.parse(d.doc) as Draft; if (x.of) return undefined; if (/^It looks like/.test(x.what)) { x.kind = p.kind; x.what = p.kind === "Game" ? "A web game" : "A web app"; x.checks = x.checks.map((c) => (c.id === "what" ? { ...c, result: x.what } : c)); } x.together = p.together; run("update drafts set doc = ? where id = ?", JSON.stringify(x), id); return { kind: x.kind, together: x.together, what: x.what }; }
/** Adds what one more look found. It reads the draft again first, since looking takes a while and it may have been shared by then. */
export function addCheck(w: Who, id: string, c: Check) { const d = one<{ doc: string }>("select doc from drafts where id = ? and user = ?", id, w); if (!d) return; const x = JSON.parse(d.doc) as Draft; if (c.of && c.of !== readIn(x)) nope("It changed while AI was reading it.", 409); x.checks = [...x.checks.filter((y) => y.id !== c.id), c]; run("update drafts set doc = ? where id = ?", JSON.stringify(x), id); }
/** What's in it, in a few letters. A page sends them back with a yes, so nobody says yes to something that came in after they looked. */
const inSet = new Map<string, string>();
const setOf = (s?: string) => { if (!s) return ""; let x = inSet.get(s); if (!x) { x = hash(Buffer.from(JSON.stringify(all("select path, hash from files where sid = ? order by path", s)))); if (inSet.size > 500) inSet.clear(); inSet.set(s, x); } return x; };
export const lookOf = (b: { set?: string; host?: Host; hosts?: string[]; caps: Cap[]; back?: Back }) => { const { set, ...part } = b.back ?? {}; return hash(Buffer.from(JSON.stringify([setOf(b.set), setOf(set as string | undefined), part, b.host, [...(b.hosts ?? [])].sort(), b.caps]))).slice(0, 20); };
/** Only the files. */
export const readIn = (b: { set?: string; back?: { set?: string } }) => `${setOf(b.set)}.${setOf(b.back?.set)}`;
export function saw(b: Parameters<typeof lookOf>[0], look: unknown, newer = "Something newer came in, so nothing went out. Look it over again.") {
  if (typeof look !== "string") nope("swif was just updated. Refresh this page and try again.", 409);
  if (look !== lookOf(b)) nope(newer, 409);
}
export function putDraft(w: Who, d: Draft, project?: string | null) {
  // What was said about other files says nothing about these.
  d.checks = d.checks.filter((c) => !c.of || c.of === readIn(d));
  if (!all<{ id: string }>("select id from drafts where id = ?", d.id).length && all("select id from drafts where user = ? and json_extract(doc, '$.app') is null", w).length > 30) run("delete from drafts where id in (select id from drafts where user = ? and project is null order by made limit 10)", w);
  run("insert into drafts values (?, ?, ?, ?, ?) on conflict (id) do update set doc = excluded.doc", d.id, w, project ?? null, JSON.stringify(d), Date.now());
}
/** Yours, sent by your agent and waiting for you. */
export const waitingDrafts = (w: Who): Draft[] => all<{ id: string; doc: string }>("select id, doc from drafts where user = ? order by made desc", w).map((d) => ({ ...JSON.parse(d.doc), id: d.id }) as Draft).filter((d) => d.from === "agent" && !d.app && !d.dropped);
const newer = (a: string, b: string) => { const x = a.split("."), y = b.split("."); for (let k = 0; k < 3; k++) if (+(x[k] ?? 0) !== +(y[k] ?? 0)) return +(x[k] ?? 0) > +(y[k] ?? 0); return false; };
/** Whether none of them has had this number. 0.4 and 0.4.0 are the same one. */
const unused = (list: Item[], v: string) => !list.some((i) => i.versions.some((x) => !newer(x.v, v) && !newer(v, x.v)));
/** One number for all of them. The one in swif.json counts if it's new to them, even when it's lower. One from package.json has to be higher. Otherwise it's the next one after the newest. */
const vFor = (list: Item[], want?: string, numbered = false) => { const top = list.map((i) => i.versions[0].v).reduce((a, b) => (newer(b, a) ? b : a)); if (want && unused(list, want) && (numbered || newer(want, top))) return want; let v = r.nextV(top); while (!unused(list, v)) v = r.nextV(v); return v; };
/** One more version, and who gets it when. */
export function addVersion(i: Item, g: Group, b: Build, o: { notes: string; via?: string; v?: string; few?: Who[] | null; hold?: string; review?: string }) {
  const v = vFor([i], o.v, true), was = r.ver(i), friends = r.shared(i, g), asking = r.asksIn(i, g);
  const more = [...new Set(friends.flatMap((w) => r.extra(b, r.buildAt(i, r.verOf(i, w)))))], wary = friends.filter((w) => r.extra(b, r.buildAt(i, r.verOf(i, w))).length);
  const live = i.versions.find((x) => x.v === was);
  if (live) { takeSnap(i.id, live.v); live.snap = true; if (live.build.back) box.snap(i.id, live.v); }
  i.versions.unshift({ v, was, at: Date.now(), when: "", notes: o.notes, via: o.via, build: b, hold: o.hold, review: o.review, asking: (!o.hold && asking) || undefined, more: more.length ? `It ${r.list(more)}` : undefined });
  if (i.versions.length > 40) i.versions = i.versions.filter((x, k) => k < 40 || x.v === was);
  i.fresh = false; i.old = undefined;
  if (o.hold || asking) { i.now = was; return v; }
  if (o.few) {
    // Only the maker and whoever's trying it move on. Everyone else stays where they are.
    const few = o.few.filter((w) => friends.includes(w));
    i.now = was;
    i.at = { ...i.at, [i.by]: v, ...Object.fromEntries(few.map((w) => [w, wary.includes(w) ? r.verOf(i, w) : v])) };
    if (few.length) i.testers = few;
    return v;
  }
  // Nobody gets something new without saying so.
  i.at = Object.fromEntries(friends.filter((w) => wary.includes(w)).map((w) => [w, i.at?.[w] ?? was]));
  i.now = undefined; i.broke = undefined;
  Object.assign(i, b);
  said(g.id, i.by, i.id, "updated");
  return v;
}
const buildFrom = (d: Draft): Build => ({ set: d.set, hosts: d.hosts, caps: [...(r.allHosts(d).length ? [{ k: "net" as const, text: `Only ${r.list(r.allHosts(d))}` }] : []), ...d.caps.filter((c) => c.k !== "net")], host: d.host, back: d.back });
/** What swif.json says counts when it's new, so sending the same one again doesn't undo what its maker chose. */
const suit = (i: ItemDoc, d: Draft) => {
  if (d.suits && d.suits !== i.suited) i.suits = i.suited = d.suits;
  // One from before this was kept may have been called a game by its maker, so "app" only counts once it's news.
  if (d.kinded && d.kinded !== i.kinded) { if (i.kinded || d.kinded === "Game") i.kind = d.kinded; i.kinded = d.kinded; }
};
/** A cover swif drew comes from the name, and a new name shouldn't swap the picture friends know. */
const redraw = (i: ItemDoc) => { if (!i.pic) i.drawn ??= i.name; };
/** What its maker said isn't a password isn't asked about again. */
const okayed = (i: ItemDoc, ids?: string[]) => { if (ids?.length) i.okay = [...new Set([...(i.okay ?? []), ...ids])].slice(-2000); };
/** And what its maker left out stays out. */
const recall = (i: ItemDoc, d: Draft) => { okayed(i, d.okay); if (d.out) i.out = d.out.length ? d.out : undefined; };
const suits = (x: unknown) => (["phone", "computer", "both"] as Suits[]).find((k) => k === x);
const reviewed = (d: Draft) => d.checks.find((c) => c.id === "review" && c.state !== "bad")?.result;
function sendDraft(me: Who, a: Args) {
  const d = draft(a.id, me), g = inGroup(a.group ?? d.group, me), name = (a.same && !d.of ? mine(a.same, me).i.name : clean(a.name ?? d.name, 40)) || nope("Give it a name first.");
  if (d.app) nope("You've already shared that one.");
  if (d.stop) nope("swif can't take this one.");
  saw(d, a.look);
  if (d.leaks.length) nope(d.guess ? "Say if that's a password first." : "Take the password out first.");
  if (!r.mayShare(g, me)) nope("Whoever runs this group shares things here.", 403);
  const here = itemsIn(g.id), clash = here.find((i) => i.name.toLowerCase() === name.toLowerCase());
  const old = d.of ? here.find((i) => i.id === d.of && i.by === me) ?? nope("That one isn't shared here any more.") : clash?.by === me ? clash : undefined;
  if (!old && clash) nope(`${user(clash.by)?.name ?? "Somebody"} already has a ${clash.name} here. Pick another name.`);
  const like = !old && a.same ? linkable(me, a.same, g, d.host.on) : undefined;
  const full = tooBig(me, d, old ?? like); if (full) nope(full.join(". "), 413);
  const notes = short(a.note ?? d.note, old || like ? NOTE : 140), project = one<{ project: string | null }>("select project from drafts where id = ?", d.id)?.project ?? null;
  let id: string;
  if (old) {
    addVersion(old, g, buildFrom(d), { notes, via: d.via, v: vFor(family(old).map((x) => x.i), d.version, d.numbered), review: reviewed(d), few: Array.isArray(a.first) ? a.first.map(String) : null });
    if (d.saves && old.together === undefined) old.together = d.together;
    if (d.git) old.git = d.git;
    suit(old, d); recall(old, d);
    save(old); id = old.id;
    if (project) run("update apps set project = ? where id = ?", project, id);
    for (const x of others(old)) {
      // The few who try it first are in this group, so everybody elsewhere waits for the rest of it.
      addVersion(x.i, x.g, buildFrom(d), { notes, via: d.via, v: old.versions[0].v, review: reviewed(d), few: Array.isArray(a.first) ? [] : null });
      if (d.saves && x.i.together === undefined) x.i.together = d.together;
      if (d.git) x.i.git = d.git;
      suit(x.i, d); recall(x.i, d); save(x.i); if (project) run("update apps set project = ? where id = ?", project, x.i.id); told(x.g.id);
    }
  } else {
    const kind = (["Game", "App", "Bot"] as Kind[]).find((k) => k === a.kind) ?? d.kind, to = Array.isArray(a.to) ? g.members.filter((w) => w !== me && (a.to as unknown[]).includes(w)) : null;
    const only = a.mine ? [] : !to || to.length === g.members.length - 1 ? undefined : to, b = buildFrom(d), now = Date.now();
    id = `own${token(9)}`;
    /** Null means it was taken off, and nothing means it was left alone. */
    const art = (k: "pic" | "land" | "wide" | "icon" | "mark") => (a[k] === null ? undefined : pic(a[k]) ?? d[k]);
    const it: ItemDoc = { ...b, name, kind, suits: suits(a.suits) ?? d.suits, suited: d.suits, kinded: d.kinded, okay: d.okay, out: d.out, by: me, line: notes, about: notes, versions: [{ v: d.version ?? "1.0", at: now, when: "", notes: "First version.", via: d.via, build: b, review: reviewed(d) }], notes: [], only, pic: art("pic"), land: art("land"), wide: art("wide"), icon: art("icon"), mark: art("mark"), git: d.git, together: d.saves ? a.together ?? d.together : undefined, asking: (r.mustAsk(g, me) && (!only || only.length > 0) && g.members.length > 1) || undefined, fresh: true, made: now };
    run("insert into apps values (?, ?, ?, ?, ?, null)", id, g.id, `${slug(name, 40)}-${token(5)}.${apps}`, project, JSON.stringify(it));
    if (like) {
      // The same thing as one they have in another group: what it is stays as it was, and everybody gets this version.
      const all_ = family(like), now_ = r.buildAt(like, r.ver(like)), same = twin(b, now_), v = same ? r.ver(like) : vFor(all_.map((x) => x.i), d.version, d.numbered), kin = like.kin ?? like.id;
      for (const x of all_) {
        x.i.kin = kin; dropWaiting(x.i);
        if (!same) addVersion(x.i, x.g, b, { notes, via: d.via, v, review: reviewed(d) });
        for (const k of ["pic", "land", "wide", "icon", "mark"] as const) if (it[k]) x.i[k] = it[k];
        if (d.git) x.i.git = d.git;
        suit(x.i, d); save(x.i); if (project) run("update apps set project = ? where id = ?", project, x.i.id); told(x.g.id);
      }
      Object.assign(it, same ? now_ : {}, { kin, name: like.name, drawn: like.drawn, kind: like.kind, suits: like.suits, suited: like.suited, kinded: like.kinded, line: like.line, about: like.about, pic: it.pic ?? like.pic, land: it.land ?? like.land, wide: it.wide ?? like.wide, icon: it.icon ?? like.icon, mark: it.mark ?? like.mark, git: it.git ?? like.git, askMe: like.askMe, together: like.together ?? it.together });
      suit(it, d); Object.assign(it.versions[0], { v, build: same ? now_ : b });
      run("update apps set doc = ? where id = ?", JSON.stringify(it), id);
      lend(like, [{ i: { id } as Item }]);
    }
    if (!it.asking && (!only || only.length)) said(g.id, me, id, "shared");
  }
  run("update drafts set doc = ? where id = ?", JSON.stringify({ ...d, app: id }), d.id);
  // What was typed in while trying it out moves in with it.
  if (d.back) { for (const h of all<{ name: string; v: string }>("select name, v from hush where app = ?", d.id)) box.value(id, h.name, box.read(d.id, h.name)); run("delete from hush where app = ?", d.id); box.drop(d.id); }
  if (like) lend({ id } as Item, family(like));
  told(g.id);
  return { app: id };
}
/** Something of theirs in another group that this can be the same as. */
function linkable(me: Who, id: unknown, g: Group, on: Item["host"]["on"]): Item {
  const { i } = mine(id, me);
  if (i.host.on !== on || i.asking || (i.only && !i.only.length) || family(i).some((x) => x.g.id === g.id)) nope("Those two can't be kept the same.");
  return i;
}
/** Copies of the same thing that were shared by themselves, so an update to this one doesn't reach them. */
export const apart = (i: Item): Group[] => madeBy(i.by).filter((x) => x.id !== i.id && (!i.kin || x.kin !== i.kin) && x.name.toLowerCase() === i.name.toLowerCase() && x.host.on === i.host.on && !x.asking && !(x.only && !x.only.length)).map((x) => group(one<AppRow>("select * from apps where id = ?", x.id)!.grp)).filter((g) => g.members.includes(i.by) && !others(i).some((x) => x.g.id === g.id));
/** An update nobody has said yes to yet makes way for the next one. */
const dropWaiting = (i: Item) => { if (i.versions.length > 1 && (i.versions[0].hold || i.versions[0].asking)) { i.versions.shift(); if (i.now === i.versions[0].v) i.now = undefined; } };
/** What its server part needs was typed in by the same person, for the same thing. One that has its own keeps it. */
function lend(from: Item, to: { i: Item }[]) { for (const h of all<{ name: string }>("select name from hush where app = ?", from.id)) for (const x of to) if (x.i.id !== from.id && !one("select 1 from hush where app = ? and name = ?", x.i.id, h.name)) box.value(x.i.id, h.name, box.read(from.id, h.name)); }
/** Copies shared one by one become one: everybody gets the one that's kept, and each group keeps its own saves and notes. */
function makeOne(me: Who, a: Args) {
  const { i, g } = mine(a.keep, me), on = i.host.on, others_ = [...new Set((Array.isArray(a.with) ? a.with : []).map(String))].filter((id) => id !== i.id);
  if (i.asking || (i.only && !i.only.length) || !others_.length) nope("Those can't be made one.");
  const ours = family(i), b = r.buildAt(i, r.ver(i)), at = i.versions.find((x) => x.v === r.ver(i))!, more: typeof ours = [];
  if (on === "here" && !b.set) nope("That version isn't here any more.");
  for (const id of others_) { if (ours.some((x) => x.i.id === id) || more.some((x) => x.i.id === id)) continue; const x = linkable(me, id, g, on), fam = family(x); if (fam.some((y) => [...ours, ...more].some((z) => z.g.id === y.g.id))) nope("They're both in the same group."); more.push(...fam); }
  const project = one<{ project: string | null }>("select project from apps where id = ?", i.id)?.project ?? null, kin = i.kin ?? i.id, waits: string[] = [];
  const v = newer(at.v, more.map((x) => x.i.versions[0].v).reduce((p, q) => (newer(q, p) ? q : p), "0")) ? at.v : vFor([...ours, ...more].map((x) => x.i));
  for (const x of ours) { x.i.kin = kin; save(x.i); }
  for (const x of more) {
    dropWaiting(x.i); x.i.kin = kin;
    if (!twin(b, r.buildAt(x.i, r.ver(x.i)))) { addVersion(x.i, x.g, b, { notes: at.notes && at.notes !== "First version." ? at.notes : "Brought up to date.", via: at.via, v, review: at.review }); if (x.i.versions[0].asking) waits.push(x.g.name); }
    if (!itemsIn(x.g.id).some((y) => y.id !== x.i.id && y.name.toLowerCase() === i.name.toLowerCase())) x.i.name = i.name;
    Object.assign(x.i, { drawn: i.drawn, kind: i.kind, suits: i.suits, suited: i.suited, kinded: i.kinded, line: i.line, about: i.about, pic: i.pic, land: i.land, wide: i.wide, icon: i.icon, mark: i.mark, git: i.git, askMe: i.askMe, together: x.i.together ?? i.together });
    save(x.i); run("update apps set project = ? where id = ?", project, x.i.id); told(x.g.id);
  }
  lend(i, more); for (const x of more) lend(x.i, ours); told(g.id);
  return { groups: more.map((x) => x.g.name), waits };
}
/** Changes what's known about where it comes from on GitHub. */
export function setGit(id: string, f: (g: Git) => Git): boolean { const a = one<AppRow>("select * from apps where id = ? and gone is null", id), i = a && read(a); if (!i?.git) return false; for (const x of [i, ...others(i).map((x) => x.i)]) if (x.git) { x.git = f(x.git); save(x); } return true; }
/** GitHub's side listens for something being followed again, to bring it up to date. */
let onFollow = (_: string) => {};
export const whenFollowed = (f: (id: string) => void) => (onFollow = f);
export const toldYou = (u: Who) => ear([u]);
/** A picture that was uploaded to this swif, and nothing else. */
const pic = (p: unknown) => (typeof p === "string" && /^\/pic\/[0-9a-f]{64}$/.test(p) ? p : undefined);

/** The version waiting for its maker, in every group it's in. */
export function waiting(me: Who, id: unknown) { const { i, g } = mine(id, me), v = i.versions[0]; return v.hold ? [{ i, g }, ...others(i)].filter((x) => x.i.versions[0].v === v.v && x.i.versions[0].hold) : []; }
export const keepApp = (x: { i: Item; g: Group }) => { save(x.i); told(x.g.id); };
/** What a maker's agent sends for something that's already shared: straight out if it asks for nothing new, and to its maker first if it does. */
export function pushed(me: Who, id: string, d: Draft) {
  const { i, g } = mine(id, me), b = buildFrom(d), also = others(i);
  let hold = "";
  for (const x of [{ i, g }, ...also]) if (x.i.versions[0].hold) { x.i.versions.shift(); if (x.i.now === x.i.versions[0].v) x.i.now = undefined; }
  const v = vFor([i, ...also.map((x) => x.i)], d.version, d.numbered), last = i.versions[0].v;
  for (const x of [{ i, g }, ...also]) {
    const news = r.extra(b, r.buildAt(x.i, r.ver(x.i)));
    // A file nothing in it names could be anybody's, so its maker looks the first time one goes along.
    const set = r.buildAt(x.i, r.ver(x.i)).set, adds = [...(d.only ?? []), ...(d.loose ?? [])].filter((p) => !set || !one("select 1 from files where sid = ? and path = ?", set, p));
    hold ||= [d.guess && `There may be a password in ${some(d.leaks)}`, d.worry && `The AI review found something. ${d.worry.replace(/\.$/, "")}`, news.length && `It ${r.list(news)}`, adds.length && `It adds ${some(adds)}, and swif can't see the app using ${adds.length > 1 ? "them" : "it"}`].filter(Boolean).join(". ") || (x.i.askMe ? "You asked to see every update first" : "");
    addVersion(x.i, x.g, b, { notes: short(d.note, NOTE), via: d.via, v, hold: hold || undefined }); if (d.missed) x.i.versions[0].missed = true;
    if (hold) { if (d.flaw) x.i.versions[0].flaw = d.flaw; if (adds.length) Object.assign(x.i.versions[0], { adds: adds.slice(0, 2000), odd: { root: d.root, named: adds.filter((p) => d.only?.includes(p)) } }); if (d.guess) x.i.versions[0].guess = d.guess; }
    suit(x.i, d); save(x.i); told(x.g.id);
  }
  return { v: i.versions[0].v, state: i.versions[0].hold ? "held" : i.versions[0].asking ? "asking" : "out", why: i.versions[0].hold,
    /** What to say about its number, when it isn't the one in swif.json or looks like a mistake. */
    number: !d.numbered ? "" : v !== d.version ? `swif.json says version ${d.version}, which it already had, so this one is ${v}. Put "version": "${v}" in swif.json now, and raise it before every push` : newer(last, v) ? `this one is ${v}, and the one before it was ${last}. If that's a mistake, fix "version" in swif.json and push again` : "",
    also: also.filter((x) => !x.i.versions[0].hold && !x.i.versions[0].asking).map((x) => x.g.name) };
}
function useVersion(me: Who, id: string, v: string, o: { quiet?: boolean } = {}) {
  const { i, g } = canSee(id, me), at = i.versions.find((x) => x.v === v) ?? nope("That version isn't here any more.");
  const back = i.versions.indexOf(at) > i.versions.findIndex((x) => x.v === r.ver(i)), from = r.ver(i);
  const wary = back ? [] : r.shared(i, g).filter((w) => r.extra(at.build, r.buildAt(i, r.verOf(i, w))).length);
  if (back) { takeSnap(i.id, "@newer"); i.old = at.snap && (at.build.back || JSON.stringify(snap(i.id, v)) !== JSON.stringify(snap(i.id, "@newer"))) ? { v } : undefined; }
  i.at = Object.fromEntries(wary.map((w) => [w, r.verOf(i, w)]));
  i.now = v === i.versions[0].v ? undefined : v;
  Object.assign(i, at.build);
  at.asking = undefined;
  if (!back && v !== from) at.was = from;
  if (back || i.broke?.v === from) i.broke = undefined;
  if (!back) { i.old = undefined; said(g.id, i.by, i.id, "updated"); }
  save(i); if (!o.quiet) told(g.id);
  const n = wary.length;
  return { say: n ? `${v} is out. ${n === r.shared(i, g).length ? "Each person" : `${n} ${n === 1 ? "person" : "people"}`} has to allow it first` : `Everyone gets ${v} next time they open it` };
}
function setTo(i: Item, g: Group, to: Who[], only: boolean) {
  const rest = g.members.filter((w) => w !== i.by), had = r.shared(i, g);
  to = rest.filter((w) => to.includes(w));
  i.only = only ? [] : rest.every((w) => to.includes(w)) ? undefined : to;
  if (to.some((w) => !had.includes(w)) && !i.asking) said(g.id, i.by, i.id, "shared");
}
/** Puts apps somebody made in one more of their groups: the same files and the same updates, with saves and notes of their own. */
function alsoIn(me: Who, a: Args) {
  const g = inGroup(a.group, me), here = itemsIn(g.id), added: string[] = [], names: string[] = [], taken: string[] = [];
  if (!r.mayShare(g, me)) nope("Whoever runs this group shares things here.", 403);
  for (const id of [...new Set((Array.isArray(a.apps) ? a.apps : []).map(String))].slice(0, 60)) {
    const { i } = mine(id, me), clash = here.find((x) => (i.kin && x.kin === i.kin) || x.name.toLowerCase() === i.name.toLowerCase());
    if (clash || i.asking || (i.only && !i.only.length)) { if (clash && clash.by !== me) taken.push(i.name); continue; }
    const v = i.versions.find((x) => x.v === r.ver(i))!, b = v.build, now = Date.now(), to = `own${token(9)}`;
    if (i.host.on === "here" && !b.set) continue;
    if (!i.kin) { i.kin = i.id; save(i); }
    const it: ItemDoc = { ...b, kin: i.kin, name: i.name, drawn: i.drawn, kind: i.kind, suits: i.suits, suited: i.suited, kinded: i.kinded, by: me, line: i.line, about: i.about, versions: [{ v: v.v, at: now, when: "", notes: "First version.", via: v.via, build: b, review: v.review }], notes: [], pic: i.pic, land: i.land, wide: i.wide, icon: i.icon, mark: i.mark, git: i.git, askMe: i.askMe, okay: i.okay, out: i.out, together: i.together, asking: (r.mustAsk(g, me) && g.members.length > 1) || undefined, fresh: true, made: now };
    run("insert into apps values (?, ?, ?, ?, ?, null)", to, g.id, `${slug(i.name, 40)}-${token(5)}.${apps}`, one<{ project: string | null }>("select project from apps where id = ?", i.id)?.project ?? null, JSON.stringify(it));
    // What its server part needs was typed in by the same person, for the same code.
    for (const h of all<{ name: string }>("select name from hush where app = ?", i.id)) box.value(to, h.name, box.read(i.id, h.name));
    if (!it.asking) said(g.id, me, to, "shared");
    here.push({ ...it, id: to } as Item); added.push(to); names.push(i.name);
  }
  if (!added.length) nope(taken.length ? `There's already a ${taken[0]} in ${g.name}, made by somebody else.` : `There's nothing to add to ${g.name}.`);
  told(g.id); ear([me]);
  return { added, names, asked: r.mustAsk(g, me) && g.members.length > 1, taken };
}
export function removePerson(g: Group, w: Who) {
  run("update members set gone = ? where grp = ? and user = ?", Date.now(), g.id, w);
  delete g.roles[w];
  // What they were still finding a time for goes with them. A night that's settled stays, for everybody else who's coming.
  run("delete from plans where grp = ? and json_extract(doc, '$.by') = ? and json_extract(doc, '$.off') is null and ifnull(json_extract(doc, '$.landed.at'), ?) > ?", g.id, w, Date.now(), Date.now() - 6e4);
  // A group link would let them straight back in.
  g.open = false; g.code = token();
  saveGroup(g);
  for (const i of itemsIn(g.id)) {
    // What only they could open goes with them, and so does anything nobody had said yes to.
    if (i.by === w && (i.asking || (i.only && !i.only.length))) { run("update apps set gone = ? where id = ?", Date.now(), i.id); if (i.back) { box.stop(i.id); run("delete from hush where app = ?", i.id); } continue; }
    i.only = i.only?.filter((x) => x !== w); i.testers = i.testers?.filter((x) => x !== w);
    i.wider = i.by === w ? undefined : i.wider?.filter((x) => x !== w);
    if (i.by === w && (i.versions[0].asking || i.versions[0].hold) && i.versions.length > 1) { i.versions.shift(); if (i.now === i.versions[0].v) i.now = undefined; }
    if (i.turn === w) i.turn = undefined;
    // The connection to GitHub was theirs.
    if (i.by === w) i.git = undefined;
    if (i.at) delete i.at[w];
    save(i);
  }
  ear([w]);
}

/** Takes a group out for good, with everything that's in it. */
export function dropGroup(id: string) {
  const made = all<{ id: string }>("select id from apps where grp = ?", id);
  for (const t of ["saves", "snaps", "tells", "hush", "jobs", "known"]) for (const x of made) run(`delete from ${t} where app = ?`, x.id);
  for (const x of made) box.drop(x.id);
  for (const t of ["members", "invites", "apps", "wants", "plans", "log", "asked"]) run(`delete from ${t} where grp = ?`, id);
  run("delete from drafts where json_extract(doc, '$.group') = ?", id);
  run("delete from groups where id = ?", id);
}

// ---- Feedback
export type TellDoc = { kind: "wrong" | "idea" | "say"; text: string; at: number; v?: string; error?: string; pic?: string; state: "new" | "agent" | "done" | "no"; out?: string; said: { who: Who; text: string }[]; fresh?: boolean; unread?: boolean; news?: boolean; note?: boolean; again?: boolean };
export type TellRow = { id: string; app: string; by: string; toward: string; doc: string };
const tell = (id: unknown, me: Who, side: "by" | "toward") => { const t = one<TellRow>("select * from tells where id = ?", String(id)); return t && t[side] === me ? { ...t, d: JSON.parse(t.doc) as TellDoc } : nope("That feedback isn't here any more.", 404); };
const saveTell = (id: string, d: TellDoc) => run("update tells set doc = ? where id = ?", JSON.stringify(d), id);

/** Somebody who can't open the app any more has nothing more to say about it. */
const tellNow = (id: unknown, me: Who, side: "by" | "toward") => { const t = tell(id, me, side); canSee(t.app, me); return t; };

// ---- Every single thing a page can ask for
type Args = Record<string, unknown>;
type Does = (me: Who, a: Args) => unknown;
const caps = ["net", "mic", "cam", "place", "ping"] as CapKey[];
const flag = (u: User, list: "off" | "yes" | "seen", key: string, on: boolean) => { u[list] = u[list].filter((x) => x !== key); if (on) u[list].push(key); if (u[list].length > 3000) u[list].shift(); };

export const does: Record<string, Does> = {
  "me.ai": (me, a) => { const u = user(me)!; u.noai = a.on ? undefined : true; saveUser(u); ear([me]); },
  "me.edit": (me, a) => { const u = user(me)!; if (a.name !== undefined) { u.name = clean(a.name, 24) || nope("Add your name first."); for (const g of groupsOf(me)) if (g.members.some((x) => x !== me && user(x)?.name.toLowerCase() === u.name.toLowerCase())) nope(`There's already a ${u.name} in ${g.name}.`, 409); } if (a.look !== undefined) u.look = Math.max(0, Math.floor(Number(a.look)) || 0) % 1000; if (a.pic !== undefined) u.pic = a.pic === null ? undefined : /^\/pic\/[0-9a-f]{64}$/.test(String(a.pic)) ? String(a.pic) : nope("That picture didn't come through. Try again."); saveUser(u); for (const g of groupsOf(me)) told(g.id); },
  "me.seen": (me, a) => { const u = user(me)!; flag(u, "seen", String(a.app).slice(0, 40), true); saveUser(u); },
  "me.later": (me, a) => { const id = String(a.app).slice(0, 40), u = user(me)!, l = Object.entries(u.later ?? {}).filter(([x]) => x !== id); if (a.on) { canSee(id, me); l.push([id, Date.now()]); } u.later = Object.fromEntries(l.slice(-20)); saveUser(u); ear([me]); },
  /** Only their own groups count, each once. One that isn't said, because this window hadn't heard of it yet, stays and goes last. */
  "me.order": (me, a) => { const l = Array.isArray(a.groups) ? a.groups : nope("That didn't come through. Try again."), all = theirGroups(me), ids = new Set(all.map((g) => g.id)), u = user(me)!; u.order = r.inOrder(all, [...new Set<string>(l)].filter((x) => ids.has(x))).map((g) => g.id); saveUser(u); ear([me]); },
  "me.caught": (me, a) => { const g = inGroup(a.group, me), u = user(me)!; u.left[g.id] = Math.max(u.left[g.id] ?? 0, Math.min(last(g.id), Number(a.n) || 0)); saveUser(u); },
  /** Signs the Windows app in as you: once, within five minutes. It still asks whether it's you. */
  "me.app": (me) => ({ code: pass({ signin: me }, 3e5, token(32)) }),
  "me.out": (me, a) => { const had = all<{ hash: string }>("select hash from sessions where user = ? and kind = ?", me, a.kind === "agent" ? "agent" : "web"); for (const s of had) if (s.hash !== a.$session) run("delete from sessions where hash = ?", s.hash); if (a.kind === "agent") run("delete from passes where json_extract(doc, '$.user') = ? and json_extract(doc, '$.label') is not null", me); else { unpass(me, String(a.$session)); outEar(me, String(a.$session)); } ear([me]); },

  "host.friends": (me, a) => { if (host() !== me) nope("Only the host can do that.", 403); setSetting("friends", String(Math.min(20, Math.max(0, Math.floor(Number(a.n)) || 0)))); for (const g of groupsOf(me)) if (g.owner === me) told(g.id); ear([me]); },
  "group.start": (me, a) => ({ group: startGroup(me, a.name, a.emblem, a.who as unknown[]) }),
  "group.edit": (me, a) => {
    const g = running(a.group, me);
    if (a.name !== undefined) g.name = clean(a.name, 48) || nope("Give your group a name first.");
    if (a.emblem !== undefined) g.emblem = drawn(a.emblem);
    if (a.sky !== undefined) g.sky = String(a.sky).replace(/\W/g, "").slice(0, 20);
    if (a.icon !== undefined) g.icon = pic(a.icon); if (a.wide !== undefined) g.wide = pic(a.wide);
    if (a.start !== undefined && ["none", "ask", "share"].includes(String(a.start))) { for (const w of g.members) if (w !== g.owner) g.roles[w] ??= g.start; g.start = a.start as Role; }
    if (a.voice !== undefined) { const v = String(a.voice).trim().replace(/^https:\/\//, ""); if (v && !/^(www\.)?(discord\.gg|discord\.com)\/[\w\-/]{1,120}$/.test(v)) nope("That isn't a Discord link."); g.voice = v || undefined; }
    if (a.pin !== undefined) { const id = String(a.pin); canSee(id, me); g.pins = g.pins.includes(id) ? g.pins.filter((p) => p !== id) : [id, ...g.pins].slice(0, 30); }
    saveGroup(g); told(g.id);
  },
  "group.link": (me, a) => { const g = running(a.group, me); if (a.on) g.open = true; else { g.open = false; g.code = token(); } saveGroup(g); told(g.id); return { code: g.code }; },
  "group.invite": (me, a) => { const g = running(a.group, me); if (a.thing) canSee(a.thing, me); const got = invite(g, me, a.who as unknown[], a.line, a.thing); if (!got.length) nope("Add a name first."); told(g.id); return { links: got }; },
  "group.uninvite": (me, a) => { const g = running(a.group, me); run("update invites set off = 1 where grp = ? and name = ? and used is null", g.id, String(a.name)); told(g.id); },
  "group.renew": (me, a) => { const g = running(a.group, me), x = one<InviteRow>("select * from invites where grp = ? and name = ? and off = 0 order by until desc", g.id, String(a.name)) ?? nope("That link isn't here any more."); if (x.used) nope("That link has been used. Invite them again."); run("update invites set until = ? where code = ?", Date.now() + WEEK, x.code); for (const q of askedIn(g.id)) if (q.kind === "old" && q.name === a.name) run("delete from asked where id = ?", q.id); told(g.id); },
  "group.heard": (me, a) => { const g = running(a.group, me); run("delete from asked where id = ? and grp = ?", String(a.id), g.id); told(g.id); },
  "group.role": (me, a) => { const g = running(a.group, me), w = String(a.who), r_ = String(a.role) as Role; if (w === g.owner || !g.members.includes(w) || !["none", "ask", "share", "run"].includes(r_)) nope("That can't be changed."); if ((r_ === "run" || r.role(g, w) === "run") && g.owner !== me) nope("Only the owner can choose who runs the group.", 403); g.roles[w] = r_; saveGroup(g); told(g.id); },
  "group.remove": (me, a) => { const g = running(a.group, me), w = String(a.who); if (w === g.owner || w === me || !g.members.includes(w)) nope("That can't be done."); if (r.role(g, w) === "run" && g.owner !== me) nope("Only the owner can remove somebody who runs the group.", 403); const ran = r.runs(g, w); removePerson(g, w); /* They could read every link that's waiting, so those change too. */ const l = ran ? invitedTo(g.id) : []; for (const x of l) run("update invites set code = ? where code = ?", token(), x.code); told(g.id); if (l.length) return { say: `${user(w)!.name} is out. The invites you haven't heard back on have new links, so send them again` }; },
  "group.owner": (me, a) => { const g = inGroup(a.group, me), w = String(a.who); if (g.owner !== me || !g.members.includes(w)) nope("Only the owner can do that.", 403); g.roles[me] = "run"; delete g.roles[w]; g.from ??= me; g.owner = w; saveGroup(g); told(g.id); },
  "group.leave": (me, a) => { const g = inGroup(a.group, me); if (g.owner === me) nope("Make somebody else the owner first."); const { open, code } = g; removePerson(g, me); g.open = open; g.code = code; saveGroup(g); told(g.id); },
  /** A group with nobody else in it can go. So does everything in it. */
  "group.close": (me, a) => { const g = inGroup(a.group, me); if (g.owner !== me) nope("Only the owner can do that.", 403); if (g.members.length > 1) nope("Somebody else is still in this group."); dropGroup(g.id); ear([me]); },
  /** Somebody lost their way in. Whoever runs the group can give them a link that signs them back in as themselves. */
  "group.backin": (me, a) => { const g = running(a.group, me), w = String(a.who); if (!g.members.includes(w) || w === me) nope("That can't be done."); if (w === g.owner || (r.role(g, w) === "run" && g.owner !== me)) nope("Only the owner can do that.", 403); if (one<Row>("select * from users where id = ?", w)?.pass || groupsOf(w).some((x) => x.id !== g.id && !r.runs(x, me))) nope(`${user(w)!.name} can sign in with an email, so this isn't needed.`); const s = token(32), u = user(w)!; u.helped = true; saveUser(u); pass({ signin: w }, 864e5, s); run("delete from asked where grp = ? and json_extract(doc, '$.kind') = 'lost' and json_extract(doc, '$.who') = ?", g.id, w); told(g.id); return { code: s }; },

  "app.note": (me, a) => { const { i, g } = canSee(a.app, me), text = clean(a.text, 240) || nope("Write something first."); i.notes.unshift({ id: token(8), by: me, at: Date.now(), when: "", text, v: i.host.on === "web" ? undefined : r.verOf(i, me) }); i.notes = i.notes.slice(0, 300); save(i); said(g.id, me, i.id, "left a note on"); told(g.id); },
  "app.unnote": (me, a) => { const { i, g } = canSee(a.app, me); i.notes = i.notes.filter((n) => n.id !== a.note || (n.by !== me && !r.runs(g, me))); save(i); told(g.id); },
  "app.edit": (me, a) => { const { i, g } = mine(a.app, me);
    // A new name, at the same address, so links people already have still work.
    if (a.name !== undefined) { const n = clean(a.name, 40) || nope("It needs a name."), x = itemsIn(g.id).find((x) => x.id !== i.id && x.name.toLowerCase() === n.toLowerCase()); if (x) nope(`${x.by === me ? "You already have" : `${user(x.by)?.name ?? "Somebody"} already has`} a ${x.name} here. Pick another name.`); if (n !== i.name) redraw(i); i.name = n; }
    for (const x of [{ i, g }, ...others(i)]) {
      // The same name everywhere, unless somebody else already has it there.
      if (a.name !== undefined && x.i !== i && !itemsIn(x.g.id).some((y) => y.id !== x.i.id && y.name.toLowerCase() === i.name.toLowerCase())) { if (x.i.name !== i.name) redraw(x.i); x.i.name = i.name; }
      if (a.kind === "Game" || a.kind === "App") { x.i.kinded ??= x.i.kind; x.i.kind = a.kind; }
      if (a.suits !== undefined) x.i.suits = suits(a.suits); if (a.askMe !== undefined) x.i.askMe = a.askMe ? true : undefined; if (a.pic !== undefined) x.i.pic = pic(a.pic); if (a.land !== undefined) x.i.land = pic(a.land); if (a.wide !== undefined) x.i.wide = pic(a.wide); if (a.icon !== undefined) x.i.icon = pic(a.icon); if (a.mark !== undefined) x.i.mark = pic(a.mark); if (a.line !== undefined) x.i.line = x.i.about = clean(a.line, 140); save(x.i); told(x.g.id);
    } },
  "app.version": (me, a) => { const { i } = mine(a.app, me), v = i.versions.find((x) => x.v === a.v); if (!v || v.hold || v.asking) nope("That version isn't out yet."); if (v!.gone) nope(`swif only keeps the last ${ROOM.keep} versions, so ${v!.v} isn't here any more.`); for (const o of others(i)) { const x = o.i.versions.find((x) => alike(x.build, v!.build)); if (x && !x.hold && !x.asking && !x.gone && r.ver(o.i) !== x.v) useVersion(me, o.i.id, x.v); } return useVersion(me, i.id, v!.v); },
  "app.oldsaves": (me, a) => { const { i, g } = mine(a.app, me), o = i.old ?? nope("There's nothing to go back to."); const rows = snap(i.id, o.used ? "@newer" : o.v) ?? []; if (!o.used) takeSnap(i.id, "@newer"); if (r.buildAt(i, r.ver(i)).back) { if (!o.used) box.snap(i.id, "@newer"); box.back(i.id, o.used ? "@newer" : o.v); } putSnap(i.id, rows); i.old = { v: o.v, used: !o.used || undefined }; i.touched = undefined; i.before = undefined; save(i); told(g.id); },
  "app.undo": (me, a) => { const { i, g } = canSee(a.app, me); if (i.by !== me && !r.runs(g, me)) nope("Only whoever looks after it can do that.", 403); if (!i.together || !i.before) nope("There's nothing to undo."); putSnap(i.id, snap(i.id, "@before") ?? [], "all"); i.touched = undefined; i.before = undefined; save(i); told(g.id); },
  "app.together": (me, a) => { const { i, g } = mine(a.app, me), on = !!a.on; if (i.together && !on) for (const w of [i.by, ...r.shared(i, g)]) if (!one("select 1 from saves where app = ? and owner = ?", i.id, w)) run("insert into saves select app, ?, k, v, by, at from saves where app = ? and owner = 'all'", w, i.id); const start = on && !i.together && !!one("select 1 from saves where app = ? and owner = ?", i.id, me);
    // Sharing one copy starts from the maker's, so what they've put in doesn't seem to vanish.
    if (start) { takeSnap(i.id, "@shared"); tx(() => { run("delete from saves where app = ? and owner = 'all'", i.id); run("insert into saves select app, 'all', k, v, by, at from saves where app = ? and owner = ?", i.id, me); }); }
    i.together = on; i.touched = undefined; i.before = undefined; save(i); appEar(i.id, { again: true }); told(g.id); return start ? { say: "Everyone shares your save now" } : !on ? { say: "Everyone has their own save now" } : undefined; },
  "app.people": (me, a) => {
    const { i, g } = mine(a.app, me), to = (Array.isArray(a.to) ? a.to : []).map(String), now = r.shared(i, g), more = to.filter((w) => !now.includes(w) && g.members.includes(w));
    if (more.length && !i.asking && r.mustAsk(g, me)) { setTo(i, g, now.filter((w) => to.includes(w)), false); if (!now.length) i.only = []; if (r.mayShare(g, me)) i.wider = to; save(i); told(g.id); return { say: r.mayShare(g, me) ? "Asked. It opens for them if it's allowed" : "Whoever runs this group shares things here" }; }
    i.wider = undefined; setTo(i, g, to, !!a.mine); save(i); told(g.id);
  },
  "app.answer": (me, a) => { const { i } = canSee(a.app, me), u = user(me)!; for (const k of (a.caps as CapKey[]).filter((k) => caps.includes(k))) { flag(u, "yes", `${i.id}:${k}`, !!a.ok); flag(u, "off", `${i.id}:${k}`, !a.ok); } saveUser(u); ear([me]); },
  /** Yes to an update that wants something new. */
  "app.allow": (me, a) => { const { i, g } = canSee(a.app, me), v = r.offer(i, me), u = user(me)!; saw(r.buildAt(i, v), a.look, "A newer version came in. See what it asks for, then allow it."); for (const c of r.buildAt(i, v).caps) if (c.k !== "net" && !u.off.includes(`${i.id}:${c.k}`)) flag(u, "yes", `${i.id}:${c.k}`, true); saveUser(u); const { [me]: _, ...rest } = i.at ?? {}; i.at = v === r.ver(i) ? rest : { ...i.at, [me]: v }; save(i); told(g.id); return { say: `${i.name} is on ${v} now` }; },
  "app.approve": (me, a) => { const { i, g } = canSee(a.app, me); if (!r.runs(g, me)) nope("Only whoever runs the group can do that.", 403); if (i.wider) { setTo(i, g, i.wider, false); i.wider = undefined; i.word = { ok: true, text: `More people can open ${i.name} now` }; save(i); told(g.id); return; } if (i.asking || i.versions[0].asking) saw(i.versions[0].build, a.look); if (i.asking) { i.asking = undefined; i.word = { ok: true, text: `Your friends can open ${i.name} now` }; save(i); said(g.id, i.by, i.id, "shared"); told(g.id); return; } if (i.versions[0].asking) { i.word = { ok: true, text: `${i.name} ${i.versions[0].v} is out` }; save(i); return useVersion(me, i.id, i.versions[0].v); } },
  "app.no": (me, a) => { const { i, g } = canSee(a.app, me); if (!r.runs(g, me)) nope("Only whoever runs the group can do that.", 403); if (i.wider) { i.wider = undefined; i.word = { ok: false, text: `${i.name} wasn't shared any wider` }; } else if (i.asking) { i.asking = undefined; i.only = []; i.word = { ok: false, text: `${i.name} wasn't shared. Only you can open it` }; } else if (i.versions[0].asking && i.versions.length > 1) { i.word = { ok: false, text: `${i.name} ${i.versions[0].v} didn't go out` }; i.versions.shift(); if (i.now === i.versions[0].v) i.now = undefined; } save(i); told(g.id); },
  /** A private value its server part needs. It goes in and never comes back out to a page. */
  "app.value": (me, a) => {
    const d = a.draft ? draft(a.draft, me) : undefined, x = d ? undefined : mine(a.app, me), names = d ? [...(d.back?.secrets ?? [])] : [...new Set(x!.i.versions.flatMap((v) => v.build.back?.secrets ?? []))], name = String(a.name), v = String(a.v ?? "");
    if (!names.includes(name)) nope("Its server part doesn't ask for that.");
    if (v.length > 8000) nope("That's too long.");
    if (d) { box.value(d.id, name, v); return { filled: filled(d.id) }; }
    for (const y of [x!, ...others(x!.i)]) { box.value(y.i.id, name, v); told(y.g.id); }
  },
  "app.heard": (me, a) => { const { i, g } = mine(a.app, me); i.word = undefined; save(i); told(g.id); },
  /** Yes to something your agent wanted to send. */
  "app.release": (me, a) => {
    const { i, g } = mine(a.app, me), v = i.versions[0].v; if (!i.versions[0].hold) return; saw(i.versions[0].build, a.look);
    const out = ({ i, g }: { i: Item; g: Group }) => { okayed(i, i.versions[0].guess); Object.assign(i.versions[0], { hold: undefined, flaw: undefined, adds: undefined, odd: undefined, guess: undefined }); if (r.asksIn(i, g)) { i.versions[0].asking = true; save(i); told(g.id); return { say: `Asked. ${i.name} ${v} goes out once it's allowed` }; } save(i); return useVersion(me, i.id, v); };
    for (const x of others(i)) if (x.i.versions[0].v === v && x.i.versions[0].hold) out(x);
    return out({ i, g });
  },
  /** What was left out goes along again from the next update, and is asked about then. */
  "app.ins": (me, a) => { const { i, g } = mine(a.app, me); for (const x of [{ i, g }, ...others(i)]) { x.i.out = undefined; save(x.i); told(x.g.id); } },
  "app.drop": (me, a) => { const { i, g } = mine(a.app, me), v = i.versions[0].v; if (!i.versions[0].hold || i.versions.length < 2) return; for (const x of [{ i, g }, ...others(i)]) if (x.i.versions[0].v === v && x.i.versions[0].hold && x.i.versions.length > 1) { x.i.versions.shift(); if (x.i.now === x.i.versions[0].v) x.i.now = undefined; save(x.i); told(x.g.id); } return { say: `${i.name} stays on ${r.ver(i)}` }; },
  "app.also": (me, a) => alsoIn(me, a),
  "app.same": (me, a) => makeOne(me, a),
  "app.git": (me, a) => { const { i } = mine(a.app, me); if (!i.git || i.git.once) nope("It doesn't come from GitHub."); for (const x of [i, ...others(i).map((x) => x.i)]) if (x.git) { x.git = { ...x.git, off: a.on ? undefined : true, bad: undefined }; save(x); } ear([me]); if (a.on) onFollow(i.id); },
  "app.stop": (me, a) => { const { i, g } = canSee(a.app, me); if (i.by !== me && !r.runs(g, me)) nope("Only whoever looks after it can do that.", 403); run("update apps set gone = ? where id = ?", Date.now(), i.id); if (i.back) { box.stop(i.id); run("delete from hush where app = ?", i.id); } g.pins = g.pins.filter((p) => p !== i.id); saveGroup(g); told(g.id); },
  "app.take": (me, a) => { const { i, g } = canSee(a.app, me); if (!r.runs(g, me) || g.members.includes(i.by) || i.host.on === "web") nope("That can't be done.", 403); i.first ??= i.by; i.by = me; i.git = undefined; i.kin = undefined; /* What its last maker typed in was for their code only. */ run("delete from hush where app = ?", i.id); i.only = i.only?.filter((w) => w !== me); run("update apps set project = null where id = ?", i.id); save(i); told(g.id); },

  "want.add": (me, a) => { const g = inGroup(a.group, me), text = clean(a.text, 120) || nope("Write something first."); run("insert into wants values (?, ?, ?)", token(10), g.id, JSON.stringify({ by: me, text, at: Date.now() })); told(g.id); },
  "want.take": (me, a) => { const w = one<{ grp: string; doc: string }>("select * from wants where id = ?", String(a.id)) ?? nope("That's gone."); const g = inGroup(w.grp, me), d = JSON.parse(w.doc); if (d.by === me || (r.runs(g, me) && d.taken !== me)) { if (a.back || a.done) run("delete from wants where id = ?", String(a.id)); } else if (d.taken === me) { if (a.done) run("delete from wants where id = ?", String(a.id)); else if (a.back) run("update wants set doc = ? where id = ?", JSON.stringify({ ...d, taken: undefined }), String(a.id)); } if (!a.back && !a.done) { if (!r.mayShare(g, me)) nope("You can only open things here.", 403); if (d.taken && d.taken !== me && g.members.includes(d.taken)) nope(`${user(d.taken)!.name} is already making it.`); run("update wants set doc = ? where id = ?", JSON.stringify({ ...d, taken: me }), String(a.id)); } told(g.id); },

  "draft.send": (me, a) => sendDraft(me, a),
  // Thrown away, though it can be put back for a while. What nobody wants back goes for good.
  "draft.drop": (me, a) => { run("update drafts set doc = json_set(doc, '$.dropped', ?) where id = ? and user = ?", Date.now(), String(a.id), me); ear([me]); },
  "draft.back": (me, a) => { if (!draft(a.id, me).host) nope("That one's gone for good. Have your AI send it again.", 404); run("update drafts set doc = json_remove(doc, '$.dropped') where id = ? and user = ?", String(a.id), me); ear([me]); },

  "tell.send": (me, a) => {
    const { i, g } = canSee(a.app, me), text = cleanText(a.text, 1000) || nope("Write something first.");
    if (i.by === me || !g.members.includes(i.by)) nope("There's nobody to send it to.");
    run("insert into tells values (?, ?, ?, ?, ?)", token(12), i.id, me, i.by, JSON.stringify({ kind: a.kind === "idea" || a.kind === "wrong" ? a.kind : "say", text, at: Date.now(), v: i.host.on === "web" ? undefined : r.verOf(i, me), error: a.error ? clean(a.error, 140) : undefined, pic: pic(a.pic), state: "new", said: [], fresh: true, unread: true } satisfies TellDoc));
    ear([i.by, me]);
  },
  /** Fixed, not this one, or just a reply. The friend is told each time. */
  "tell.answer": (me, a) => { const t = tellNow(a.id, me, "toward"), text = cleanText(a.text, 500); if (text) t.d.said.push({ who: me, text }); if (a.state === "done" || a.state === "no") t.d.state = a.state; t.d.fresh = t.d.unread = t.d.again = false; /* Putting away something that only needed reading isn't an answer. */ t.d.news = t.d.note = t.d.kind !== "say" || a.state !== "done"; saveTell(t.id, t.d); ear([t.by, me]); },
  /** The friend writes back, or it still happens. */
  "tell.more": (me, a) => { const t = tellNow(a.id, me, "by"), text = cleanText(a.text, 500); if (text) t.d.said.push({ who: me, text }); if (a.again) { t.d.state = "new"; t.d.again = true; t.d.out = undefined; } else if (!text) return; t.d.fresh = t.d.unread = true; t.d.news = t.d.note = false; saveTell(t.id, t.d); ear([t.toward, me]); },
  "tell.read": (me, a) => { const row = one<TellRow>("select * from tells where id = ?", String(a.id)); if (!row) return; const side = row.toward === me ? "toward" : "by", t = tell(a.id, me, side); if (side === "toward") { if (a.unread === false) t.d.unread = false; t.d.fresh = false; } else { t.d.news = false; if (a.note === false) t.d.note = false; } saveTell(t.id, t.d); ear([me]); },
};
export function act(me: Who, op: string, a: Args) {
  const f = Object.hasOwn(does, op) ? does[op] : undefined;
  if (!f) nope("swif doesn't know how to do that.", 404);
  return tx(() => f!(me, a)) ?? {};
}
/** An app window told us it broke, or that a file of its own isn't there. The first one counts until there's a new version, and an error counts for more than a missing file. */
export function broke(id: string, w: Who, v: string, text: string, gone = false) { /* It may have been taken out while it was failing. */ if (!one("select 1 from apps where id = ? and gone is null", id)) return; const { i, g } = app(id); if ((i.broke && (gone || !i.broke.gone)) || !g.members.includes(w)) return; i.broke = { v, who: w, text: gone ? `${clean(text, 400).slice(-110)} isn't in it, so it can't load` : clean(text, 140), at: Date.now(), ...(gone ? { gone } : {}) }; save(i); told(g.id); }
export function turn(id: string, name: string) { const { i, g } = app(id), w = [i.by, ...r.shared(i, g)].find((w) => user(w)?.name.toLowerCase() === clean(name, 60).toLowerCase()); if (i.turn === w) return; i.turn = w; save(i); told(g.id); }
export { clean, inGroup, setPass, db, setting };
export type { Version };
