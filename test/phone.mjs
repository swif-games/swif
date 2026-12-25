// A friend joins on a phone: the app fits, feedback fits, and Back lands in the library. SHOTS=<folder> node test/phone.mjs
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8858), dan = await s.person("Dan"); await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Friday Film Club", emblem: "hut" });
const code = await dan.p.evaluate(async () => {
  const g = (await (await fetch("/api/me")).json()).groups[0].id, act = async (op, a) => (await fetch("/api/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op, a }) })).json(), ids = [];
  for (const n of ["Movie Votes", "Who's Bringing What This Friday Night"]) { const t = `<title>${n}</title><h1>${n}</h1>`, d = await (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g, files: [["index.html", t.length]] }) + "\n", t]) })).json(); ids.push([n, (await act("draft.send", { id: d.id, look: d.look, group: g })).app]); }
  return { ids, link: (await act("group.invite", { group: g, who: ["Marcus"], thing: ids[0][1] })).links[0].code };
});
const link = code.link;
const m = await s.person("Marcus"); await m.p.setViewport({ width: 360, height: 640 }); await m.go("/healthz"); await m.go(`/j/${link}`); await m.sees("Have an account on swif.localhost?"); await sleep(400); await m.shot("1-invite");
const box = (sel) => m.p.evaluate((sel) => { const r = [...document.querySelectorAll(sel)].find((e) => e.offsetParent || e.getClientRects().length)?.getBoundingClientRect(); return r && { l: r.left, t: r.top, r: r.right, b: r.bottom, h: r.height, w: r.width }; }, sel);
ok("the invite says it opens right there", await m.sees(/opens right here/i, 500));
await m.newHere(); await m.app(); await sleep(500); await m.shot("2-open");
let b = await box(".win header"); ok("the bar is one row", b.h < 60, JSON.stringify(b));
await m.press(/^Give feedback/, ".win"); await sleep(300); await m.shot("3-feedback"); b = await box(".tellbox"); ok("feedback fits the phone", b.l >= 0 && b.r <= 360 && b.b <= 640, JSON.stringify(b)); await m.press("Close", ".tellbox"); await sleep(300);
await m.p.goBack().catch(() => {}); await sleep(700); await m.shot("4-back"); ok("Back lands in the library", !(await box(".win")) && (await m.sees("Friday Film Club", 1500)), m.p.url());
ok("nothing scrolls sideways", await m.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await m.go(`/j/${link}`); await m.sees("already in"); await m.shot("5-again"); await m.press("Open it"); ok("the same link opens the app", /Movie Votes/.test(await (await m.app()).evaluate(() => document.title)));
await m.p.evaluate(() => document.querySelector(".win header button[title=Close]").click()); await sleep(300); await m.go(`/a/${code.ids.find((x) => /Who/.test(x[0]))[1]}`); await sleep(400); await m.press("Open"); await m.app(); await sleep(400); await m.shot("6-long"); b = await box(".win header"); const x = await box(".win header button[title=Close]"); ok("a long name leaves the way out alone", b.h < 60 && x.w >= 42 && x.r <= 360, JSON.stringify([b, x]));
const out = await s.person("Nobody"); await out.go(`/a/${code.ids[0][1]}`); ok("signed out, an app's address says what to do", await out.sees("ask your friend for an invite")); await out.go("/"); await out.sees("You need an invite"); await out.shot("7-front"); ok("and signing in is right there", !!(await out.p.waitForSelector("#sign-pass", { timeout: 4000 }).catch(() => null)));
await s.end();
