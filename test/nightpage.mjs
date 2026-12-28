// A game night on the page, while other people change it: suggesting, answering, settling and calling off under an open window. node test/nightpage.mjs
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok, sleep } from "./kit.mjs";
import { day, moment, nights } from "../src/lib/plans.ts";
const s = await begin(8977, { SWIF_NIGHTS_MS: "150" }), dan = await s.person("Dan"), act = (x, op, a) => x.ask("do", { op, a });
const inside = (f) => { const d = new DatabaseSync(join(s.data, "swif.db")); try { d.exec("pragma busy_timeout = 4000"); return f(d); } finally { d.close(); } };
const box = (x) => x.p.evaluate(() => document.querySelector(".sheet")?.innerText.replace(/\s+/g, " ") ?? ""), rows = (x) => x.p.$$eval(".sheet .ask", (l) => l.map((e) => ({ t: e.innerText.replace(/\s+/g, " "), on: [...e.querySelectorAll(".yn button")].map((b) => b.getAttribute("aria-pressed") === "true") })));
const till = async (f, ms = 5000) => { const end = Date.now() + ms; for (;;) { const v = await f(); if (v || Date.now() > end) return v; await sleep(60); } };
const focus = (x) => x.p.evaluate(() => !!document.activeElement?.closest(".sheet"));
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" }); await dan.go("/");
  const g = (await dan.ask("me")).groups[0], all = {};
  for (const n of ["Ada", "Ben", "Cleo"]) { const x = await s.person(n), l = await act(dan, "group.invite", { group: g.id, who: [n] }); await x.go("/"); await x.ask("join", { code: l.links[0].code, name: n }); await x.go("/"); all[n] = x; }
  const { Ada, Ben, Cleo } = all;
  const make = async (x, name, more = {}) => { const d = await x.p.evaluate(async (g, name) => (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g, folder: name, files: [["index.html", 40]] }) + "\n", `<title>${name}</title>`.padEnd(40)]) })).json(), g.id, name); return (await act(x, "draft.send", { id: d.id, group: g.id, name, note: `${name} is a game`, kind: "Game", ...more })).app; };
  const moth = await make(dan, "Moth Race", { suits: "computer" }), dice = await make(dan, "Dice Jail"), n = nights(), at = (k, h) => moment(n[k], h), name = (k) => day(at(k, 20));
  const see = async (x, app = moth) => (await x.ask("me")).plans.find((p) => p.app === app), tap = (x, label) => x.p.evaluate((label) => [...document.querySelectorAll(".sheet .yn button")].find((b) => b.getAttribute("aria-label") === label).click(), label);

  // ---- Another night comes in while you're answering
  const id = (await act(dan, "plan.start", { app: moth, evenings: [[at(3, 19), at(3, 20)], [at(4, 20)]] })).plan, [e1, e2] = (await see(dan)).evenings.map((e) => e.id);
  await Ada.go(`/night/${id}`); await Ada.p.waitForSelector(".ask"); await tap(Ada, `Yes, ${name(4)}`); await act(Ben, "plan.answer", { id, at: { [e1]: [], [e2]: [] }, idea: [at(2, 19), at(2, 20)] }); await sleep(700);
  ok("a night that's suggested meanwhile doesn't move the rows", (await rows(Ada)).length === 2 && (await rows(Ada))[1].on[1], JSON.stringify(await rows(Ada)));
  await Ada.press(/^Send$/, ".sheet"); ok("it's asked next, and nothing was said for her", await till(async () => (await box(Ada)).includes(`Ben suggests ${name(2).replace(/^To/, "to")}. Can you make it?`)) && (await see(Ada)).ask.length === 1, await box(Ada)); ok("the keyboard is still in there", await till(() => focus(Ada)));
  await tap(Ada, `Yes, ${name(2)}`); await Ada.press(/^Send$/, ".sheet"); ok("then she's done", await till(async () => !(await see(Ada)).ask.length)); ok("with what she said", Object.values((await see(Ada)).mine.at).map((l) => l.length).sort().join() === "0,1,2", JSON.stringify((await see(Ada)).mine));

  // ---- The times you picked go while you're looking
  await Cleo.go(`/night/${id}`); await Cleo.p.waitForSelector(".ask"); await tap(Cleo, `Yes, ${name(2)}`); await Cleo.press(/^8 PM$/, ".sheet"); const e3 = (await see(dan)).evenings.find((e) => e.by).id; inside((d) => { const x = JSON.parse(d.prepare("select doc from plans where id = ?").get(id).doc); x.evenings.find((e) => e.by).times = [at(2, 20)]; for (const w of Object.values(x.answers)) if (w.at[e3]) w.at[e3] = w.at[e3].filter((t) => t === at(2, 20)); d.prepare("update plans set doc = ? where id = ?").run(JSON.stringify(x), id); });
  await act(dan, "group.edit", { group: g.id, voice: "" }); await act(dan, "plan.game", { id, app: dice }); await sleep(500); const c = (await rows(Cleo)).find((r) => r.t.startsWith(name(2))); ok("a yes never turns into a no", c && !c.on[0] && !c.on[1], JSON.stringify(c));

  // ---- Locking it in, from the page
  {
    const L = (await act(dan, "plan.start", { app: dice, evenings: [[at(5, 20)], [at(6, 19), at(6, 20), at(6, 21)]] })).plan, [d1, d2] = (await see(dan, dice)).evenings.map((e) => e.id), best = () => dan.p.evaluate(() => document.querySelector(".sheet .best")?.innerText.replace(/\s+/g, " ") ?? "");
    await dan.go(`/night/${L}`); await dan.p.waitForSelector(".times"); ok("with nobody else there's nothing to lock in", (await box(dan)).includes("No time works for 2 of you yet") && !(await box(dan)).includes("Lock in"));
    await act(Ada, "plan.answer", { id: L, at: { [d1]: [at(5, 20)], [d2]: [at(6, 20), at(6, 21)] } }); await act(Ben, "plan.answer", { id: L, at: { [d1]: [at(5, 20)], [d2]: [at(6, 20)] } });
    const on = (k) => name(k).replace(/^To/, "to"); ok("a tie says so", await till(async () => (await box(dan)).includes(`It's a tie, so the sooner time is winning: ${on(5)} at 8 PM`)), await box(dan)); await act(Ben, "plan.answer", { id: L, at: { [d1]: [] } });
    ok("the button is there as soon as two can, and says who's missing", await till(async () => (await box(dan)).includes(`${name(6)} at 8 PM is winning`) && (await box(dan)).includes(`Cleo hasn't answered yet Lock in ${on(6)} at 8 PM`)), await box(dan)); ok("the winning time says so", (await best()).includes("8 PM") && (await best()).includes("Winning"), await best());
    ok("a friend has no such button", !(await (async () => { await Ada.go(`/night/${L}`); await Ada.p.waitForSelector(".times"); return box(Ada); })()).includes("Lock in"));
    ok("one only you can make can't be picked", !(await dan.p.$$eval(".sheet .times button", (l) => l.map((b) => b.innerText).join())).includes("7 PM")); await dan.press(/^9 PM/, ".sheet .times"); ok("another time changes the button", (await box(dan)).includes(`Lock in ${on(6)} at 9 PM`) && (await best()).startsWith("9 PM") && (await box(dan)).includes(`${name(6)} at 8 PM is winning`), await box(dan)); await dan.shot("n-other");
    await dan.press(/2 can come/, ".sheet .nights"); ok("another night does too", (await box(dan)).includes(`Lock in ${on(5)} at 8 PM`), await box(dan)); await dan.press(/3 can come/, ".sheet .nights"); await dan.press(/^Lock in/, ".sheet");
    ok("it's set, and names the game", await till(async () => /Dice Jail .+ 8:00 PM 3 people are coming/.test(await box(dan))), await box(dan)); ok("Undo is right there", (await box(dan)).includes("Locked in Undo") && await focus(dan)); await dan.shot("n-set");
    await dan.press("Undo", ".sheet"); ok("Undo opens it again", await till(async () => (await box(dan)).includes(`Lock in ${on(6)} at 8 PM`)), await box(dan)); await dan.press(/^Lock in/, ".sheet"); await till(async () => (await box(dan)).includes("Change the time"));
    await dan.press("Change the time", ".sheet"); ok("changing it starts from the time it's on", (await box(dan)).includes("Keep it") && (await best()).includes("Now") && !(await box(dan)).includes("The lineup"), await box(dan)); await dan.press(/^9 PM/, ".sheet .times"); await dan.shot("n-change"); ok("and says where it goes", (await box(dan)).includes(`Move to ${on(6)} at 9 PM`), await box(dan));
    await Ben.go("/"); await Ada.go("/"); await dan.press(/^Move to/, ".sheet"); ok("it moved", await till(async () => (await box(dan)).includes("9:00 PM")), await box(dan));
    ok("who can still come hears it moved", await Ada.sees(`Dice Jail moved to ${on(6)} at 9:00 PM`)); ok("who can't hears that too", await Ben.sees(`Dice Jail moved to ${on(6)} at 9:00 PM. That's not one of the times you picked.`));
    await Ada.press(/^Dice Jail moved/, ".need"); ok("opening it says what it was, and about the calendar", await till(async () => (await box(Ada)).includes(`It was ${on(6)} at 8 PM. Added it to your calendar? Change it there too.`)), await box(Ada)); await sleep(300); ok("then it's just the time", await till(async () => !(await see(Ada, dice)).moved) && (await Ada.p.$eval(".need", (e) => e.innerText)).includes(`Dice Jail, ${on(6)} at 9:00 PM`));
    await Ben.press(/^Dice Jail moved/, ".need"); ok("they can still say yes", await till(async () => (await box(Ben)).includes("The new time isn't one you picked. Can you make it?")), await box(Ben)); await Ben.press("Yes", ".sheet"); ok("and then they're coming", await till(async () => (await box(Ben)).includes("3 people are coming")), await box(Ben));
    await Ada.go("/"); const face = await Ada.p.$$eval("li .btn.when", (l) => l.map((b) => b.innerText.trim())); ok("its cover says when", face.length === 1 && face[0].startsWith(day(at(6, 21), true)), JSON.stringify(face)); ok("and so does its name for a screen reader", await Ada.p.$eval("li .btn.when", (b) => b.getAttribute("aria-label").includes("9:00 PM")));
    await act(dan, "plan.off", { id: L }); for (const x of [Ada, Ben]) await act(x, "plan.heard", { id: L });
  }

  // ---- A game that was added to another one's night
  await act(dan, "plan.answer", { id, at: { [e3]: [] } }); await dan.go("/"); await dan.press(/game night/i, ".shares"); await dan.p.waitForSelector(".sheet"); ok("the list counts the others in the lineup", (await box(dan)).includes("Moth Race +1 other"), await box(dan)); ok("and doesn't offer what's in it already", !/When should we (try|play) (Dice Jail|Moth Race)/.test(await box(dan)) && !(await dan.p.$('.sheet .which [aria-label="Dice Jail"]'))); await dan.shot("n-lineup");
  await Ada.go(`/a/${dice}`); await Ada.press(/game night for Dice Jail/); ok("its own page knows which night it's in", await till(async () => (await box(Ada)).includes("Moth Race with Dan")), await box(Ada));

  // ---- Settled while somebody has it open, and Play where it doesn't run
  await act(dan, "plan.settle", { id, t: at(4, 20) }); ok("an open window shows the time", await till(async () => (await box(Cleo)).includes("8:00 PM") && (await box(Cleo)).includes("Can you make it?")), await box(Cleo));
  await Ada.p.setViewport({ width: 360, height: 740, isMobile: true, hasTouch: true }); inside((d) => { const x = JSON.parse(d.prepare("select doc from plans where id = ?").get(id).doc), by = x.landed.t - Date.now() + 6e4; x.evenings = x.evenings.map((e) => ({ ...e, times: e.times.map((t) => t - by) })); for (const w of Object.values(x.answers)) for (const k in w.at) w.at[k] = w.at[k].map((t) => t - by); x.landed.t -= by; d.prepare("update plans set doc = ? where id = ?").run(JSON.stringify(x), id); }); await sleep(400);
  await Ada.go(`/night/${id}`); await Ada.p.waitForSelector(".clock"); await Ada.press(/on your computer|^Play/, ".sheet"); ok("Play on a phone says it's for a computer", await till(async () => !(await box(Ada)).includes("The lineup") && /computer/i.test(await Ada.text())), (await Ada.text()).slice(0, 300));

  // ---- Called off while it's open, and from its address
  await dan.go(`/night/${id}`); await dan.p.waitForSelector(".clock"); await dan.press(/^Call it off$/, ".sheet"); await dan.press(/^Press again/, ".sheet"); ok("calling it off takes two presses, and says so", await dan.sees("Called off") && await till(async () => !(await box(dan)))); ok("an open window closes, and says why", await till(async () => !(await box(Cleo))) && await Cleo.sees(/isn't on any more/));
  await Ada.go(`/night/${id}`); ok("its address shows who called it off", await Ada.sees("Dan called off Moth Race") && !(await box(Ada))); await Ben.go("/night/nothing-here"); ok("one that isn't there says so", await Ben.sees(/isn't on any more/));

  // ---- A friend somewhere else, where the last time is already tomorrow
  const far = (await act(dan, "plan.start", { app: dice, evenings: [[at(3, 21), at(3, 22)]] })).plan, [f1] = (await see(dan, dice)).evenings; await act(dan, "plan.answer", { id: far, at: { [f1.id]: [at(3, 22)] } }); await act(Ada, "plan.answer", { id: far, at: { [f1.id]: [at(3, 22)] } }); await act(Ben, "plan.answer", { id: far, no: true });
  const zone = Array.from({ length: 26 }, (_, k) => `Etc/GMT${k > 13 ? "+" : "-"}${k > 13 ? k - 13 : k}`).find((z) => new Intl.DateTimeFormat("en", { timeZone: z, hour: "numeric", hourCycle: "h23" }).format(at(3, 22)) === "00"), week = new Intl.DateTimeFormat("en", { timeZone: zone, weekday: "long" }).format(at(3, 22));
  await Cleo.p.emulateTimezone(zone); inside((d) => { const x = JSON.parse(d.prepare("select doc from plans where id = ?").get(far).doc); delete x.landed; x.landed = undefined; d.prepare("update plans set doc = ? where id = ?").run(JSON.stringify(x), far); }); await Cleo.go("/"); const line = await Cleo.p.$eval(".need", (e) => e.innerText);
  ok("a time after midnight is on its own day", line.includes(week), `${zone} ${week}: ${line}`); await Cleo.go(`/night/${far}`); await Cleo.p.waitForSelector(".sheet"); await sleep(300); ok("in the window too", (await box(Cleo)).includes(week) && (await box(Cleo)).includes("12"), await box(Cleo));

  // ---- Somebody else asks first
  await act(dan, "plan.off", { id: far }); await Ben.go("/"); await Ben.press(/^Plan a game night$/, ".shares"); await Ben.p.waitForSelector(".which"); const was = await box(Ben); await act(Ada, "plan.start", { app: moth, evenings: [[at(3, 20)]] }); await sleep(600); const now = await box(Ben); ok("the game you're planning never changes by itself", was.includes("Moth Race?") ? now.includes("Moth Race with Ada") : now.includes("Dice Jail?"), `${was} / ${now}`);
  await Ben.p.setViewport({ width: 360, height: 640 }); await sleep(300); ok("nothing's wider than a small phone", await Ben.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector(".sheet").scrollWidth <= document.querySelector(".sheet").clientWidth));
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 5).join("\n")); }
await s.end();
