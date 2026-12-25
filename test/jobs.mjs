// Schedules, Python, private values typed in on the page, copies for backups, and an app changing hands.
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
process.env.BOX_AT ??= "8799";
const { act, api, at, boxed, club, done, files, http_, KEY, s, SHOTS, up } = await import("./backkit.mjs");
import { ok, root, sleep } from "./kit.mjs";
const who = await club();
try {
  const { dan, ana, g } = who, db = new DatabaseSync(join(s.data, "swif.db"));
  // A schedule, by a clock that's moved on
  const { due, clock } = await import("../server/back.ts"); const then = Date.parse("2026-12-24T13:05:00Z");
  ok("8 in the morning is their 8", due({ call: "/x", at: "08:00" }, "America/New_York", then) === "2026-12-24" && due({ call: "/x", at: "08:00" }, "America/Los_Angeles", then) === undefined && clock("America/New_York", then).min === 485); ok("on the days it's for", due({ call: "/x", at: "08:00", days: [1] }, "America/New_York", then) === undefined && due({ call: "/x", at: "08:00", days: [4] }, "America/New_York", then) === "2026-12-24"); ok("and not hours late", due({ call: "/x", at: "01:00" }, "America/New_York", then) === undefined);
  // It really runs: once when its turn comes, and not again until the next.  Turns go by the clock, so a short one could come round again while this runs.
  const fresh = await up(dan, g, files("1.0", { jobs: [{ call: "/jobs/tick", every: "6 hours" }, { call: "/jobs/bad", every: "6 hours" }] })), clock2 = (await act(dan, "draft.send", { id: fresh.id, group: g, name: "Clockwork" })).app; await sleep(1700);
  ok("a new app waits for its next turn", db.prepare("select count(*) n from jobs where app = ?").get(clock2).n === 2 && !(await boxed(`/logs/${clock2}`)).lines?.length, JSON.stringify(await boxed(`/logs/${clock2}`)));
  db.prepare("update jobs set turn = 'n0' where app = ?").run(clock2); await sleep(3200); for (let k = 0; k < 60 && !(await dan.ask("me")).items[g].find((x) => x.id === clock2)?.broke; k++) await sleep(200);
  const cl = (await dan.ask("me")).items[g].find((x) => x.id === clock2); ok("a job that goes wrong is said, with when and why", /^Every 6 hours: Error: the oven is off/.test(cl.broke?.text ?? ""), JSON.stringify(cl.broke));
  await dan.go("/"); await dan.press(/^Open Clockwork/); const cf = await dan.app(); await sleep(400); ok("a job ran once, with nobody there", (await api(cf, "/api/votes")).all === 1, JSON.stringify(await api(cf, "/api/votes")));
  // Stopped for good while its job is still at it: there's nobody left to tell, and swif goes on
  { const slow = await up(dan, g, [["public/index.html", "<title>Slow</title>"], ["server.js", `require("http").createServer((q, r) => (q.method === "POST" ? setTimeout(() => { r.statusCode = 500; r.end(); }, 1500) : r.end("hi"))).listen(process.env.PORT)`], ["swif.json", '{"server":"server.js","jobs":[{"call":"/jobs/slow","every":"6 hours"}]}']]), id = (await act(dan, "draft.send", { id: slow.id, group: g, name: "Slow" })).app; await sleep(1200);
    db.prepare("update jobs set turn = 'n0' where app = ?").run(id); await sleep(1600); await act(dan, "app.stop", { app: id }); await sleep(2500); ok("an app that's stopped while its job runs doesn't take swif with it", (await dan.ask("me")).groups?.length === 1); }
  // Python, too
  const py = await up(dan, g, [["app.py", `import os, sqlite3, http.server\ndb = sqlite3.connect(os.environ["DATA_DIR"] + "/x.db")\nclass H(http.server.BaseHTTPRequestHandler):\n  def do_GET(s):\n    s.send_response(200); s.send_header("content-type", "text/html"); s.end_headers(); s.wfile.write(b"<title>Snake</title><h1>hello from python</h1>" + (os.environ["CLUB_WORD"] + " " + s.headers.get("x-swif-name", "")).encode())\n  def log_message(s, *a): pass\nhttp.server.HTTPServer(("0.0.0.0", int(os.environ["PORT"])), H).serve_forever()`]]);
  ok("an app that's only a server part is taken", !py.stop && py.back?.lang === "python" && py.back.secrets.join() === "CLUB_WORD", JSON.stringify(py.what ?? py));
  // Typed in on the page
  await dan.go("/"); await dan.sees(/waiting|look/i).catch(() => {});
  const sn = (await act(dan, "draft.send", { id: py.id, group: g, name: "Snake Club" })).app; await dan.go("/"); await dan.go(`/#/item/${sn}`).catch(() => {});
  const word = () => dan.p.evaluate(() => document.body.innerText);
  await dan.go("/"); await dan.press(/^(About |See )?Snake Club|Snake Club/).catch(() => {}); await sleep(500); if (SHOTS) await dan.p.screenshot({ path: `${SHOTS}/needs.png` });
  ok("its page says it needs something", /needs CLUB_WORD from you/.test(await word()), (await word()).slice(0, 200)); await dan.press(/^Fill it in/); await sleep(700);
  await dan.p.type("#need-CLUB_WORD", "ssss"); if (SHOTS) await dan.p.screenshot({ path: `${SHOTS}/fill.png` }); await dan.p.keyboard.press("Enter"); await sleep(700);
  ok("and stops saying so once it's filled in", !/needs CLUB_WORD from you/.test(await word()) && /Saved/.test(await word())); if (SHOTS) await dan.p.screenshot({ path: `${SHOTS}/filled.png` });
  await ana.go("/"); await ana.press(/^Open Snake Club/); const sf = await ana.app(); await sleep(600); ok("python answers, and knows who and what", /hello from python\s*ssss Ana/.test(await sf.evaluate(() => document.body.innerText)), await sf.evaluate(() => document.body.innerText));
  // Backups
  const copy = await new Promise((done) => http_.get({ host: "127.0.0.1", port: at, path: `/copy/${clock2}`, headers: { "x-box-key": KEY } }, (r) => { const a = []; r.on("data", (d) => a.push(d)); r.on("end", () => done(Buffer.concat(a))); })); const cut = copy.indexOf(10), list = JSON.parse(copy.subarray(0, cut)).files;
  ok("what it saved can be copied out whole", list.some(([p]) => p === "votes.db") && copy.length === cut + 1 + list.reduce((n, [, x]) => n + x, 0) && copy.subarray(cut + 1).includes("SQLite format 3"), JSON.stringify(list));
  // A backup, and putting one app back from it
  { const admin = (...a) => new Promise((done) => execFile(process.execPath, ["server/admin.ts", ...a], { cwd: root, env: s.env }, (e, o, x) => done(o + x))), dir = join(s.data, "out"), said = await admin("backup", dir), day = new Date().toISOString().slice(0, 10), kept = join(dir, "apps", clock2, `${day}.data`);
    ok("the daily backup has what apps saved", /What \d+ apps have saved/.test(said) && existsSync(kept), said); await dan.go("/"); await dan.press(/^Open Clockwork/); const f = await dan.app(); await sleep(300); await api(f, "/api/votes", { film: "Later" }); const more = (await api(f, "/api/votes")).all;
    const put = await admin("restore", "Clockwork", kept); await sleep(300); const now = (await api(f, "/api/votes")).all; ok("and one app can be put back from it", more === 2 && now === 1, `${put} ${more} ${now}`); await api(f, "/api/votes", { film: "After" }); ok("and carries on from there", (await api(f, "/api/votes")).all === 2);
    // One that can't be copied: the others still are, and it's said which one it was.
    { const ids = readdirSync(join(dir, "apps")), bad = join(s.data, "out3"); mkdirSync(join(bad, "apps"), { recursive: true }); for (const id of ids.slice(1)) writeFileSync(join(bad, "apps", id), "in the way"); const x = await admin("backup", bad); ok("one failing backup doesn't stop the others", ids.length > 1 && x.includes("What 1 app has saved") && existsSync(join(bad, "apps", ids[0], `${day}.data`)) && ids.slice(1).every((id) => x.includes(id)), x); }
    // Backups of apps that aren't in swif at all any more, and a disk with hardly anything left
    { const spare = join(s.data, "out5"), gone = join(spare, "apps", "ownnobody"), old = join(spare, "apps", "ownlongago"); for (const [d, f] of [[gone, "2020-01-01"], [gone, day], [old, "2020-01-01"]]) { mkdirSync(d, { recursive: true }); writeFileSync(join(d, `${f}.data`), "x"); } await admin("backup", spare); ok("backups of apps that are gone for good go when they're old", readdirSync(gone).join() === `${day}.data` && !existsSync(old));
      const full = await new Promise((y) => execFile(process.execPath, ["server/admin.ts", "backup", join(s.data, "out4")], { cwd: root, env: { ...s.env, SWIF_BACKUP_LEAVES: "1e18" } }, (e, o, x) => y(o + x))); ok("the last of the disk isn't used for copies", /nearly full/.test(full) && !/What \d+ app/.test(full), full); }
    // Moved to another computer: what it saved is back before anybody opens it, and nothing empty is ever kept as its backup.
    const moved = join(s.data, "moved"), out = join(s.data, "out2"), left = () => readdirSync(join(moved, "waiting")).length, runs = (file, args, more, done = /$^/) => new Promise((y) => { const c = spawn(process.execPath, [file, ...args], { cwd: root, env: { ...s.env, SWIF_DATA: moved, PORT: String(at + 40), ...more } }); let o = ""; const hear = (d) => { o += d; if (done.test(o)) { c.kill(); } }; c.stdout.on("data", hear); c.stderr.on("data", hear); c.on("close", () => y(o)); setTimeout(() => c.kill(), 15000).unref(); });
    const took = await runs("deploy/take.mjs", [dir, moved]), all = left(); ok("moving it says what's still to come", /had saved goes back in/.test(took) && all > 0, took);
    await runs("server/main.ts", [], { SWIF_BOX: "http://127.0.0.1:9" }, /swif is on/); ok("without its box, swif starts and nothing is lost", left() === all); await runs("server/admin.ts", ["backup", out], {}); ok("and nothing empty is backed up", !existsSync(join(out, "apps", clock2)));
    const on = await runs("server/main.ts", [], {}, /swif is on/); ok("with it, everything is back before swif opens", left() === 0 && (await api(f, "/api/votes")).all === 1 && on.indexOf("before the move") < on.indexOf("swif is on"), on); }

  // Somebody else looks after it now: what its last maker typed in was for their code only
  const hush = (id) => db.prepare("select count(*) n from hush where app = ?").get(id).n; ok("what's typed in is kept while it's shared", hush(sn) === 1); await act(dan, "app.stop", { app: sn }); ok("and gone when it isn't", hush(sn) === 0);
  const a1 = await up(ana, g, files("1.0")); await act(ana, "app.value", { draft: a1.id, name: "WEATHER_PASS", v: "anas-own" }); const mine = (await act(ana, "draft.send", { id: a1.id, group: g, name: "Ana's Votes" })).app; ok("Ana's is filled in", hush(mine) === 1);
  ok("Dan can't change hers", (await act(dan, "app.value", { app: mine, name: "WEATHER_PASS", v: "x" })).status === 403); await act(ana, "group.leave", { group: g }); await act(dan, "app.take", { app: mine }); const taken = (await dan.ask("me")).items[g].find((x) => x.id === mine);
  ok("Dan looks after it, without her private value", taken?.by === (await dan.ask("me")).me && hush(mine) === 0 && !taken.filled.length, JSON.stringify([taken?.by, hush(mine)]));
  db.close();
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await done(who.dan, who.ana);
