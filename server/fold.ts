// Two of you, made one. Somebody joined with just a name and has an account already: everything the name did moves to the account, and the name goes away.
// It takes being signed in as the name and the account's own password, and it happens whole or not at all.
import type { Item, Note, Who } from "../src/lib/data.ts";
import * as r from "../src/lib/rules.ts";
import { all, hash, one, run, setSetting, setting, tx } from "./db.ts";
import { hide, show } from "./lock.ts";
import type { PlanDoc } from "./plans.ts";
import * as w from "./world.ts";

const row = (u: Who) => one<w.Row>("select * from users where id = ?", u);
/** Joined from a link, with no email or password. Nobody else can be moved into another account. */
export const justName = (u?: Who): u is Who => { const x = u ? row(u) : undefined; return !!x && !x.email && !x.pass; };
type Kept = { fold: Who; into: Who; /** The one browser that may say yes, the password it was asked with, and what it was told. */ by: string; key: string; told: string };
type Known = { app: string; user: Who; was: Who };

/** Things both of them have, where the account's own stays. Only what one of them can see gets named. */
function both(a: Who, b: Who, table: "saves" | "known"): Item[] {
  const col = table === "saves" ? "owner" : "user";
  return all<{ app: string }>(`select distinct x.app from ${table} x join ${table} y on y.app = x.app and y.${col} = ? join apps on apps.id = x.app and apps.gone is null where x.${col} = ?`, b, a)
    .map((x) => w.app(x.app)).filter(({ i, g }) => (table === "saves" ? !i.together : !!i.back) && (r.maySee(i, g, a) || r.maySee(i, g, b))).map(({ i }) => i);
}
/** Each connected a different GitHub, so what the name brought in stops following. */
const twoHubs = (a: Who, b: Who) => { const h = all<{ login: string }>("select login from hubs where user in (?, ?)", a, b).map((x) => x.login.toLowerCase()); return h.length === 2 && h[0] !== h[1]; };
const face = (u: Who) => { const { id, name, look, pic } = w.user(u)!; return { id, name, look, pic }; };

/** What would move, for the page that asks. */
function plan(a: Who, b: Who) {
  const n = (sql: string, ...x: string[]) => one<{ n: number }>(sql, ...x)!.n, theirs = w.groupsOf(b), short = (g: { id: string; name: string; emblem: string; icon?: string }) => ({ id: g.id, name: g.name, emblem: g.emblem, icon: g.icon });
  const saves = both(a, b, "saves"), scores = both(a, b, "known"), lost = new Set([...saves, ...scores].map((i) => i.id));
  const groups = w.groupsOf(a).map((g) => { const items = w.itemsIn(g.id); return { ...short(g),
    apps: items.filter((i) => i.by === a).length, notes: items.reduce((t, i) => t + i.notes.filter((x) => x.by === a).length, 0),
    wishes: n("select count(*) n from wants where grp = ? and json_extract(doc, '$.by') = ?", g.id, a), tells: n("select count(*) n from tells t join apps on apps.id = t.app where apps.grp = ? and t.by = ?", g.id, a),
    saved: items.some((i) => !lost.has(i.id) && ((!i.together && !!one("select 1 from saves where app = ? and owner = ?", i.id, a)) || (!!i.back && !!one("select 1 from known where app = ? and user = ?", i.id, a)))) }; });
  return { name: face(a), account: { ...face(b), email: row(b)!.email! }, groups, others: theirs.map(short),
    twice: groups.filter((g) => theirs.some((x) => x.id === g.id)).map((g) => g.name), saves: saves.map((i) => i.name), scores: scores.map((i) => i.name),
    git: twoHubs(a, b) ? w.madeBy(a).filter((i) => i.git?.id && !i.git.once && !i.git.off).map((i) => i.name) : [],
    /** Signed in somewhere else too, or an AI is. Those stop. */ out: n("select count(*) n from sessions where user = ?", a) > 1 };
}
type Plan = ReturnType<typeof plan>;
/** If any of this changes while they're reading, they read it again. */
const gist = (p: Plan) => hash(JSON.stringify([p.groups.map((g) => g.id), p.twice, p.saves, p.scores, p.git]));

/** Signed in as the name, and they know the account's password too. Nothing changes yet. */
export async function look(a: Who, by: string, email: string, pass: string): Promise<Plan & { code: string }> {
  if (!justName(a)) throw new w.Nope("You already have an email on this account.", 403);
  const b = await w.signIn(email, pass); if (!justName(a)) throw new w.Nope("You already have an email on this account.", 403); const p = plan(a, b);
  return { ...p, code: w.pass({ fold: a, into: b, by, key: hash(row(b)!.pass!), told: gist(p) } satisfies Kept, 6e5) };
}

