// Where an app can be used, on phones, computers or both: its maker's AI says it in swif.json, and its maker has the last word. node test/suits.mjs
import { createHash } from "node:crypto";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok } from "./kit.mjs";
import { guide } from "../src/lib/guide.ts";
const s = await begin(8937), dan = await s.person("Dan"), act = (op, a) => dan.ask("do", { op, a });
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" }); const me = await dan.ask("me"), flat = me.groups[0];
  const token = "agent-of-dan-for-this-test"; { const db = new DatabaseSync(join(s.data, "swif.db")); db.exec("pragma busy_timeout = 4000"); db.prepare("insert into sessions values (?, ?, 'agent', 'Claude Code', ?, ?)").run(createHash("sha256").update(token).digest("hex"), me.me, Date.now(), Date.now()); db.close(); }
  let n = 0; const push = async (project, name, suits, group = flat.slug) => { const files = [["index.html", `<title>${name}</title><h1>${name}</h1><p>${n++}</p>`], ...(suits === undefined ? [] : [["swif.json", JSON.stringify({ name, kind: "game", suits })]])].map(([p, t]) => [p, Buffer.from(t)]); return (await fetch(`${s.site}/api/agent/push`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: Buffer.concat([Buffer.from(JSON.stringify({ helper: 5, group, project, via: "Claude Code", about: "Race your friends", files: files.map(([p, b]) => [p, b.length]) }) + "\n"), ...files.map(([, b]) => b)]) })).json(); };
  const send = (x, more = {}) => act("draft.send", { id: x.url.split("/").pop(), group: flat.id, ...more }), one = async (name, g = flat.id) => (await dan.ask("me")).items[g].find((i) => i.name === name), asked = (x) => /"suits": "phone", "computer" or "both"/.test(x.say);
  ok("the instructions ask for it", guide("Flat 4", "flat-4", s.site).includes('"suits": "computer"'));
  // Said the first time
  const a = "a".repeat(24), p1 = await push(a, "Karts", "computer"); ok("an AI that says it isn't asked again", !asked(p1), p1.say); await send(p1); ok("it's kept", (await one("Karts")).suits === "computer");
  // Its maker has the last word, until the AI says something new
  const { id } = await one("Karts"); await act("app.edit", { app: id, suits: "both" }); ok("its maker can change it", (await one("Karts")).suits === "both"); await push(a, "Karts", "computer"); ok("the same answer again doesn't undo that", (await one("Karts")).suits === "both"); await push(a, "Karts"); ok("nor does saying nothing", (await one("Karts")).suits === "both"); await push(a, "Karts", "Phone "); ok("a new answer counts", (await one("Karts")).suits === "phone");
  await act("app.edit", { app: id, suits: "fridge" }); ok("nonsense is no answer", (await one("Karts")).suits === undefined);
  // Not said
  const b = "b".repeat(24), p2 = await push(b, "Darts"); ok("an AI that doesn't say is told how", asked(p2), p2.say); await send(p2); ok("swif doesn't guess", (await one("Darts")).suits === undefined); ok("it's told again with an update", asked(await push(b, "Darts")));
  const p3 = await push(b, "Darts", 7); ok("nor does it take just anything", (await one("Darts")).suits === undefined && asked(p3)); ok("saying it with an update is enough", !asked(await push(b, "Darts", "both")) && (await one("Darts")).suits === "both");
  ok("the maker can say it while sharing", !!(await send(await push("c".repeat(24), "Chess", "phone"), { suits: "both" })).app && (await one("Chess")).suits === "both");
  // In another group
  const moth = (await act("group.start", { name: "Moth Hour", emblem: "moon" })).group; await act("app.also", { group: moth, apps: [id] }); await act("app.edit", { app: (await one("Darts")).id, suits: "computer" });
  const other = await act("app.also", { group: moth, apps: [(await one("Darts")).id] }); ok("it comes along to another group", (await one("Darts", moth))?.suits === "computer", JSON.stringify(other)); await push(b, "Darts", "phone"); ok("and both hear a new answer", (await one("Darts")).suits === "phone" && (await one("Darts", moth)).suits === "phone");
  // Game or app, the same way
  const c = "d".repeat(24), as = async (kind) => { const f = [["index.html", `<title>Darts Bar</title><p>${n++}</p>`], ...(kind ? [["swif.json", JSON.stringify({ name: "Darts Bar", kind })]] : [])].map(([p, t]) => [p, Buffer.from(t)]); return (await fetch(`${s.site}/api/agent/push`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: Buffer.concat([Buffer.from(JSON.stringify({ helper: 5, group: flat.slug, project: c, via: "Claude Code", about: "Run a bar", files: f.map(([p, b]) => [p, b.length]) }) + "\n"), ...f.map(([, b]) => b)]) })).json(); }, bar = async () => (await one("Darts Bar")).kind;
  await send(await as("app")); ok("an app is an app", (await bar()) === "App"); const it = (await one("Darts Bar")).id; await act("app.edit", { app: it, kind: "Game" }); ok("its maker can call it a game later", (await bar()) === "Game"); await as("app"); ok("the same answer again doesn't undo that", (await bar()) === "Game"); await as(); ok("nor does saying nothing", (await bar()) === "Game");
  await as("game"); await as("app"); ok("a new answer counts", (await bar()) === "App"); await act("app.edit", { app: it, kind: "Bot" }); ok("nothing else will do", (await bar()) === "App");
  const old = (f) => { const db = new DatabaseSync(join(s.data, "swif.db")); db.exec("pragma busy_timeout = 4000"); const x = JSON.parse(db.prepare("select doc from apps where id = ?").get(it).doc); f(x); db.prepare("update apps set doc = ? where id = ?").run(JSON.stringify(x), it); db.close(); };
  old((x) => { delete x.kinded; x.kind = "Game"; }); await as("app"); ok("one from before keeps what its maker picked", (await bar()) === "Game"); old((x) => { delete x.kinded; x.kind = "App"; }); await as("game"); ok("and hears that it's a game", (await bar()) === "Game");
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack); } finally { await s.end(); }
