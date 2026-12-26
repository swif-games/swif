// GitHub. Somebody connects once and chooses which projects swif can read. It never changes anything there. Everything is read as that
// person, so swif can't see more than they can, and stops seeing a project when they do.
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Git } from "../src/lib/hub.ts";
import type { Who } from "../src/lib/data.ts";
import { forPush } from "./ai.ts";
import { lookOver } from "./back.ts";
import { some } from "./sift.js";
import { site } from "./config.ts";
import { all, one, run, setSetting, setting, token } from "./db.ts";
import { hold, MAX, type Files } from "./intake.ts";
import { hide, show } from "./lock.ts";
import * as w from "./world.ts";

const env = process.env, web = env.SWIF_GITHUB ?? "https://github.com", api = env.SWIF_GITHUB ?? "https://api.github.com", load = env.SWIF_GITHUB ?? "https://codeload.github.com";
/** What GitHub gave this swif when it was introduced: its name there, and the secrets the two of them share. */
type App = { slug: string; id: string; secret: string; hook: string };
const app = (): App | undefined => { const s = setting("github"); return s ? JSON.parse(show(s, "github")) : undefined; };
export const on = () => !!setting("github");
type Row = { user: Who; login: string; keys: string };
type Keys = { access: string; until: number; again?: string };
export const login = (u: Who) => one<Row>("select * from hubs where user = ?", u)?.login;

// ---- Asking GitHub
const say = (key?: string): Record<string, string> => ({ accept: "application/vnd.github+json", "user-agent": "swif", "x-github-api-version": "2022-11-28", ...(key ? { authorization: `Bearer ${key}` } : {}) });
class Gone extends w.Nope {}
const again = () => new Gone("GitHub needs you to connect again.", 409);
async function ask<T>(path: string, key: string): Promise<T> {
  const r = await fetch(`${api}${path}`, { headers: say(key), signal: AbortSignal.timeout(20_000) }).catch(() => { throw new w.Nope("GitHub isn't answering. Try again in a minute.", 502); });
  if (r.status === 401) throw again();
  if (r.status === 404 || r.status === 451) throw new w.Nope("swif can't see that project on GitHub.", 404);
  if (!r.ok) throw new w.Nope(r.status === 403 || r.status === 429 ? "GitHub says that's enough for now. Try again in a while." : "GitHub isn't answering. Try again in a minute.", 502);
  return (await r.json()) as T;
}
async function trade(x: Record<string, string>): Promise<Keys> {
  const a = app()!; const r = await fetch(`${web}/login/oauth/access_token`, { method: "POST", headers: { accept: "application/json", "content-type": "application/json", "user-agent": "swif" }, body: JSON.stringify({ client_id: a.id, client_secret: a.secret, ...x }), signal: AbortSignal.timeout(20_000) }).catch(() => { throw new w.Nope("GitHub isn't answering. Try again in a minute.", 502); });
  const k = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; refresh_token?: string; error?: string };
  if (!k.access_token) throw r.status >= 500 ? new w.Nope("GitHub isn't answering. Try again in a minute.", 502) : again();
  return { access: k.access_token, until: k.expires_in ? Date.now() + k.expires_in * 1000 : 9e15, again: k.refresh_token };
}
const keep = (u: Who, login: string, k: Keys) => run("insert or replace into hubs values (?, ?, ?)", u, login, hide(JSON.stringify(k), `hub:${u}`));
const renewing = new Map<Who, Promise<string>>();
/** Somebody's key to their projects. Each one lasts a few hours and is good for getting the next, once, so two never ask at the same time. */
function keyOf(u: Who): Promise<string> {
  const row = one<Row>("select * from hubs where user = ?", u); if (!row || !app()) throw again();
  const k = JSON.parse(show(row.keys, `hub:${u}`)) as Keys;
  if (k.until > Date.now() + 3e5) return Promise.resolve(k.access);
  const had = renewing.get(u); if (had) return had;
  const go = (async () => { if (!k.again) throw again(); const n = await trade({ grant_type: "refresh_token", refresh_token: k.again }); if (one("select 1 from hubs where user = ?", u)) keep(u, row.login, n); return n.access; })();
  renewing.set(u, go); void go.catch(() => {}).finally(() => renewing.delete(u)); return go;
}

