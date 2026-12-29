// Things people tripped over when they tried it: what an update really asks for, news that clears, honest waiting, ways back in, and groups that end.
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { begin, ok, root, sleep } from "./kit.mjs";
const s = await begin(8794);
const admin = (...a) => new Promise((done) => execFile(process.execPath, ["server/admin.ts", ...a], { cwd: root, env: { ...s.env, USERPROFILE: s.data, HOME: s.data } }, (e, o, x) => done(o + x)));
const up = (x, group, files, more = {}) => x.p.evaluate(async (group, files, more) => { const r = await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, files: files.map(([p, t]) => [p, new Blob([t]).size]), ...more }) + "\n", ...files.map(([, t]) => t)]) }); return { status: r.status, ...(await r.json()) }; }, group, files, more);
const act = (x, op, a) => x.ask("do", { op, a });
const page = (t, js = "") => [["index.html", `<title>Votes</title><h1>${t}</h1><script>${js}</script>`]];
try {
  const pri = await s.person("Priya"), tom = await s.person("Tom"); await pri.go("/");
  await pri.ask("begin", { name: "Priya", email: "priya@example.com", pass: "a good long password", group: "Supper Club", emblem: "hut" }); await pri.go("/");
  const g = (await pri.ask("me")).groups[0].id, d = await up(pri, g, page("one", "localStorage.n;")), app = (await act(pri, "draft.send", { id: d.id, group: g })).app;
  // Alone, and an update that wants more
  await act(pri, "app.edit", { app, askMe: true });
  const push = async (files, note) => { const x = await up(pri, g, files, { of: app }); return act(pri, "draft.send", { id: x.id, group: g, of: app, note }); };
  const inv = (await act(pri, "group.invite", { group: g, who: ["Tom"] })).links[0]; await tom.go(`/j/${inv.code}`); await tom.newHere(); ok("Tom is in", await tom.sees("Supper Club"));
  ok("Share something stays quiet for a newcomer", await tom.p.evaluate(() => document.querySelector(".btn.share").classList.contains("quiet"))); await tom.press(/^Open Votes/); let f = await tom.app(); await sleep(300); ok("and after opening something", await tom.p.evaluate(() => document.querySelector(".btn.share").classList.contains("quiet")));
  // Tom has it open while an update goes out
  await push(page("two", "localStorage.n;"), "Second"); await sleep(400);
  const got = await pri.ask("me"); ok("swif knows Tom's window is on the old one", got.people[Object.keys(got.people).find((w) => got.people[w].name === "Tom")].on === "1.0", JSON.stringify(got.people));
  // News: used, not changed, and gone next time
  await f.evaluate(() => { localStorage.n = 1; }); await sleep(500); await tom.press(/^Close Votes/); await pri.go("/"); ok("Tom used it", await pri.sees("Tom used Votes")); await pri.shot("t1-news"); { await act(pri, "app.edit", { app, kind: "Game" }); ok("a game is played, not used", (await pri.sees("Tom played Votes")) && !/Tom used/.test(await pri.text())); await pri.go(`/a/${app}`); ok("on its own page too", await pri.sees("Last played by Tom")); await act(pri, "app.edit", { app, kind: "App" }); ok("and an app is still used", await pri.sees("Last used by Tom")); await pri.go("/"); await pri.sees("Tom used Votes"); }
  await sleep(4600); ok("it stays while you're there", await pri.sees("Tom used Votes", 300)); await pri.go("/"); await pri.sees("Votes"); await sleep(300); ok("and is gone the next time", !(await pri.sees("Tom used Votes", 300)));
  // Asking first: hearing back, both ways
  const people = (await pri.ask("me")).people, tid = Object.keys(people).find((w) => people[w].name === "Tom"); await act(pri, "group.role", { group: g, who: tid, role: "ask" }); await tom.go("/");
  const send = async (n) => { const x = await up(tom, g, [["index.html", `<title>${n}</title>hi`]]); return (await act(tom, "draft.send", { id: x.id, group: g, name: n, to: [(await pri.ask("me")).me] })).app; };
  const a1 = await send("Bingo"), a2 = await send("Darts"); await act(pri, "app.approve", { app: a1 }); await act(pri, "app.no", { app: a2 }); await tom.go("/"); ok("Tom hears a yes", await tom.sees("open Bingo now")); await tom.press(/^1 more|^\d more/).catch(() => {}); ok("and a no", await tom.sees("Darts wasn't shared")); await tom.shot("t2-word");
  await tom.press(/Darts wasn't shared/); await sleep(400); await tom.go("/"); await sleep(400); ok("and it goes once seen", !(await tom.sees("Darts wasn't shared", 300)));
  // A taken email, said where it's typed
  await tom.press(/^Add your email/); await tom.fill("#my-email", "priya@example.com"); await tom.fill("#my-pass", "a good long password"); await tom.press("Save"); await sleep(500); ok("a taken email is said in the form", await tom.sees("That email already has an account.")); await tom.press("Use another email"); await tom.fill("#my-pass", "a good long password"); await tom.fill("#my-email", "tom@example.com"); await tom.press("Save"); await sleep(400);
  // Forgot the password
  await admin("forgot", "tom@example.com"); const link = new URL(readFileSync(join(s.data, ".swif/sign-in-link.txt"), "utf8").trim()).pathname, tom2 = await s.person("Tom2"); await tom2.go(link); ok("a link says who it's for, and asks for a new password", await tom2.sees("For Tom.")); await tom2.shot("t3-back"); await tom2.fill("#new-pass", "another good password"); await tom2.press("Save and sign in"); ok("Tom is back in", await tom2.sees("Supper Club")); ok("with his email still there", !(await tom2.text()).includes("Add your email"));
  const tom3 = await s.person("Tom3"); await tom3.go("/signin"); { const r = await tom3.ask("signin", { email: "tom@example.com", pass: "a good long password" }); ok("the old one is no use", !r.ok && r.status >= 400 && r.status < 500, JSON.stringify(r)); } ok("the new one works", (await tom3.ask("signin", { email: "tom@example.com", pass: "another good password" })).ok);
  await tom3.go(link); ok("a used link says so", await tom3.sees("has been used")); await tom3.go("/");
  // A group ends
  ok("not with somebody in it", (await act(pri, "group.close", { group: g })).status === 400); await tom3.press(/^Supper Club/); await sleep(200); await tom3.press(/^Leave Supper Club/); await tom3.press("Leave"); ok("Tom left", await tom3.sees("not in a group right now"));
  await pri.go("/"); await pri.press(/^Supper Club/); await pri.press(/^Delete Supper Club/); ok("it says what goes", await pri.sees("You can't get it back")); await pri.shot("t4-delete"); await pri.press("Delete it"); ok("and it's gone", await pri.sees("not in a group right now")); ok("for real", (await pri.ask("me")).groups.length === 0);
  tom3.errors.length = tom.errors.length = tom2.errors.length = pri.errors.length = 0;
  // Alone in a group: what an update wants is said in full
  await pri.ask("do", { op: "group.start", a: { name: "Solo", emblem: "hut", who: [] } }); await pri.go("/"); const g2 = (await pri.ask("me")).groups[0].id, d2 = await up(pri, g2, page("one")), solo = (await act(pri, "draft.send", { id: d2.id, group: g2 })).app;
  const { DatabaseSync } = await import("node:sqlite"), db = new DatabaseSync(join(s.data, "swif.db")), row = JSON.parse(db.prepare("select doc from apps where id = ?").get(solo).doc), b = row.versions[0].build; row.versions.unshift({ ...row.versions[0], v: "1.1", hold: "It wants your microphone", more: undefined, build: { ...b, hosts: ["api.example.com"], caps: [...b.caps, { k: "mic", text: "Hears you" }] } }); row.now = "1.0"; db.prepare("update apps set doc = ? where id = ?").run(JSON.stringify(row), solo); db.close();
  await pri.go("/"); await pri.press(/1\.1 is waiting/); ok("it names the microphone", await pri.sees("Microphone")); ok("and the site", await pri.sees("Connects to api.example.com")); ok("and never says nothing's new", !(await pri.sees("nothing new", 200))); await pri.shot("t5-hold");
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
