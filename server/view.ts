// What one person gets to know. Anything they're not allowed to see never leaves the server.
import type { Group, Item, Who } from "../src/lib/data.ts";
import * as r from "../src/lib/rules.ts";
import { all, one } from "./db.ts";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { apps, box, data, site } from "./config.ts";
import { aiOf } from "./ai.ts";
import { login, on as hubOn } from "./hub.ts";
import { played } from "./played.ts";
import { plansFor } from "./plans.ts";
import { askedIn, filled, friendsMay, host, invitedTo, itemsIn, lookOf, mayStart, readLink, theirGroups, usedBy, user, waitingDrafts, type Invite, type Row, type TellRow } from "./world.ts";

/** Which computers this swif has an app to hand out for. release.mjs in desktop/ gives them these names. */
export const installer = () => Object.entries({ Windows: "swif-setup.exe", Mac: "swif.dmg", Linux: "swif.AppImage" }).filter(([, f]) => existsSync(resolve(data, "desktop", f))).map(([os]) => os);

/** Whether they're signed in to the app somewhere. */
export const inApp = (me: Who) => !!one("select 1 from sessions where user = ? and kind = 'web' and lower(label) = 'swif app'", me);

/** Who has swif open right now, and what app they're in. The web part keeps this. */
export const here = { online: (_: Who): boolean => false, inside: (_: Who): string | undefined => undefined, /** The version they have open. */ on: (_: Who): string | undefined => undefined };
const day = (t: number) => new Date(t).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
function ago(t: number) {
  const d = (Date.now() - t) / 864e5;
  return d < 0.04 ? "Was just here" : d < 1 ? "Last on today" : d < 2 ? "Last on yesterday" : d < 7 ? `Last on ${new Date(t).toLocaleDateString("en-US", { weekday: "long" })}` : "Not on lately";
}
function person(w: Who, see: (id: string) => Item | undefined, near: boolean) {
  // Somebody who left is still on their notes. When they're around isn't this group's any more.
  const u = user(w); if (!near) return { name: u?.name ?? "Somebody", look: u?.look ?? 0, pic: u?.pic, online: false, doing: "" };
  const on = here.online(w), at = on ? here.inside(w) : undefined, i = at ? see(at) : undefined;
  return { name: u?.name ?? "Somebody", look: u?.look ?? 0, pic: u?.pic, online: on, doing: i ? `In ${i.name}` : on ? "Online" : ago(one<Row>("select seen from users where id = ?", w)?.seen ?? 0), at: i?.id, on: i ? here.on(w) : undefined };
}
const bare = (b: Item["versions"][number]["build"]) => ({ ...b, set: undefined, back: b.back && { ...b.back, set: undefined } });
function forMe(i: Item, g: Group, me: Who): Item {
  const mine = i.by === me, runs = r.runs(g, me);
  const versions = i.versions.filter((v) => (!v.hold || mine) && (!v.asking || mine || runs)).map((v) => ({ ...v, /* Sent back with a yes, so it's a yes to this one. */ look: (mine && v.hold) || (runs && (v.asking || i.asking)) || v.v === r.offer(i, me) ? lookOf(v.build) : undefined, missed: mine || (runs && v.asking) ? v.missed : undefined, build: bare(v.build) }));
  // The version everybody is on, said outright, because the ones still waiting may be hidden.
  // Friends see where it comes from when anybody can.
  const git = i.git && (mine ? { ...i.git, sha: undefined } : i.git.public ? { repo: i.git.repo, main: "", public: true } : undefined);
  return { ...i, git, kin: mine ? i.kin : undefined, set: undefined, okay: undefined, out: mine ? i.out?.filter((p) => !p.startsWith("=")) : undefined, back: i.back && { ...i.back, set: undefined }, filled: mine && i.back ? filled(i.id) : undefined, versions, now: r.ver(i) === versions[0].v ? undefined : r.ver(i), broke: mine ? i.broke : undefined, old: mine ? i.old : undefined, word: mine ? i.word : undefined, notes: i.notes.slice(0, 100) };
}
export function state(me: Who) {
  const u = user(me)!, row = one<Row>("select * from users where id = ?", me)!, groups = theirGroups(me), items: Record<string, Item[]> = {}, whole: Record<string, Item[]> = {}, hidden: Record<string, Record<Who, number>> = {};
  const folk = new Set<Who>([me]);
  for (const g of groups) {
    whole[g.id] = itemsIn(g.id);
    const mine = whole[g.id].filter((i) => r.maySee(i, g, me));
    items[g.id] = mine.map((i) => ({ ...forMe(i, g, me), played: i.kind === "Game" && i.host.on !== "web" ? played(i.id, i.made) : undefined }));
    if (r.runs(g, me)) for (const i of whole[g.id]) if (!mine.includes(i) && i.only?.length) (hidden[g.id] ??= {})[i.by] = ((hidden[g.id] ??= {})[i.by] ?? 0) + 1;
    for (const w of g.members) folk.add(w);
    for (const i of mine) for (const w of [i.by, i.first, i.touched, i.broke?.who, ...i.notes.map((n) => n.by)]) if (w) folk.add(w);
  }
  const see = (id: string) => Object.values(items).flat().find((i) => i.id === id);
  const tells = all<TellRow>("select * from tells where by = ? or toward = ? order by rowid desc limit 300", me, me).filter((t) => see(t.app) && (t.by === me || see(t.app)!.by === me)).map((t) => {
    const d = JSON.parse(t.doc), mine = t.toward === me;
    folk.add(t.by); folk.add(t.toward);
    return { ...d, id: t.id, app: t.app, by: t.by, to: t.toward, fresh: mine && d.fresh, unread: mine && d.unread, news: !mine && d.news, note: !mine && d.note };
  });
  const wants = groups.flatMap((g) => all<{ id: string; doc: string }>("select id, doc from wants where grp = ? order by rowid", g.id).map((w) => { const d = JSON.parse(w.doc); folk.add(d.by); return { ...d, id: w.id, group: g.id }; }));
  const plans = groups.flatMap((g) => plansFor(me, g, whole[g.id].filter((i) => r.maySee(i, g, me)))); for (const p of plans) for (const x of [p.by, ...p.games.map((y) => y.by), ...p.evenings.map((e) => e.by)]) if (x) folk.add(x);
  const news = groups.flatMap((g) => all<{ n: number; who: Who; app: string; what: string }>("select n, who, app, what from log where grp = ? and n > ? and who <> ? order by n desc limit 30", g.id, u.left[g.id] ?? 0, me).filter((e) => see(e.app) && folk.has(e.who)).map((e) => ({ n: e.n, who: e.who, id: e.app, what: e.what, g: g.id })));
  return {
    me, email: row.pass ? row.email : null, came: !!u.came, seen: u.seen, off: u.off, yes: u.yes, /** Two weeks on, they've changed their mind. */ later: Object.entries(u.later ?? {}).filter(([id, at]) => at > Date.now() - 12096e5 && see(id)).map(([id]) => id), site: site.host, apps, box: !!box, hub: hubOn() ? login(me) ?? "" : null, ai: aiOf(me),
    agents: one<{ n: number }>("select count(*) n from sessions where user = ? and kind = 'agent'", me)!.n,
    installer: installer(), app: inApp(me),
    /** Whether they can start a group, and for the host, how many the people they invite can. */ mayStart: mayStart(me), host: host() === me ? { friends: friendsMay() ?? null } : null,
    people: Object.fromEntries([...folk].map((w) => [w, person(w, see, w === me || groups.some((g) => g.members.includes(w)))])),
    groups: groups.map((g) => {
      const runs = r.runs(g, me);
      return { ...g, from: undefined, code: runs ? g.code : "", hidden: hidden[g.id] ?? {}, asked: runs ? askedIn(g.id) : [], roles: Object.fromEntries(g.members.map((w) => [w, r.role(g, w)])),
        nomail: runs ? g.members.filter((w) => !one<Row>("select * from users where id = ?", w)?.pass) : [],
        invited: runs ? invitedTo(g.id).map((x) => ({ name: x.name, code: x.code, state: x.until < Date.now() ? "old" : "sent", until: day(x.until), thing: (JSON.parse(x.doc) as Invite).thing })) : [] };
    }),
    items, wants, plans, tells, news, drafts: waitingDrafts(me).map(({ set: _, left: _l, loose: _o, okay: _k, out: _u, undo: _b, chose: _c, leave: _v, ...d }) => ({ ...d, look: lookOf({ ...d, set: _ }), back: d.back && { ...d.back, set: undefined }, filled: d.back ? filled(d.id) : undefined })),
  };
}
/** What somebody sees before they join: who's in it, and what the whole group can open. */
export function linkView(code: string, me?: Who) {
  const x = readLink(code, me);
  if (!x.g) return { link: x.link };
  // They're in already, so the app it was for can just open.
  if (x.link === "in" && me) return { link: "in", group: { id: x.g.id, name: x.g.name }, thing: itemsIn(x.g.id).some((i) => i.id === x.doc?.thing && r.maySee(i, x.g!, me)) ? x.doc!.thing : undefined };
  const u = x.link === "used" ? usedBy(code) : undefined;
  if (x.link !== "ok") return { link: x.link, name: x.name, by: x.by, ...(u?.just ? { as: u.name } : {}), group: x.link === "in" ? { id: x.g.id, name: x.g.name } : undefined };
  const open = itemsIn(x.g.id).filter((i) => !i.only && !i.asking);
  return {
    link: "ok", installer: installer(), name: x.name, by: x.doc!.by, line: x.doc!.line, thing: open.some((i) => i.id === x.doc!.thing) ? x.doc!.thing : undefined,
    group: { id: x.g.id, name: x.g.name, emblem: x.g.emblem, icon: x.g.icon, members: x.g.members },
    people: Object.fromEntries([...new Set([...x.g.members, x.doc!.by, ...open.map((i) => i.by)])].map((w) => { const u = user(w); return [w, { name: u?.name ?? "Somebody", look: u?.look ?? 0, pic: u?.pic, online: false, doing: "" }]; })),
    items: open.slice(0, 60).map((i) => ({ id: i.id, name: i.name, drawn: i.drawn, by: i.by, kind: i.kind, pic: i.pic, land: i.land, mark: i.mark, suits: i.suits, host: { on: i.host.on } })),
  };
}
