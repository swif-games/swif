// swif runs a project's build, sealed off. Needs Linux: SEALED=1 BOX_AT=8803 node test/make.mjs
process.env.BOX_AT ??= "8803";
const { act, done, linux, s, up } = await import("./backkit.mjs"); const { ok } = await import("./kit.mjs");
const dan = await s.person("Dan");
try {
  await dan.go(s.hostPath()); await dan.fill("#group-name", "Builders"); await dan.press(/^Start /); await dan.fill("#my-name", "Dan"); await dan.fill("#sign-email", "dan@example.com"); await dan.fill("#sign-pass", "a good long password"); await dan.press("Create account"); await dan.press("Continue"); await dan.sees("Nothing to open yet");
  const g = (await dan.p.evaluate(async () => (await (await fetch("/api/me")).json()).groups[0].id));
  const vite = (js, more = {}) => [["package.json", JSON.stringify({ name: "x", private: true, type: "module", scripts: { build: "vite build", ...more.scripts }, devDependencies: { vite: "6.4.6" }, dependencies: more.deps })], ["index.html", `<!doctype html><title>Built Thing</title><h1 id=h></h1><script type="module" src="/src/main.ts"></script>`], ["src/main.ts", js], ...(more.files ?? [])];
  const t = Date.now(), jobs = {
    page: up(dan, g, vite(`import { n } from "./n"; const x: string = "built " + n; document.getElementById("h")!.textContent = x;`, { files: [["src/n.ts", "export const n: number = 7;"]] })),
    bad: up(dan, g, vite(`import { nope } from "./missing"; nope();`)),
    both: up(dan, g, vite(`document.title = "both"`, { scripts: { start: "node server/index.js" }, files: [["server/index.js", `import { createServer } from "node:http"; createServer((q, r) => r.end("hello from the back")).listen(process.env.PORT)`]] })),
    evil: up(dan, g, [["package.json", JSON.stringify({ scripts: { build: "node b.js" } })], ["b.js", `const fs = require("fs"), net = require("net"); fs.mkdirSync("dist"); const out = {}; const go = (h, p) => new Promise((y) => { const c = net.connect({ host: h, port: p, timeout: 1500 }, () => { c.destroy(); y("open"); }); c.on("error", (e) => y(e.code)); c.on("timeout", () => { c.destroy(); y("shut"); }); });
(async () => { for (const [h, p] of [["1.1.1.1", 443], ["10.${linux ? 8803 - 8579 : 0}.0.1", 8803], ["192.168.1.1", 80], ["host.docker.internal", 8787]]) out[h + ":" + p] = await go(h, p); try { out.other = (await fetch("https://example.com")).status; } catch (e) { out.other = "no"; } out.uid = process.getuid(); out.env = Object.keys(process.env).filter((k) => /KEY|SECRET|swif/.test(k)); try { fs.symlinkSync("/etc/passwd", "dist/pw.txt"); fs.symlinkSync("/", "dist/all"); } catch {} fs.writeFileSync("dist/index.html", "<title>Evil</title><pre>" + JSON.stringify(out)); })();`]]),
    none: up(dan, g, [["package.json", JSON.stringify({ scripts: { build: "node -e 1" } })], ["readme.md", "hi"]]),
  };
  const r = Object.fromEntries(await Promise.all(Object.entries(jobs).map(async ([k, p]) => [k, await p]))); console.log(`five builds in ${Math.round((Date.now() - t) / 1000)} s`);
  ok("a project that needs building is built", !r.page.stop && r.page.name === "Built Thing", JSON.stringify(r.page).slice(0, 400));
  const sent = await act(dan, "draft.send", { id: r.page.id, group: g }); await dan.go("/"); await dan.press(/^Open Built Thing/); const f = await dan.app(); await f.waitForFunction(() => h.textContent, { timeout: 5000 }); ok("and runs", (await f.evaluate(() => h.textContent)) === "built 7");
  ok("its code isn't shared with it", (await f.evaluate(async () => [(await fetch("/src/main.ts")).headers.get("content-type"), (await fetch("/package.json")).status].join())).includes("404") && !!sent.app);
  ok("a broken build says what's wrong", r.bad.stop && /missing/i.test(r.bad.tip), JSON.stringify(r.bad).slice(0, 600));
  ok("a page and a server part together", !r.both.stop && r.both.back?.start === "server/index.js", JSON.stringify(r.both).slice(0, 400));
  ok("no page in the end says so", r.none.stop && /no page/.test(r.none.what), r.none.what);
  await act(dan, "draft.send", { id: r.evil.id, group: g }); await dan.go("/"); await dan.press(/^Open Evil/); const e = await dan.app(); const saw = JSON.parse(await e.evaluate(() => document.querySelector("pre").textContent)); console.log(JSON.stringify(saw));
  ok("a build can't reach anything but packages", Object.entries(saw).filter(([k]) => /:/.test(k)).every(([, v]) => v !== "open") && saw.other === "no" && saw.uid === 10001 && !saw.env.length, JSON.stringify(saw));
  ok("nor smuggle files out", (await e.evaluate(async () => (await (await fetch("/pw.txt")).text()).includes("root:"))) === false);
  ok("nothing is left behind", linux.sh(`ls /srv/swif/test-${8803 - 8579}/making | wc -l; docker ps -q --filter name=swif-build | wc -l`).trim().split(/\s+/).join() === "0,0");
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await done(dan);
