// A game night: asking, saying which times work, how it settles, and what happens when somebody leaves or nobody can. node test/night.mjs
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok, sleep } from "./kit.mjs";
import { nightWords } from "../server/nightwords.ts";
import { askDays, clock, hours, moment, nights, reckon } from "../src/lib/plans.ts";
const HOUR = 36e5, DAY = 864e5;

// ---- The rule on its own, against thousands of made-up groups answering one by one
{
  let wrong = "", landed = 0;
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let k = 0; k < 3000 && !wrong; k++) {
    const people = "abcdef".slice(0, 2 + rnd(5)).split(""), evenings = Array.from({ length: 1 + rnd(3) }, (_, n) => ({ id: `n${n}`, times: Array.from({ length: 1 + rnd(3) }, (_, h) => (n + 2) * DAY + h * HOUR) })), all = evenings.flatMap((e) => e.times);
    const truth = Object.fromEntries(people.map((w) => [w, rnd(6) ? { at: Object.fromEntries(evenings.map((e) => [e.id, e.times.filter(() => rnd(2))])) } : { at: {}, no: true }])), count = (t) => people.filter((w) => Object.values(truth[w].at).some((l) => l.includes(t))).length;
    const top = Math.max(...all.map(count)), best = top >= 2 ? Math.min(...all.filter((t) => count(t) === top)) : undefined, answers = {}; let first;
    for (const w of people) { answers[w] = truth[w]; const x = reckon({ people, evenings, answers, made: 0 }, 1); if (first !== undefined && x.landed !== first) wrong = `it moved from ${first} to ${x.landed}`; first ??= x.landed; }
    const end = reckon({ people, evenings, answers, made: 0 }, 1); if (first !== undefined) landed++;
    if (end.landed !== best) wrong ||= `${end.landed} isn't ${best}`; if (end.failed !== (best === undefined)) wrong ||= "it gave up wrongly";
  }
  ok("it's always the time most can make, then the soonest, and it never moves once it's settled", !wrong && landed > 500, wrong || landed);
  const evenings = [{ id: "a", times: [10 * HOUR, 11 * HOUR] }, { id: "b", times: [34 * HOUR] }], answers = { a: { at: { a: evenings[0].times, b: evenings[1].times } }, b: { at: { a: [11 * HOUR], b: [] } } }, people = ["a", "b", "c", "d"], at = (h) => reckon({ people, evenings, answers, made: 0 }, h * HOUR);
  ok("it waits for the others", at(1).landed === undefined && at(1).on); ok("but not for ever", at(8.5).landed === 11 * HOUR); ok("a time that's gone is out", !at(10.5).open.a.includes(10 * HOUR));
  ok("asked for the same evening, friends still get half the time there is", reckon({ people, evenings, answers, made: 9 * HOUR }, 9.5 * HOUR).landed === undefined && reckon({ people, evenings, answers, made: 9 * HOUR }, 10.2 * HOUR).landed === 11 * HOUR);
  const now = new Date(2027, 0, 6, 12).getTime(), n = nights(now);
  ok("days and times read well", hours([19, 20, 21].map((h) => moment(n[0], h))) === "7, 8 or 9 PM" && hours([moment(n[0], 22), moment(n[1], 0)]).startsWith("10 PM or 12 AM ") && clock(moment(n[0], 20)) === "8:00 PM", hours([moment(n[0], 22), moment(n[1], 0)]));
  ok("a day is a question until it's settled", /^\w+\? \w+\?$/.test(askDays([moment(nights()[2], 19), moment(nights()[3], 19)])));
}

