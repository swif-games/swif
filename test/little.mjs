// Groups with only a few things in them, the icon that goes beside an app's name, and what only its maker sees. SHOTS=<folder> node test/little.mjs
import { deflateSync, crc32 } from "node:zlib";
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8877), m = await s.person("Mia"); await m.go("/"); await m.ask("begin", { name: "Mia", email: "mia@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" });
const g = (await m.ask("me")).groups[0].id, act = (x, op, a) => x.ask("do", { op, a }), page = (t, more = "") => `<title>${t}</title><h1>${t}</h1>${more}`;
/** A plain picture of one size. */
function png(w, h) { const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), 4 + b.length); return o; }, head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(Buffer.alloc((1 + w * 3) * h, 90))), part("IEND", Buffer.alloc(0))]).toString("base64"); }
const pic = (x, as, w, h) => x.p.evaluate(async (b, as) => (await (await fetch(`/api/pic?as=${as}`, { method: "POST", body: Uint8Array.from(atob(b), (c) => c.charCodeAt(0)) })).json()).pic, png(w, h), as);
async function share(x, name, o = {}) {
  const d = await x.p.evaluate(async (html, group, of) => (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, of, files: [["index.html", new Blob([html]).size]] }) + "\n", html]) })).json(), page(name, o.more), g, o.of);
  return (await act(x, "draft.send", { id: d.id, group: g, name, note: o.note ?? "One line", ...o.pics })).app;
}
/** Every tile on the shelf: how wide, and how many rows they make. */
const shelf = async (x = m) => { await x.go("/"); await x.p.waitForSelector(".shelf li"); await sleep(700); return x.p.evaluate(() => { const r = [...document.querySelectorAll(".shelf .cover")].map((e) => e.getBoundingClientRect()); return { n: r.length, w: Math.round(r[0].width), rows: new Set(r.map((b) => Math.round(b.top))).size, right: Math.max(...r.map((b) => b.right)), top: r[0].top, foot: Math.max(...r.map((b) => b.bottom)) }; }); };
const beside = (sel) => m.p.evaluate((sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return b && { left: b.left, top: b.top }; }, sel);
const letter = (x, sel) => x.p.evaluate((sel) => [...document.querySelectorAll(`${sel} .appicon`)].map((e) => e.dataset.letter ?? (e.style.getPropertyValue("--art").includes("/pic/") ? "own" : "none")), sel);
try {
  // Dead ends have a way on, and something it can't take leaves the place to try another.
  await m.go("/j/abcdefgh2345"); ok("a dead link has a way on", await m.sees("doesn't work")); await m.press("Go to swif"); ok("and it leads home", await m.sees("Nothing to open yet"));
  await m.go("/share"); await m.sees("Share something"); await m.look([["notes.txt", "hello"]]); await m.sees("can't take this one"); await m.shot("l1-refused"); ok("something it can't take leaves the place to try another", await m.sees("Or add a link") && !!(await m.p.$("#share-link")));
  // One thing, and nobody to show it to.
  await m.look([["index.html", page("The Bin Day")]]); await m.sees("One line about it"); await m.press(/^Add to Flat 4/); ok("sharing it says so", await m.sees("The Bin Day is live") && await m.sees("Nobody else is in Flat 4 yet")); await sleep(900); await m.shot("l2-live");
  const bin = Object.values((await m.ask("me")).items).flat()[0].id; let l = await shelf(), b = await beside(".bring"); await m.shot("l3-one"); ok("one thing gets the room", l.n === 1 && l.w > 480, JSON.stringify(l)); ok("with an invite under it", b && b.top > l.foot, JSON.stringify([l, b]));
  const code = (await act(m, "group.invite", { group: g, who: ["Sam"] })).links[0].code, y = await s.person("Sam"); await y.go(`/j/${code}`); await y.ask("join", { code, name: "Sam" }); await y.go("/");
  l = await shelf(); b = await beside(".wishes"); ok("with a friend in, the wish list sits there", b && b.top > l.foot && !(await m.p.$(".bring")), JSON.stringify([l, b]));
  const wheel = await share(y, "Chore Wheel", { pics: { pic: await pic(y, "cover", 480, 640), icon: await pic(y, "icon", 200, 200) } }); l = await shelf(); await m.shot("l4-two"); ok("two share the room", l.n === 2 && l.rows === 1 && l.w > 250, JSON.stringify(l)); ok("newest first, and whose", (await m.p.$$eval(".wall .who", (b) => b.map((e) => e.innerText.trim()))).join("|") === "By Sam, just now|By you, just now", await m.p.$$eval(".wall .who", (b) => b.map((e) => e.innerText).join("|"))); const two = l.w;
  await share(m, "Dice Jail"); l = await shelf(); await m.shot("l5-three"); ok("three share the wall", l.n === 3 && l.rows === 2 && l.w > 250, JSON.stringify(l)); await share(m, "Tea Timer"); l = await shelf(); ok("so do four", l.n === 4 && l.rows === 2, JSON.stringify(l)); await share(m, "Which Film"); l = await shelf(); await m.shot("l6-five"); ok("and five", l.n === 5 && l.rows === 2, JSON.stringify(l));
  await m.p.setViewport({ width: 1920, height: 1000 }); const big = await shelf(); ok("a bigger window never makes them smaller", big.w >= l.w && big.rows === 2, JSON.stringify([l, big, two]));
  // Its icon, or its letter.
  await act(y, "app.note", { app: bin, text: "It's Thursday" }); await act(y, "app.note", { app: wheel, text: "Your go" }); await m.go("/"); await m.sees("Since you were last here"); await sleep(400); await m.shot("l7-news"); const seen = await letter(m, ".news"); ok("an app with no icon gets its letter, and never The's", seen.includes("B") && !seen.includes("T"), seen.join()); ok("one with an icon gets that", seen.includes("own"), seen.join());
  await m.go(`/a/${bin}`); await m.press("Share a new version"); await m.sees("Update The Bin Day"); ok("the update page says which app", (await letter(m, ".head")).join() === "B");
  // Its cover across the top is never drawn bigger than it is.
  const real = () => m.p.evaluate(async () => { const i = document.querySelector("header .own"); await i.decode(); const r = i.getBoundingClientRect(); return { w: r.width, h: r.height, nw: i.naturalWidth, nh: i.naturalHeight, off: Math.round(innerWidth - r.right) }; });
  for (const w of [1280, 1920]) { await m.p.setViewport({ width: w, height: 900 }); await m.go(`/a/${wheel}`); await m.p.waitForSelector("header .own"); await sleep(400); const r = await real(); ok(`at ${w} a cover keeps its size, on the right`, Math.max(r.w / r.nw, r.h / r.nh) <= 1.001 && r.off <= 1, JSON.stringify(r)); }
  await m.p.setViewport({ width: 1280, height: 860 });
  // Its link: a friend has it on the page, and its maker in Manage.
  ok("a friend finds the link on its page", await m.sees("Link to it")); await m.go(`/a/${bin}`); await m.sees("Who can open it"); ok("its maker doesn't, there", !(await m.sees("Link to it", 400))); ok("one quiet version isn't a list", !(await m.p.evaluate(() => [...document.querySelectorAll("h2")].some((h) => h.innerText === "Versions"))));
  await m.press(/^Manage /); await sleep(700); await m.press("Copy link", ".manage"); await sleep(300); await m.shot("l8-manage"); ok("Manage has it", (await m.copied()).endsWith(`/a/${bin}`), await m.copied());
  ok("the bar says whose page it is once the picture's gone", await m.p.evaluate(async () => { const e = document.querySelector(".content"); e.scrollTo(0, e.scrollHeight); await new Promise((r) => setTimeout(r, 400)); return document.querySelector(".actions .now")?.innerText.includes("The Bin Day") && document.querySelector(".actions").offsetHeight < 80; }));
  // Who hasn't said yes to a new version is for its maker.
  await share(m, "The Bin Day", { of: bin, note: "It knows where you are", more: "<script>if(0)navigator.geolocation.getCurrentPosition(()=>{})</script>" }); await m.go(`/a/${bin}`); ok("its maker sees who hasn't allowed it", await m.sees("hasn't allowed 1.1 yet"));
  const z = await s.person("Zoe"), c2 = (await act(m, "group.invite", { group: g, who: ["Zoe"] })).links[0].code; await z.go(`/j/${c2}`); await z.ask("join", { code: c2, name: "Zoe" }); await z.go(`/a/${bin}`); ok("friends don't", await z.sees("Who can open it") && !(await z.sees("hasn't allowed", 600))); await y.go(`/a/${bin}`); ok("they're only asked for themselves", await y.sees("needs your permission") && !(await y.sees("hasn't allowed", 400)));
} catch (e) { await m.shot("l-stuck"); ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