// ---- Connecting
type State = { hub: Who; to: string; picked?: boolean };
const state = (s: State) => w.pass(s, 15 * 6e4, `hub:${token(32)}`).slice(4);
/** Only back to a page of swif's own. */
const page = (to: unknown) => (/^\/[\w/-]{0,60}$/.test(String(to ?? "")) ? String(to) : "/share");
/** Where to send somebody so they can say yes. Asking for more projects goes straight to choosing them. */
export function go(u: Who, to: unknown, more?: unknown): string {
  const a = app(); if (!a) throw new w.Nope("swif isn't connected to GitHub yet.");
  if (more) return `${web}/apps/${a.slug}/installations/new?state=${state({ hub: u, to: page(to), picked: true })}`;
  return `${web}/login/oauth/authorize?${new URLSearchParams({ client_id: a.id, state: state({ hub: u, to: page(to) }), redirect_uri: `${site.origin}/hub/back` })}`;
}
/** Back from GitHub. The answer only counts for whoever asked, in the browser they asked from, so nobody can hand theirs to somebody else. */
export async function came(u: Who | undefined, q: URLSearchParams): Promise<string> {
  const s = w.passFor<State>(`hub:${q.get("state") ?? ""}`, true), no = `${s?.to ?? "/share"}#github-no`;
  if (!s || !u || s.hub !== u || !q.get("code")) return no;
  try {
    const k = await trade({ code: q.get("code")!, redirect_uri: `${site.origin}/hub/back` }), me = await ask<{ login: string }>("/user", k.access);
    keep(u, w.clean(me.login, 40), k); w.toldYou(u);
    // Connected, and no projects chosen yet, so that's next.
    if (!s.picked && !(await ask<{ total_count: number }>("/user/installations?per_page=1", k.access)).total_count) return go(u, s.to, true);
    return `${s.to}#github`;
  } catch (e) { console.error(new Date().toISOString(), "github", (e as Error).message); return no; }
}
export async function cut(u: Who) {
  const a = app(), row = one<Row>("select * from hubs where user = ?", u); run("delete from hubs where user = ?", u);
  for (const x of following()) if (x.by === u) w.setGit(x.id, (g) => ({ ...g, off: true, bad: undefined }));
  w.toldYou(u);
  if (a && row) { const k = JSON.parse(show(row.keys, `hub:${u}`)) as Keys; await fetch(`${api}/applications/${a.id}/grant`, { method: "DELETE", headers: { ...say(), authorization: `Basic ${Buffer.from(`${a.id}:${a.secret}`).toString("base64")}`, "content-type": "application/json" }, body: JSON.stringify({ access_token: k.access }), signal: AbortSignal.timeout(10_000) }).catch(() => {}); }
}

