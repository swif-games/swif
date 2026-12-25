// An invite link pasted into swif for Windows, which has no address bar: signed out at the password, and signed in with no group. SHOTS=<folder> node test/paste.mjs
import { execFileSync } from "node:child_process";
import { begin, ok, root, sleep } from "./kit.mjs";
const s = await begin(8897), PASS = "a good long password", act = (x, op, a) => x.ask("do", { op, a });
/** Somebody using swif for Windows. */
const inApp = async (name) => { const x = await s.person(name); await x.p.setUserAgent(`${await x.p.evaluate(() => navigator.userAgent)} SWIFDesktop/0.2.0`); await x.go("/"); return x; };
const box = 'input[id^="invite-link-"]', groups = async (x) => (await x.ask("me")).groups.map((g) => g.name).join();
const paste = async (x, t) => { await x.p.waitForSelector(box); await x.p.evaluate((t) => navigator.clipboard.writeText(t), t); await x.p.click(box, { count: 3 }); await x.p.keyboard.down("Control"); await x.p.keyboard.press("KeyV"); await x.p.keyboard.up("Control"); await sleep(500); };
try {
  const dan = await s.person("Dan"); await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: PASS, group: "Reed Shed", emblem: "hut" }); const g = (await dan.ask("me")).groups[0].id;
  const { code: everyone } = await act(dan, "group.link", { group: g, on: true }), own = (await act(dan, "group.invite", { group: g, who: ["Ana"] })).links[0].code;
  const bo = await inApp("Bo"); await bo.ask("begin", { name: "Bo", email: "bo@example.com", pass: PASS, group: "Bo", emblem: "cat" });

  // Signed out, at the password.
  const ana = await inApp("Ana"); ok("the front door has a place for a link", await ana.sees("Paste your friend's invite link")); await ana.shot("paste-1-gate");
  await ana.press("Open"); ok("an empty one says so", await ana.sees("Paste the link first."));
  await ana.fill(box, "https://example.com/hello"); await ana.press("Open"); ok("so does something else", await ana.sees("That isn't an invite link."));
  await ana.fill(box, `https://swif.example.com/j/${own}`); await ana.press("Open"); ok("and one for another swif", await ana.sees("That link is for swif.example.com")); await ana.shot("paste-2-other");
  await paste(ana, `Dan invited you to Reed Shed\n${s.site}/j/${own}`); ok("pasting the whole message opens the invite", (await ana.sees("I'm new here")) && ana.p.url().endsWith(`/j/${own}`)); await ana.shot("paste-3-invite");
  await ana.newHere(); ok("and they're in, with no group of their own", (await ana.sees("Share something")) && (await groups(ana)) === "Reed Shed", await groups(ana));

  // One that's been used says what it always says, and leaves a way back.
  const eve = await inApp("Eve"); await paste(eve, `${s.site}/j/abcdefgh2345`); ok("a dead one says what it always says", await eve.sees("doesn't work")); await eve.p.goBack(); ok("and Back is where they were", await eve.sees("Paste your friend's invite link"));

  // Signed in, in no group at all.
  await act(bo, "group.close", { group: (await bo.ask("me")).groups[0].id }); await bo.go("/"); ok("with no group, the link comes first", await bo.sees("Invited by a friend? Paste their link")); await bo.shot("paste-4-none");
  await bo.p.type(box, everyone.length ? `${new URL(s.site).host}/g/${everyone}` : ""); await bo.p.keyboard.press("Enter"); ok("the group's link works, typed in without its https", await bo.sees("Reed Shed")); await sleep(300); await bo.shot("paste-5-known");
  await bo.press(/^Join/); ok("same account, right group", (await bo.sees("Share something")) && (await groups(bo)) === "Reed Shed", await groups(bo));

  // In a group already, and invited to another.
  await act(dan, "group.start", { name: "Moth Hour", emblem: "moon", who: ["Bo"] }); const second = (await dan.ask("me")).groups.find((x) => x.name === "Moth Hour").invited[0].code;
  await bo.go("/"); await bo.p.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.getAttribute("aria-haspopup") === "menu" || /Reed Shed/.test(b.innerText))?.click()); await sleep(300); await bo.press(/^(Start|New|Add|Another).*group/); await bo.press("I have an invite link"); await sleep(300); await bo.shot("paste-6-another"); await paste(bo, `swif-swif-localhost://join/${second}`); ok("the new group window takes one too", await bo.sees("Moth Hour")); await bo.press(/^Join/); await sleep(700); ok("and that's both", (await groups(bo)).split(",").sort().join() === "Moth Hour,Reed Shed", await groups(bo));
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
