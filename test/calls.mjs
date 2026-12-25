// swif gets your attention when it isn't in front: notifications, the count in the title, and the switch in Settings. SHOTS=<folder> node test/calls.mjs
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8866), m = await s.person("Renee");
// Headless Chrome shows no notifications, so the page gets one that writes them down.
await m.p.evaluateOnNewDocument(() => {
  window.__told = []; window.__front = true; window.__ask = sessionStorage.getItem("ask") ?? "granted";
  window.Notification = class { static get permission() { return window.__ask; } static async requestPermission() { sessionStorage.setItem("ask", "granted"); return (window.__ask = "granted"); } constructor(title, o) { this.title = title; Object.assign(this, o); window.__told.push(this); } close() {} };
  document.hasFocus = () => window.__front;
});
const told = () => m.p.evaluate(() => window.__told.map((n) => [n.title, n.body])), front = (on) => m.p.evaluate((on) => { window.__front = on; }, on);
const put = (title) => m.p.evaluate(async (title) => { const g = (await (await fetch("/api/me")).json()).groups[0].id, f = `<title>${title}</title><h1>${title}</h1>`; return (await fetch("/api/upload", { method: "POST", body: JSON.stringify({ group: g, files: [["index.html", f.length]] }) + "\n" + f })).json(); }, title), act = (op, a) => m.ask("do", { op, a });
try {
  await m.go("/"); await m.ask("begin", { name: "Renee", email: "renee@example.com", pass: "a good long password", group: "Game Night", emblem: "hut" }); await m.go("/"); await m.sees("Game Night");
  const group = (await m.ask("me")).groups[0].id, d = await put("Score Keeper"); await act("draft.send", { id: d.id, group, name: "Score Keeper" });
  const p = await s.person("Priya"), code = (await act("group.invite", { group, who: ["Priya"] })).links[0].code; await p.go(`/j/${code}`); await p.newHere(); await p.sees("Score Keeper");
  const app = (await m.ask("me")).items[group].find((i) => i.name === "Score Keeper").id;
  await m.go("/"); await sleep(400); ok("nothing to say on arriving", (await told()).length === 0, JSON.stringify(await told()));
  const tell = (text) => p.ask("do", { op: "tell.send", a: { app, kind: "wrong", text } });
  let r = await tell("The total is off"); await sleep(900); ok("not while swif is in front", (await told()).length === 0, JSON.stringify([r, await told()])); ok("the title counts it", (await m.p.title()).startsWith("(1) "), await m.p.title());
  await front(false); r = await tell("And the names are cut off"); await sleep(900); let t = await told(); ok("one when it isn't", t.length === 1 && /Priya/.test(t[0][0]) && /Score Keeper/.test(t[0][0]), JSON.stringify([r, t]));
  await m.p.evaluate(() => window.__told[0].onclick()); await sleep(500); ok("pressing it goes there", new URL(m.p.url()).pathname !== "/", m.p.url());
  await m.go("/"); await m.press(/^You, Renee/); await m.sees("Notifications"); await sleep(300); await m.shot("1-settings"); await m.press("Notifications"); await sleep(200); ok("it can be turned off", (await m.p.evaluate(() => localStorage.getItem("alerts"))) === "off");
  await m.go("/"); await front(false); await tell("Third"); await sleep(900); ok("and stays off", (await told()).length === 0);
  await m.p.evaluate(() => { localStorage.removeItem("alerts"); sessionStorage.setItem("ask", "default"); }); await m.go("/share"); await m.press("Copy the message"); ok("it's offered when you're about to wait", await m.sees("Tell me when")); await m.shot("2-offer"); await m.press(/^Tell me when/); await sleep(200); ok("and turns on", await m.p.evaluate(() => Notification.permission === "granted" && localStorage.getItem("alerts") === "on"));
  // A window from before an update: its own page has another name than the one the server gives out.
  const old = async (path) => { await m.go(path); await m.p.evaluate(() => { sessionStorage.removeItem("renewed"); window.__old = true; document.querySelector('script[type="module"][src^="/assets/"]').setAttribute("src", "/assets/index-old.js"); }); await p.ask("do", { op: "tell.send", a: { app, kind: "idea", text: "A darker one" } }); await sleep(700); }, still = () => m.p.evaluate(() => !!window.__old);
  await m.p.evaluate(() => { localStorage.setItem("alerts", "off"); }); await old("/yours"); ok("a page you're using stays put", await still());
  await m.p.evaluate(() => [...document.querySelectorAll("nav button, aside button, button")].find((b) => b.innerText.trim() === "Library").click()); await sleep(900); ok("an old one is renewed when you go somewhere", !(await still()) && new URL(m.p.url()).pathname === "/", m.p.url());
  await old("/"); await sleep(12500); ok("or when you haven't touched it for a bit", !(await still()));
  await old(`/a/${app}`); await m.p.type("textarea, input[placeholder^='Say']", "Half a thought"); await sleep(12500); ok("but never while you're writing", await still());
  ok("no errors", !m.errors.length, m.errors.join("\n"));
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
// A newer app is out.
{ const { mkdirSync, writeFileSync } = await import("node:fs"), put = (version, on = "windows-x86_64") => { mkdirSync(`${s.data}/desktop`, { recursive: true }); writeFileSync(`${s.data}/desktop/latest.json`, JSON.stringify({ version, platforms: { [on]: {} } })); }, win = await s.person("Vic's app"), as = (v) => win.p.setUserAgent(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0 SWIFDesktop/${v}`);
  put("0.2.10", "linux-x86_64"); await as("0.2.9"); await win.go("/"); await win.ask("begin", { name: "Vic", email: "vic@example.com", pass: "a good long password", group: "Shed", emblem: "hut" }); await win.go("/"); await win.sees("Shed"); await sleep(400); ok("one for another kind of computer isn't news", !(await win.sees("Restart to update", 300))); put("0.2.10"); await win.go("/"); ok("the app says there's a new one", await win.sees("Restart to update")); await win.shot("app-new");
  await win.press("Restart to update"); ok("pressing it says it's on its way", await win.sees("Updating")); win.errors.length = 0; await as("0.1.1"); await win.go("/"); ok("an older app says how", await win.sees("Close this window and open swif again")); await win.shot("app-old");
  await as("0.2.10"); await win.go("/"); await win.sees("Shed"); await sleep(400); ok("the newest one says nothing", !(await win.sees("There's a new swif", 300)));
  for (const f of ["swif.AppImage", "swif.dmg", "swif-setup.exe", "swif_0.2.10_amd64.AppImage"]) writeFileSync(`${s.data}/desktop/${f}`, "x");
  const kept = async (f) => /max-age/.test((await fetch(`${s.site}/desktop/${f}`)).headers.get("cache-control")); ok("a download button never gives an old one", !(await kept("swif.AppImage")) && !(await kept("swif.dmg")) && !(await kept("swif-setup.exe")) && (await kept("swif_0.2.10_amd64.AppImage"))); }
await s.end();
