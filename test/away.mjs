// Emails for getting back in, and backups that leave this computer, against pretend ones. node test/away.mjs
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok, root, sleep } from "./kit.mjs";
const MAIL = 8851 + Number(process.env.SHIFT ?? 0);
const listen = (f, port) => new Promise((y) => { const s = createServer(async (q, r) => { const a = []; for await (const c of q) a.push(c); f(q, r, Buffer.concat(a)); }); s.listen(port, "127.0.0.1", () => y(s)); });
// ---- Pretend email
const mails = []; let refuse = false;
const mailer = await listen((q, r, b) => { const x = JSON.parse(b); const good = q.url === "/accounts/acc1/email/sending/send" && q.headers.authorization === "Bearer cf-token" && !refuse; if (good) mails.push(x); r.writeHead(good ? 200 : 403, { "content-type": "application/json" }); r.end(JSON.stringify(good ? { success: true, errors: [], result: { delivered: [x.to], permanent_bounces: [], suppressed_recipients: [] } } : { success: false, errors: [{ code: 10000, message: "no" }] })); }, MAIL);
// ---- Pretend storage. It hands out names three at a time, to see that the rest are asked for.
const kept = new Map(), sigs = []; let down = false;
const store = await listen((q, r, b) => {
  const u = new URL(q.url, "http://x"), [, bucket, ...rest] = u.pathname.split("/"), name = decodeURIComponent(rest.join("/")); sigs.push({ method: q.method, url: q.url, h: q.headers, b });
  if (down || bucket !== "swif") { r.writeHead(down ? 503 : 404); return r.end(); }
  if (q.method === "PUT") { kept.set(name, b); r.writeHead(200); return r.end(); }
  if (q.method === "DELETE") { kept.delete(name); r.writeHead(204); return r.end(); }
  if (u.searchParams.get("list-type")) { const all = [...kept.keys()].sort(), from = Number(u.searchParams.get("continuation-token")?.split("+/=")[1] ?? 0), part = all.slice(from, from + 3), more = from + 3 < all.length; r.writeHead(200, { "content-type": "application/xml" }); return r.end(`<ListBucketResult>${part.map((k) => `<Contents><Key>${k.replace(/&/g, "&amp;")}</Key></Contents>`).join("")}${more ? `<NextContinuationToken>t+/=${from + 3}</NextContinuationToken>` : ""}</ListBucketResult>`); }
  if (!kept.has(name)) { r.writeHead(404); return r.end(); } r.writeHead(200); r.end(kept.get(name));
}, 8852);
const s = await begin(8850, { SWIF_POST: `http://127.0.0.1:${MAIL}` }), home = join(s.data, "home"), back = join(s.data, "backup"), got = join(s.data, "got"); mkdirSync(home);
const admin = (a, ...type) => new Promise((done) => { const c = execFile(process.execPath, ["server/admin.ts", ...a], { cwd: root, env: { ...process.env, SWIF_POST: `http://127.0.0.1:${MAIL}`, SWIF_DATA: s.data, SWIF_SITE: s.site, USERPROFILE: home, HOME: home } }, (e, out, err) => done(out + err)); c.stdin.end(type.map((t) => `${t}\n`).join("")); });
const till = async (f, ms = 5000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) if (await f()) return true; return false; };
try {
  const dan = await s.person("Dan"); await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Shed", emblem: "hut" });
  await dan.p.evaluate(async () => { const g = (await (await fetch("/api/me")).json()).groups[0].id, t = "<title>Kept & Safe</title><h1>secret plans</h1>", d = await (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g, files: [["index.html", t.length]] }) + "\n", t]) })).json(); await fetch("/api/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "draft.send", a: { id: d.id, look: d.look, group: g } }) }); });
  // ---- Email
  const lost = await s.person("Lost"); await lost.go("/signin"); await lost.press("I can't get in"); ok("without email, it says who to ask", await lost.sees("Ask whoever invited you") && !(await lost.text()).includes("Email me"));
  refuse = true; ok("wrong details aren't kept", (await admin(["email", "on"], "acc1", "cf-token", "", "me@example.com")).includes("still off")); refuse = false; ok("right ones are, once a test has gone", (await admin(["email", "on"], "acc1", "cf-token", "", "me@example.com")).includes("Sent.") && mails.length === 1);
  await lost.go("/signin"); await lost.press("I can't get in"); await lost.press("Email me a new password link"); ok("it needs an email first", await lost.sees("Add your email first"));
  await lost.fill("#sign-email", "nobody@example.com"); await lost.press("Email me a new password link"); ok("a stranger's email gets the same answer", await lost.sees("If there's a swif account with that email")); await sleep(300); ok("and no email", mails.length === 1);
  await lost.go("/signin"); await lost.press("I can't get in"); await lost.fill("#sign-email", " DAN@example.com "); if (process.env.SHOTS) await lost.shot("mail-ask"); await lost.press("Email me a new password link"); ok("Dan's gets one", await till(() => mails.length === 2) && mails[1].to === "dan@example.com" && mails[1].from.address === "hello@swif.localhost");
  const link = /http\S+\/signin\/\w+/.exec(mails[1].text)[0]; ok("asking changes nothing by itself", (await dan.ask("me")).in === true); ok("both kinds of letter have it", mails[1].html.includes(link));
  if (process.env.SHOTS) { await lost.p.setContent(mails[1].html); await lost.shot("mail-letter"); }
  await lost.go(new URL(link).pathname); ok("it asks for a new password straight away", await lost.sees("Choose a new password")); if (process.env.SHOTS) await lost.shot("mail-new"); const old = await s.person("Old"); await old.go("/signin"); await old.ask("signin", { email: "dan@example.com", pass: "a good long password" }); ok("until then the old one works", (await old.ask("me")).in === true);
  await lost.fill("#new-pass", "short"); await lost.press("Save and sign in"); ok("a short one won't do, and doesn't use up the link", await lost.sees("at least 8")); await lost.fill("#new-pass", "another long password"); await lost.press("Save and sign in"); ok("then he's in", await lost.sees("Kept & Safe") && !(await lost.text()).includes("Add your email")); ok("everywhere else is signed out", (await dan.ask("me")).in === false && (await old.ask("me")).in === false);
  ok("and only the new one works", !!(await old.ask("signin", { email: "dan@example.com", pass: "a good long password" })).error && !(await old.ask("signin", { email: "dan@example.com", pass: "another long password" })).error);
  const again = await s.person("Again"); await again.go(new URL(link).pathname); ok("the link works once", await again.sees("has been used"));
  { const x = []; for (let k = 0; k < 4; k++) x.push((await again.ask("forgot", { email: "dan@example.com" })).error ?? ""); ok("nobody can fill his inbox", x.filter(Boolean).length >= 2 && mails.length <= 4, JSON.stringify(x)); }
  // ---- Copies somewhere else
  const D = ["http://127.0.0.1:8852", "swif", "AKID", "s3cret"]; ok("a wrong bucket isn't kept", (await admin(["away", "on"], D[0], "nope", D[2], D[3])).includes("nothing changed")); const on = await admin(["away", "on"], ...D); ok("the right one is, and it says to keep the key", /On, from the next/.test(on) && on.includes("backup.key") && !kept.size, on);
  await admin(["backup", back]); mkdirSync(join(back, "apps", "own1"), { recursive: true }); writeFileSync(join(back, "apps/own1/2026-01-02.data"), "old saves"); let r = await admin(["away", "now", back]); ok("everything goes", /files sent, and the newest opens/.test(r) && kept.size >= 4, r);
  const all = Buffer.concat([...kept.values()]); ok("nobody there can read any of it", !["secret plans", "dan@example.com", "SQLite format", "\"name\":\"Dan\""].some((t) => all.includes(t))); ok("the key isn't there", !all.includes(readFileSync(join(home, ".swif/keys/backup.key"), "utf8").trim().slice(0, 20)));
  const had = sigs.length; await admin(["away", "now", back]); ok("only what's new goes the next time", !sigs.slice(had).some((x) => x.method === "PUT"), sigs.slice(had).filter((x) => x.method === "PUT").map((x) => x.url).join(" "));
  { // curl signs the same requests by itself, so this isn't only our own sums agreeing with each other.
    const picks = [sigs.find((x) => x.method === "PUT" && x.url.includes("blobs/")), sigs.find((x) => x.url.includes("continuation-token")), sigs.find((x) => x.method === "DELETE")]; const bad = [], curl = (a, o) => new Promise((y) => execFile("curl", a, o, () => y()));
    for (const x of picks) { writeFileSync(join(s.data, "body"), x.b); await curl( ["-sv", "-o", process.platform === "win32" ? "NUL" : "/dev/null", "-X", x.method, "--aws-sigv4", "aws:amz:auto:s3", "--user", "AKID:s3cret", "-H", `x-amz-date: ${x.h["x-amz-date"]}`, "-H", `x-amz-content-sha256: ${x.h["x-amz-content-sha256"]}`, ...(x.b.length ? ["-H", "content-type:", "--data-binary", `@${join(s.data, "body")}`] : []), `http://127.0.0.1:8852${x.url}`], {}); const c = sigs.at(-1); const sig = (h) => /Signature=(\w+)/.exec(h.authorization ?? "")?.[1]; if (sig(c.h) !== sig(x.h)) bad.push(`${x.method} ${x.url}\n ours ${x.h.authorization}\n curl ${c.h.authorization}`); }
    ok("curl signs them the same way", !bad.length, bad.join("\n")); }
  kept.set("swif-2020-01-01.db", Buffer.from("x")); await admin(["away", "now", back]); ok("very old days are cleared", !kept.has("swif-2020-01-01.db"));
  down = true; r = await admin(["away", "now", back]); ok("it says so when it can't", /503/.test(r), r.slice(0, 200)); down = false;
  // The computer is gone: all that's left is the key and the details.
  const live = join(s.data, "fresh"), other = (a, ...type) => new Promise((done) => { const c = execFile(process.execPath, ["server/admin.ts", ...a], { cwd: root, env: { ...process.env, SWIF_DATA: live, SWIF_SITE: s.site, USERPROFILE: home, HOME: home } }, (e, out, err) => done(out + err)); c.stdin.end(type.map((t) => `${t}\n`).join("")); });
  r = await other(["away", "get", got], ...D); ok("a new computer gets it all back", /with 1 person in it/.test(r), r); { const f = readdirSync(got).find((x) => x.endsWith(".db")), db = new DatabaseSync(join(got, f), { readOnly: true }), app = JSON.parse(db.prepare("select doc from apps").get().doc), h = db.prepare("select hash from files").get().hash; db.close(); ok("app, files and all", app.name === "Kept & Safe" && existsSync(join(got, "values.key")) && [...readdirSync(join(got, "blobs"))].some((d) => readdirSync(join(got, "blobs", d)).some((x) => (h.startsWith(x) || x === h || h.endsWith(x)) && readFileSync(join(got, "blobs", d, x)).includes("secret plans"))), app.name); }
  { const k = [...kept.keys()].find((x) => x.startsWith("blobs/")), v = kept.get(k), w = Buffer.from(v); w[20] ^= 1; kept.set(k, w); rmSync(got, { recursive: true }); r = await other(["away", "get", got], ...D); ok("one that's been changed isn't believed", /Unsupported state|authenticate/i.test(r), r.slice(0, 300)); kept.set(k, v); }
  { kept.set("../../evil.txt", kept.values().next().value); r = await other(["away", "get", got], ...D); ok("nor one that wants to land somewhere else", /Not a name|authenticate/i.test(r) && !existsSync(join(s.data, "..", "evil.txt")), r.slice(0, 200)); }
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 5).join("\n")); }
mailer.close(); store.close(); await s.end();
