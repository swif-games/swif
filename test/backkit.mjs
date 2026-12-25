// A swif with a box beside it, and sample apps that have a server part.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { linuxBox } from "./linux.mjs";
import { begin, ok, root, sleep } from "./kit.mjs";
export const SHOTS = process.env.SHOTS;
export const KEY = "only-for-this-test-only-for-this-test", dir = mkdtempSync(join(tmpdir(), "swif-box-"));
export const at = Number(process.env.BOX_AT);
/** SEALED=1 runs the apps the way they really run, sealed in Linux. Without it they're plain programs, which works on any computer. */
export const SEALED = !!process.env.SEALED;
const conf = { SWIF_BOX_IDLE: "1500", SWIF_BOX_ROOM: "3000000" };
export const linux = SEALED && await linuxBox({ port: at, net: at - 8579, key: KEY, env: conf });
const box = linux ? { kill() {} } : spawn(process.execPath, ["box/box.ts"], { cwd: root, env: { ...process.env, ...conf, SWIF_BOX_KEY: KEY, SWIF_BOX_UNSEALED: "only-for-testing", SWIF_BOX_DATA: dir, SWIF_BOX_PORT: String(at) } });
if (!linux) { box.stdout.on("data", () => {}); box.stderr.on("data", (d) => { if (!/ExperimentalWarning|trace-warnings/.test(String(d))) process.stderr.write(`[box] ${d}`); }); }
await sleep(700);
export const s = await begin(at - 1, { SWIF_BOX: `http://127.0.0.1:${at}`, SWIF_BOX_KEY: KEY, SWIF_JOBS_EVERY: "700" });
export const boxed = (path, method = "GET", key = KEY) => new Promise((done) => { const q = http.request({ host: "127.0.0.1", port: at, path, method, headers: { "x-box-key": key } }, (r) => { let b = ""; r.on("data", (d) => (b += d)); r.on("end", () => { let x = {}; try { x = JSON.parse(b); } catch {} done({ status: r.statusCode, ...x }); }); }); q.on("error", () => done({ status: 0 })); q.end(); });
export const up = (x, group, files, more = {}) => x.p.evaluate(async (group, files, more) => { const r = await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, tz: "America/New_York", files: files.map(([p, t]) => [p, new Blob([t]).size]), ...more }) + "\n", ...files.map(([, t]) => t)]) }); return { status: r.status, ...(await r.json()) }; }, group, files, more);
export const act = (x, op, a) => x.ask("do", { op, a });
export const app = (v, extra = "") => `import { createServer } from "node:http"; import { DatabaseSync } from "node:sqlite"; import { createHash } from "node:crypto";
const db = new DatabaseSync(process.env.DATA_DIR + "/votes.db"); db.exec("create table if not exists votes (film text, who text, unique (film, who))"); console.log("version ${v} is up");
${extra}
createServer(async (q, res) => { const say = (x, s = 200) => { res.writeHead(s, { "content-type": "application/json", "set-cookie": ["seen=1; Domain=swif.localhost", "__Host-swif=stolen; Path=/"] }); res.end(JSON.stringify(x)); };
  if (q.url === "/api/votes" && q.method === "POST") { let b = ""; for await (const d of q) b += d; db.prepare("insert or ignore into votes values (?, ?)").run(JSON.parse(b).film, q.headers["x-swif-user"]); return say({ ok: true }); }
  if (q.url === "/api/votes") return say({ v: "${v}", n: db.prepare("select count(*) n from votes where film <> 'job'").get().n, all: db.prepare("select count(*) n from votes").get().n, name: decodeURIComponent(q.headers["x-swif-name"] ?? ""), maker: q.headers["x-swif-maker"], id: q.headers["x-swif-user"], cookie: q.headers.cookie ?? "", box: Object.keys(q.headers).filter((k) => /box|cf-/.test(k)), secret: process.env.WEATHER_PASS ?? "" });
  if (q.url === "/api/out") { const go = async (u) => { try { const r = await fetch(u); return r.status + " " + (await r.text()).slice(0, 90); } catch (e) { return "no: " + (e.cause?.message ?? e.message); } }; return say({ listed: await go("http://localhost:1/"), other: await go("http://example.org/"), me: await go("http://127.0.0.1:${at}/ok"), web: await go("http://127.0.0.1/"), door: await go("http://192.168.1.1/") }); }
  if (q.url === "/jobs/tick" && q.headers["x-swif-job"]) { db.prepare("insert or ignore into votes values ('job', ?)").run(String(Date.now())); return say({}); }
  if (q.url === "/jobs/bad") { console.error("Error: the oven is off"); return say({}, 500); }
  if (q.url === "/boom") { setTimeout(() => { throw new Error("kaboom in votes"); }); return; }
  if (q.url === "/fill") { const { writeFileSync } = await import("node:fs"); writeFileSync(process.env.DATA_DIR + "/big", Buffer.alloc(4e6)); return say({}); }
  if (q.url === "/liar") { res.writeHead(409, { "x-box-says": "1" }); return res.end("not json"); }
  if (q.url === "/hello") { res.writeHead(200, { "content-type": "text/html" }); return res.end("<html><head><title>Hi</title></head><body>made by the server part</body></html>"); }
  res.writeHead(404); res.end("nothing"); }).on("upgrade", (q, sock) => { sock.write("HTTP/1.1 101 Switching Protocols\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\nSec-WebSocket-Accept: " + createHash("sha1").update(q.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64") + "\\r\\n\\r\\n"); const t = Buffer.from("hi " + decodeURIComponent(q.headers["x-swif-name"])); sock.write(Buffer.concat([Buffer.from([0x81, t.length]), t])); sock.on("error", () => {}); }).listen(process.env.PORT);`;
export const files = (v, conf = {}, extra) => [["public/index.html", `<title>Film Votes</title><h1>Page ${v}</h1>`], ["server.js", app(v, extra)], ["package.json", '{"type":"module"}'], ["swif.json", JSON.stringify({ server: "server.js", secrets: ["WEATHER_PASS"], ...conf })]];
export const http_ = http;
/** Dan's group, with Ana in it. */
export async function club() {
  const dan = await s.person("Dan"), ana = await s.person("Ana"); await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Film Club", emblem: "hut" }); await dan.go("/");
  const g = (await dan.ask("me")).groups[0].id, inv = (await act(dan, "group.invite", { group: g, who: ["Ana"] })).links[0]; await ana.go(`/j/${inv.code}`); await ana.newHere(); await ana.sees("Film Club");
  return { dan, ana, g };
}
export const open = async (x, name = "Film Votes") => { await x.go("/"); await x.press(new RegExp(`^Open ${name}`)); const f = await x.app(); await sleep(150); return f; };
export const api = (f, path, body) => f.evaluate(async (path, body) => { const r = await fetch(path, body ? { method: "POST", body: JSON.stringify(body) } : {}); const t = await r.text(); try { return { status: r.status, ...JSON.parse(t) }; } catch { return { status: r.status, t }; } }, path, body);
/** A page of its own for a try, the way swif opens one. */
export const tried = async (x, url) => { await x.go("/"); const h = await x.p.evaluateHandle((u) => { const f = document.createElement("iframe"); f.src = u; document.body.append(f); return f; }, url); await sleep(900); return h.asElement().contentFrame(); };
export async function done(...people) { for (const x of people) { await x.p.goto("about:blank"); x.errors.length = 0; } if (linux) await linux.end(); box.kill(); await sleep(300); try { rmSync(dir, { recursive: true, force: true }); } catch {} await s.end(); }
