// A real swif of its own for one test, on its own port with its own empty data, and real browsers to use it with.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import http from "node:http";
import dns from "node:dns";
import puppeteer from "puppeteer-core";

const real = dns.lookup;
const at = (h) => (/\.localhost$/.test(h) ? "127.0.0.1" : undefined);
dns.lookup = (h, o, f) => (at(h) ? ((typeof o === "function" ? o : f)(null, ...((typeof o === "object" && o.all) ? [[{ address: at(h), family: 4 }]] : [at(h), 4]))) : real(h, o, f));
export const root = resolve(import.meta.dirname, "..");
const chrome = process.env.CHROME ?? { win32: "C:/Program Files/Google/Chrome/Application/chrome.exe", darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" }[process.platform] ?? "/usr/bin/google-chrome";
let good = 0; const bad = [];
export const ok = (what, yes, more = "") => { if (yes) good++; else { bad.push(what); console.log("FAIL", what, more); } };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** How it went, and the end of it. */
export const done = () => { console.log(`${good} good, ${bad.length} bad${bad.length ? `: ${bad.join("; ")}` : ""}`); process.exit(bad.length ? 1 : 0); };
/** `SHIFT` moves every port along, so two copies of swif can be tested at once. */
export async function begin(port, env = {}) {
  port += Number(process.env.SHIFT ?? 0);
  // With a site of its own already up, it's used as it is.
  const { SITE, FRONT, ...more } = env; env = more;
  const data = mkdtempSync(join(tmpdir(), "swif-test-")), site = SITE ?? `http://swif.localhost:${port}`;
  const all = { ...process.env, PORT: String(port + (FRONT ? 1 : 0)), SWIF_DATA: data, SWIF_SITE: site, SWIF_TESTS: "1", NODE_NO_WARNINGS: "1", ...env };
  const server = SITE ? undefined : spawn(process.execPath, ["server/main.ts"], { cwd: root, env: all, stdio: ["ignore", "pipe", "pipe"] });
  process.once("exit", () => server?.kill());
  let log = SITE ? "swif is on" : ""; server?.stdout.on("data", (d) => (log += d)); server?.stderr.on("data", (d) => { log += d; if (!/ExperimentalWarning/.test(String(d))) process.stderr.write(`[server] ${d}`); });
  for (let k = 0; k < 100 && !log.includes("swif is on"); k++) await sleep(100);
  // With FRONT there's something in between, like the tunnel. For whoever is in `cut` it says swif isn't there, the way Cloudflare does.
  const cut = new Set(), open = new Set();
  if (FRONT) await new Promise((y) => http.createServer((q, r) => {
    const who = q.headers["x-test-who"]; if (cut.has(who)) { q.resume(); r.writeHead(530, { "content-type": "text/plain" }); return void r.end("error code: 1033"); }
    const up = http.request({ host: "127.0.0.1", port: port + 1, method: q.method, path: q.url, headers: q.headers, agent: false }, (a) => { r.writeHead(a.statusCode, a.headers); a.on("error", () => r.destroy()); a.pipe(r); }), o = { who, end: () => { up.destroy(); r.destroy(); } };
    open.add(o); r.on("close", () => { open.delete(o); up.destroy(); }); up.on("error", () => r.destroy()); q.pipe(up);
  }).listen(port, "127.0.0.1", y).unref());
  const lose = (who, on = true) => { if (!on) return void cut.delete(who); cut.add(who); for (const o of open) if (o.who === who) o.end(); };
  // A server has no mouse, and Chrome hides what only shows on hover there. This says there is one.
  const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ["--no-first-run", "--mute-audio", "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4"] });
  const people = [];
  const inside = (f) => { const d = new DatabaseSync(join(data, "swif.db")); try { d.exec("pragma busy_timeout = 4000"); return f(d); } finally { d.close(); } };
  /** Where somebody goes to become the host, as the installer would say it. */
  const hostPath = () => { const code = randomBytes(16).toString("hex"); inside((d) => d.prepare("insert into settings values ('hostlink', ?) on conflict (k) do update set v = excluded.v").run(JSON.stringify([createHash("sha256").update(code).digest("hex"), Date.now() + 6e5]))); return `/host/${code}`; };
  /** Several strangers can each start with a group of their own here. The first of them stays the host, who lets friends start plenty. */
  async function starts(send) { const was = inside((d) => d.prepare("select v from settings where k = 'host'").get()?.v), out = await send(hostPath().slice(6)); inside((d) => { const put = d.prepare("insert into settings values (?, ?) on conflict (k) do update set v = excluded.v"); if (was) put.run("host", was); put.run("friends", "20"); }); return out; }
  /** Somebody at a computer of their own. */
  async function person(name) {
    const ctx = await browser.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: 1280, height: 860 }); if (FRONT) await p.setExtraHTTPHeaders({ "x-test-who": name });
    // On Windows, wherever the test runs, unless it says otherwise.
    await p.setUserAgent((await browser.userAgent()).replace(/\([^)]*\)/, "(Windows NT 10.0; Win64; x64)"));
    await ctx.overridePermissions(site, ["clipboard-read", "clipboard-write", "clipboard-sanitized-write"]);
    const errors = []; p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    const x = {
      p, name, errors, ctx,
      /** Goes there, and waits until swif has something on the page. */
      go: async (path) => { const r = await p.goto(site + path, { waitUntil: "load" }); await p.waitForFunction(() => !document.querySelector("#app") || document.querySelector(".screen > :is(.app, .content)"), { timeout: 4000 }).catch(() => {}); return r; },
      text: () => p.evaluate(() => document.body.innerText),
      sees: async (t, ms = 6000) => { const end = Date.now() + ms; for (;;) { const now = (await p.evaluate(() => document.body.innerText).catch(() => "")).replace(/\u00a0/g, " "); if (t instanceof RegExp ? t.test(now) : now.toLowerCase().includes(String(t).toLowerCase())) return true; if (Date.now() > end) return false; await sleep(80); } },
      press: async (t, within = "") => { const h = await p.waitForFunction((t, within) => { const re = new RegExp(t, "i"); return [...document.querySelectorAll(`${within} :is(button, a, [role=menuitem], [role=menuitemradio], summary)`)].find((b) => !b.disabled && b.offsetParent && !b.closest("[inert]") && (re.test(b.innerText.trim()) || re.test(b.getAttribute("aria-label") ?? ""))); }, { timeout: 6000 }, t instanceof RegExp ? t.source : `^${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, within).catch(() => { throw new Error(`${name} couldn't find a button: ${t}`); }); await h.asElement().evaluate((b) => b.click()); await sleep(120); },
      fill: async (sel, v) => { await p.waitForSelector(sel, { timeout: 6000 }); await p.$eval(sel, (e) => { e.focus(); e.select?.(); }); await p.keyboard.press("Backspace"); if (v) await p.type(sel, v); },
      /** Joins from an invite that's open, as somebody who's never used swif. The name is the link's, unless there's another. */
      newHere: async (n) => { await x.press("I'm new here"); if (n) await x.fill("#invite-name", n); await x.press(/^Join /); },
      /** Says yes to an AI that's asking, with the letters it was given. `wait` is what the helper keeps while it does. */
      letIn: async (wait) => { await x.go(new URL(wait.url).pathname); await x.fill("#word", wait.word); await x.press("Yes, let it in"); },
      copied: () => p.evaluate(() => navigator.clipboard.readText()),
      shot: (f) => p.screenshot({ path: join(process.env.SHOTS ?? tmpdir(), `${f}.png`) }),
      /** The app that's open, from the inside. */
      app: async () => { for (let k = 0; k < 60; k++) { const f = p.frames().find((f) => f !== p.mainFrame() && f.url().startsWith("http") && !f.url().includes("/__swif/")); if (f) return f; await sleep(100); } throw new Error(`${name} has no app open`); },
      /** Ask the server directly, as this person's browser. */
      ask: async (path, body) => { const o = path === "do" && body.op === "draft.send" && body.a && !("look" in body.a) ? await x.ask("draft", { id: body.a.id }) : undefined; if (o?.look) body = { ...body, a: { ...body.a, look: o.look } }; if (path === "do" && /^app\.(approve|allow)$/.test(body.op) && !("look" in body.a)) body = { ...body, a: { ...body.a, look: Object.values((await x.ask("me")).items).flat().find((i) => i.id === body.a.app)?.versions[0].look } }; return (path === "begin" && !SITE && !body.code ? starts((code) => x.ask(path, { ...body, code })) : p.evaluate(async (path, body) => { const r = await fetch(`/api/${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}); return { status: r.status, ...(await r.json()) }; }, path, body)); },
    };
    /** Puts these files in front of them to look over, as a link they added would be. */
    x.look = async (files, { folder, of } = {}) => {
      // From a page that isn't swif's own, so nothing there writes over it on the way out.
      await x.go("/swif.mjs");
      const d = await p.evaluate(async (files, folder, of) => {
        const me = await (await fetch("/api/me")).json(), g = of ? me.groups.find((g) => (me.items[g.id] ?? []).some((i) => i.id === of)) : me.groups[0], b = files.map(([n, t]) => [n, new Blob([t])]);
        const d = await (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g.id, folder, of, files: b.map(([n, t]) => [n, t.size]) }) + "\n", ...b.map(([, t]) => t)]) })).json();
        sessionStorage.setItem("draft", JSON.stringify({ me: me.me, group: g.id, of: of ?? null, d: { ...d, phase: "ready", to: g.members.filter((w) => w !== me.me), mine: false, first: null } })); return d;
      }, Array.isArray(files) ? files : Object.entries(files), folder, of);
      await x.go("/share"); return d;
    };
    people.push(x); return x;
  }
  async function end() {
    for (const x of people) ok(`${x.name}'s page had no errors`, !x.errors.length, x.errors.slice(0, 3).join(" | "));
    await browser.close(); server?.kill(); await sleep(200);
    try { rmSync(data, { recursive: true, force: true }); } catch {}
    done();
  }
  return { site, port, data, env: all, person, end, hostPath, lose, log: () => log };
}
