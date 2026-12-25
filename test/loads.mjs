// Loading page after page never gets stuck. node test/loads.mjs
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8860), m = await s.person("Renee"); await m.go("/"); await m.ask("begin", { name: "Renee", email: "renee@example.com", pass: "a good long password", group: "Game Night", emblem: "hut" });
const ids = await m.p.evaluate(async () => { const g = (await (await fetch("/api/me")).json()).groups[0].id, out = []; for (const n of ["One", "Two", "Three", "Four", "Five"]) { const t = `<title>${n}</title><h1>${n}</h1>`, d = await (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g, files: [["index.html", t.length]] }) + "\n", t]) })).json(); out.push((await (await fetch("/api/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "draft.send", a: { id: d.id, look: d.look, group: g } }) })).json()).app); } return out; });
const open = new Map(); m.p.on("request", (r) => open.set(r, Date.now())); for (const e of ["requestfinished", "requestfailed"]) m.p.on(e, (r) => open.delete(r));
let slow = 0, n = 0;
for (; n < 24; n++) { const t = Date.now(), done = await Promise.race([m.go(["/", "/share", `/a/${ids[n % 5]}`, "/yours"][n % 4]).then(() => true, () => false), sleep(4000).then(() => false)]); slow = Math.max(slow, Date.now() - t); if (!done) { console.log("stuck at", n, [...open].map(([r, t]) => `${r.method()} ${r.url().slice(-60)} ${Date.now() - t}ms`)); break; } }
await m.p.goBack(); ok("going back to one brings it to life", await m.p.evaluate(async () => { const n = document.body.innerText; return n.length > 20; }));
ok("24 pages in a row all load", n === 24, `${n}`); ok("none is slow", slow < 2500, `${slow} ms`);
await s.end();
