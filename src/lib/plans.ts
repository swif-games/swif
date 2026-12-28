// Game nights: how one settles on a time, what a page knows about it, and how it says days and times.
import type { Who } from "./data";

/** One night on offer. Its times are moments, so everybody reads them on their own clock. */
export type Evening = { id: string; times: number[]; /** Whoever suggested it later. */ by?: Who };
/** What somebody said to each night: the times that work, or none of them. */
export type Answer = { at: Record<string, number[]>; /** "Not this time", which goes for later ideas too. */ no?: boolean };
export type Plan = {
  id: string; group: string; app: string; by: Who;
  /** Called off. `by` is whoever did that. */ off?: boolean; /** The game's name, when it's off because that was taken out. */ gone?: string;
  /** The time it settled on, whether that can still move, and whether it has come. */ landed?: number; firm?: boolean; started?: boolean;
  evenings: Evening[]; /** Who can make each time. */ times: Record<number, Who[]>; /** The times each night still has. */ open: Record<string, number[]>; /** The same, before you said anything. */ offer: Record<string, number[]>;
  mine?: Answer; /** The nights you haven't said yes or no to. */ ask: string[];
  on: boolean; failed: boolean; best?: number; games: { app: string; by: Who }[];
  /** How many friends are still to answer, and how many were asked, without you. */ left: number; all: number; mayEnd: boolean;
  /** The time it was on before whoever asked moved it, until you've seen that. */ moved?: number; /** It settled on a time you didn't pick, and you haven't said what you make of that. */ miss?: boolean;
  /** Only for whoever asked: they just locked it in, and can still take that back. */ undo?: boolean;
  /** Only for whoever asked: who hasn't answered, who said not this time, and who can't make the time it settled on. */ wait?: Who[]; no?: Who[]; cant?: Who[];
};

/** Which day something is on, counted from today. */
export const daysTo = (t: number, now = Date.now()) => { const a = new Date(t), b = new Date(now); return Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() - new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()) / 864e5); };
/** "Tonight", "Friday", or "Sat 3 Jan" once a weekday could be two of them. */
export function day(t: number, short = false, now = Date.now()) {
  const n = daysTo(t, now), d = new Date(t);
  if (n === 0) return d.getHours() >= 17 ? "Tonight" : "Today";
  if (n === 1 && !short) return "Tomorrow";
  return n > 0 && n < 7 ? d.toLocaleDateString("en", { weekday: short ? "short" : "long" }) : `${d.toLocaleDateString("en", { weekday: "short" })} ${d.getDate()}${short ? "" : ` ${d.toLocaleDateString("en", { month: "short" })}`}`;
}
/** The day inside a sentence. */
export const onDay = (t: number) => day(t).replace(/^To/, "to");
const bits = (t: number) => { const d = new Date(t), h = d.getHours(), m = d.getMinutes(); return { n: `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}`, half: h < 12 ? "AM" : "PM" }; };
/** "8 PM", and which day when that isn't the day it's listed under. */
export const hour = (t: number, under = t) => { const { n, half } = bits(t); return `${n} ${half}${daysTo(t, under) ? ` ${new Date(t).toLocaleDateString("en", { weekday: "short" })}` : ""}`; };
/** "8:00 PM", for a time that's settled. */
export const clock = (t: number) => { const { n, half } = bits(t); return `${n.includes(":") ? n : `${n}:00`} ${half}`; };
/** "Fri 8 PM", for a button. With only room for one of them it's the day, or the time once that's today. */
export const tiny = (t: number, one = false) => (!one ? `${day(t, true)} ${hour(t)}` : daysTo(t) ? day(t, true) : hour(t));
const or = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} or ${l.at(-1)}`);
/** "7, 8 or 9 PM" */
export const hours = (l: number[]) => or(l.map((t, k) => { const next = l[k + 1]; return next && bits(next).half === bits(t).half && !daysTo(next, t) && !daysTo(t, l[0]) ? bits(t).n : hour(t, l[0]); }));
/** "Friday? Saturday?" Until it's settled, a day is always a question. */
export const askDays = (firsts: number[], short = false) => (firsts.length > 3 ? [...firsts.slice(0, 2).map((t) => `${day(t, short)}?`), `${firsts.length - 2} more nights?`] : firsts.map((t) => `${day(t, short)}?`)).join(" ");

/** What a night is called by: the first time it still has, which for a friend far away can be the day after. */
export const firstOf = (e: Evening, left?: Record<string, number[]>) => left?.[e.id]?.[0] ?? e.times[0];

/** The nights you can offer: the next eight, tonight first. */
export const nights = (now = Date.now()) => { const d = new Date(now); return Array.from({ length: 8 }, (_, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k).getTime()); };
/** The hours you can offer, from 6 PM. */
export const HOURS = [18, 19, 20, 21, 22];
/** That hour of that night, on your clock. */
export const moment = (night: number, h: number) => { const d = new Date(night); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime(); };

// ---- How it settles. The server does the counting
/** How many have to make the same time for it to happen, whoever asked included. */
export const ENOUGH = 2;
/** Some friends never answer. This long before the time that's ahead, it settles without them. Asked for sooner than that, they get half of what there is. */
const late = (t: number, made: number) => Math.min(3 * 36e5, (t - made) / 2);
/** Who hasn't said yes or no to a night. */
export const unsaid = (people: Who[], answers: Record<Who, Answer>, e: string) => people.filter((w) => !answers[w] || (!answers[w].no && !answers[w].at[e]));
/** Every time on every night. Most people wins, then the soonest. A time is out once it can't catch up any more, or has passed. It lands when one is left, or when the one that's ahead is close. */
export function reckon({ people, evenings, answers, made }: { evenings: Evening[]; answers: Record<Who, Answer>; made: number; people: Who[] }, now: number) {
  const here: Record<number, Who[]> = {}, yet = new Map(evenings.map((e) => [e.id, unsaid(people, answers, e.id).length]));
  const slots = evenings.flatMap((e) => e.times.map((t) => { here[t] = people.filter((w) => !answers[w]?.no && answers[w]?.at[e.id]?.includes(t)); return { t, e: e.id, can: here[t].length, most: here[t].length + yet.get(e.id)! }; })).sort((a, b) => a.t - b.t);
  const ahead = slots.filter((s) => s.t > now), best = ahead.reduce<(typeof slots)[number] | undefined>((a, s) => (!a || s.can > a.can ? s : a), undefined);
  const still = ahead.filter((s) => s.most >= ENOUGH && (s === best || s.most > best!.can || (s.most === best!.can && s.t < best!.t)));
  const open = Object.fromEntries(evenings.map((e) => [e.id, still.filter((s) => s.e === e.id).map((s) => s.t)])), on = !!best && best.can >= ENOUGH;
  return { here, open, best: best && best.can ? best.t : undefined, on, failed: !still.length, waiting: people.filter((w) => evenings.some((e) => open[e.id].length && unsaid([w], answers, e.id).length)), landed: on && (still.length === 1 || best.t - now < late(best.t, made)) ? best.t : undefined };
}
