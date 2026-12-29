// Game nights. Somebody offers a few nights and times, friends say which ones work, and it settles on the one most of them can make.
import type { Group, Item, Who } from "../src/lib/data.ts";
import { ENOUGH, reckon, unsaid, type Answer, type Evening, type Plan } from "../src/lib/plans.ts";
import * as r from "../src/lib/rules.ts";
import { all, one, run, token, tx } from "./db.ts";
import { zone } from "./read.ts";
import { during } from "./stuck.ts";
import { app, canSee, does, inGroup, nope, told } from "./world.ts";

const MINUTE = 6e4, HOUR = 36e5, DAY = 864e5;
/** How long it stays up once it has started. */
const LASTS = 3 * HOUR;

export type PlanDoc = {
  by: Who; app: string; made: number; evenings: Evening[]; answers: Record<Who, Answer>; games: { app: string; by: Who }[];
  /** The time it settled on, and when. For a minute after, a changed answer can still move it. */ landed?: Landed;
  /** Called off, and who has seen that. */ off?: { by: Who; at: number; seen: Who[]; /** What the game was called, when it was taken out and that ended it. */ gone?: string };
  /** Where the clock is that its link picture goes by. There's one once somebody has shared it, and before that the link says nothing. */ tz?: string;
};
type Landed = {
  t: number; at: number;
  /** When whoever asked locked it in, and what it was before that, for taking it back. */ set?: number; back?: Omit<Landed, "back">;
  /** The time it was on before it was moved. */ was?: number; /** Who has seen this time, and said something about it if it didn't suit them. */ heard?: Who[];
};
type Row = { id: string; grp: string; doc: string };

/** Everyone who's asked: whoever can open the game, including people who join later. */
const asked = (i: Item, g: Group) => g.members.filter((w) => r.maySee(i, g, w));
/** Something to play together, that friends can open already. */
const playable = (i: Item, g: Group) => i.kind === "Game" && !i.asking && asked(i, g).length > 1;
const here = (id: string) => !!one("select 1 from apps where id = ? and gone is null", id);
const read = (row: Row) => ({ id: row.id, grp: row.grp, d: JSON.parse(row.doc) as PlanDoc });
const save = (id: string, d: PlanDoc) => run("update plans set doc = ? where id = ?", JSON.stringify(d), id);
const plansIn = (g: string) => all<Row>("select * from plans where grp = ? order by rowid", g).map(read);
/** Settled for good, so a late answer only says who's coming. */
const final = (d: PlanDoc, now: number) => !!d.landed && (now - d.landed.at >= MINUTE || d.landed.t <= now);
/** Where it stands with today's answers. */
function settle(d: PlanDoc, people: Who[], now: number) {
  if (final(d, now)) return;
  const t = reckon({ ...d, people }, now).landed;
  if (t !== d.landed?.t) d.landed = t ? { t, at: now } : undefined;
}
/** Locked in a moment ago, so it can be taken back. */
const fresh = (d: PlanDoc, now: number) => !!d.landed?.set && now - d.landed.set < MINUTE && d.landed.t > now;
/** Somebody has seen the time it's on now. */
const heard = (d: PlanDoc, me: Who) => { if (d.landed && !d.landed.heard?.includes(me)) d.landed.heard = [...(d.landed.heard ?? []), me]; };
const last = (d: PlanDoc) => Math.max(...d.evenings.flatMap((e) => e.times));
/** Whether there's nothing left of it to show. */
const over = (d: PlanDoc, now: number) => (!d.off && !here(d.app)) || now > (d.landed ? d.landed.t + LASTS : last(d));

/** A plan somebody is asked about, and may still change. */
function plan(id: unknown, me: Who) {
  const row = one<Row>("select * from plans where id = ?", String(id)), x = row && read(row);
  if (!x || x.d.off || over(x.d, Date.now())) return nope("That game night isn't on any more.", 404);
  const { i, g } = canSee(x.d.app, me);
  return { ...x, i, g, people: asked(i, g) };
}
/** The times somebody offered, with anything odd or already past left out. */
function times(list: unknown, had: Set<number>) {
  const now = Date.now(), out = [...new Set((Array.isArray(list) ? list : []).slice(0, 24).map(Number))].filter((t) => Number.isSafeInteger(t) && t % MINUTE === 0 && t > now && t < now + 15 * DAY && !had.has(t)).sort((a, b) => a - b).filter((t, _, l) => t - l[0] < DAY).slice(0, 12);
  for (const t of out) had.add(t);
  return out;
}

