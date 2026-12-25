// GitHub, against a pretend one. node test/github.mjs
import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { deflateRawSync, crc32 } from "node:zlib";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { begin, ok, root, sleep } from "./kit.mjs";
const zip = (top, files) => { const parts = [], dirs = []; let at = 0; for (const [n, t] of Object.entries(files)) { const name = Buffer.from(`${top}/${n}`), raw = Buffer.from(t), z = deflateRawSync(raw), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(at, 42); parts.push(h, name, z); dirs.push(c, name); at += 30 + name.length + z.length; } const d = Buffer.concat(dirs), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...parts, d, e]); };
const page = (t, more = "") => ({ "index.html": `<!doctype html><title>${t}</title><h1>${t}</h1>${more}` });
// ---- The pretend GitHub: two people, their projects, and keys that run out
const repos = { 11: { id: 11, name: "film-votes", full_name: "dan-gh/film-votes", private: true, default_branch: "main", pushed_at: "2026-12-20T10:00:00Z", size: 1, who: ["dan-gh"], sha: "a1", msg: "First one\n\nlong story", files: page("Film Votes") }, 12: { id: 12, name: "open-dice", full_name: "dan-gh/open-dice", private: false, default_branch: "trunk", pushed_at: "2026-12-21T10:00:00Z", size: 1, who: ["dan-gh", "eve-gh"], sha: "b1", msg: "Dice", files: page("Open Dice") } };
const keys = new Map(), codes = new Map(), log = []; let n = 0, as = "dan-gh", chosen = { "dan-gh": false, "eve-gh": true }, deny = false, life = 28800, down = false, cutKeys = 0;
const SECRET = "client-secret-xyz", HOOK = "hook-secret-xyz", give = (who) => { const access_token = `ghu_${++n}`, refresh_token = `ghr_${n}`; keys.set(access_token, who); keys.set(refresh_token, who); return { access_token, refresh_token, expires_in: life, token_type: "bearer" }; };
const hub = createServer(async (q, r) => {
  let b = ""; for await (const d of q) b += d; const u = new URL(q.url, "http://x"), p = u.pathname, json = (x, s = 200) => { r.writeHead(s, { "content-type": "application/json" }); r.end(JSON.stringify(x)); }, to = (l) => { r.writeHead(302, { location: l }); r.end(); }; log.push(`${q.method} ${p}`);
  if (down) return json({}, 503);
  if (p === "/login/oauth/authorize") { if (deny) return to(`${u.searchParams.get("redirect_uri")}?error=access_denied&state=${u.searchParams.get("state")}`); const c = `code${++n}`; codes.set(c, as); return to(`${u.searchParams.get("redirect_uri")}?code=${c}&state=${u.searchParams.get("state")}`); }
  if (p === "/login/oauth/access_token") { const x = JSON.parse(b); if (x.client_secret !== SECRET) return json({ error: "bad" }); if (x.refresh_token) { const who = keys.get(x.refresh_token); keys.delete(x.refresh_token); return who ? json(give(who)) : json({ error: "bad_refresh_token" }); } const who = codes.get(x.code); codes.delete(x.code); return who ? json(give(who)) : json({ error: "bad" }); }
  if (/^\/apps\/swif-test\/installations\/new/.test(p)) { chosen[as] = true; const c = `code${++n}`; codes.set(c, as); return to(`${SITE}/hub/back?code=${c}&installation_id=1&setup_action=install&state=${u.searchParams.get("state")}`); }
  if (/^\/app-manifests\//.test(p)) return json({ slug: "swif-test", client_id: "Iv1.test", client_secret: SECRET, webhook_secret: HOOK, pem: "x" }, 201);
  if (p === "/settings/apps/new") { const m = JSON.parse(new URLSearchParams(b).get("manifest")); log.push(JSON.stringify(m)); return to(`${m.redirect_url}?code=manifest-code-1&state=${u.searchParams.get("state")}`); }
  if (/^\/applications\//.test(p)) { cutKeys++; r.writeHead(204); return r.end(); }
  if (/^\/[\w-]+\/[\w-]+\/zip\//.test(p)) { const x = Object.values(repos).find((y) => p.startsWith(`/${y.full_name}/zip/`)); if (!x || x.private) return json({}, 404); return r.end(zip(`${x.name}-HEAD`, x.files)); }
  const who = keys.get((q.headers.authorization ?? "").slice(7)); if (!who || !(q.headers.authorization ?? "").includes("ghu_")) return json({}, 401);
  if (p === "/user") return json({ login: who });
  if (p === "/user/installations") return json({ total_count: chosen[who] ? 1 : 0, installations: chosen[who] ? [{ id: 1 }] : [] });
  const mine = Object.values(repos).filter((x) => x.who.includes(who)), out = ({ files: _, who: __, sha: ___, msg: ____, ...x }) => x;
  if (/^\/user\/installations\/1\/repositories/.test(p)) return json({ total_count: mine.length, repositories: mine.map(out) });
  const byId = /^\/repositories\/(\d+)$/.exec(p); if (byId) { const x = mine.find((y) => y.id === +byId[1]); return x ? json(out(x)) : json({}, 404); }
  const x = mine.find((y) => p.startsWith(`/repos/${y.full_name}/`)); if (!x) return json({}, 404);
  if (p.includes("/commits/")) return json({ sha: x.sha, commit: { message: x.msg } });
  if (p.includes("/zipball/")) { if (!p.endsWith(x.sha)) return json({}, 404); return r.end(x.broken ? "not a zip" : zip(`${x.full_name.replace("/", "-")}-${x.sha}`, x.files)); }
  json({}, 404);
});
const shift = Number(process.env.SHIFT ?? 0); await new Promise((y) => hub.listen(8845 + shift, "127.0.0.1", y));
const SITE = `http://swif.localhost:${8846 + shift}`, s = await begin(8846, { SWIF_GITHUB: `http://127.0.0.1:${8845 + shift}` }), env = { ...process.env, SWIF_DATA: s.data, SWIF_SITE: SITE };
const hook = (id, more = {}) => { const x = repos[id], body = JSON.stringify({ ref: `refs/heads/${more.ref ?? x.default_branch}`, repository: { id, default_branch: x.default_branch } }); return fetch(`${SITE}/hub/push`, { method: "POST", headers: { "x-github-event": "push", "x-hub-signature-256": `sha256=${createHmac("sha256", more.key ?? HOOK).update(body).digest("hex")}` }, body: more.body ?? body }).then((r) => r.status); };
const push = (id, sha, msg, files) => { Object.assign(repos[id], { sha, msg, files }); return hook(id); };
const till = async (f, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) if (await f()) return true; return false; };
try {
  const dan = await s.person("Dan"); await dan.go(s.hostPath()); await dan.fill("#group-name", "Friday Film Club"); await dan.press(/^Start /); await dan.fill("#my-name", "Dan"); await dan.fill("#sign-email", "dan@example.com"); await dan.fill("#sign-pass", "a good long password"); await dan.press("Create account"); await dan.press("Continue"); await dan.sees("Nothing to open yet");
  const me = () => dan.ask("me"), G = (await me()).groups[0].id, item = async (name) => (await me()).items[G].find((i) => i.name === name);
  await dan.go("/share"); await dan.sees("Or add a link"); ok("no GitHub button before it's set up", !(await dan.text()).includes("Bring it from GitHub"));
  // Setting it up, once
  const t = spawnSync(process.execPath, ["-e", `process.argv[1]="x"; import("./server/hub.ts").then((h) => { console.log("CODE" + h.introduce()); process.exit(0); })`], { cwd: root, env, encoding: "utf8" }), code = /CODE(\w+)/.exec(t.stdout)?.[1];
  await dan.go(`/hub/set/nonsense`); ok("a made-up set-up link does nothing", await dan.sees("has run out"));
  await dan.go(`/hub/set/${code}`); await dan.press("Set it up on GitHub"); ok("one button sets it up", await dan.sees("swif and GitHub are connected")); await dan.go(`/hub/set/${code}`); ok("and only once", await dan.sees("has run out"));
  const m = JSON.parse(log.find((l) => l.startsWith("{"))); ok("it asks only to read", JSON.stringify(m.default_permissions) === '{"contents":"read","metadata":"read"}');
  ok("its secrets aren't written in the open", !["swif.db", "swif.db-wal"].some((f) => { try { const b = readFileSync(join(s.data, f)); return b.includes(SECRET) || b.includes(HOOK); } catch { return false; } }));
  // Connecting
  deny = true; await dan.go("/share"); await dan.press("Bring it from GitHub"); await dan.press("Go to GitHub"); ok("saying no on GitHub shares nothing", await dan.sees("nothing was shared")); deny = false;
  await dan.press("Try again"); ok("connected, and there are the projects", await dan.sees("Choose a project") && await dan.sees("film-votes") && await dan.sees("Private, changed"), await dan.text()); if (process.env.SHOTS) await dan.shot("hub-choose");
  await dan.press(/^film-votes/); ok("it's looked over like anything else", await dan.sees("When somebody pushes to main on GitHub"), await dan.text()); if (process.env.SHOTS) await dan.shot("hub-ready");
  await dan.press(/^Add to Friday/); await dan.sees("Film Votes is live"); let i = await item("Film Votes"); ok("and shared", i?.git?.repo === "dan-gh/film-votes" && i.versions[0].via === "GitHub");
  await dan.go(`/a/${i.id}`); ok("its page says where it comes from", await dan.sees("View on GitHub") && await dan.sees("from GitHub")); if (process.env.SHOTS) await dan.shot("hub-item");
  const link = (await dan.ask("do", { op: "group.invite", a: { group: G, who: ["Ana"] } })).links[0].code, ana = await s.person("Ana"); await ana.go(`/j/${link}`); await ana.newHere(); await ana.sees("Film Votes"); const hers = async () => (await ana.ask("me")).items[G].find((x) => x.name === "Film Votes");
  ok("a private project's name stays with its maker", !(await hers()).git && !JSON.stringify(await ana.ask("me")).includes("dan-gh"));
  // Pushing
  ok("a push is heard", (await push(11, "a2", "Voting closes on Fridays\n\nmore", page("Film Votes", "<p>two</p>"))) === 202 && await till(async () => (await hers()).versions.length === 2)); i = await hers(); ok("friends see the first line of what was pushed", i.versions[0].notes === "Voting closes on Fridays" && !i.now, JSON.stringify(i.versions[0].notes));
  ok("a forged push is ignored", (await hook(11, { key: "wrong" })) === 401 && (await hook(11, { body: "{}" })) === 401); ok("another branch is ignored", (await hook(11, { ref: "wip" })) === 202 && !(await till(async () => (await hers()).versions.length > 2, 900)));
  await push(11, "a3", "Talks to somewhere", page("Film Votes", `<script>fetch("https://api.films.example.com/x")</script>`)); ok("one that wants something new waits", await till(async () => !!(await item("Film Votes")).versions[0].hold) && (await hers()).versions.length === 2);
  await push(11, "a4", "Oops", page("Film Votes", `<script>const k = "sk-abcdefghijklmnop1234567890"</script>`)); ok("one with a password in it doesn't go out", await till(async () => /password/.test((await item("Film Votes")).git.bad ?? ""))); await dan.go(`/a/${i.id}`); ok("and its maker is told why", await dan.sees("The last update from GitHub didn't go out")); if (process.env.SHOTS) await dan.shot("hub-bad");
  // One that can't be read is said once, and isn't fetched over and over.
  { const got = () => log.filter((l) => l.includes("/zipball/")).length; repos[11].broken = true; await push(11, "a4b", "Broken", page("Film Votes")); ok("a project that can't be opened is said", await till(async () => /can't be opened/.test((await item("Film Votes")).git.bad ?? ""))); const n = got(); await push(11, "a4b", "Broken", page("Film Votes")); await sleep(700); ok("and isn't fetched again till there's a new push", got() === n, `${n} then ${got()}`); repos[11].broken = false; }
  await push(11, "a5", "Fixed", page("Film Votes", "<p>five</p>")); ok("the next good one clears it", await till(async () => { const x = await item("Film Votes"); return !x.git.bad && x.versions[0].notes === "Fixed"; }) && await till(async () => (await hers()).versions[0].notes === "Fixed"));
  { const had = (await hers()).versions.length; Object.assign(repos[11], { files: page("Film Votes", "<p>fast</p>") }); for (let k = 0; k < 6; k++) { repos[11].sha = `f${k}`; repos[11].msg = `Fast ${k}`; void hook(11); } ok("six quick pushes end on the last", await till(async () => (await hers()).versions[0].notes === "Fast 5") && (await hers()).versions.length - had <= 4, String((await hers()).versions.length - had)); }
  // Keys run out, and are renewed
  { const db = new DatabaseSync(join(s.data, "swif.db")); ok("keys are locked away", !/ghu_|ghr_/.test(JSON.stringify(db.prepare("select * from hubs").all()))); db.close(); }
  // Stopping, and starting again
  await dan.go(`/a/${i.id}`); await dan.press(/^Manage/); await sleep(300); if (process.env.SHOTS) { await dan.p.evaluate(() => [...document.querySelectorAll("h2")].at(-1).scrollIntoView()); await dan.shot("hub-manage"); } await dan.press(/^Stop updating from/); await dan.sees("doesn't update it any more"); const before = (await hers()).versions.length; await push(11, "a7", "While stopped", page("Film Votes", "<p>7</p>")); ok("stopped means stopped", !(await till(async () => (await hers()).versions.length > before, 900)));
  await dan.press("Connect it again"); ok("connecting it again brings it up to date", await till(async () => (await hers()).versions[0].notes === "While stopped"));
  // Somebody else's
  const eve = await s.person("Eve"); as = "eve-gh"; await eve.go(s.hostPath()); await eve.fill("#group-name", "Eves"); await eve.press(/^Start /); await eve.fill("#my-name", "Eve"); await eve.fill("#sign-email", "eve@example.com"); await eve.fill("#sign-pass", "a good long password"); await eve.press("Create account"); await eve.press("Continue"); await eve.sees("Nothing to open yet"); const EG = (await eve.ask("me")).groups[0].id;
  const { url } = await eve.ask("hub/go", { to: "/share" }), bad = new URL((await fetch(url, { redirect: "manual" })).headers.get("location")); await dan.go(bad.pathname + bad.search); await dan.sees("Bring it from GitHub"); ok("nobody can hand you their GitHub", (await me()).hub === "dan-gh", (await me()).hub);
  await eve.go("/share"); await eve.press("Bring it from GitHub"); await eve.press("Go to GitHub"); await eve.sees("open-dice"); ok("you only see what GitHub shows you", !(await eve.text()).includes("film-votes")); ok("not even by asking for its number", /can't see/.test((await eve.ask("hub/bring", { id: 11, group: EG })).error ?? ""));
  ok("nor into somebody else's group", !!(await eve.ask("hub/bring", { id: 12, group: G })).error);
  // A public link is one copy
  const c = await eve.ask("uplink", { url: "https://github.com/dan-gh/open-dice", group: EG }); ok("a public link is copied once", c.git?.once && c.name === "Open Dice", JSON.stringify(c).slice(0, 300)); await eve.ask("do", { op: "draft.send", a: { id: c.id, look: c.look, group: EG } }); await push(12, "b2", "Changed", page("Open Dice", "<p>new</p>")); ok("and a stranger's push never reaches it", !(await till(async () => (await eve.ask("me")).items[EG][0].versions.length > 1, 900)));
  for (const u of ["github.com/dan-gh", "github.com/dan-gh/film-votes", "github.com/../x", "https://github.com/a/b/tree/../../x", "github.com/dan-gh/nope"]) { const x = await eve.ask("uplink", { url: u, group: EG }); ok(`no: ${u}`, !!x.error && !/wrong on our side/.test(x.error), JSON.stringify(x).slice(0, 200)); }
  // Losing it
  repos[11].who = []; await push(11, "a9", "x", page("Film Votes", "9")); ok("when GitHub won't show it any more, its maker is told", await till(async () => /won't show/.test((await item("Film Votes")).git.bad ?? ""))); repos[11].who = ["dan-gh"];
  down = true; await hook(11); await sleep(400); down = false; ok("GitHub being down changes nothing", !!(await item("Film Votes")));
  await dan.go("/"); await dan.press(/^Dan/); await sleep(300); if (!(await dan.text()).includes("Disconnect")) await dan.press("Settings").catch(() => {}); await dan.press("Disconnect"); ok("disconnecting says what stops", await dan.sees("Film Votes stays as it is")); if (process.env.SHOTS) await dan.shot("hub-cut"); await dan.press(/^Disconnect$/); ok("and does", await till(async () => (await me()).hub === "" && (await item("Film Votes")).git.off) && cutKeys === 1);
  ok("nothing broke on the way", ![...dan.errors, ...ana.errors, ...eve.errors].length, [...dan.errors, ...ana.errors, ...eve.errors].join("; "));
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 5).join("\n")); }
hub.close(); await s.end();
