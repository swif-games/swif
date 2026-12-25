// One app doing its worst, and what the others notice of it. The box alone, with nothing sealed off and no browser.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
let good = 0; const bad = [], ok = (t, y, more = "") => { if (y) good++; else { bad.push(t); console.log("FAIL", t, String(more).slice(0, 600)); } }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "only-for-this-test-only-for-this-test", PORT = 8862 + Number(process.env.SHIFT ?? 0), dir = mkdtempSync(join(tmpdir(), "swif-sturdy-"));
// What a box leaves when it stops halfway through a copy
for (const d of ["in-own1", "out-own1", "data/own1.new", "data/own1", "snaps/own1/1.0.new", "snaps/own1/1.0"]) mkdirSync(join(dir, d), { recursive: true });
const env = { ...process.env, NODE_NO_WARNINGS: "1", SWIF_BOX_KEY: KEY, SWIF_BOX_UNSEALED: "only-for-testing", SWIF_BOX_DATA: dir, SWIF_BOX_PORT: String(PORT), SWIF_BOX_MOST: "3" };
const box = spawn(process.execPath, ["box/box.ts"], { cwd: resolve(import.meta.dirname, ".."), env }); let over = false, log = ""; box.on("exit", () => (over = true)); for (const x of [box.stdout, box.stderr]) x.on("data", (d) => (log += d)); for (let k = 0; k < 80 && !log.includes("The box is on"); k++) await sleep(100);
const ask = (path, { method = "GET", head = {}, body } = {}) => new Promise((done) => { const q = http.request({ host: "127.0.0.1", port: PORT, path, method, agent: false, timeout: 9000, headers: { "x-box-key": KEY, ...head } }, (r) => { let b = ""; r.on("data", (d) => (b += d)); r.on("end", () => done(`${r.statusCode} ${b}`)); r.on("error", () => done("cut")); }); q.on("upgrade", (r, s) => { s.on("error", () => {}); done("open"); }); q.on("error", (e) => done(e.message)); q.on("timeout", () => q.destroy(new Error("nothing came"))); q.end(body); });
const put = (set, js, by = "") => ask(`/set/${set}/node/${by}`, { method: "PUT", body: `${JSON.stringify({ files: [["server.js", Buffer.byteLength(js)]] })}\n${js}` });
const use = (keep, set, by, more) => (path, head) => ask(path, { head: { "x-box": Buffer.from(JSON.stringify({ app: keep, keep, by, set, lang: "node", start: "server.js", hosts: [], env: {}, ...more })).toString("base64url"), ...head } });
const odd = `const say = { "/none": "000", "/low": "099", "/high": "999", "/change": "101" }; require("net").createServer((s) => { s.on("error", () => {}); s.once("data", (d) => { const p = String(d).split(" ")[1]; s.end("HTTP/1.1 " + (say[p] ?? "200") + " X\\r\\n" + (p === "/change" ? "Connection: Upgrade\\r\\nUpgrade: x\\r\\n\\r\\n" : (p === "/trailer" ? "Trailer: x\\r\\n" : "") + "Content-Length: 2\\r\\n\\r\\nup")); }); }).listen(process.env.PORT)`;
const calm = `require("http").createServer((q, r) => r.end("hello")).on("upgrade", (q, s) => { s.on("error", () => {}); s.write("HTTP/1.1 101 X\\r\\nUpgrade: websocket\\r\\nConnection: Upgrade\\r\\n\\r\\n"); }).listen(process.env.PORT)`;
try {
  ok("half a copy doesn't stay behind", ["in-own1", "out-own1", "data/own1.new", "snaps/own1/1.0.new"].every((d) => !existsSync(join(dir, d))) && ["data/own1", "snaps/own1/1.0"].every((d) => existsSync(join(dir, d))));
  ok("both go in", /^200/.test(await put("odd", odd, "mal")) && /^200/.test(await put("calm", calm, "dan")));
  const o = use("odd1", "odd", "mal"), c = use("calm1", "calm", "dan"); await c("/"); ok("it works", (await o("/")) === "200 up");
  for (const p of ["/none", "/low", "/high", "/change"]) { const x = await o(p); ok(`an answer like ${p} only ends that request`, /^502 .*isn't one/.test(x) && !over && (await c("/")) === "200 hello", `${x} ${over}`); }
  ok("a harmless oddity gets through", (await o("/trailer")) === "200 up" && !over);
  // Three places, and one person with a window open in each
  await ask("/stop/odd1", { method: "POST" }); await ask("/stop/calm1", { method: "POST" }); const ws = { connection: "Upgrade", upgrade: "websocket" };
  for (const n of [1, 2, 3]) ok(`open window ${n}`, (await use(`mal${n}`, "calm", "mal")("/", ws)) === "open"); ok("they have every place", /"running":3/.test(await ask("/ok")));
  ok("somebody else still gets in", (await c("/")) === "200 hello"); ok("the one who has the most can't take that place back at once", /busy/.test(await use("mal4", "calm", "mal")("/")) && (await c("/")) === "200 hello");
  ok("a third person gets in too", (await use("ana1", "calm", "ana")("/")) === "200 hello" && /"running":3/.test(await ask("/ok")));
  ok("with one each, somebody new gets the quietest one's", (await use("eve1", "calm", "eve")("/")) === "200 hello"); ok("and somebody who has one already waits", /busy/.test(await use("mal5", "calm", "mal")("/")));
  // Many that start in the same moment don't all find the same place free
  const nine = Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => use(`rush${n}`, "calm", `r${n}`)("/"))); let most = 0, on = true; void nine.then(() => (on = false)); while (on) { most = Math.max(most, Number(/"running":(\d+)/.exec(await ask("/ok"))?.[1])); await sleep(15); }
  ok("nine that start together keep to the three places", most === 3 && (await nine).some((x) => x === "200 hello"), `${most} ${await nine}`);
  // A lost setting doesn't take the second kernel away
  const lost = await new Promise((done) => { const c = spawn(process.execPath, ["--input-type=module", "-e", `const { docker_ } = await import("./box/docker.ts"); await docker_().clean().then(() => console.log("started"), (e) => console.log(e.message));`], { cwd: resolve(import.meta.dirname, ".."), env: { ...env, SWIF_BOX_RUNTIME: "", PATH: "" } }); let t = ""; c.stdout.on("data", (d) => (t += d)); c.on("close", () => done(t)); }); ok("without gVisor's setting it won't start, and says what to write", /SWIF_BOX_RUNTIME=runsc/.test(lost), lost);
} catch (x) { ok(`it got to the end: ${x.message}`, false, x.stack); }
box.kill(); await sleep(400); try { rmSync(dir, { recursive: true, force: true }); } catch {}
console.log(`${good} good, ${bad.length} bad${bad.length ? `: ${bad.join("; ")}` : ""}`); process.exit(bad.length ? 1 : 0);