const s = await begin(8971, { SWIF_NIGHTS_MS: "150" }), dan = await s.person("Dan");
const act = (x, op, a) => x.ask("do", { op, a }), no = async (x, op, a) => { const r = await act(x, op, a); return r.error ?? (r.ok ? "" : JSON.stringify(r)); };
const inside = (f) => { const d = new DatabaseSync(join(s.data, "swif.db")); try { d.exec("pragma busy_timeout = 4000"); return f(d); } finally { d.close(); } };
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" }); await dan.go("/");
  const group = (await dan.ask("me")).groups[0], who = {}, all = { Dan: dan };
  for (const n of ["Ada", "Ben", "Cleo", "Eli"]) { const x = await s.person(n), l = await act(dan, "group.invite", { group: group.id, who: [n] }); const code = l.links?.[0]?.code ?? l.code; await x.go("/"); await x.ask("join", { code, name: n }); await x.go("/"); all[n] = x; }
  const { Ada, Ben, Cleo, Eli } = all; for (const [n, x] of Object.entries(all)) who[n] = (await x.ask("me")).me;
  const make = async (x, name, kind = "Game") => { const d = await x.p.evaluate(async (g, name) => (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group: g, folder: name, files: [["index.html", 40]] }) + "\n", `<title>${name}</title>`.padEnd(40)]) })).json(), group.id, name); const r = await act(x, "draft.send", { id: d.id, group: group.id, name, note: `${name} is a game`, kind }); return r.app; };
  const moth = await make(dan, "Moth Race"), boat = await make(Ada, "Slow Boat"), list = await make(dan, "Shopping", "App"), dice = await make(dan, "Dice Jail"); ok("the games are there", moth && boat && list && dice, `${moth} ${boat} ${list} ${dice}`);
  const see = async (x, app = moth) => (await x.ask("me")).plans.find((p) => p.app === app), n = nights(), fri = [19, 20, 21].map((h) => moment(n[3], h)), sat = [19, 20].map((h) => moment(n[4], h));

  // ---- Asking
  ok("only games", (await no(dan, "plan.start", { app: list, evenings: [fri] })).includes("only for games")); ok("a time that's gone is no good", (await no(dan, "plan.start", { app: moth, evenings: [[Date.now() - HOUR]] })).includes("hasn't passed"));
  for (const bad of [undefined, "x", [["a"]], [[1.5]], [[fri[0] + 5]], [[Date.now() + 40 * DAY]], [null]]) ok(`${JSON.stringify(bad)} isn't a night`, !!(await no(dan, "plan.start", { app: moth, evenings: bad })));
  const { plan: id } = await act(dan, "plan.start", { app: moth, evenings: [fri, sat] }); let p = await see(dan), a = await see(Ada);
  ok("it's up for everybody", id && p?.id === id && a?.ask.length === 2 && a.left === 3 && a.all === 4, JSON.stringify(a)); ok("whoever asked isn't asked", !p.ask.length && p.wait.length === 4); ok("only they see who hasn't answered", !a.wait && !a.no && !a.cant);
  ok("one at a time for a game", (await no(Ada, "plan.start", { app: moth, evenings: [sat] })).includes("already a game night"));
  const [e1, e2] = p.evenings.map((e) => e.id);
  await Ada.go("/"); ok("a friend sees it as a question", await Ada.sees(/Try Moth Race with Dan\? \w+\? \w+\?/)); ok("without a time", !/\d ?PM/.test(await Ada.text()));

  // ---- What its link says in a chat, on the clock of whoever asked
  {
    const base = new URL(dan.p.url()).origin, words = async () => /og:title" content="([^"]*)"/.exec(await (await fetch(`${base}/night/${id}`)).text())[1], zone = (z) => act(dan, "plan.share", { id, tz: z }), kept = () => inside((d) => JSON.parse(d.prepare("select doc from plans where id = ?").get(id).doc).tz);
    ok("somebody who isn't in the group can't share it", !!(await (async () => { const x = await s.person("Zed"); await x.go("/"); return no(x, "plan.share", { id, tz: "Asia/Tokyo" }); })())); await act(Ada, "plan.share", { id, tz: "Asia/Tokyo" }); ok("a friend can", kept() === "Asia/Tokyo" && (await words()) === "Help pick a game night", kept());
    await zone("America/Phoenix"); await act(Ada, "plan.share", { id, tz: "Asia/Tokyo" }); ok("whoever asked decides whose clock it is", kept() === "America/Phoenix"); ok("nonsense isn't a time zone", await zone("Not/Here").then(() => !!Intl.DateTimeFormat("en", { timeZone: kept() })));
    const t = Date.UTC(2027, 0, 9, 3), july = Date.UTC(2027, 6, 10, 3), H = HOUR, ny = "America/New_York";
    const is = (what, got, want) => ok(what, JSON.stringify([got.big, got.line, got.date]) === JSON.stringify(want), JSON.stringify(got));
    is("one time", nightWords([[t]], ny, false), ["Your RSVP is requested", "Friday at 10 PM Eastern", "January 8"]); is("a few nights", nightWords([[t, t + H], [t + DAY], [t + 24 * DAY]], ny, false), ["Your RSVP is requested", "Friday, Saturday or Monday", "January 8, 9 or February 1"]); is("a lot of nights", nightWords([0, 1, 2, 4].map((k) => [t + k * DAY]), ny, false), ["Your RSVP is requested", "4 nights to pick from", "January 8 to 12"]);
    is("once it's set", nightWords([[t]], "America/Phoenix", true), ["Friday at 8 PM Mountain", "", "January 8"]); is("Arizona in summer isn't on the same clock as Denver", nightWords([[july]], "America/Phoenix", true), ["Friday at 8 PM Mountain Standard", "", "July 9"]); is("far away", nightWords([[t]], "Asia/Kolkata", true), ["Saturday at 8:30 AM India", "", "January 9"]);
  }

  // ---- Answering
  ok("an empty answer isn't one", (await no(Ada, "plan.answer", { id, at: {} })).includes("yes or no")); ok("a night that isn't there doesn't count", !!(await no(Ada, "plan.answer", { id, at: { nope: fri } })));
  await act(Ada, "plan.answer", { id, at: { [e1]: [fri[1], 5, "x"], [e2]: [] } }); p = await see(dan); ok("odd times are left out", JSON.stringify(p.answers ?? (await see(Ada)).mine.at[e1]) === JSON.stringify([fri[1]])); ok("it's on with two, and waits for the rest", p.on && !p.landed && p.left === 3 && p.best === fri[1]);
  ok("others can't settle it", !!(await no(Ada, "plan.settle", { id, t: fri[1] }))); ok("nor on a time only one can make", (await no(dan, "plan.settle", { id, t: sat[0] })).includes("Not enough"));
  ok("whoever asked can't say not this time", !!(await no(dan, "plan.answer", { id, no: true })));
  await act(Ben, "plan.answer", { id, no: true }); p = await see(dan); ok("not this time counts as an answer", p.left === 2 && p.no.length === 1 && p.no[0] === who.Ben); ok("nobody else hears who", !(await see(Ada)).no);
  // Another night
  await act(Cleo, "plan.answer", { id, at: { [e1]: [], [e2]: [] }, idea: [moment(n[5], 20)] }); p = await see(dan); ok("a suggested night goes to everybody, with whoever asked", p.evenings.length === 3 && p.ask.length === 1 && (await see(Ada)).ask.length === 1); ok("but not to who said not this time", !(await see(Ben)).ask.length);
  ok("one idea each", (await no(Cleo, "plan.answer", { id, idea: [moment(n[6], 20)] })).includes("already suggested"));
  await dan.go("/"); ok("whoever asked hears about it", await dan.sees(/Cleo suggests \w+.* for Moth Race\. Can you\?/));
  const e3 = p.evenings.find((e) => e.by).id; await act(dan, "plan.answer", { id, at: { [e3]: [] } }); await act(Ada, "plan.answer", { id, at: { [e3]: [] } });
  await act(Eli, "plan.answer", { id, at: { [e1]: [fri[1], fri[2]], [e2]: [], [e3]: [] } }); p = await see(dan); ok("everybody has answered, so it's settled", p.landed === fri[1] && p.times[fri[1]].length === 3, JSON.stringify(p.landed)); ok("on Friday at 8", clock(p.landed) === "8:00 PM"); ok("who can't is there for whoever asked", p.cant.includes(who.Cleo) && p.no.includes(who.Ben), JSON.stringify([p.cant, p.no]));

  // ---- Settled
  await Ada.go("/"); ok("it's in the library with its time", await Ada.sees(/Moth Race, .+ at 8:00 PM/)); await Ben.go("/"); ok("but not for who isn't coming", !/Moth Race, .+ at 8:00/.test(await Ben.text()));
  await act(Eli, "plan.answer", { id, at: { [e1]: [] } }); ok("for a minute it can still move", !(await see(dan)).firm && (await see(dan)).landed === fri[1]);
  inside((d) => { const x = JSON.parse(d.prepare("select doc from plans where id = ?").get(id).doc); x.landed.at -= 9e4; d.prepare("update plans set doc = ? where id = ?").run(JSON.stringify(x), id); });
  ok("then it's final", (await see(dan)).firm); ok("and it's too late for another night", (await no(Eli, "plan.answer", { id, idea: [moment(n[6], 20)] })).includes("too late"));
  await act(Ada, "plan.answer", { id, at: { [e1]: [] } }); p = await see(dan); ok("somebody dropping out doesn't move it", p.landed === fri[1] && p.times[fri[1]].length === 1); await act(Ada, "plan.answer", { id, at: { [e1]: [fri[1]] } }); await act(Ben, "plan.answer", { id, at: { [e1]: [fri[1]] } }); ok("and somebody can come after all", (await see(dan)).times[fri[1]].length === 3);
  const ics = await Ada.p.evaluate(async (id) => { const r = await fetch(`/api/night/${id}.ics`); return { t: await r.text(), h: r.headers.get("content-type"), n: r.headers.get("content-disposition") }; }, id), when = new Date(fri[1]).toISOString().replace(/[-:]|\.\d+/g, "");
  ok("it goes in a calendar", ics.t.includes(`DTSTART:${when}`) && ics.t.includes("SUMMARY:Moth Race with Flat 4") && ics.h.startsWith("text/calendar") && ics.t.split("\r\n").every((l) => l.length <= 75), JSON.stringify(ics));

  // ---- The lineup
  await act(Ada, "plan.game", { id, app: boat }); ok("a friend can add a game", (await see(dan)).games.length === 2); await act(Ada, "plan.game", { id, app: boat }); ok("once", (await see(dan)).games.length === 2); ok("not an app", !!(await no(Ada, "plan.game", { id, app: list })));
  await act(dan, "app.people", { app: dice, to: [who.Ada], mine: false }); ok("not one that some can't open", (await no(dan, "plan.game", { id, app: dice })).includes("Not everyone")); ok("only whoever added it, or whoever asked, takes it out", (await no(Ben, "plan.game", { id, app: boat, off: true })).includes("Only")); await act(Ada, "plan.game", { id, app: boat, off: true }); ok("then it's out", (await see(dan)).games.length === 1);

  // ---- One for only some of them
  await act(dan, "plan.start", { app: dice, evenings: [[fri[0]]] }); ok("only who can open it is asked", (await see(Ada, dice))?.ask.length === 1 && !(await see(Ben, dice))); const d2 = (await see(dan, dice)).id; ok("nobody else can answer", !!(await no(Ben, "plan.answer", { id: d2, no: true })) && !!(await no(Ben, "plan.heard", { id: "zzz" })) === false);
  const [x1] = (await see(dan, dice)).evenings; await act(Ada, "plan.answer", { id: d2, at: { [x1.id]: [] } }); p = await see(dan, dice); ok("when nobody else can, it says so", p.failed && !p.landed); await dan.go("/"); ok("to whoever asked", await dan.sees("No time suits enough people for Dice Jail"));
  await act(dan, "plan.off", { id: d2 }); ok("nobody was coming, so it just goes", !(await see(Ada, dice)) && !(await see(dan, dice)));

  // ---- Called off
  ok("a friend can't call it off", !!(await no(Ada, "plan.off", { id }))); await act(dan, "plan.off", { id }); a = await see(Ada); ok("who was coming hears about it", a?.off === true && !(await see(Eli)) && !(await see(dan))); await Ada.go("/"); ok("at the top of the library", await Ada.sees("Dan called off Moth Race")); await Ada.press("Dan called off Moth Race"); await sleep(400); ok("once", !(await see(Ada)));
  const again = await act(dan, "plan.start", { app: moth, evenings: [fri] }); ok("another can be asked for right after", !!again.plan);

  // ---- Locked in, taken back and moved, by whoever asked
  {
    const L = (await act(Ada, "plan.start", { app: boat, evenings: [fri, sat] })).plan, at = (x) => see(x, boat), [f, z] = (await at(Ada)).evenings.map((e) => e.id), age = (ms) => inside((d) => { const x = JSON.parse(d.prepare("select doc from plans where id = ?").get(L).doc); x.landed.set -= ms; d.prepare("update plans set doc = ? where id = ?").run(JSON.stringify(x), L); });
    await act(dan, "plan.answer", { id: L, at: { [f]: [fri[1]], [z]: [sat[0]] } }); await act(Cleo, "plan.answer", { id: L, at: { [f]: [fri[0]], [z]: [] } }); await act(Ben, "plan.answer", { id: L, no: true });
    ok("only whoever asked can take it back", (await no(dan, "plan.undo", { id: L })).includes("Only")); ok("nothing to take back yet", (await no(Ada, "plan.undo", { id: L })).includes("too late"));
    await act(Ada, "plan.settle", { id: L, t: fri[1] }); let a = await at(Ada), c = await at(Cleo); ok("locked in, and it can be taken back", a.landed === fri[1] && a.firm && a.undo && !(await at(dan)).undo && !(await at(dan)).moved, JSON.stringify(a));
    ok("who picked another time hears about it", c.miss && c.ask.length === 1 && !c.moved, JSON.stringify(c)); ok("who said not this time doesn't", !(await at(Ben)).miss && !(await at(Ben)).ask.length); ok("who hasn't answered is only asked", !(await at(Eli)).miss && (await at(Eli)).ask.length === 1);
    await act(Ada, "plan.undo", { id: L }); a = await at(Ada); c = await at(Cleo); ok("taken back, it's open again, with every answer", !a.landed && !a.undo && a.on && a.times[fri[1]].length === 2 && !c.miss && !c.ask.length, JSON.stringify([a, c]));
    await act(Ada, "plan.settle", { id: L, t: fri[1] }); await act(Cleo, "plan.answer", { id: L, at: { [f]: [] } }); c = await at(Cleo); ok("a no is asked once", !c.miss && !c.ask.length);
    age(2 * 6e4); ok("after a minute it can't be taken back", !(await at(Ada)).undo && (await no(Ada, "plan.undo", { id: L })).includes("change the time"));
    // Moved
    ok("friends can't move it", (await no(dan, "plan.settle", { id: L, t: sat[0] })).includes("Only")); ok("nor can it go where only one can", (await no(Ada, "plan.settle", { id: L, t: sat[1] })).includes("Not enough")); ok("nor to a time nobody offered", (await no(Ada, "plan.settle", { id: L, t: moment(n[6], 20) })).includes("Not enough"));
    await act(Eli, "plan.answer", { id: L, at: { [f]: [fri[1]] } }); await act(Ada, "plan.settle", { id: L, t: sat[0] }); let d = await at(dan), e = await at(Eli);
    ok("it moves", d.landed === sat[0] && d.times[sat[0]].length === 2); ok("who's coming hears that it moved", d.moved === fri[1] && !d.miss && !d.ask.length, JSON.stringify(d)); ok("who hadn't said about that night is asked", e.ask.length === 1 && !e.miss, JSON.stringify(e)); ok("whoever moved it isn't told", !(await at(Ada)).moved && (await at(Ada)).undo);
    await act(dan, "plan.heard", { id: L }); ok("once", !(await at(dan)).moved && (await at(dan)).landed === sat[0]);
    await act(Ada, "plan.undo", { id: L }); d = await at(dan); ok("taking back a move goes back to the time before, and tells who had seen the new one", d.landed === fri[1] && d.moved === sat[0] && !(await at(Eli)).moved && !(await at(Eli)).ask.length, JSON.stringify([d, await at(Eli)])); ok("and stays there", (await at(Ada)).firm);
    await act(Ada, "plan.settle", { id: L, t: fri[1] }); ok("locking in the same time changes nothing", !(await at(Ada)).undo);
    const seq = async () => Number(/SEQUENCE:(\d+)/.exec(await dan.p.evaluate(async (id) => (await fetch(`/api/night/${id}.ics`)).text(), L))[1]), s1 = await seq(); await sleep(1100); ok("a calendar knows the newest one", (await seq()) > s1);
    await act(Ada, "plan.settle", { id: L, t: sat[0] }); await act(Ada, "plan.settle", { id: L, t: fri[1] }); await Eli.go("/"); await act(Ada, "plan.off", { id: L }); await act(dan, "plan.heard", { id: L }); await act(Eli, "plan.heard", { id: L }); ok("and it can still be called off", !(await at(Ada)));
  }

  // ---- Time goes by
  const move = (id, by, more = {}) => inside((d) => { const x = JSON.parse(d.prepare("select doc from plans where id = ?").get(id).doc); x.evenings = x.evenings.map((e) => ({ ...e, times: e.times.map((t) => t - by) })); for (const w of Object.values(x.answers)) for (const k in w.at) w.at[k] = w.at[k].map((t) => t - by); if (x.landed) x.landed.t -= by; x.made -= by; Object.assign(x, more); d.prepare("update plans set doc = ? where id = ?").run(JSON.stringify(x), id); });
  const g1 = (await see(dan)).evenings[0].id; await act(Ada, "plan.answer", { id: again.plan, at: { [g1]: [fri[0]] } }); ok("two can, and two haven't said", !(await see(dan)).landed); move(again.plan, fri[0] - Date.now() - 2 * HOUR); await sleep(500); ok("close to the time it settles without them", !!(await see(dan)).landed);
  p = await see(Eli); ok("who hasn't said is asked about that time", p.ask.length === 1 && p.landed); await Eli.go("/"); ok("in the library too", await Eli.sees(/Moth Race, .+ at .+\. Can you come\?/));
  move(again.plan, 2 * HOUR + 6e4); await sleep(400); p = await see(dan); ok("it starts", p.started); await dan.go("/"); ok("and says so", await dan.sees("Moth Race is on now")); move(again.plan, 4 * HOUR); await sleep(400); ok("and it's gone after", !(await see(dan)) && !inside((d) => d.prepare("select 1 from plans where id = ?").get(again.plan)));
  const late = await act(dan, "plan.start", { app: moth, evenings: [fri] }); move(late.plan, 6 * DAY); await sleep(400); ok("one nobody answered goes when its times have", !(await see(dan)));

  // ---- Somebody goes, and a game goes
  const m1 = (await act(Ada, "plan.start", { app: moth, evenings: [fri] })).plan, b1 = (await act(dan, "plan.start", { app: boat, evenings: [fri] })).plan, h1 = (await see(dan, boat)).evenings[0].id; ok("both are up", m1 && b1); await act(Ben, "plan.answer", { id: b1, at: { [h1]: [fri[0]] } });
  await act(Ben, "group.leave", { group: group.id }); ok("who left isn't counted any more", !(await see(dan, boat)).on && (await see(dan, boat)).all === 3, JSON.stringify(await see(dan, boat)));
  await act(dan, "group.remove", { group: group.id, who: who.Ada }); ok("what somebody asked goes with them", !(await see(dan, moth)));
  // Cleo asks and it's settled, and she goes within the minute
  const q1 = (await act(Cleo, "plan.start", { app: moth, evenings: [fri] })).plan, k1 = (await see(Cleo, moth)).evenings[0].id; await act(Eli, "plan.answer", { id: q1, at: { [k1]: [fri[0]] } }); await act(Cleo, "plan.settle", { id: q1, t: fri[0] }); inside((d) => d.prepare("update plans set doc = json_set(doc, '$.landed.at', ?) where id = ?").run(Date.now(), q1));
  await act(dan, "app.people", { app: moth, to: [who.Eli], mine: false }); await sleep(400); ok("when whoever asked can't open the game any more, it goes", !(await see(dan, moth)));
  await act(dan, "app.people", { app: moth, to: [who.Eli, who.Cleo], mine: false }); const q2 = (await act(Cleo, "plan.start", { app: moth, evenings: [fri] })).plan; ok("and another can be asked for", !!q2);
  await act(Eli, "plan.answer", { id: q2, at: { [(await see(Eli, moth)).evenings[0].id]: [fri[0]] } }); await act(dan, "plan.off", { id: q2 }); await act(dan, "group.remove", { group: group.id, who: who.Cleo }); ok("who was coming still hears it's off after whoever asked has left", (await see(Eli, moth))?.off === true);
  const q3 = (await act(dan, "plan.start", { app: moth, evenings: [fri] })).plan; await act(Eli, "plan.answer", { id: q3, at: { [(await see(Eli, moth)).ask[0]]: [] } }); await act(dan, "app.stop", { app: moth }); await sleep(400); ok("one for a game that's gone goes, when nobody was coming", !(await see(dan, moth)) && !inside((d) => d.prepare("select 1 from plans where id = ?").get(q3)));
  await act(dan, "app.people", { app: dice, to: [who.Eli], mine: false }); const q4 = (await act(dan, "plan.start", { app: dice, evenings: [fri] })).plan; await act(Eli, "plan.answer", { id: q4, at: { [(await see(Eli, dice)).ask[0]]: [fri[0]] } }); ok("two of two is settled", !!(await see(Eli, dice)).landed); await act(dan, "app.stop", { app: dice }); await sleep(400); await Eli.go("/"); ok("who was coming hears that the game's gone", await Eli.sees("Dice Jail was taken out, so its game night is off"));
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 5).join("\n")); }
await s.end();
