// Projects too big for one request: in pieces, over a line that drops, and without what the app doesn't use. SIZE=<MB> node test/big.mjs
import { execFile } from "node:child_process";
import { createHash, randomFillSync } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8878), MB = Number(process.env.SIZE ?? 130), sum = (b) => createHash("sha256").update(b).digest("hex"), kept = (b) => existsSync(join(s.data, "blobs", sum(b).slice(0, 2), sum(b)));
const dir = join(s.data, "proj"), home = join(s.data, "home"); mkdirSync(join(dir, "dist"), { recursive: true }); mkdirSync(home, { recursive: true });
// This also cuts the line in the middle of the second piece, and loses the answer to the third.
writeFileSync(join(s.data, "line.mjs"), `import dns from "node:dns";const real=dns.lookup;dns.lookup=(h,o,f)=>/localhost$/.test(h)?((typeof o==="function"?o:f)(null,...(o.all?[[{address:"127.0.0.1",family:4}]]:["127.0.0.1",4]))):real(h,o,f);let n=0;const was=fetch;globalThis.fetch=async(u,o)=>{if(!process.env.CUT||!String(u).includes("piece?up"))return was(u,o);n++;if(n===2)throw new Error("cut");const r=await was(u,o);if(n===4){await r.text();throw new Error("cut");}return r;};`);
const run = (args, more = {}) => new Promise((done) => execFile(process.execPath, ["--import", pathToFileURL(join(s.data, "line.mjs")).href, "swif.mjs", ...args], { cwd: dir, env: { ...process.env, USERPROFILE: home, HOME: home, CLAUDECODE: "1", SWIF_WAIT: "25", SWIF_OPEN: "say", ...more } }, (e, out, err) => done({ code: e?.code ?? 0, out: out + err })));
const write = (p, t) => writeFileSync(join(dir, p), t), junk = (mb) => randomFillSync(Buffer.alloc(Math.round(mb * 1e6)));
const dan = await s.person("Dan"); await dan.go("/");
try {
  await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Shed", emblem: "hut" }); await dan.go("/");
  writeFileSync(join(dir, "swif.mjs"), await dan.p.evaluate(async () => (await fetch("/swif.mjs")).text()));
  const world = junk(MB - 12), song = junk(12); write("dist/index.html", "<title>Big World</title><canvas></canvas><script>fetch('world.bin')</script>"); write("dist/world.bin", world); write("dist/old-song.wav", song);
  const going = run(["push", "--about", "Drive round a big island"]); let wait; for (let k = 0; k < 100 && !wait; k++) { await sleep(100); try { wait = Object.values(JSON.parse(readFileSync(join(home, ".swif/sign-in.json"), "utf8")))[0].wait; } catch {} }
  await dan.letIn(wait); let r = await going;
  ok("a file nothing loads is named before anything's sent", r.code !== 0 && r.out.includes("Nothing was sent yet") && r.out.includes("old-song.wav") && !r.out.includes("world.bin") && !kept(world), r.out);
  r = await run(["push", "--anyway", "--group", "nowhere"]); ok("the wrong group is heard before it's sent", r.code !== 0 && r.out.includes("no group called nowhere") && !/ of \d+ MB/.test(r.out), r.out);
  rmSync(join(dir, "dist/old-song.wav")); let worst = 0, on = true; const watch = (async () => { while (on) { const t = performance.now(); await fetch(`http://127.0.0.1:${new URL(s.site).port}/healthz`).catch(() => {}); worst = Math.max(worst, performance.now() - t); await sleep(20); } })();
  let t = performance.now(); r = await run(["push", "--about", "Drive round a big island"], { CUT: "1" }); on = false; await watch; console.log(`  ${MB} MB in ${((performance.now() - t) / 1000).toFixed(1)} s, and everybody else waited ${Math.round(worst)} ms at most`);
  ok("a big project gets there over a line that drops", r.code === 0 && r.out.includes("Big World is ready") && / of \d+ MB/.test(r.out), r.out); ok("every byte of it", kept(world)); ok("and nothing's left lying around", readdirSync(join(s.data, "coming")).length === 0);
  ok("what one request can carry still goes in one", (write("dist/world.bin", song), r = await run(["push"]), r.code === 0 && !/ of \d+ MB/.test(r.out)), r.out);
  // Somebody else, or somebody careless.
  const eve = await s.person("Eve"); await eve.go("/"); await eve.ask("begin", { name: "Eve", email: "eve@example.com", pass: "a good long password", group: "Den", emblem: "cat" });
  const ask = async (path, body, key, raw) => { const r = await fetch(`${s.site}/api/${path}`, { method: "POST", headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), ...(raw ? {} : { "content-type": "application/json" }) }, body: raw ? new Uint8Array(raw) : JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
  const keyFor = async (x) => { const a = await ask("agent/start", { label: "Test", helper: 10 }); await x.ask("agree", { code: a.code, word: a.word }); return (await ask("agent/poll", { poll: a.poll })).key; }, keys = { Dan: await keyFor(dan), Eve: await keyFor(eve) }, id = "a".repeat(24);
  const piece = (x, q, n, key = keys[x.name]) => (typeof n === "number" ? ask(`agent/piece${q}`, null, key, n) : ask(`agent/piece${q}`, n, key));
  ok("strangers can't send any", [401, 403].includes((await piece(eve, "", { size: 5, project: id }, "nope")).status));
  { const t = await piece(dan, "", { size: 500e6 + 1, project: id }); ok("too big is too big", t.error?.includes("up to 500 MB"), JSON.stringify(t)); }; ok("nonsense is refused", (await piece(dan, "", { size: "lots", project: id })).status >= 400);
  const { up } = await piece(dan, "", { size: 1000, project: id }); ok("nobody else can add to it", (await piece(eve, `?up=${up}&from=0`, 600)).status === 410); ok("a piece that comes twice counts once", (await piece(dan, `?up=${up}&from=0`, 600)).got === 600 && (await piece(dan, `?up=${up}&from=0`, 600)).got === 600);
  const early = (await ask(`agent/push?up=${up}`, {}, keys.Dan)).status; ok("half of one isn't used", early >= 400); ok("more than it said is refused", (await piece(dan, `?up=${up}&from=600`, 600)).status >= 400 && (await piece(dan, `?up=${up}&from=600`, 400)).status === 410);
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