Object.assign(does, {
  "plan.start": (me: Who, a: Record<string, unknown>) => {
    const { i, g } = canSee(a.app, me), had = new Set<number>(), now = Date.now();
    if (i.kind !== "Game") nope("Game nights are only for games."); if (!playable(i, g)) nope("There's nobody to ask yet.");
    const evenings: Evening[] = (Array.isArray(a.evenings) ? a.evenings : []).slice(0, 7).map((l) => times(l, had)).filter((l) => l.length).sort((x, y) => x[0] - y[0]).map((l) => ({ id: token(6), times: l }));
    if (!evenings.length) nope("Pick a time that hasn't passed yet.");
    const there = plansIn(g.id).filter((p) => !p.d.off && !over(p.d, now));
    if (there.some((p) => p.d.app === i.id)) nope(`There's already a game night for ${i.name}.`, 409);
    if (there.filter((p) => p.d.by === me && r.maySee(app(p.d.app).i, g, me)).length >= 5) nope("You have five game nights going already. Call one off first.");
    const id = token(10);
    run("insert into plans values (?, ?, ?)", id, g.id, JSON.stringify({ by: me, app: i.id, made: now, evenings, answers: { [me]: { at: Object.fromEntries(evenings.map((e) => [e.id, e.times])) } }, games: [{ app: i.id, by: me }] } satisfies PlanDoc));
    told(g.id); return { plan: id };
  },
  "plan.answer": (me: Who, a: Record<string, unknown>) => {
    const { id, d, g, people } = plan(a.id, me), now = Date.now(), was = d.landed?.t, sent = (a.at && typeof a.at === "object" ? a.at : {}) as Record<string, unknown>;
    if (a.no) { if (d.by === me) nope("It's your game night. You can call it off instead."); d.answers[me] = { at: {}, no: true }; }
    else {
      const at = { ...d.answers[me]?.at };
      for (const e of d.evenings) if (Object.hasOwn(sent, e.id) && Array.isArray(sent[e.id])) at[e.id] = e.times.filter((t) => (sent[e.id] as unknown[]).includes(t));
      if (a.idea !== undefined) {
        if (final(d, now)) nope("The time was just settled, so it's too late for another night.", 409);
        if (d.evenings.length >= 7 || d.evenings.some((e) => e.by === me)) nope("You've already suggested a night.");
        const l = times(a.idea, new Set(d.evenings.flatMap((e) => e.times))); if (!l.length) nope("Pick a time that hasn't passed yet.");
        const e: Evening = { id: token(6), times: l, by: me }; d.evenings = [...d.evenings, e].sort((x, y) => x.times[0] - y.times[0]); at[e.id] = l;
      }
      if (!Object.keys(at).length) nope("Say yes or no to a night first.");
      d.answers[me] = { at };
    }
    settle(d, people, now); if (was && d.landed?.t === was) heard(d, me); save(id, d); told(g.id);
  },
  /** Whoever asked doesn't have to wait for everybody, and can move it to another time that was offered. */
  "plan.settle": (me: Who, a: Record<string, unknown>) => {
    const { id, d, g, people } = plan(a.id, me), now = Date.now(), t = Number(a.t); if (d.by !== me) nope("Only whoever asked can do that.", 403);
    if (d.landed && d.landed.t <= now) nope("It has started already."); if (d.landed?.t === t && final(d, now)) return;
    if (t <= now || (reckon({ ...d, people }, now).here[t]?.length ?? 0) < ENOUGH) nope("Not enough people can make that time.");
    const { back: _, ...back } = d.landed ?? { t: 0, at: 0 };
    d.landed = { t, at: 0, set: now, heard: [me], ...(back.t ? { back } : {}), ...(back.t && back.t !== t ? { was: back.t } : {}) }; save(id, d); told(g.id);
  },
  /** Takes back locking it in: to the time it was on before, or to still being open. */
  "plan.undo": (me: Who, a: Record<string, unknown>) => {
    const { id, d, g, people } = plan(a.id, me), now = Date.now(), x = d.landed; if (d.by !== me) nope("Only whoever asked can do that.", 403);
    // The button is there for a minute, and a press right at the end of that still counts.
    if (!x?.set || x.t <= now || now - x.set > MINUTE + 3e4) return nope("It's too late to undo that. You can change the time instead.");
    const seen = (x.heard ?? []).filter((w) => w !== me), to = x.back;
    // Friends who already saw the new time hear that it's back. For everybody else, nothing happened.
    d.landed = !to || to.t <= now ? undefined : to.t === x.t || !seen.length ? to : { ...to, was: x.t, heard: people.filter((w) => !seen.includes(w)) };
    settle(d, people, now); save(id, d); told(g.id);
  },
  /** Somebody is about to put its link in a chat, so that may show what it's about. The times are said as they are where whoever asked is. */
  "plan.share": (me: Who, a: Record<string, unknown>) => {
    const { id, d } = plan(a.id, me), tz = zone(a.tz); if (d.tz && (d.by !== me || d.tz === tz)) return;
    d.tz = tz; save(id, d);
  },
  "plan.game": (me: Who, a: Record<string, unknown>) => {
    const { id, d, g, people } = plan(a.id, me), had = d.games.find((x) => x.app === a.app);
    if (a.off) { if (!had || had.app === d.app) return; if (had.by !== me && d.by !== me) nope("Only whoever added it can take it out.", 403); d.games = d.games.filter((x) => x !== had); }
    else {
      if (had) return; const x = canSee(a.app, me); if (x.g.id !== g.id || !playable(x.i, x.g)) nope("That one can't be added.");
      if (people.some((w) => !r.maySee(x.i, g, w))) nope(`Not everyone who's asked can open ${x.i.name}.`);
      if (d.games.length >= 12) nope("That's plenty for one night."); d.games.push({ app: x.i.id, by: me });
    }
    save(id, d); told(g.id);
  },
  "plan.off": (me: Who, a: Record<string, unknown>) => {
    const { id, d, g } = plan(a.id, me); if (d.by !== me && !r.runs(g, me)) nope("Only whoever asked can call it off.", 403);
    // Anybody who meant to come hears about it. When there's nobody like that, it just goes.
    if (Object.entries(d.answers).some(([w, x]) => w !== me && planned(d, x))) { d.off = { by: me, at: Date.now(), seen: [me] }; save(id, d); } else run("delete from plans where id = ?", id);
    told(g.id);
  },
  "plan.heard": (me: Who, a: Record<string, unknown>) => {
    const row = one<Row>("select * from plans where id = ?", String(a.id)); if (!row) return; const { id, d, grp } = read(row); inGroup(grp, me);
    if (d.off ? !d.off.seen.includes(me) : d.landed?.was && !d.landed.heard?.includes(me)) { if (d.off) d.off.seen.push(me); else heard(d, me); save(id, d); told(grp); }
  },
});
/** They said yes to the time it settled on, or to any of them while it hadn't. */
const planned = (d: PlanDoc, x?: Answer) => !!x && !x.no && Object.values(x.at).some((l) => (d.landed ? l.includes(d.landed.t) : l.length));

