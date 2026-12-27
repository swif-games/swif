// A card keeps its picture when the window changes shape for a moment, like on its way to another monitor. SHOTS=<folder> node test/cards.mjs
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8968), dan = await s.person("Dan"), act = (op, a) => dan.ask("do", { op, a });
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" }); await dan.go("/"); const g = (await dan.ask("me")).groups[0].id;
  const drawn = (as, w, h, hue) => dan.p.evaluate(async (as, w, h, hue) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = `hsl(${hue} 70% 60%)`; x.fillRect(0, 0, w, h); const b = await new Promise((y) => c.toBlob(y, "image/png")); return (await (await fetch(`/api/pic?as=${as}`, { method: "POST", headers: { "x-swif": "1" }, body: b })).json()).pic; }, as, w, h, hue);
  let hue = 0; for (const name of ["Kite", "Moss", "Plum", "Reef", "Tarn"]) {
    const d = await dan.p.evaluate(async (group, name) => { const html = `<title>${name}</title><h1>${name}</h1>`; return (await fetch("/api/upload", { method: "POST", headers: { "x-swif": "1" }, body: new Blob([JSON.stringify({ group, files: [["index.html", new Blob([html]).size]] }) + "\n", html]) })).json(); }, g, name);
    await act("draft.send", { id: d.id, group: g, name, note: "Race your friends", kind: "Game" }); const id = (await dan.ask("me")).items[g].find((i) => i.name === name).id; hue += 60; await act("app.edit", { app: id, pic: await drawn("cover", 900, 1200, hue), land: await drawn("landscape", 1200, 900, hue) }); }
  // Pictures take a moment to come. The browser lets go of the ones it isn't showing, as it does when swif has been open for a while.
  const cdp = await dan.p.createCDPSession(), forget = async () => { await cdp.send("Memory.simulatePressureNotification", { level: "critical" }); await cdp.send("HeapProfiler.collectGarbage"); await sleep(200); };
  await dan.p.setCacheEnabled(false); await dan.p.setRequestInterception(true); dan.p.on("request", (r) => setTimeout(() => r.continue().catch(() => {}), r.url().includes("/pic/") ? 120 : 0));
  const size = (width, height) => dan.p.setViewport({ width, height });
  /** Cards whose picture doesn't reach across them, or that are the wrong one for their shape. */
  const wrong = () => dan.p.evaluate(() => [...document.querySelectorAll(".wall > li")].flatMap((l) => { const i = l.querySelector(".pic"), r = i.getBoundingClientRect(), b = l.getBoundingClientRect(), n = l.querySelector(".name").getAttribute("aria-label"); return r.width < b.width * 0.6 || r.height < b.height * 0.6 || !i.naturalWidth ? [`${n} ${Math.round(r.width)}x${Math.round(r.height)} in ${Math.round(b.width)}x${Math.round(b.height)}`] : []; }));
  const narrow = [1306, 814], broad = [1900, 1000]; await size(...narrow); await dan.go("/"); await sleep(900); ok("every card has its picture", !(await wrong()).length, (await wrong()).join(", ")); await dan.shot("cards-1");
  const shape = () => dan.p.evaluate(() => document.querySelector(".wall > li:last-child .pic").getAttribute("src")), was = await shape(); await size(...broad); await sleep(700); ok("a wider card has its wider picture", (await shape()) !== was && !(await wrong()).length, (await wrong()).join(", ")); await size(...narrow); await sleep(700);
  for (const ms of [0, 30, 60, 200]) { await forget(); await size(...broad); await sleep(ms); await size(...narrow); await sleep(700); const w = await wrong(); ok(`and it's still there after ${ms} ms in another shape`, !w.length && (await shape()) === was, w.join(", ")); }
  await dan.shot("cards-2"); ok("nothing broke on the way", !dan.errors.length, dan.errors.join("; "));
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 5).join("\n")); }
await s.end();