// ---- Projects
type Repo = { id: number; name: string; full_name: string; private: boolean; default_branch: string; pushed_at: string | null; size: number };
export type Project = { id: number; name: string; repo: string; public: boolean; at: number };
/** What they've let swif read, newest first. */
export async function projects(u: Who): Promise<Project[]> {
  const key = await keyOf(u), out: Repo[] = [];
  const { installations } = await ask<{ installations: { id: number }[] }>("/user/installations?per_page=30", key);
  await Promise.all(installations.map(async (i) => { for (let p = 1; p <= 5; p++) { const { repositories: r } = await ask<{ repositories: Repo[] }>(`/user/installations/${i.id}/repositories?per_page=100&page=${p}`, key); out.push(...r); if (r.length < 100) break; } }));
  return [...new Map(out.map((r) => [r.id, r])).values()].map((r) => ({ id: r.id, name: r.name, repo: r.full_name, public: !r.private, at: Date.parse(r.pushed_at ?? "") || 0 })).sort((a, b) => b.at - a.at);
}
async function download(url: string, key?: string): Promise<Buffer> {
  const r = await fetch(url, { headers: key ? say(key) : { "user-agent": "swif" }, signal: AbortSignal.timeout(120_000) }).catch(() => { throw new w.Nope("GitHub isn't answering. Try again in a minute.", 502); });
  if (r.status === 401) throw again();
  if (!r.ok || !r.body) throw new w.Nope(r.status === 404 ? "swif can't see that project on GitHub." : "GitHub isn't answering. Try again in a minute.", r.status === 404 ? 404 : 502);
  const a: Uint8Array[] = []; let n = 0; for await (const c of r.body) { if ((n += c.length) > MAX.body) { throw new w.Nope("That project is too big for swif.", 413); } a.push(c); }
  return Buffer.concat(a);
}
/** It stays shut until it's read, away from the server, because a zip can be made to hold far more than it looks. */
const shut = (zip: Buffer): Files => new Map([["project.zip", zip]]);
/** The project as it is on its main branch right now. */
async function latest(u: Who, id: number) {
  const key = await keyOf(u), r = await ask<Repo>(`/repositories/${Number(id)}`, key), at = `/repos/${r.full_name}`;
  const c = await ask<{ sha: string; commit: { message: string } }>(`${at}/commits/${encodeURIComponent(r.default_branch)}`, key).catch((e) => { throw e instanceof w.Nope && e.status === 404 ? new w.Nope("There's nothing in that project yet.") : e; });
  const git: Git = { repo: r.full_name, id: r.id, main: r.default_branch, public: !r.private, sha: c.sha };
  return { git, note: w.short(c.commit.message.split("\n")[0], w.NOTE), name: r.name, files: async () => shut(await download(`${api}${at}/zipball/${c.sha}`, key)) };
}
export async function bring(u: Who, group: string, id: unknown, tz: unknown): Promise<w.Draft> {
  const x = await latest(u, Number(id)), d = await hold(u, 150e6, async () => lookOver(u, await x.files(), { folder: x.name, from: "github", group, tz }));
  return { ...d, git: x.git, found: x.git.repo, via: "GitHub", note: "" };
}
/** Anybody's public project, copied once. It isn't followed, or a stranger's change could reach your friends. */
export async function copy(u: Who, group: string, link: string, tz: unknown): Promise<w.Draft> {
  const [, who, name, , branch] = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w-]{1,39})\/([\w.-]{1,100}?)(?:\.git)?(\/tree\/([\w./-]{1,120}))?\/?(?:[?#].*)?$/i.exec(link.trim()) ?? [];
  if (!who || !name || /^\.+$/.test(name) || branch?.includes("..")) throw new w.Nope("That isn't a link to a project. It looks like github.com/somebody/project.");
  return hold(u, 150e6, async () => {
  const files = await download(`${load}/${who}/${name}/zip/${branch ?? "HEAD"}`).catch((e) => { throw e instanceof w.Nope && e.status === 404 ? new w.Nope("swif can't see that project. If it's private, bring it in with “Bring it from GitHub”.", 404) : e; });
  const d = await lookOver(u, shut(files), { folder: name, from: "github", group, tz }), repo = `${who}/${name}`;
  return { ...d, git: { repo, id: 0, main: branch ?? "", public: true, once: true }, found: repo, via: "GitHub", note: "" };
  });
}

// ---- Pushing
type Following = { id: string; by: Who; git: Git; kin?: string };
const following = (repo?: number): Following[] => all<{ id: string; by: Who; git: string; kin?: string }>(`select id, json_extract(doc, '$.kin') kin, json_extract(doc, '$.by') by, json_extract(doc, '$.git') git from apps where gone is null and json_extract(doc, '$.git.id') ${repo ? "= ?" : "> ?"}`, repo ?? 0).map((x) => ({ ...x, git: JSON.parse(x.git) as Git })).filter((x) => !x.git.off && !x.git.once)
  // One that's in several groups is brought up to date once, and the rest get it from there.
  .filter((x, k, a) => !x.kin || a.findIndex((y) => y.kin === x.kin) === k);
const busy = new Map<string, boolean>(), after = new Map<Who, Promise<void>>();
/** Brings an app up to what's on GitHub. Pushing five times in a row only does the last one. */
function update(id: string) {
  if (busy.has(id)) return void busy.set(id, true);
  busy.set(id, false);
  // One at a time for each person, so having many projects doesn't fill swif up with all of them at once.
  const by = following().find((x) => x.id === id)?.by ?? "", go = (after.get(by) ?? Promise.resolve()).then(() => catchUp(id)).catch((e) => console.error(new Date().toISOString(), "github", id, e)).finally(() => { if (after.get(by) === go) after.delete(by); const more = busy.get(id); busy.delete(id); if (more) update(id); });
  after.set(by, go);
}
async function catchUp(id: string) {
  const f = following().find((x) => x.id === id); if (!f) return;
  /** What its maker is told when a push doesn't make it. It stays until one does. */
  const no = (why: string, sha?: string) => { if (w.setGit(id, (g) => (g.off ? g : { ...g, sha: sha ?? g.sha, bad: why }))) w.toldYou(f.by); };
  let sha: string | undefined;
  try {
    const x = await latest(f.by, f.git.id!); if (x.git.sha === f.git.sha && !f.git.bad?.startsWith("GitHub")) { if (x.git.public !== f.git.public || x.git.repo !== f.git.repo || x.git.main !== f.git.main) w.setGit(id, (g) => ({ ...g, ...x.git })); return; }
    sha = x.git.sha; const { g } = w.app(id), tz = one<{ tz: string }>("select json_extract(doc, '$.back.tz') tz from apps where id = ?", id)?.tz, d = await hold(f.by, 150e6, async () => lookOver(f.by, await x.files(), { folder: x.name, from: "github", group: g.id, tz: tz ?? undefined, okay: w.app(id).i.okay, out: w.app(id).i.out }));
    w.fit(f.by, d, id);
    if (d.stop) return no(`${d.what}. ${d.tip}`, x.git.sha);
    if (d.leaks.length && !d.guess) return no(`There's a password in ${some(d.leaks)}. Take it out on GitHub and push again.${x.git.public ? " It's public there, so change it too." : ""}`, x.git.sha);
    d.note = x.note; const { i } = w.app(id); d.worry = await forPush(f.by, i.name, d, i.versions[0].build);
    // It may have been stopped or handed over while that was being looked at.
    const now = following().find((y) => y.id === id); if (!now || now.by !== f.by || now.git.id !== f.git.id) return;
    w.setGit(id, (g) => ({ ...g, ...x.git, bad: undefined }));
    w.pushed(f.by, id, { ...d, via: "GitHub" });
  } catch (e) { if (!(e instanceof w.Nope)) throw e; if (e instanceof Gone) return no("GitHub needs you to connect again."); if (e.status === 404) return no("GitHub won't show swif this project any more.");
    // It would be just as wrong next time, so it isn't fetched again until there's a new push.
    if (sha && (e.status === 400 || e.status === 413)) return no(e.message, sha); console.error(new Date().toISOString(), "github", id, e.message); }
}
/** GitHub says somebody pushed. It signs what it says, and anything else is ignored. */
export function pushed(raw: Buffer, sign: string, what: string): boolean {
  const a = app(); if (!a) return false;
  const want = Buffer.from(`sha256=${createHmac("sha256", a.hook).update(raw).digest("hex")}`), got = Buffer.from(sign);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return false;
  if (what !== "push") return true;
  const x = JSON.parse(raw.toString()) as { ref?: string; deleted?: boolean; repository?: { id: number; default_branch: string } };
  if (!x.deleted && x.repository && x.ref === `refs/heads/${x.repository.default_branch}`) for (const f of following(x.repository.id)) update(f.id);
  return true;
}
/** What was pushed while swif was off. */
export const lookAround = () => { if (on()) for (const f of following()) update(f.id); };
w.whenFollowed((id) => { const kin = one<{ kin: string | null }>("select json_extract(doc, '$.kin') kin from apps where id = ?", id)?.kin; const f = following().find((x) => x.id === id || (kin && x.kin === kin)); if (f) update(f.id); });
export const keepUp = () => { setTimeout(lookAround, 5000).unref(); setInterval(lookAround, 30 * 6e4).unref(); };

// ---- Introducing this swif to GitHub, once, by whoever runs it
export const introduce = () => w.pass({ hubset: true }, 36e5, `hubset:${token(32)}`).slice(7);
/** A page with one button. GitHub makes the app from what's in it, and nobody has to copy a secret anywhere. */
export function form(code: string): string | undefined {
  if (!w.passFor(`hubset:${code}`)) return undefined;
  const say = { name: `swif ${site.hostname}`.slice(0, 34), url: site.origin, hook_attributes: { url: `${site.origin}/hub/push`, active: true }, redirect_url: `${site.origin}/hub/made`, callback_urls: [`${site.origin}/hub/back`], request_oauth_on_install: true, public: true, description: "Reads the projects you choose, so you can share them with friends on swif. It can't change anything.", default_permissions: { contents: "read", metadata: "read" }, default_events: ["push"] };
  return `<form method="post" action="${web}/settings/apps/new?state=${code}"><input type="hidden" name="manifest" value="${JSON.stringify(say).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"><button>Set it up on GitHub</button></form>`;
}
export const formGoes = web;
export async function made(q: URLSearchParams): Promise<boolean> {
  if (!/^[\w-]{10,80}$/.test(q.get("code") ?? "") || !w.passFor(`hubset:${q.get("state") ?? ""}`, true)) return false;
  const r = await fetch(`${api}/app-manifests/${q.get("code")}/conversions`, { method: "POST", headers: say(), signal: AbortSignal.timeout(20_000) }), x = (await r.json()) as { slug?: string; client_id: string; client_secret: string; webhook_secret: string };
  if (!r.ok || !x.slug) return false;
  setSetting("github", hide(JSON.stringify({ slug: x.slug, id: x.client_id, secret: x.client_secret, hook: x.webhook_secret } satisfies App), "github")); return true;
}