/** They said yes. The code works once, only from the browser that asked, and only for these two. */
export function fold(a: Who, by: string, code: string): { user: Who; groups: { id: string; name: string }[]; again: string[] } {
  return tx(() => {
    const k = w.passFor<Kept>(code, true);
    if (!k || k.fold !== a || k.by !== by) throw new w.Nope("That took too long. Sign in to it again.", 410);
    const b = k.into, to = row(b);
    if (!justName(a) || !to?.pass || hash(to.pass) !== k.key || a === b) throw new w.Nope("Something changed. Sign in to it again.", 409);
    const p = plan(a, b); if (gist(p) !== k.told) throw new w.Nope("Something changed. Sign in to it again.", 409);
    return { user: b, groups: p.groups.map(({ id, name }) => ({ id, name })), again: move(a, b) };
  });
}

/** Every place somebody's id is kept. Gives back the apps whose saves came along. */
function move(a: Who, b: Who): string[] {
  const it = (x: Who) => (x === a ? b : x), set = (l?: Who[]) => l && [...new Set(l.map(it))];
  const inside = new Set(w.groupsOf(b).map((g) => g.id)), groups = w.groupsOf(a).map((g) => g.id), order = [...w.theirGroups(b), ...w.theirGroups(a)].map((g) => g.id), split = twoHubs(a, b);

  // What they save. Where both have something, the account's stays whole: half of each would be neither.
  const again: string[] = [], had = new Set<string>();
  for (const { app } of all<{ app: string }>("select distinct app from saves where owner = ?", a)) {
    if (one("select 1 from saves where app = ? and owner = ?", app, b)) { had.add(app); run("delete from saves where app = ? and owner = ?", app, a); }
    else { run("update saves set owner = ? where app = ? and owner = ?", b, app, a); again.push(app); }
  }
  run("update saves set by = ? where by = ?", b, a);
  // The same for saves as they were before an update, or going back a version would lose theirs.
  type Snap = [owner: string, k: string, v: string, by: string, at: number][];
  for (const s of all<{ app: string; name: string; doc: string }>("select * from snaps where instr(doc, ?) > 0", a)) {
    const rows = JSON.parse(s.doc) as Snap, mine = had.has(s.app) || rows.some(([o]) => o === b);
    run("update snaps set doc = ? where app = ? and name = ?", JSON.stringify(rows.filter(([o]) => !(mine && o === a)).map(([o, key, v, by, at]) => [it(o), key, v, it(by), at])), s.app, s.name);
  }
  // Server parts go on hearing the old name for them, unless the account has one there already.
  for (const k of all<Known>("select * from known where user = ?", a)) if (!one("select 1 from known where app = ? and user = ?", k.app, b)) run("insert into known values (?, ?, ?)", k.app, b, k.was);
  run("delete from known where user = ?", a);
  run("insert or ignore into players select app, ? from players where user = ?", b, a); run("delete from players where user = ?", a);

  // Everything shared, stopped things too, since they can still be read about.
  for (const x of all<{ id: string; grp: string; doc: string }>("select id, grp, doc from apps where instr(doc, ?) > 0", a)) {
    const d = JSON.parse(x.doc) as Item, made = d.by === a;
    if (d.at) {
      const { [a]: v, ...rest } = d.at;
      // Whoever makes it is on the version they were trying. For anybody else in here twice, the account's yes or no stands.
      if (made) delete rest[b];
      if (v && (made || (d.by !== b && !inside.has(x.grp)))) rest[b] = v;
      d.at = rest;
    }
    d.by = it(d.by); if (d.first) d.first = it(d.first) === d.by ? undefined : it(d.first);
    // It's never in its own maker's list.
    const but = (l?: Who[]) => set(l)?.filter((u) => u !== d.by);
    d.only = but(d.only); d.testers = but(d.testers); d.wider = d.wider?.length ? (but(d.wider)!.length ? but(d.wider) : undefined) : d.wider;
    if (d.turn) d.turn = it(d.turn); if (d.touched) d.touched = it(d.touched); if (d.broke) d.broke.who = it(d.broke.who);
    d.notes = d.notes.map((o: Note) => ({ ...o, by: it(o.by) }));
    if (made && split && d.git?.id && !d.git.once) d.git = { ...d.git, off: true, bad: undefined };
    run("update apps set doc = ? where id = ?", JSON.stringify(d), x.id);
  }

  // Groups: who's in, who owns it, and what they may do. In one twice, they keep whichever lets them do more, since they could already do both.
  const can = ["none", "ask", "share", "run"];
  for (const g of all<{ id: string; doc: string }>("select id, doc from groups where instr(doc, ?) > 0 or id in (select grp from members where user = ?)", a, a)) {
    const d = JSON.parse(g.doc) as { owner: Who; from?: Who; roles: Record<Who, string>; start: string }, mine = d.roles[a] ?? d.start, theirs = d.roles[b] ?? d.start, own = d.owner === a || d.owner === b, here = groups.includes(g.id);
    if (here) { if (inside.has(g.id)) d.roles[b] = can.indexOf(mine) > can.indexOf(theirs) ? mine : theirs; else if (d.roles[a]) d.roles[b] = d.roles[a]; else delete d.roles[b]; }
    delete d.roles[a]; d.owner = it(d.owner); if (d.from) d.from = it(d.from); if (own) delete d.roles[b];
    run("update groups set doc = ? where id = ?", JSON.stringify(d), g.id);
  }
  for (const m of all<{ grp: string; joined: number; gone: number | null }>("select * from members where user = ?", a)) {
    const old = one<{ gone: number | null }>("select gone from members where grp = ? and user = ?", m.grp, b);
    if (!old) run("update members set user = ? where grp = ? and user = ?", b, m.grp, a);
    else if (old.gone && !m.gone) run("update members set joined = ?, gone = null where grp = ? and user = ?", m.joined, m.grp, b);
  }
  run("delete from members where user = ?", a);

  if (setting("host") === a) setSetting("host", b);

  // What they've said and asked for.
  run("update invites set used = ? where used = ?", b, a);
  run("update invites set doc = json_set(doc, '$.by', ?) where json_extract(doc, '$.by') = ?", b, a);
  for (const t of all<w.TellRow>("select * from tells where by = ? or toward = ? or instr(doc, ?) > 0", a, a, a)) {
    const d = JSON.parse(t.doc) as w.TellDoc; d.said = d.said.map((l) => ({ ...l, who: it(l.who) }));
    // Feedback they left for themselves is a note by now, and nobody's waiting on it.
    if (it(t.by) === it(t.toward)) d.fresh = d.unread = d.news = d.note = false;
    run("update tells set by = ?, toward = ?, doc = ? where id = ?", it(t.by), it(t.toward), JSON.stringify(d), t.id);
  }
  for (const k of ["by", "taken"]) run(`update wants set doc = json_set(doc, '$.${k}', ?) where json_extract(doc, '$.${k}') = ?`, b, a);
  for (const p of all<{ id: string; doc: string }>("select id, doc from plans where instr(doc, ?) > 0", a)) {
    const d = JSON.parse(p.doc) as PlanDoc, { [a]: said, ...rest } = d.answers;
    d.by = it(d.by); d.answers = rest; if (said) { const theirs = rest[b]; rest[b] = theirs?.no ? theirs : { at: { ...said.at, ...theirs?.at }, ...(said.no && !theirs ? { no: true } : {}) }; } if (d.by === b && rest[b]?.no) delete rest[b].no; for (const x of [...d.games, ...d.evenings]) if (x.by) x.by = it(x.by); if (d.off) d.off = { ...d.off, by: it(d.off.by), seen: set(d.off.seen)! };
    run("update plans set doc = ? where id = ?", JSON.stringify(d), p.id);
  }
  run("update log set who = ? where who = ?", b, a);
  run("delete from log where who = ? and n not in (select max(n) from log where who = ? group by grp, app, what)", b, b);
  run("delete from asked where json_extract(doc, '$.kind') = 'lost' and json_extract(doc, '$.who') = ?", a);
  run("update asked set doc = json_set(doc, '$.who', ?) where json_extract(doc, '$.who') = ?", b, a);

  // What they've sent, what it cost, and GitHub, which is locked with whose it is.
  for (const t of ["drafts", "sets", "spent"]) run(`update ${t} set user = ? where user = ?`, b, a);
  const hub = one<{ login: string; keys: string }>("select login, keys from hubs where user = ?", a);
  if (hub && !one("select 1 from hubs where user = ?", b)) run("insert into hubs values (?, ?, ?)", b, hub.login, hide(show(hub.keys, `hub:${a}`), `hub:${b}`));

  // What they've seen and allowed. The account keeps its own name, picture and answers.
  const from = w.user(a)!, u = w.user(b)!, said = new Set([...u.off, ...u.yes]);
  u.seen = [...new Set([...from.seen, ...u.seen])].slice(-3000);
  u.later = { ...from.later, ...u.later };
  u.off = [...u.off, ...from.off.filter((x) => !said.has(x))]; u.yes = [...u.yes, ...from.yes.filter((x) => !said.has(x))];
  // The account's groups stay as they were, and the ones it didn't have come after.
  if (from.order || u.order) u.order = [...new Set(order)];
  for (const [g, n] of Object.entries(from.left)) u.left[g] = Math.max(u.left[g] ?? 0, n);
  w.saveUser(u);

  // Nothing that could sign somebody in as the name may sign them in as the account, so all of it stops.
  w.unpass(a);
  run("delete from sessions where user = ?", a); run("delete from hubs where user = ?", a); run("delete from users where id = ?", a);
  for (const g of new Set([...groups, ...inside])) w.told(g);
  w.toldYou(b);
  return again;
}
