// Tries a real key from Anthropic, OpenAI or Google, once for each job. It costs a few cents at most, and the key isn't kept. node test/key.mjs openai
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
// A swif of its own, with nobody in it, that's gone again afterwards.
const data = mkdtempSync(join(tmpdir(), "swif-key-")); process.env.SWIF_DATA = data; process.env.SWIF_SITE ??= "http://swif.localhost:8787";
const { db } = await import("../server/db.ts"), { companies, which, works } = await import("../server/company.ts"), ai = await import("../server/ai.ts"), w = await import("../server/world.ts"), { blob, putSet } = await import("../server/intake.ts");
process.on("exit", () => { try { db.close(); rmSync(data, { recursive: true, force: true }); } catch { console.log(`Couldn't clear up. Delete this folder: ${data}`); } });
process.on("SIGINT", () => process.exit(1));
const from = which(process.argv[2] ?? ""); if (!from) { console.log("Say which: node test/key.mjs anthropic, openai or google"); process.exit(1); }
const c = companies[from], line = createInterface({ input: process.stdin, output: new Writable({ write: (_d, _e, ok) => ok() }), terminal: !!process.stdin.isTTY, historySize: 0 });
line.on("SIGINT", () => process.exit(1));
process.stdout.write(`Paste a key from ${c.keys}, then press Enter. It won't show: `);
const key = await new Promise((ok) => { line.once("line", (t) => ok(t.trim())); line.once("close", () => ok("")); }); line.close(); console.log();
const bad = key ? await works(from, key) : "There's no key there."; if (bad) { console.log(bad); process.exit(1); }
console.log(`${c.name} takes the key.`); ai.use(from, key);
const page = `<!doctype html><title>Bin Day</title><h1>Whose turn is it?</h1><ul id="who"></ul><button id="done">Done</button><script>const who=["Rae","Dan","Mo"];let n=+(localStorage.turn||0);const show=()=>{document.querySelector("#who").innerHTML=who.map((w,i)=>"<li>"+(i===n%3?"<b>"+w+", tonight</b>":w)+"</li>").join("")};document.querySelector("#done").onclick=()=>{localStorage.turn=++n;show()};show()</script>`;
const me = w.newUser("Test"), set = putSet(me, new Map([["index.html", Buffer.from(page)]]));
let failed = 0;
for (const [job, go] of [["words", () => ai.words(me, "Bin Day", { set })], ["review", async () => { const r = await ai.review(me, "Bin Day", { set }); return `${r.text}. It thinks it's ${r.pick?.kind === "Game" ? "a game" : "an app"}, with ${r.pick?.together ? "shared" : "separate"} saves`; }], ["cover", async () => { const pic = await ai.cover(me, "Bin Day", "Shows whose turn it is for the bins", { set }, false), to = resolve(tmpdir(), `swif-cover-${from}.png`); writeFileSync(to, blob(pic.replace("/pic/", ""))); return `drawn, in ${to}`; }]]) {
  const t = Date.now(); try { console.log(`${job}, with ${c.usual[job]}: ${await go()} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { failed++; console.log(`${job}, with ${c.usual[job]}: didn't work. ${e.message}`); }
}
console.log(`That cost about $${ai.bill().reduce((n, b) => n + b.cost, 0).toFixed(4)}. The key wasn't kept.`); process.exit(failed ? 1 : 0);
