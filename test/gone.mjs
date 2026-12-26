// swif is away for longer than a moment, and something in between says so, like the tunnel does. What's open carries on by itself after that. node test/gone.mjs
import { DatabaseSync } from "node:sqlite"; import { join } from "node:path";
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8881, { FRONT: "1" }), dan = await s.person("Dan"), eve = await s.person("Eve"), act = (x, op, a) => x.ask("do", { op, a });
const page = `<title>Votes</title><h1>Votes</h1><script>window.heard = []; swif.data.on((k, v) => heard.push([k, v]));</script>`;
const set = async (x, k, v) => (await x.app()).evaluate((k, v) => (v === undefined ? swif.data.remove(k) : swif.data.set(k, v)), k, v), has = async (x, k, ms = 0) => { const f = await x.app(), end = Date.now() + ms; for (;;) { const v = await f.evaluate((k) => swif.data.get(k), k); if (v !== undefined || Date.now() > end) return v; await sleep(100); } };
const adrift = (x) => x.p.evaluate(() => !!document.querySelector(".adrift")), until = async (f, ms) => { const end = Date.now() + ms; for (;;) { if (await f()) return true; if (Date.now() > end) return false; await sleep(100); } };
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" }); const g = (await dan.ask("me")).groups[0].id;
  const d = await dan.p.evaluate(async (g, page) => (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g, files: [["index.html", new Blob([page]).size]] }) + "\n", page]) })).json(), g, page), app = (await act(dan, "draft.send", { id: d.id, group: g, name: "Votes", note: "", kind: "App" })).app;
  await act(dan, "app.together", { app, on: true }); const code = (await act(dan, "group.invite", { group: g, who: ["Eve"] })).links[0].code;
  await eve.go(`/j/${code}`); await eve.newHere(); await eve.sees("Votes");
  for (const x of [dan, eve]) { await x.go(`/a/${app}`); await x.press("Open"); await x.app(); } await sleep(800);
  await set(dan, "early", 1); ok("they see each other's changes", (await has(eve, "early", 3000)) === 1); await set(dan, "gone", 1); await has(eve, "gone", 3000); await set(eve, "both", "eve first"); await has(dan, "both", 3000);
  await (await eve.app()).evaluate(() => { window.same = true; heard.length = 0; }); await eve.p.evaluate(() => { window.same = true; });

  // Longer than one try, for Eve only. Both go on meanwhile.
  s.lose("Eve"); ok("she's told", await until(() => adrift(eve), 4000)); await set(eve, "hers", 2); await set(eve, "both", "eve last"); await sleep(300); await set(dan, "his", 3); await set(dan, "both", "dan"); await set(dan, "gone"); await sleep(12500);
  ok("she hears nothing meanwhile", (await has(eve, "his")) === undefined && (await adrift(eve)));
  s.lose("Eve", false); ok("the message goes away by itself", await until(async () => !(await adrift(eve)), 8000));
  ok("what he changed is there", (await has(eve, "his", 8000)) === 3); ok("and what he took away isn't", (await has(eve, "gone")) === undefined); ok("the app hears about both", await (await eve.app()).evaluate(() => heard.some(([k, v]) => k === "his" && v === 3) && heard.some(([k, v]) => k === "gone" && v === undefined)));
  ok("what she changed gets to him", (await has(dan, "hers", 5000)) === 2); await sleep(500); ok("they end up with the same", (await has(eve, "both")) === "eve last" && (await has(dan, "both")) === "eve last", `${await has(eve, "both")} ${await has(dan, "both")}`);
  await set(dan, "late", 4); ok("and they see each other's changes again", (await has(eve, "late", 3000)) === 4); await act(dan, "app.edit", { app, name: "Votes again" }); ok("the page around it does too", await eve.sees("Votes again")); ok("nothing had to load again", (await (await eve.app()).evaluate(() => window.same === true)) && (await eve.p.evaluate(() => window.same === true)));

  // Only a moment, which the browser gets over by itself. What changed in it still counts.
  s.lose("Eve"); s.lose("Eve", false); await set(dan, "blink", 5); ok("nothing is missed in a short one", (await has(eve, "blink", 9000)) === 5);

  // Left open overnight. The clock goes on 13 hours for what lets her in: on the server, and in her browser.
  { const later = 13 * 36e5, d = new DatabaseSync(join(s.data, "swif.db")); d.exec("pragma busy_timeout = 4000"); d.prepare("update passes set until = until - ?").run(later); d.close();
    const all = (await eve.ctx.cookies()).filter((c) => c.name.endsWith("swif-app")); ok("her browser has what lets her in", all.length === 1, all.length); for (const c of all) { await eve.ctx.deleteCookie(c); if (c.expires - later / 1000 > Date.now() / 1000) await eve.ctx.setCookie({ ...c, expires: c.expires - later / 1000 }); } }
  await set(eve, "morning", 6); ok("what she does the next day is still saved", (await has(dan, "morning", 4000)) === 6); await eve.go(`/a/${app}`); await eve.press("Open"); ok("and is there when she opens it again", (await has(eve, "morning", 3000)) === 6);

  // swif itself says no, so there's nothing to wait for.
  let asked = 0; eve.p.on("request", (q) => { if (/__swif\/(saves|live)/.test(q.url())) asked++; }); await act(dan, "group.remove", { group: g, who: (await eve.ask("me")).me }); await sleep(11500); const had = asked; await sleep(6500); ok("a page that isn't hers any more stops asking", asked === had, `${had} ${asked}`);
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
