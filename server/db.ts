// One SQLite file. Small things are kept whole as JSON, which is what the pages show anyway.
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { resolve } from "node:path";
import { data } from "./config.ts";
import { during } from "./stuck.ts";

export const db = new DatabaseSync(resolve(data, "swif.db"));
db.exec(`
pragma journal_mode = wal; pragma synchronous = normal; pragma foreign_keys = on; pragma busy_timeout = 4000;
create table if not exists settings (k text primary key, v text not null);
create table if not exists users (id text primary key, email text unique collate nocase, pass text, doc text not null, made integer not null, seen integer not null);
create table if not exists sessions (hash text primary key, user text not null references users(id) on delete cascade, kind text not null, label text not null default '', made integer not null, seen integer not null);
create index if not exists sessions_user on sessions(user);
create table if not exists groups (id text primary key, code text not null unique, doc text not null);
create table if not exists members (grp text not null, user text not null, joined integer not null, gone integer, primary key (grp, user));
create index if not exists members_user on members(user);
create table if not exists invites (code text primary key, grp text not null, name text not null, doc text not null, until integer not null, used text, off integer not null default 0);
create index if not exists invites_grp on invites(grp);
create table if not exists apps (id text primary key, grp text not null, addr text not null unique, project text, doc text not null, gone integer);
create index if not exists apps_grp on apps(grp);
create table if not exists sets (id text primary key, user text not null, bytes integer not null, made integer not null);
create table if not exists files (sid text not null references sets(id) on delete cascade, path text not null, hash text not null, size integer not null, primary key (sid, path)) without rowid;
create index if not exists files_hash on files(hash, sid);
create table if not exists drafts (id text primary key, user text not null, project text, doc text not null, made integer not null);
create table if not exists saves (app text not null, owner text not null, k text not null, v text not null, by text not null, at integer not null, primary key (app, owner, k)) without rowid;
create table if not exists snaps (app text not null, name text not null, doc text not null, primary key (app, name)) without rowid;
create table if not exists tells (id text primary key, app text not null, by text not null, toward text not null, doc text not null);
create table if not exists wants (id text primary key, grp text not null, doc text not null);
create table if not exists plans (id text primary key, grp text not null, doc text not null);
create index if not exists plans_grp on plans(grp);
create table if not exists log (n integer primary key autoincrement, grp text not null, who text not null, app text not null, what text not null, at integer not null);
create table if not exists asked (id text primary key, grp text not null, doc text not null);
create table if not exists hush (app text not null, name text not null, v text not null, primary key (app, name)) without rowid;
create table if not exists jobs (k text primary key, app text not null, turn text not null);
create table if not exists spent (month text not null, user text not null, job text not null, at integer not null, cost real not null);
create index if not exists spent_by on spent (month, user);
create table if not exists hubs (user text primary key references users(id) on delete cascade, login text not null, keys text not null);
create table if not exists known (app text not null, user text not null, was text not null, primary key (app, user)) without rowid;
create table if not exists played (app text primary key, ms integer not null) without rowid;
create table if not exists players (app text not null, user text not null, primary key (app, user)) without rowid;
create table if not exists passes (hash text primary key, doc text not null, until integer not null);
`);

const cache = new Map<string, ReturnType<typeof db.prepare>>();
const st = (sql: string) => { let s = cache.get(sql); if (!s) cache.set(sql, (s = db.prepare(sql))); return s; };
type Val = string | number | null | bigint;
export const all = <T = Record<string, never>>(sql: string, ...a: Val[]) => during(sql.slice(0, 90), () => st(sql).all(...a)) as T[];
export const one = <T = Record<string, never>>(sql: string, ...a: Val[]) => during(sql.slice(0, 90), () => st(sql).get(...a)) as T | undefined;
export const run = (sql: string, ...a: Val[]) => during(sql.slice(0, 90), () => st(sql).run(...a));
let deep = 0;
/** All of it happens, or none of it. */
export function tx<T>(f: () => T): T {
  if (deep) return f();
  // Without a turn to write in, nothing has begun.
  during("waiting to write", () => db.exec("begin immediate"));
  deep++;
  try { const r = f(); during("writing", () => db.exec("commit")); return r; } catch (e) { db.exec("rollback"); throw e; } finally { deep--; }
}
export const setting = (k: string) => one<{ v: string }>("select v from settings where k = ?", k)?.v;
export const setSetting = (k: string, v: string) => run("insert into settings values (?, ?) on conflict (k) do update set v = excluded.v", k, v);
// Who a server part has met is only written down since `known` came. Before that, whoever opened one counts.
tx(() => { if (setting("known")) return; run(`insert or ignore into known select a.id, u.id, u.id from apps a, users u, json_each(u.doc, '$.seen') s where s.value = a.id and instr(a.doc, '"back":{') > 0`); setSetting("known", "1"); });

/** Long, random, and easy to read out loud. Whoever has one can use it. */
export const token = (n = 24) => Array.from({ length: n }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");
export const secret = () => randomBytes(32).toString("base64url");
/** Only this is kept, so a copy of the database can't be used to sign in. */
export const hash = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
/** Checking a password is slow on purpose. It's two at a time, away from everything else, so a crowd of guesses can't hold swif up. */
let busy = 0; const waiting: (() => void)[] = [];
export const crowded = () => waiting.length >= 40;
async function stretch(pass: string, salt: Buffer): Promise<Buffer> {
  if (busy < 2) busy++; else await new Promise<void>((go) => waiting.push(go));
  try { return await new Promise((ok, no) => scrypt(pass.normalize("NFKC"), salt, 32, { N: 32768, r: 8, maxmem: 96e6 }, (e, k) => (e ? no(e) : ok(k)))); }
  finally { const next = waiting.shift(); if (next) next(); else busy--; }
}
export const lock = async (pass: string) => { const salt = randomBytes(16); return `${salt.toString("hex")}:${(await stretch(pass, salt)).toString("hex")}`; };
export async function fits(pass: string, kept: string) { const [salt, want] = kept.split(":"); return timingSafeEqual(await stretch(pass, Buffer.from(salt, "hex")), Buffer.from(want, "hex")); }
