// Apps move to a domain of their own, and still open. node test/move.mjs
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import http from "node:http";
import { join } from "node:path";
import { begin, ok, root } from "./kit.mjs";
const s = await begin(8853, { SWIF_APPS: `swifapps.localhost:${8853 + Number(process.env.SHIFT ?? 0)}` });
try {
  const dan = await s.person("Dan"); await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Shed", emblem: "hut" });
  await dan.p.evaluate(async () => { const g = (await (await fetch("/api/me")).json()).groups[0].id, t = "<title>Tally</title><h1>counting</h1><script>document.cookie='a=1'</script>", d = await (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g, files: [["index.html", t.length]] }) + "\n", t]) })).json(); await fetch("/api/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "draft.send", a: { id: d.id, look: d.look, group: g } }) }); });
  const db = new DatabaseSync(join(s.data, "swif.db")), addr = () => db.prepare("select addr from apps").get().addr, first = addr(); ok("a new app gets the other domain", /^tally-\w{5}\.swifapps\.localhost:\d+$/.test(first), first);
  // As if it had been here from before there was one.
  db.prepare("update apps set addr = ?").run(first.replace("swifapps", "swif"));
  const say = execFileSync(process.execPath, ["-e", `import("./server/world.ts").then((w) => console.log("moved", w.settle(), w.settle()))`], { cwd: root, env: { ...s.env }, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); ok("an older one moves, once", say.includes("moved 1 0") && addr() === first, say); db.close();
  await dan.go("/"); await dan.sees("Tally"); await dan.press(/^Tally/); await dan.press(/^(Open|Play)$/); const f = await dan.app(); ok("it opens there, inside swif", new URL(f.url()).host === first && await f.evaluate(() => document.body.innerText.includes("counting")), f.url());
  ok("and swif's sign-in never goes there", !(await dan.ctx.cookies()).some((c) => c.domain.includes("swifapps") && /^__Host-swif$/.test(c.name)));
  const hit = (host) => new Promise((y) => http.get({ host: "127.0.0.1", port: s.port, path: "/", headers: { host } }, (r) => { r.resume(); y(r.statusCode); })); ok("nothing answers for it on swif's own domain, nor to a stranger", (await hit(first.replace("swifapps", "swif"))) >= 400 && (await hit(first)) === 403);
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
