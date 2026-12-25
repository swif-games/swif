// Big uploads come a piece at a time: one request through Cloudflare stops at 100 MB, and a dropped connection only loses the last piece.
import { mkdirSync, rmSync } from "node:fs";
import { appendFile, readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { data } from "./config.ts";
import { token } from "./db.ts";
import { MAX } from "./intake.ts";
import { Nope, type Who } from "./world.ts";

type Coming = { user: Who; size: number; got: number; file: string; at: number; busy: boolean };
const dir = resolve(data, "coming"), coming = new Map<string, Coming>(), HOUR = 36e5;
// Nothing here outlives a restart, because nobody could finish it.
rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const drop = (id: string) => { const c = coming.get(id); coming.delete(id); if (c) void rm(c.file, { force: true }).catch(() => {}); };
const tidyUp = () => { for (const [id, c] of coming) if (!c.busy && Date.now() - c.at > HOUR) drop(id); };
setInterval(tidyUp, 10 * 6e4).unref();
const theirs = (id: string, u: Who) => { const c = coming.get(id); if (!c || c.user !== u) throw new Nope("That upload ran out. Start it again.", 410); return c; };

/** Makes room for one, and says what to call it. */
export function begin(u: Who, size: unknown): string {
  if (!Number.isInteger(size) || (size as number) < 1) throw new Nope("That didn't arrive in one piece. Try again.");
  if ((size as number) > MAX.body) throw new Nope(`That's too big. swif takes up to ${MAX.body / 1e6} MB.`, 413);
  tidyUp();
  // A new try takes the place of one that was given up on.
  const mine = [...coming].filter(([, c]) => c.user === u && !c.busy).sort((a, b) => a[1].at - b[1].at);
  while (mine.length > 1) drop(mine.shift()![0]);
  if (coming.size > 20) throw new Nope("swif is busy with other uploads. Try again in a minute.", 503);
  const id = token(24); coming.set(id, { user: u, size: size as number, got: 0, file: resolve(dir, id), at: Date.now(), busy: false });
  return id;
}
/** Adds one piece, and says how much is here. A piece that comes twice counts once. */
export async function add(u: Who, id: string, from: number, b: Buffer): Promise<number> {
  const c = theirs(id, u);
  if (from !== c.got || c.busy) return c.got;
  if (c.got + b.length > c.size) { drop(id); throw new Nope("That didn't arrive in one piece. Try again."); }
  c.busy = true;
  try { await appendFile(c.file, b); c.got += b.length; c.at = Date.now(); } catch (e) { drop(id); throw e; } finally { c.busy = false; }
  return c.got;
}
/** How much is here. */
export const sizeOf = (u: Who, id: string) => theirs(id, u).size;
/** All of it, once. */
export async function take(u: Who, id: string): Promise<Buffer> {
  const c = theirs(id, u);
  if (c.got !== c.size || c.busy) throw new Nope("That didn't arrive in one piece. Try again.");
  c.busy = true;
  try { return await readFile(c.file); } finally { drop(id); }
}
