// Moves a swif: puts a backup into a new, empty one. Stop swif first. node deploy/take.mjs <backup folder> <data folder>
// It takes the newest one, or the one of a day: node deploy/take.mjs <backup folder> <data folder> 2027-01-31
// Whoever was the host still is. If nobody was, the link the new one made for its host goes on working.
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
const [from, to] = process.argv.slice(2, 4).map((p) => resolve(p)), day = process.argv[4] ?? ""; if (!from || !to) { console.error("node deploy/take.mjs <backup folder> <data folder>"); process.exit(1); }
const days = readdirSync(from).filter((f) => /^swif-[\d-]+\.db$/.test(f)).sort(), last = day ? days.find((f) => f === `swif-${day}.db`) : days.at(-1); if (!last) { console.error(days.length ? `There's no backup of ${day}. There's: ${days.map((f) => f.slice(5, -3)).join(", ")}` : "There's no backup in there."); process.exit(1); }
const at = resolve(to, "swif.db"); let link = "";
// Closing it tidies away its -wal file, unless swif still has it open.
if (existsSync(at)) { const d = new DatabaseSync(at); let n = 0; try { n = d.prepare("select count(*) n from users").get().n; link = d.prepare("select v from settings where k = 'hostlink'").get()?.v ?? ""; } catch {} d.close(); if (n) { console.error("Somebody already uses the swif in that folder, so nothing was changed."); process.exit(1); } if (existsSync(`${at}-wal`)) { console.error("Stop swif first, then try again."); process.exit(1); } }
mkdirSync(to, { recursive: true }); cpSync(resolve(from, "blobs"), resolve(to, "blobs"), { recursive: true }); if (existsSync(resolve(from, "values.key"))) copyFileSync(resolve(from, "values.key"), resolve(to, "values.key")); copyFileSync(resolve(from, last), at);
const d = new DatabaseSync(at); d.exec("delete from settings where k in ('gate', 'hostlink')");
const host = d.prepare("select json_extract(u.doc, '$.name') name from settings s join users u on u.id = s.v where s.k = 'host'").get()?.name; if (!host && link) d.prepare("insert into settings values ('hostlink', ?)").run(link);
const n = (t) => d.prepare(`select count(*) n from ${t}`).get().n; console.log(`Took ${last}: ${n("users")} people, ${n("groups")} groups, ${n("apps")} apps. ${host ? `${host} is still the host.` : "It has no host yet."}`); d.close();
// What server parts saved can only go in while the box is running, so swif does that itself the next time it starts.
const apps = resolve(from, "apps"), wait = resolve(to, "waiting"); let k = 0;
if (existsSync(apps)) for (const a of readdirSync(apps)) { const f = readdirSync(resolve(apps, a)).filter((x) => x.endsWith(".data") && (!day || x.slice(0, -5) <= day)).sort().at(-1); if (f) { mkdirSync(wait, { recursive: true }); copyFileSync(resolve(apps, a, f), resolve(wait, `${a}.data`)); k++; } }
if (k) console.log(`What ${k} app${k === 1 ? "" : "s"} had saved goes back in when swif starts.`);
