// A backup goes into a new swif, and somebody can carry on. node test/take.mjs
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok, root } from "./kit.mjs";
const s = await begin(8857), run = (args, env = {}) => { try { return execFileSync(process.execPath, args, { cwd: root, env: { ...process.env, ...env }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return `${e.stdout}${e.stderr}`; } };
const dan = await s.person("Dan"); await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Shed", emblem: "hut" });
await dan.p.evaluate(async () => { const g = (await (await fetch("/api/me")).json()).groups[0].id, t = "<title>Tally</title><h1>counting</h1>", d = await (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g, files: [["index.html", t.length]] }) + "\n", t]) })).json(); await fetch("/api/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "draft.send", a: { id: d.id, look: d.look, group: g } }) }); });
const back = join(s.data, "backup"), next = join(s.data, "next"); run(["server/admin.ts", "backup", back], { SWIF_DATA: s.data, SWIF_SITE: s.site });
// The new one, as its owner leaves it: nobody in it, and a password they just wrote down.
const home = join(s.data, "home"), there = { SWIF_DATA: next, SWIF_SITE: "https://new.example.com", HOME: home, USERPROFILE: home }; run(["server/admin.ts", "host"], { ...there, SWIF_DATA: s.data }); run(["server/admin.ts", "backup", back], { SWIF_DATA: s.data, SWIF_SITE: s.site });
const file = (d) => new URL(readFileSync(join(d, ".swif/host-link.txt"), "utf8").trim()).pathname.slice(6), old = file(s.data); run(["server/admin.ts", "host"], there); const fresh = file(next); ok("each one keeps its link with its own data", old !== fresh && file(s.data) === old);
{ const d = new DatabaseSync(join(next, "swif.db")); d.exec("insert into settings values ('here', '1')"); ok("not while swif is running", /Stop swif first/.test(run(["deploy/take.mjs", back, next]))); d.close(); }
const said = run(["deploy/take.mjs", back, next]); ok("it says what it took", /1 people, 1 groups, 1 apps/.test(said), said);
ok("it won't go over somebody's swif", /nothing was changed/.test(run(["deploy/take.mjs", back, next])));
{ const d = join(s.data, "third"), [had] = readdirSync(back).filter((f) => /^swif-/.test(f)); copyFileSync(join(back, had), join(back, "swif-2020-01-02.db")); mkdirSync(join(back, "apps/x"), { recursive: true }); for (const f of ["2020-01-01", "2020-01-03"]) writeFileSync(join(back, `apps/x/${f}.data`), f);
  ok("a day without a backup says which there are", /no backup of 2020-01-05. There's: 2020-01-02, /.test(run(["deploy/take.mjs", back, d, "2020-01-05"]))); ok("a day can be chosen", /Took swif-2020-01-02/.test(run(["deploy/take.mjs", back, d, "2020-01-02"]))); ok("with what apps had saved by then", readFileSync(join(d, "waiting/x.data"), "utf8") === "2020-01-01"); }
const people = run(["server/admin.ts", "people"], { SWIF_DATA: next, SWIF_SITE: "https://new.example.com" }); ok("they're there", /Dan \(host\): Shed/.test(people), people);
const app = run(["-e", 'import("./server/world.ts").then(async (w) => { w.settle(); const d = await import("./server/db.ts"), i = await import("./server/intake.ts"), a = d.one("select * from apps"), b = JSON.parse(a.doc).builds?.[0]; console.log(a.addr, d.all("select sid from files").every((f) => [...i.filesOf(f.sid).values()].join().includes("counting"))); })'], { SWIF_DATA: next, SWIF_SITE: "https://new.example.com" }); ok("the app too, at the new address, with its files", /tally-\w+\.new\.example\.com true/.test(app), app);
const works = (code) => run(["-e", 'import("./server/world.ts").then((w) => { try { w.hostCode(process.env.CODE); console.log("yes"); } catch { console.log("no"); } console.log(w.user(w.host()).name); })'], { ...there, CODE: code });
ok("the host comes along, so no link is needed, and neither old one works", works(fresh).includes("no\nDan") && works(old).includes("no\nDan"), works(fresh)); ok("and it says who it is", /Dan is still the host/.test(said), said);
await s.end();