/** What one person gets to know. Who hasn't answered and who can't come is only for whoever asked. Everybody else gets a number. */
export function plansFor(me: Who, g: Group, items: Item[], now = Date.now()): Plan[] {
  return plansIn(g.id).flatMap(({ id, d }): Plan[] => {
    const i = items.find((x) => x.id === d.app); if ((!i && !d.off?.gone) || over(d, now)) return [];
    const head = { id, group: g.id, app: d.app, by: d.by, landed: d.landed?.t }, my = d.answers[me];
    if (d.off) return planned(d, my) && !d.off.seen.includes(me) ? [{ ...head, by: d.off.by, off: true, gone: d.off.gone, evenings: [], times: {}, open: {}, offer: {}, ask: [], games: [], left: 0, all: 0, on: false, failed: false, mayEnd: false }] : [];
    if (!i) return [];
    const people = asked(i, g), x = reckon({ ...d, people }, now), done = d.landed && d.evenings.find((e) => e.times.includes(d.landed!.t))!;
    const { [me]: _, ...rest } = d.answers, without = reckon({ ...d, people, answers: rest }, now), firm = final(d, now);
    const open = done ? { [done.id]: [d.landed!.t] } : x.open, offer: Record<string, number[]> = firm ? { [done!.id]: [d.landed!.t] } : Object.fromEntries(Object.entries(without.open).filter(([, l]) => l.length));
    const wait = done ? unsaid(people, d.answers, done.id) : x.waiting, no = people.filter((w) => d.answers[w] && !wait.includes(w) && (d.answers[w].no || !Object.values(d.answers[w].at).some((l) => l.length)));
    // It settled without the time they picked. They hear that once, and somebody who said not this time doesn't.
    const some = !!my && !my.no && Object.values(my.at).some((l) => l.length), knows = !!d.landed?.heard?.includes(me), miss = !!done && some && !!my.at[done.id] && !x.here[d.landed!.t].includes(me) && !knows;
    const moved = !knows && some && !miss ? d.landed?.was : miss && Object.values(my!.at).some((l) => l.includes(d.landed!.was!)) ? d.landed!.was : undefined;
    return [{
      ...head, ...(moved ? { moved } : {}), ...(miss ? { miss } : {}), firm, started: !!d.landed && d.landed.t <= now, evenings: d.evenings, times: x.here, open, offer, mine: my, on: x.on || !!d.landed, failed: !d.landed && x.failed, best: x.best, left: wait.filter((w) => w !== me).length, all: people.length - 1,
      ask: my?.no ? [] : Object.keys(done ? open : offer).filter((e) => !my?.at[e] || miss), games: d.games.filter((y) => items.some((z) => z.id === y.app)), mayEnd: d.by === me || r.runs(g, me),
      ...(d.by === me ? { undo: fresh(d, now), wait, no, cant: done ? people.filter((w) => !wait.includes(w) && !no.includes(w) && !x.here[d.landed!.t].includes(w)) : [] } : {}),
    }];
  });
}

