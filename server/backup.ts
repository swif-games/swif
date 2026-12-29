// Copies everything worth keeping to another place, once a day. A backup is the database as one file, plus every upload.
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statfsSync, statSync } from "node:fs";
import { copyFile, mkdir, rename } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { sendAway } from "./away.ts";
import { backUpData } from "./back.ts";
import { data } from "./config.ts";
import { db, one } from "./db.ts";
import { during } from "./stuck.ts";
const KEEP = 14;
export async function backUp(to: string): Promise<string> {
  const day = new Date().toISOString().slice(0, 10), file = resolve(to, `swif-${day}.db`), tmp = `${file}.part`;
  mkdirSync(resolve(to, "blobs"), { recursive: true });
  rmSync(tmp, { force: true });
  // A full disk would take swif down with it.
  const fits = (n: number) => { const d = statfsSync(to); if (d.bavail * d.bsize - n < 5e8) throw new Error("There's no room for the backup"); };
  fits(statSync(resolve(data, "swif.db")).size);
  during("copying the database", () => db.exec(`vacuum into '${tmp.replace(/\\/g, "/").replace(/'/g, "''")}'`));
  // A backup nobody has opened isn't one.
  const back = new DatabaseSync(tmp, { readOnly: true });
  const fine = during("checking the copy", () => (back.prepare("pragma integrity_check").get() as { integrity_check: string }).integrity_check); back.close();
  if (fine !== "ok") throw new Error(`The backup didn't come out right: ${fine}`);
  rmSync(file, { force: true }); renameSync(tmp, file);
  // Without this, the private values in it can't be read.
  if (existsSync(resolve(data, "values.key"))) copyFileSync(resolve(data, "values.key"), resolve(to, "values.key"));
  // Uploads never change once they're there, so only new ones are copied. There can be thousands, so everybody else gets a turn in between.
  let n = 0;
  for (const d of readdirSync(resolve(data, "blobs"))) {
    const there = resolve(to, "blobs", d), had = new Set(existsSync(there) ? readdirSync(there) : []);
    for (const f of readdirSync(resolve(data, "blobs", d))) {
      if (f.includes(".") || had.has(f)) continue;
      if (n % 50 === 0) fits(1e9 / 2);
      const from = resolve(data, "blobs", d, f), at = resolve(there, f);
      // Something nobody kept can be cleared out in the meantime.
      try { await mkdir(there, { recursive: true }); await copyFile(from, `${at}.part`); await rename(`${at}.part`, at); n++; } catch (e) { if (existsSync(from)) throw e; }
    }
  }
  const old = readdirSync(to).filter((f) => /^swif-[\d-]+\.db$/.test(f)).sort();
  for (const f of old.slice(0, -KEEP)) rmSync(resolve(to, f));
  return `${file}, and ${n} new upload${n === 1 ? "" : "s"}`;
}
export function daily(to: string, then = () => {}) {
  const at = () => new Date().toISOString();
  /** Just after the computer starts, the part that has the apps' data may not be up yet. */
  async function apps(): Promise<void> {
    let only: string[] | undefined;
    for (let k = 6; k; k--) {
      const { n, failed } = await backUpData(to, only); if (n) console.log(`${at()} Backed up what ${n} app${n === 1 ? " has" : "s have"} saved`);
      if (!failed.length) return;
      console.error(at(), "APP BACKUP FAILED", failed.map((f) => `${f.id}: ${f.why}`).join(", "), k > 1 ? "Trying again in ten minutes" : ""); only = failed.map((f) => f.id);
      if (k > 1) await new Promise((r) => setTimeout(r, 6e5).unref());
    }
  }
  async function away(): Promise<void> { for (let k = 6; ; k--) try { const x = await sendAway(to); if (x) console.log(`${at()} Copied away: ${x}`); return; } catch (e) { console.error(at(), "COPYING AWAY FAILED", k > 1 ? "Trying again in ten minutes" : "", (e as Error).message); if (k <= 1) return; await new Promise((r) => setTimeout(r, 6e5).unref()); } }
  // With nobody in it yet there's nothing to keep, and on a server that's about to take over from another it would go over that one's good copy.
  const go = async () => { if (!one("select 1 from users limit 1")) return; try { console.log(`${at()} Backed up to ${await backUp(to)}`); then(); } catch (e) { console.error(at(), "BACKUP FAILED", e); } await apps(); await away(); };
  setTimeout(go, 20_000).unref(); setInterval(go, 24 * 36e5).unref();
}
