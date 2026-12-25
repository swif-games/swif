// Every page in the library starts at the same left edge. SHOTS=<folder> node test/edges.mjs
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8865), m = await s.person("Dan"); await m.go("/"); await m.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Reed Shed", emblem: "hut" });
const id = await m.p.evaluate(async () => { const g = (await (await fetch("/api/me")).json()).groups[0].id, t = "<title>Tally</title><h1>1</h1>", d = await (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g, files: [["index.html", t.length]] }) + "\n", t]) })).json(); return (await (await fetch("/api/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "draft.send", a: { id: d.id, look: d.look, group: g } }) })).json()).app; });
for (const w of [1280, 1600, 1920]) { await m.p.setViewport({ width: w, height: 900 }); const at = {};
  for (const [n, path, sel] of [["library", "/", ".pad"], ["app", `/a/${id}`, ".grid"], ["share", "/share", ".share"], ["yours", "/yours", ".yours"]]) { await m.go(path); await m.p.waitForSelector(`.content ${sel}`); await sleep(350); at[n] = await m.p.evaluate((sel) => { const e = document.querySelector(`.content ${sel}`); return Math.round(e.getBoundingClientRect().left + parseFloat(getComputedStyle(e).paddingLeft)); }, sel); if (process.env.SHOTS && w === 1600) await m.shot(`edge-${n}`); }
  ok(`same left edge at ${w}`, new Set(Object.values(at)).size === 1, JSON.stringify(at)); }
await s.end();
