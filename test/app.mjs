// Invites and swif for Windows: into the app for somebody who has it, and into the browser and then the app for somebody who doesn't. SHOTS=<folder> node test/app.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8899), db = new DatabaseSync(join(s.data, "swif.db"), { readOnly: true }), users = () => db.prepare("select count(*) n from users").get().n;
mkdirSync(join(s.data, "desktop"), { recursive: true }); writeFileSync(join(s.data, "desktop/swif-setup.exe"), "x");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36", APP = "Open in swif for Windows";
const some = async (name, ua = UA) => { const x = await s.person(name); await x.p.setUserAgent(ua); await x.p.setViewport({ width: 1440, height: 900 }); return x; };
const invite = async (x, name) => (await x.ask("do", { op: "group.invite", a: { group: (await x.ask("me")).groups[0].id, who: [name] } })).links[0].code;
/** The first big button in the invite's steps. */
const leads = (x) => x.p.evaluate(() => document.querySelector(".step .btn:not(.quiet)")?.textContent.trim());
const fits = (x) => x.p.evaluate(() => { const b = [...document.querySelectorAll(".step > *, .step form > *")].at(-1).getBoundingClientRect().bottom, h = document.querySelector("header").getBoundingClientRect().bottom; return b <= h && document.documentElement.scrollWidth <= innerWidth; });
/** Presses the way into the app, with it there or not. Nothing really opens. */
const press = async (x, there) => { await x.p.evaluate((there) => { document.hasFocus = () => !there; document.addEventListener("click", (e) => { const a = e.target.closest("a[href^='swif-']"); if (a) { e.preventDefault(); window.__to = a.getAttribute("href"); } }, true); }, there); await x.press(APP); const to = await x.p.evaluate(() => window.__to); await sleep(2700); return to; };
try {
  const maya = await some("Maya"); await maya.go("/"); await maya.ask("begin", { name: "Maya", email: "maya@example.com", pass: "a good long password", group: "Moth Hour", emblem: "moon" });
  const rae = await some("Rae"); await rae.go("/"); await rae.ask("begin", { name: "Rae", email: "rae@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" });

  // ---- Somebody new, without the app
  const theo = await some("Theo"), one = await invite(maya, "Theo"), was = users(); await theo.go(`/j/${one}`); await sleep(400); await theo.shot("a1-ask");
  ok("somebody new is asked first", (await leads(theo)) === "I'm new here"); ok("the app is one press away", await theo.sees(APP));
  for (const [w, h] of [[1280, 720], [1280, 600], [700, 500]]) { await theo.p.setViewport({ width: w, height: h }); await sleep(200); ok(`it fits ${w} by ${h}`, await fits(theo)); } await theo.p.setViewport({ width: 1440, height: 900 });
  ok("the button has this very invite", (await press(theo, false)) === `swif-swif-localhost://join/${one}`); ok("without the app it says so", await theo.sees("Nothing opened? It isn't on this computer.")); await theo.shot("a2-nothing"); ok("and that fits", await fits(theo));
  await theo.go(`/j/${one}`); ok("it isn't remembered as having it", (await leads(theo)) === "I'm new here");
  await theo.press("I'm new here"); await theo.press("Join Moth Hour"); ok("they're in", await theo.sees("Get swif for Windows")); await sleep(500); await theo.shot("a3-offer"); ok("as one new person", users() === was + 1);
  await theo.p.evaluate(() => document.addEventListener("click", (e) => { if (e.target.closest("a[download]")) e.preventDefault(); }, true));
  await theo.press(/^Download$/); ok("then it says what's next", (await theo.sees("Sign in with your browser")) && (await theo.sees("Run anyway"))); await sleep(200); await theo.shot("a4-next");

  // ---- The app, opened for the first time
  const app = await some("Theo's app", `${UA} SWIFDesktop/0.1.4`); await app.go("/"); ok("without a password to start a group, it's on the first page", await app.sees("Sign in with your browser"));
  await app.go("/"); ok("with one, nobody needs it", await app.sees("Joined in your browser?")); await app.p.evaluate(() => { window.open = (u) => (window.went = u); }); await app.shot("a5-first"); await app.press("Sign in with your browser"); ok("the app sends them to their browser", (await app.p.evaluate(() => window.went)).endsWith("/desktop"));
  await theo.go("/desktop"); ok("which knows them", await theo.sees("Theo")); const reply = theo.p.waitForResponse((r) => r.url().endsWith("/api/do")); await theo.press("Open swif for Windows"); const { code } = await (await reply).json();
  await sleep(300); theo.errors.splice(0, 9, ...theo.errors.filter((e) => !e.includes("Failed to launch 'swif-swif-localhost:'")));
  await app.go(`/signin/${code}`); await app.press("Yes, that's me"); ok("the app opens on the group", await app.sees("Moth Hour")); await sleep(500); await app.shot("a6-in");
  ok("as the same person", (await app.ask("me")).me === (await theo.ask("me")).me && users() === was + 1); ok("with no password anywhere", !(await app.ask("me")).email); ok("the app doesn't offer itself", !(await app.sees("Get swif for Windows", 300)));
  await theo.go("/"); await theo.sees("Moth Hour"); await sleep(400); ok("nor does the browser any more", !(await theo.sees("Get swif for Windows", 300)));

  // ---- The next invite, with the app
  const two = await invite(rae, "Theo"); await theo.go(`/j/${two}`); await sleep(300); await theo.shot("a7-app"); ok("now the app leads", (await leads(theo)) === APP); ok("the browser is still there", await theo.sees("Carry on in the browser")); ok("that fits", await fits(theo));
  ok("it goes to this invite", (await press(theo, true)) === `swif-swif-localhost://join/${two}`); ok("and says it's open", await theo.sees("You can close this page")); await theo.shot("a8-opened");
  await app.go(`/j/${two}`); ok("the app knows who it is", await app.sees("Joining as Theo")); ok("and has no way into itself", !(await app.sees(APP, 300))); await app.press("Join Flat 4"); ok("and they're in both", (await app.sees("You're in Flat 4")) && (await app.ask("me")).groups.length === 2 && users() === was + 1);
  const three = await invite(rae, "Theo"); await theo.go("/"); await theo.ask("signout", {}); await theo.ctx.deleteCookie(...(await theo.ctx.cookies()));
  await theo.go(`/j/${three}`); ok("signed out, the browser still remembers the app", (await leads(theo)) === APP); await press(theo, false); ok("until it's gone", await theo.sees("Carry on in the browser instead")); await theo.press("Carry on in the browser"); ok("which carries on where it was", !(await theo.sees("Carry on in the browser", 300)));
  await theo.go(`/j/${three}`); ok("and then it doesn't lead", (await leads(theo)) !== APP);

  // ---- Signed in to this browser, with no app that anybody knows of
  const four = await invite(rae, "Maya"); await maya.go(`/j/${four}`); await sleep(300); await maya.shot("a9-as"); ok("joining here leads", (await leads(maya)) === "Join Flat 4"); ok("with the app below", await maya.sees(APP)); ok("which fits", await fits(maya));
  await maya.press("Join Flat 4"); ok("they're offered it too", await maya.sees("Get swif for Windows")); await maya.p.click("[aria-label=\"Don't offer swif for Windows again\"]"); await maya.go("/"); await maya.sees("Flat 4"); ok("and no means no", !(await maya.sees("Get swif for Windows", 500)));

  // ---- Where there's nothing to open
  for (const [who, ua] of [["a Mac", UA.replace("Windows NT 10.0; Win64; x64", "Macintosh; Intel Mac OS X 10_15_7")], ["a phone", "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36"], ["the app", `${UA} SWIFDesktop/0.1.4`]]) { const x = await some(who, ua); await x.go(`/j/${await invite(rae, "Ivy")}`); ok(`${who} isn't sent to an app`, (await x.sees("I'm new here")) && !(await x.sees("swif for Windows", 300))); if (who === "a Mac") { await x.press("I'm new here"); await x.press("Join Flat 4"); ok("nor offered one", (await x.sees("You're in Flat 4")) && !(await x.sees("Get swif for Windows", 300))); } }

  // ---- Once there's an app for Macs as well
  writeFileSync(join(s.data, "desktop/swif.dmg"), "x"); const kim = await some("Kim", UA.replace("Windows NT 10.0; Win64; x64", "Macintosh; Intel Mac OS X 10_15_7")); await kim.go(`/j/${await invite(rae, "Kim")}`); ok("a Mac is offered its own app", (await kim.sees("Open in swif for Mac")) && !(await kim.sees("swif for Windows", 200)));
  await kim.press("I'm new here"); await kim.press("Join Flat 4"); ok("and after joining", await kim.sees("Get swif for Mac")); ok("the right file", (await kim.p.evaluate(() => document.querySelector(".bringup a")?.getAttribute("href"))) === "/desktop/swif.dmg");

  // ---- What's under the logo sits in the middle, and stays put from step to step
  const bo = await some("Bo"); await bo.go("/"); await bo.ask("begin", { name: "Bo", email: "bo@example.com", pass: "a good long password", group: "Attic", emblem: "ghost" }); const attic = await invite(bo, "Lee"), lee = await some("Lee");
  const lie = () => lee.p.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(); return { above: r(".from").top - r(".brand svg").bottom, below: innerHeight - r(".what").bottom, at: r(".step").top, page: document.documentElement.scrollHeight - innerHeight }; });
  for (const [w, h] of [[1920, 1040], [1440, 900], [1280, 720]]) { await lee.p.setViewport({ width: w, height: h }); await lee.go(`/j/${attic}`); await sleep(300); const was = await lie(); ok(`${w} by ${h} is balanced`, was.page <= 0 && Math.abs(was.above - was.below) <= 45, JSON.stringify(was)); await lee.press("I'm new here"); await sleep(150); ok("and the next step starts where the last did", (await lie()).at === was.at); }
} catch (e) { ok("it got to the end", false, e.stack); } finally { db.close(); await s.end(); }
