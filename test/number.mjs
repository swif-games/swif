// A game's own version number, from swif.json: what counts, what happens when it isn't raised, and what its maker's AI hears. node test/number.mjs
import { createHash } from "node:crypto";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok } from "./kit.mjs";
import { guide } from "../src/lib/guide.ts";
const s = await begin(8965), dan = await s.person("Dan"), act = (op, a) => dan.ask("do", { op, a });
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" }); await act("group.start", { name: "Moth Hour", emblem: "moon", who: [] }); await dan.go("/");
  const me = await dan.ask("me"), [flat, moth] = ["Flat 4", "Moth Hour"].map((n) => me.groups.find((g) => g.name === n)), token = "agent-of-dan-for-this-test";
  const db = new DatabaseSync(join(s.data, "swif.db")); db.exec("pragma busy_timeout = 4000"); db.prepare("insert into sessions values (?, ?, 'agent', 'Claude Code', ?, ?)").run(createHash("sha256").update(token).digest("hex"), me.me, Date.now(), Date.now()); db.close();
  let n = 0;
  /** What's in a project, with something new in it every time. `v` goes in swif.json, and `pkg` in package.json. */
  const files = (name, v, pkg) => Object.entries({ "index.html": `<title>${name}</title><h1>${name}</h1><p>${++n}</p>`, ...(v === undefined ? {} : { "swif.json": JSON.stringify({ kind: "game", version: v }) }), ...(pkg ? { "package.json": JSON.stringify({ version: pkg }) } : {}) }).map(([p, t]) => [p, Buffer.from(t)]);
  const pack = (head, f) => Buffer.concat([Buffer.from(JSON.stringify({ ...head, files: f.map(([p, b]) => [p, b.length]) }) + "\n"), ...f.map(([, b]) => b)]);
  const push = async (name, v, { group = flat, pkg } = {}) => (await fetch(`${s.site}/api/agent/push`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: pack({ helper: 10, group: group.slug, project: createHash("sha256").update(name).digest("hex").slice(0, 24), via: "Claude Code", note: `Change ${n}`, about: "Race your friends" }, files(name, v, pkg)) })).json();
  const send = async (x, name, more = {}, group = flat) => act("draft.send", { id: /share\/(\w+)/.exec(x.url)[1], group: group.id, name, note: "Race your friends", kind: "Game", ...more });
  const at = async (name, group = flat) => ((await dan.ask("me")).items[group.id] ?? []).find((i) => i.name === name), v = async (name, group) => (await at(name, group))?.versions.map((x) => x.v).join(" "), told = (x) => (x.warn ?? []).join(" | ");

  // ---- One with a number of its own
  let x = await push("Lamplight", "0.4.0"); await send(x, "Lamplight"); ok("the first one is what the game says", (await v("Lamplight")) === "0.4.0", await v("Lamplight"));
  x = await push("Lamplight", "0.5"); ok("and so is the next", (await v("Lamplight")) === "0.5 0.4.0" && x.say.includes("Lamplight 0.5 is out"), x.say); ok("with nothing to say about it", !/version|number/i.test(told(x)), told(x));
  x = await push("Lamplight", "0.5"); ok("one that wasn't raised still goes out, as the next one", (await v("Lamplight")).startsWith("0.6 0.5 ") && x.say.includes("Lamplight 0.6 is out"), await v("Lamplight")); ok("and its AI hears what to write", told(x).includes(`swif.json says version 0.5, which it already had, so this one is 0.6. Put "version": "0.6" in swif.json now`), told(x));
  x = await push("Lamplight", "0.5.0"); ok("0.5 and 0.5.0 are the same number", (await v("Lamplight")).startsWith("0.7 0.6 "), await v("Lamplight"));
  x = await push("Lamplight", "v1.0.0"); ok("1.0.0 counts when the game says so", (await v("Lamplight")).startsWith("1.0.0 0.7 "), await v("Lamplight")); x = await push("Lamplight"); ok("without one, it counts on from there", (await v("Lamplight")).startsWith("1.0.1 1.0.0 ") && !told(x), `${await v("Lamplight")} ${told(x)}`);

  // ---- One that counted from 1.0 until now
  await send(await push("Slow Boat"), "Slow Boat"); await push("Slow Boat"); await push("Slow Boat"); ok("without a number it's as it was", (await v("Slow Boat")) === "1.2 1.1 1.0", await v("Slow Boat"));
  x = await push("Slow Boat", "0.2"); ok("a game can go to its own number, even a lower one", (await v("Slow Boat")).startsWith("0.2 1.2 "), await v("Slow Boat")); ok("which is pointed out", told(x).includes("this one is 0.2, and the one before it was 1.2. If that's a mistake"), told(x)); const i = await at("Slow Boat"); ok("it's the one friends get", !i.now && i.versions[0].v === "0.2");
  x = await push("Slow Boat", "0.3"); ok("and it's only said once", (await v("Slow Boat")).startsWith("0.3 0.2 1.2") && !told(x), told(x)); await push("Slow Boat", "0.9"); x = await push("Slow Boat", "1.1"); ok("a number it had long ago isn't used again", (await v("Slow Boat")).startsWith("0.10 0.9 ") && told(x).includes("already had"), await v("Slow Boat"));
  await act("app.version", { app: i.id, v: "1.2" }); ok("going back to an old one works", (await at("Slow Boat")).now === "1.2"); x = await push("Slow Boat", "0.11"); ok("and so does the next after that", !(await at("Slow Boat")).now && (await v("Slow Boat")).startsWith("0.11 "), await v("Slow Boat"));

  // ---- What isn't a number
  for (const bad of ["0.4-beta", "two", "1.2.3.4", { a: 1 }]) { const was = (await v("Slow Boat")).split(" ")[0]; x = await push("Slow Boat", bad); const now = (await v("Slow Boat")).split(" ")[0]; ok(`${JSON.stringify(bad)} isn't one, and it says so`, now === was.replace(/\d+$/, (k) => +k + 1) && told(x).includes("swif only takes numbers, like 0.4 or 0.4.2"), `${now} ${told(x)}`); }
  x = await push("Slow Boat", 0.5); ok("without quotes is fine", (await v("Slow Boat")).startsWith("0.5 "), await v("Slow Boat"));

  // ---- package.json has one that nobody may look after, so that only counts when it's higher
  await send(await push("Paper Planes", undefined, { pkg: "1.0.0" }), "Paper Planes"); x = await push("Paper Planes", undefined, { pkg: "0.0.1" }); ok("a lower one in package.json doesn't count", (await v("Paper Planes")) === "1.1 1.0" && !told(x), await v("Paper Planes")); await push("Paper Planes", undefined, { pkg: "2.0.0" }); ok("a higher one does", (await v("Paper Planes")).startsWith("2.0.0 ")); await push("Paper Planes", "0.8", { pkg: "3.0.0" }); ok("swif.json goes first", (await v("Paper Planes")).startsWith("0.8 "), await v("Paper Planes"));

  // ---- One that waits, and is sent again
  await act("app.edit", { app: (await at("Paper Planes")).id, askMe: true }); x = await push("Paper Planes", "0.9"); ok("one that waits has its number too", (await at("Paper Planes")).versions[0].hold && x.say.includes("0.9 is waiting"), x.say); x = await push("Paper Planes", "0.9"); ok("sent again before a yes, it keeps it", (await v("Paper Planes")).startsWith("0.9 0.8 ") && !told(x), `${await v("Paper Planes")} ${told(x)}`);

  // ---- In two groups at once
  x = await push("Lamplight", "2.0", { group: moth }); await send(x, "Lamplight", { same: (await at("Lamplight")).id }, moth); ok("a second group gets the same number", (await v("Lamplight", moth))?.startsWith("2.0") && (await v("Lamplight")).startsWith("2.0 "), `${await v("Lamplight", moth)} / ${await v("Lamplight")}`);
  await push("Lamplight", "0.8"); ok("and the next one is the same in both", (await v("Lamplight", moth)).startsWith("0.8 ") && (await v("Lamplight")).startsWith("0.8 "), await v("Lamplight", moth)); await push("Lamplight", "0.4"); ok("one that either had before isn't used", (await v("Lamplight", moth)).startsWith("0.9 ") && (await v("Lamplight")).startsWith("0.9 "), `${await v("Lamplight", moth)} / ${await v("Lamplight")}`);

  // ---- Dropped on the page by hand
  const drop = async (name, num) => dan.p.evaluate(async (b64) => (await fetch("/api/upload", { method: "POST", headers: { "x-swif": "1" }, body: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) })).json(), pack({ group: flat.id }, files(name, num)).toString("base64"));
  let d = await drop("Dice Jail", "0.1"); await act("draft.send", { id: d.id, group: flat.id, name: "Dice Jail", note: "Bad dice go here", kind: "Game" }); d = await drop("Dice Jail", "0.2"); await act("draft.send", { id: d.id, group: flat.id, name: "Dice Jail", note: "More dice", kind: "Game" }); ok("a folder dropped on the page has its number too", (await v("Dice Jail")) === "0.2 0.1", await v("Dice Jail"));
  await dan.go(`/a/${(await at("Slow Boat")).id}`); ok("its page shows it", await dan.sees("Version 0.5")); await dan.shot("number-1");
  const g = guide("Flat 4", "flat-4", s.site, true); ok("the steps say so", g.includes(`"version": "0.4.0"`) && g.includes("Raise it with every push"));
  ok("nothing broke on the way", !dan.errors.length, dan.errors.join("; "));
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 5).join("\n")); }
await s.end();