/** What its link may say to anybody who has it, once it's been shared: the game, if the whole group can open that, and the times that are left. Never who's asked or who's coming. */
export function sharedNight(id: string, now = Date.now()) {
  const row = one<Row>("select * from plans where id = ?", id), d = row && read(row).d; if (!d?.tz || d.off || over(d, now)) return undefined;
  const { i, g } = app(d.app), { open } = reckon({ ...d, people: asked(i, g) }, now), left = d.landed ? [[d.landed.t]] : d.evenings.map((e) => open[e.id]).filter((l) => l.length);
  return left.length ? { game: i.only || i.asking ? undefined : i, tz: d.tz, set: !!d.landed, nights: left } : undefined;
}

/** The settled time, for a calendar: two hours, with a reminder an hour before. */
export function calendar(id: unknown, me: Who) {
  const { d, i, g } = plan(id, me); if (!d.landed) return nope("The time isn't settled yet.", 409);
  const at = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ""), text = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\s+/g, " "), title = `${i.name} with ${g.name}`;
  // A line in one of these holds 75 bytes, and the rest goes on the next, after a space.
  const fold = (l: string) => { const out = [""]; for (const c of l) { if (Buffer.byteLength(out.at(-1)! + c) > 73) out.push(" "); out[out.length - 1] += c; } return out.join("\r\n"); };
  return { name: title, text: ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//swif//game night//EN", "BEGIN:VEVENT", `UID:${String(id)}@swif`, /* Always higher, so a calendar that has it already takes the new time. */ `SEQUENCE:${Math.max(0, Math.floor((Date.now() - d.made) / 1000))}`, `DTSTAMP:${at(Date.now())}`, `DTSTART:${at(d.landed.t)}`, `DTEND:${at(d.landed.t + 2 * HOUR)}`, `SUMMARY:${text(title)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${text(title)}`, "TRIGGER:-PT1H", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].map(fold).join("\r\n") };
}

/** Time moves these along too: they settle, start and end by themselves, and open pages hear about it. */
const shown = new Map<string, string>();
export function tick(now = Date.now()) {
  for (const row of all<Row>("select * from plans")) try { tx(() => {
    const { id, grp, d } = read(row), drop = () => { run("delete from plans where id = ?", id); shown.delete(id); told(grp); };
    // Its game was taken out. Anybody who meant to come hears that it's off.
    if (!d.off && !here(d.app) && now <= last(d) + LASTS && Object.entries(d.answers).some(([w, x]) => w !== d.by && planned(d, x))) { d.off = { by: d.by, at: now, seen: [], gone: one<{ name: string }>("select json_extract(doc, '$.name') name from apps where id = ?", d.app)?.name ?? "The game" }; save(id, d); shown.delete(id); return told(grp); }
    if (over(d, now)) return drop();
    if (d.off) return;
    const { i, g } = app(d.app), people = asked(i, g);
    // Whoever asked can't open the game any more. While there's no time yet, it goes with them.
    if (!people.includes(d.by) && !final(d, now)) return drop();
    const was = JSON.stringify(d.landed); settle(d, people, now); if (JSON.stringify(d.landed) !== was) save(id, d);
    const x = reckon({ ...d, people }, now), looks = JSON.stringify([d.landed?.t, final(d, now), fresh(d, now), !!d.landed && d.landed.t <= now, x.open, x.best]);
    if (shown.has(id) ? shown.get(id) !== looks : JSON.stringify(d.landed) !== was) told(grp); shown.set(id, looks);
  }); } catch (e) { console.error(new Date().toISOString(), "game night", row.id, e); }
}
export const keepNights = () => void setInterval(() => { try { during("game nights", tick); } catch (e) { console.error(new Date().toISOString(), "game nights", e); } }, Number(process.env.SWIF_NIGHTS_MS ?? 2e4)).unref();
