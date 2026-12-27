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

  // ---- Joined in a browser with just a name, then pasted the same link into the app
  { const MAC = UA.replace("Windows NT 10.0; Win64; x64", "Macintosh; Intel Mac OS X 10_15_7"), g = (await rae.ask("me")).groups.find((x) => x.name === "Flat 4").id, { code: all } = await rae.ask("do", { op: "group.link", a: { group: g, on: true } });
    const web = await some("Wren", MAC), mac = await some("Wren's app", `${MAC} SWIFDesktop/0.1.3`), went = () => mac.p.evaluate(() => { const w = window.went; window.went = ""; return w; }), catches = () => mac.p.evaluate(() => { window.open = (u) => (window.went = u); }), field = 'input[id^="invite-link-"]';
    const paste = async (path) => { await mac.go("/"); await catches(); await mac.fill(field, s.site + path); await mac.press("Open"); };
    const over = async () => { await web.go("/desktop"); await web.sees("Sign in to swif for Mac"); return (await web.ask("do", { op: "me.app", a: {} })).code; };
    await web.go(`/g/${all}`); await web.newHere("Wren"); ok("the browser says how to get in elsewhere", (await web.sees("You're in as Wren. The swif app can sign in from this browser.")) && (await web.sees("Add your email"))); await sleep(400); await web.shot("b1-just-in"); const id = (await web.ask("me")).me, n = users();
    await web.press("Add your email"); await sleep(400); ok("which goes to the email box", await web.p.evaluate(() => document.activeElement?.id === "my-email")); await web.shot("b2-email"); await web.p.keyboard.press("Escape");
    await paste(`/g/${all}`); ok("the app asks about their browser first", (await mac.sees("Already joined in your browser?")) && (await leads(mac)) === "Sign in with your browser"); await sleep(300); await mac.shot("b3-app-asks"); ok("which fits", await fits(mac));
    await mac.newHere("wren"); ok("a taken name offers That's me", (await mac.sees("There's already a Wren here. Not you? Add a last initial.")) && (await leads(mac)) === "That's me"); await sleep(200); await mac.shot("b4-taken"); ok("that fits too", await fits(mac)); ok("and nobody new was made", users() === n);
    await mac.p.type("#invite-name", " M"); ok("another name is another person", (await leads(mac)) === "Join Flat 4"); await mac.fill("#invite-name", "Wren"); await mac.press(/^Join/); await mac.press("That's me"); ok("it goes to their browser", (await went()) === `${s.site}/desktop` && (await mac.sees("Finish in your browser"))); await mac.shot("b5-sent"); ok("and signs nobody in by itself", (await mac.ask("me")).in === false && users() === n);
    await mac.go(`/signin/${await over()}`); await mac.press("Yes, that's me"); ok("then they're in, in that group", await mac.sees("Flat 4")); ok("as the same person", (await mac.ask("me")).me === id && users() === n); ok("with no email", !(await mac.ask("me")).email);
    // A browser that doesn't know them, and one that knows somebody else.
    const safari = await some("Safari", MAC); await safari.go("/desktop"); ok("the wrong browser says to use the other", (await safari.sees("If you joined in another one, open this link there.")) && !(await safari.sees("invited", 100))); await sleep(300); await safari.shot("b6-wrong-browser"); await safari.press("Copy link"); ok("with an address that's the same for everybody", (await safari.copied()) === `${s.site}/desktop` && (await safari.sees("Copied")));
    await safari.go(`/g/${all}`); await safari.newHere("Wren"); await safari.press("That's me"); ok("in a browser, That's me asks them to sign in", (await safari.sees("Joined with just a name?")) && (await safari.sees("Sign in and join")) && (await safari.ask("me")).in === false); await sleep(200); await safari.shot("b7-browser-thats-me"); ok("nobody new there either", users() === n);
    await rae.go("/desktop"); ok("a browser somebody else is in only offers them", (await rae.sees("Rae")) && !(await rae.sees("Wren", 200)));
    // Another group's invite, opened in the app before signing in: they come back to it.
    const mh = await invite(maya, "Wren"); await mac.ask("signout", {}); await paste(`/j/${mh}`); await mac.press("Sign in with your browser"); await went(); await mac.go(`/signin/${await over()}`); await mac.press("Yes, that's me"); ok("the invite's still there afterwards", (await mac.sees("Joining as Wren")) && mac.p.url().endsWith(`/j/${mh}`)); await mac.press("Join Moth Hour"); ok("and lets the same person in", (await mac.sees("You're in Moth Hour")) && (await mac.ask("me")).me === id && users() === n);
    // A link for one person, used up in the browser.
    const one = await invite(rae, "Cy"), cy = await some("Cy", MAC); await cy.go(`/j/${one}`); await cy.newHere(); await cy.sees("You're in as Cy"); await mac.ask("signout", {}); await paste(`/j/${one}`); await mac.press("That was me"); ok("a used link offers the browser in the app", (await mac.sees("You joined as Cy")) && (await mac.sees("Sign in with your browser"))); await sleep(200); await mac.shot("b8-used-app"); await mac.press("Sign in with your browser"); ok("and goes there", (await went()) === `${s.site}/desktop`);
    await safari.go(`/j/${one}`); await safari.press("That was me"); ok("in a browser it says to add an email in the other", await safari.sees("and add your email in Settings")); await sleep(200); await safari.shot("b9-used-browser");
    // Signing out with no email.
    await web.go("/"); await web.press("Settings"); await sleep(400); await web.p.evaluate(() => [...document.querySelectorAll(".sheet button")].find((b) => b.textContent.trim() === "Sign out").click()); await web.sees("You couldn't get back in without an email."); await sleep(500); await web.shot("b10-sign-out"); await web.press("Add your email first"); ok("signing out leads to the email box", await web.p.evaluate(() => document.activeElement?.id === "my-email"));
    await web.fill("#my-email", "wren@example.com"); await web.fill("#my-pass", "a good long password"); await web.press("Save", ".sheet"); await sleep(400); ok("and it's saved", (await web.ask("me")).email === "wren@example.com"); ok("one Wren, all along", db.prepare("select count(*) n from users where json_extract(doc, '$.name') like 'wren%'").get().n === 1); }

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
