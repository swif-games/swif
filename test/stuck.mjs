// swif writes down when it was stuck, and with what. node test/stuck.mjs
import { spawn } from "node:child_process"; import { done, ok, root } from "./kit.mjs";
const at = JSON.stringify(`file:///${root.replace(/\\/g, "/")}/server/stuck.ts`);
const run = (code) => new Promise((y) => { const c = spawn(process.execPath, ["--input-type=module", "-e", `import { during, keepWatch } from ${at}; const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms), work = (ms) => { const t = Date.now(); while (Date.now() - t < ms); }; keepWatch(); await sleep(900); ${code} await sleep(1200); process.exit(0);`], { env: { ...process.env, NODE_NO_WARNINGS: "1" } }); let o = ""; c.stdout.on("data", (d) => (o += d)); c.stderr.on("data", (d) => (o += d)); c.on("close", () => y(o.trim())); });
const [waits, works, short, many, plain] = await Promise.all([
  run(`during("clearing out", () => { during("select something", () => wait(1500)); wait(300); });`), run(`during("thinking", () => work(1800));`), run(`during("a moment", () => wait(400));`),
  run(`during("lots", () => { for (let k = 0; k < 90; k++) during("a little thing", () => wait(20)); });`), run(`wait(1500);`)]);
const of = (x) => Number(/working for ([\d.]+) s/.exec(x)?.[1]);
ok("it says it was stuck, once", waits.split("\n").length === 1 && /^\S+Z STUCK for \d+\.\d s/.test(waits), waits); ok("with what, and what that was doing", /It was at: clearing out \(\d+\.\d s\)\. In there: select something \(\d+\.\d s\)$/.test(waits), waits);
ok("waiting isn't working", of(works) - of(waits) > 0.3, `${waits} | ${works}`); ok("something beside it wasn't held up", /wasn't held up/.test(waits), waits);
ok("a moment isn't worth saying", short === "", short); ok("many little things add up", /In there: a little thing \(\d+\.\d s, 90 times\)/.test(many), many); ok("and when it can't tell with what, it says so", /It wasn't at anything that's followed$/.test(plain), plain);
done();
