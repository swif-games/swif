// How long each game has been played, by everybody in its group together. Nobody's own time is ever written down, only that they've played it.
import type { Who } from "../src/lib/data.ts";
import { one, run, setting, setSetting, tx } from "./db.ts";

/** A game says it's still being played every half a minute. Quiet for longer than this, and nobody knows what happened in between. */
const QUIET = 90_000;
/** When each person's game was last heard from. Two windows of the same one are still only one person playing. */
const last = new Map<string, number>();
/** `on` is whether it's still in front of them. What counts is the time since it was last heard from, by swif's own clock. */
export function playing(app: string, w: Who, on: boolean, now = Date.now()) {
  const k = `${app} ${w}`, was = last.get(k), ms = was === undefined ? 0 : now - was;
  if (on) last.set(k, now); else last.delete(k);
  if (last.size > 5000) for (const [x, at] of last) if (now - at > QUIET) last.delete(x);
  if (ms <= 0 || ms > QUIET) return;
  tx(() => { run("insert into played values (?, ?) on conflict (app) do update set ms = ms + excluded.ms", app, ms); run("insert or ignore into players values (?, ?)", app, w); });
}
/** Counting began the first time swif ran with this. What was played before then isn't in it. */
if (!setting("counting")) setSetting("counting", String(Date.now()));
/** For its page and its card: whole minutes, how many have played it, and since when, if it was there before counting began. */
export function played(app: string, made: number) {
  const x = one<{ ms: number; n: number }>("select ms, (select count(*) from players where app = p.app) n from played p where app = ?", app), from = Number(setting("counting"));
  return { min: Math.floor((x?.ms ?? 0) / 6e4), by: x?.n ?? 0, since: made < from ? from : undefined };
}
