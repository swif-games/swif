// Sharing something you already have in another group: swif asks, and copies shared one by one can be made one. SHOTS=<folder> node test/one.mjs
import { createHash } from "node:crypto";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8898), dan = await s.person("Dan"), eve = await s.person("Eve"), act = (x, op, a) => x.ask("do", { op, a });
const draft = (x, group, name, more = "") => x.p.evaluate(async (group, name, more) => { const html = `<title>${name}</title><h1>${name}</h1><p>${more}</p>`; return (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, files: [["index.html", new Blob([html]).size]] }) + "\n", html]) })).json(); }, group, name, more);
const share = async (x, group, name, line, more = "", send = {}) => { const d = await draft(x, group, name, more); return act(x, "draft.send", { id: d.id, group, name, note: line, kind: "Game", ...send }); };
const one = async (x, g, n) => ((await x.ask("me")).items[g] ?? []).find((i) => i.name === n);
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" }); const flat = (await dan.ask("me")).groups[0].id;
  await eve.go("/"); await eve.ask("begin", { name: "Eve", email: "eve@example.com", pass: "a good long password", group: "Moth Hour", emblem: "moon" }); const moth = (await eve.ask("me")).groups[0].id;
  const inTo = async (who, g, x) => { await act(who, "group.invite", { group: g, who: [x.name] }); const { code } = (await who.ask("me")).groups.find((y) => y.id === g).invited.find((y) => y.name === x.name); await x.ask("join", { code, name: x.name }); };
  await inTo(eve, moth, dan); await inTo(dan, flat, eve); const to = async (g) => { await dan.p.evaluate((g) => localStorage.setItem("group", g), g); await dan.go("/"); };
  // Asked when it's shared again.
  await share(dan, flat, "Lamplight", "Photo finishes with your friends", "one"); await to(moth);
  const db = new DatabaseSync(join(s.data, "swif.db")); db.exec("pragma busy_timeout = 4000");
  /** Sent by a coding AI, and opened to look over. */
  const token = "agent-of-dan-for-this-test", me = (await dan.ask("me")).me; db.prepare("insert into sessions values (?, ?, 'agent', 'Claude Code', ?, ?)").run(createHash("sha256").update(token).digest("hex"), me, Date.now(), Date.now());
  const push = async (group, project, name, more, note) => { const html = Buffer.from(`<title>${name}</title><h1>${name}</h1><p>${more}</p>`), r = await fetch(`${s.site}/api/agent/push`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: Buffer.concat([Buffer.from(JSON.stringify({ helper: 5, group, project, via: "Claude Code", note, about: "Race your friends", files: [["index.html", html.length]] }) + "\n"), html]) }); return r.json(); };
  const slug = async (g) => (await dan.ask("me")).groups.find((x) => x.id === g).slug, open = async (x) => { await dan.go(new URL(x.url).pathname); await sleep(700); };
  await open(await push(await slug(moth), "1".repeat(24), "Lamplight", "two")); ok("it asks", (await dan.sees("You already share Lamplight in Flat 4")) && (await dan.sees("Keep them the same"))); await dan.shot("one-1-asked");
  ok("the main button updates both", await dan.sees("Update both")); await dan.press(/^Keep them separate/); await sleep(200); await dan.shot("one-2-separate"); ok("or only this one", (await dan.sees("Share with Eve")) || (await dan.sees("Share with Moth Hour"))); await dan.press(/^Keep them the same/);
  await dan.fill('#own-note', "Two new tracks"); await dan.press("Update both"); ok("it says where it went", (await dan.sees("Lamplight is live")) && (await dan.sees("It's updated in Flat 4 too"))); await sleep(900); await dan.shot("one-3-done");
  let a = await one(dan, flat, "Lamplight"), b = await one(dan, moth, "Lamplight"); ok("one game in both", !!a.kin && a.kin === b.kin); ok("the same version", a.versions[0].v === "1.1" && b.versions[0].v === "1.1", `${a.versions[0].v} ${b.versions[0].v}`); ok("what changed is said where it was", a.versions[0].notes === "Two new tracks" && a.line === "Photo finishes with your friends" && b.line === a.line, JSON.stringify([a.versions[0].notes, b.line]));
  ok("only its maker knows", !(await one(eve, moth, "Lamplight")).kin); ok("it only takes room once", (await dan.ask("usage")).apps.length === 1);
  await share(dan, flat, "Lamplight", "Three", "three"); a = await one(dan, flat, "Lamplight"); b = await one(dan, moth, "Lamplight"); ok("the next update reaches both", a.versions[0].v === "1.2" && b.versions[0].v === "1.2");
  await act(dan, "app.version", { app: b.id, v: "1.1" }); ok("and so does going back", (await one(dan, flat, "Lamplight")).now === "1.1" && (await one(dan, moth, "Lamplight")).now === "1.1");

  // From the same project to a group that doesn't have it: looked over there, and nothing changes anywhere until then.
  const first = await push(await slug(flat), "2".repeat(24), "Fast Lane", "a"); await act(dan, "draft.send", { id: first.url.split("/").pop(), group: flat, name: "Fast Lane", note: "Go fast", kind: "Game" });
  const p2 = await push(await slug(moth), "2".repeat(24), "Fast Lane Racing", "b"); ok("another group gets it to look over", p2.url.includes("/share/") && (await one(dan, flat, "Fast Lane")).versions.length === 1, JSON.stringify(p2)); await open(p2); ok("known by its project, whatever it's called now", await dan.sees("You already share Fast Lane in Flat 4")); await dan.press("Update both"); await dan.sees("is live"); ok("it goes to both", (await one(dan, flat, "Fast Lane")).kin && (await one(dan, moth, "Fast Lane"))?.kin === (await one(dan, flat, "Fast Lane")).kin);
  const p3 = await push(await slug(moth), "2".repeat(24), "Fast Lane", "c", "Faster"); ok("after that one push does both", /Moth Hour and Flat 4|Flat 4 and Moth Hour/.test(p3.say) && (await one(dan, flat, "Fast Lane")).versions[0].notes === "Faster", p3.say);

  // The very same files make no new version.
  await share(dan, flat, "Dice Jail", "Bad dice go here", "x"); const d = await draft(dan, moth, "Dice Jail", "x"), dj = await one(dan, flat, "Dice Jail"); await act(dan, "draft.send", { id: d.id, group: moth, name: "Dice Jail", note: "", same: dj.id }); ok("nothing new, no new version", (await one(dan, flat, "Dice Jail")).versions.length === 1 && (await one(dan, moth, "Dice Jail")).kin === dj.id);

  // Two that were shared by themselves.
  await share(dan, flat, "Paper Planes", "One throw a day", "old", { }); const y = await share(dan, moth, "Paper Planes", "Furthest wins", "new and longer"); await act(eve, "app.note", { app: y.app, text: "Mine went far" });
  let pf = await one(dan, flat, "Paper Planes"), pm = await one(dan, moth, "Paper Planes"); ok("separate at first", !pf.kin && !pm.kin);
  const away = await push(await slug(moth), "3".repeat(24), "Paper Planes", "newer still", "Even further"); await act(dan, "draft.send", { id: away.url.split("/").pop(), group: moth, name: "Paper Planes", note: "Even further" });
  const p4 = await push(await slug(moth), "3".repeat(24), "Paper Planes", "newest", "Even further yet"); ok("the AI hears about the other copy", p4.say.includes("Flat 4 has a copy of its own, which didn't get this") && p4.say.includes("Make them one game"), p4.say); await dan.go(`/a/${pf.id}`); await sleep(600); ok("its page says they're separate", await dan.sees("Moth Hour has a separate copy, so your updates here don't reach it.")); await dan.shot("one-4-page");
  await dan.press("Make them one game"); await sleep(700); ok("the newest is picked", (await dan.sees("Pick the one to keep.")) && (await dan.p.$eval('[role="radio"][aria-checked="true"]', (n) => n.textContent)).includes("Moth Hour")); await dan.shot("one-5-pick");
  await dan.p.evaluate(() => [...document.querySelectorAll(".two button")].at(-1).click()); ok("it says so", await dan.sees("Paper Planes is one game now")); await sleep(500); await dan.shot("one-6-after");
  pf = await one(dan, flat, "Paper Planes"); pm = await one(dan, moth, "Paper Planes"); ok("one from then on", !!pf.kin && pf.kin === pm.kin && pf.line === "Furthest wins", JSON.stringify([pf.kin, pm.kin, pf.line])); ok("the older one moved up", pf.versions.length === 2 && pf.versions[0].notes === "Even further yet" && pf.versions[0].v === pm.versions[0].v, `${pf.versions[0].v} ${pm.versions[0].v}`); ok("notes stay where they were", pm.notes.length === 1 && !pf.notes.length);
  ok("friends aren't told about the other group", !JSON.stringify((await eve.ask("me")).items[moth]).includes("Flat 4"));
  await share(dan, flat, "Paper Planes", "Loops", "loops"); ok("updates reach both", (await one(dan, moth, "Paper Planes")).versions[0].notes === "Loops");
  await act(dan, "app.version", { app: pf.id, v: "1.0" }); ok("a group's own old version is only its own", (await one(dan, flat, "Paper Planes")).now === "1.0" && !(await one(dan, moth, "Paper Planes")).now);

  // Who may, and who can't.
  await share(eve, moth, "Fox Trail", "Hers"); const hers = await one(eve, moth, "Fox Trail"); await share(dan, flat, "Fox Trail", "His"); const his = await one(dan, flat, "Fox Trail");
  ok("not with somebody else's", (await act(dan, "app.same", { keep: his.id, with: [hers.id] })).status === 403 && (await act(eve, "app.same", { keep: hers.id, with: [his.id] })).status === 403);
  const f2 = await draft(eve, moth, "Lamplight 2"); ok("nor by sending it as theirs", (await act(eve, "draft.send", { id: f2.id, group: moth, name: "Lamplight 2", note: "", same: (await one(dan, moth, "Lamplight")).id })).status === 403);
  await share(dan, flat, "Twin", "a", "a"); await share(dan, flat, "Twin Too", "b", "b"); const t1 = await one(dan, flat, "Twin"), t2 = await one(dan, flat, "Twin Too"); ok("not two in one group", (await act(dan, "app.same", { keep: t1.id, with: [t2.id] })).status === 400);
  await dan.go(`/a/${his.id}`); await sleep(400); ok("somebody else's isn't offered", (await dan.sees("Has its own Fox Trail")) && !(await dan.sees("Make them one game", 300)));

  // Where somebody looks first.
  await share(dan, flat, "Deep Dive", "Down", "1"); await share(dan, moth, "Deep Dive", "Down", "0"); await act(eve, "group.role", { group: moth, who: (await dan.ask("me")).me, role: "ask" });
  const df = await one(dan, flat, "Deep Dive"), dm = await one(dan, moth, "Deep Dive"), x = await act(dan, "app.same", { keep: df.id, with: [dm.id] }); ok("a group that looks first still does", x.waits?.[0] === "Moth Hour" && (await one(eve, moth, "Deep Dive")).versions[0].asking && (await one(eve, moth, "Deep Dive")).now === "1.0", JSON.stringify(x)); await act(eve, "app.approve", { app: dm.id }); ok("and then it has it", !(await one(eve, moth, "Deep Dive")).now);
} catch (e) { ok("it got to the end", false, e.stack); } finally { await s.end(); }
