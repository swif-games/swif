// The same thing in more than one of your groups: adding it, updates that reach all of them, and what stays apart. SHOTS=<folder> node test/also.mjs
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8895), dan = await s.person("Dan"), eve = await s.person("Eve"), act = (x, op, a) => x.ask("do", { op, a });
const draft = (x, group, name, more = "") => x.p.evaluate(async (group, name, more) => { const html = `<title>${name}</title><h1>${name}</h1><p>${more}</p>`; return (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, files: [["index.html", new Blob([html]).size]] }) + "\n", html]) })).json(); }, group, name, more);
const share = async (x, group, name, line, kind = "Game", more = {}) => { const d = await draft(x, group, name); return act(x, "draft.send", { id: d.id, group, name, note: line, kind, ...more }); };
const things = async (x, g) => (await x.ask("me")).items[g] ?? [], one = async (x, g, n) => (await things(x, g)).find((i) => i.name === n);
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Flat 4", emblem: "cat" }); const flat = (await dan.ask("me")).groups[0].id;
  await eve.go("/"); await eve.ask("begin", { name: "Eve", email: "eve@example.com", pass: "a good long password", group: "Moth Hour", emblem: "moon" }); const moth = (await eve.ask("me")).groups[0].id;
  const inTo = async (who, g, x) => { const { code } = await act(who, "group.invite", { group: g, who: [x.name] }).then(async () => (await who.ask("me")).groups.find((y) => y.id === g).invited.find((y) => y.name === x.name)); await x.ask("join", { code, name: x.name }); };
  await inTo(eve, moth, dan); await dan.go("/"); const to = async (g) => { await dan.p.evaluate((g) => localStorage.setItem("group", g), g); await dan.go("/"); };
  await to(moth); ok("nothing to bring up yet", await dan.sees("Nothing to open yet"));

  // One thing, one click.
  await share(dan, flat, "Ghost Post", "Leave notes for whoever plays next"); await dan.go("/"); await sleep(500); await dan.shot("also-1-one"); ok("asked in the empty library", await dan.sees("Share Ghost Post here too?"));
  await dan.go("/share"); await sleep(300); await dan.shot("also-2-share-one"); ok("and on the Share page", (await dan.sees("Share Ghost Post here too?")) && (await dan.sees("Have your AI add a new one")));
  await dan.press("Add to Moth Hour"); ok("one click and it's in", await dan.sees("Ghost Post is in. Everyone in Moth Hour can open it.")); await sleep(700); await dan.shot("also-3-in"); ok("Eve has it", !!(await one(eve, moth, "Ghost Post")));
  await dan.press(/^Undo$/); await sleep(600); ok("Undo takes it out", !(await one(eve, moth, "Ghost Post")) && !!(await one(dan, flat, "Ghost Post")));

  // A few.
  for (const [n, l] of [["Dice Jail", "Put your worst dice in jail"], ["Paper Planes", "One throw a day. Furthest wins."]]) await share(dan, flat, n, l);
  await dan.go("/"); await sleep(500); await dan.shot("also-4-empty"); ok("asked about all of them", await dan.sees("Nothing to open here yet, and you have 3 in other groups."));
  await dan.press(/^Dice Jail/); await dan.press(/^Paper Planes/); await sleep(150); await dan.shot("also-6-picked"); await dan.press("Add 2 to Moth Hour");
  ok("both are in", await dan.sees("are in. Everyone in Moth Hour can open them.")); await sleep(800); await dan.shot("also-7-after");
  for (const n of ["Fox Trail", "Deep Dive", "Lantern Run", "Pocket Racer", "Crystal Cave", "Letter Storm"]) await share(dan, flat, n, "A small one"); await dan.go("/share"); await sleep(500); await dan.shot("also-8-many");
  await dan.p.click('button[aria-label="More of them"]'); await sleep(700); await dan.shot("also-9-slid"); ok("the row slides", !!(await dan.p.$('button[aria-label="Earlier ones"]'))); await dan.press("Pick all 7"); ok("all at once", await dan.sees("Add 7 to Moth Hour")); await dan.press(/^Clear$/);
  await dan.go("/"); await sleep(500); await dan.shot("also-10-card"); ok("a row on top of the library", await dan.sees("7 in other groups")); await dan.press(/^Don't ask in/); await sleep(300); ok("it can be put away", !(await dan.sees("7 in other groups", 400))); await dan.go("/"); ok("for good", !(await dan.sees("7 in other groups", 800)));

  // One update reaches both, and what people wrote stays apart.
  const a = await one(dan, flat, "Dice Jail"), b = await one(dan, moth, "Dice Jail"); ok("two addresses", a.id !== b.id && a.addr !== b.addr && a.kin === b.kin); ok("friends aren't told it's anywhere else", !(await one(eve, moth, "Dice Jail")).kin);
  await act(eve, "app.note", { app: b.id, text: "Love it" }); ok("notes stay in their group", (await one(dan, moth, "Dice Jail")).notes.length === 1 && !(await one(dan, flat, "Dice Jail")).notes.length);
  const d2 = await draft(dan, flat, "Dice Jail", "two"); await act(dan, "draft.send", { id: d2.id, group: flat, name: "Dice Jail", note: "Bigger dice", kind: "Game" });
  const v = [await one(dan, flat, "Dice Jail"), await one(eve, moth, "Dice Jail")].map((i) => i.versions[0]); ok("an update reaches both", v[0].v === v[1].v && v[1].notes === "Bigger dice", v.map((x) => x.v).join());
  await act(dan, "app.version", { app: a.id, v: (await one(dan, flat, "Dice Jail")).versions[1].v }); ok("so does going back", (await one(eve, moth, "Dice Jail")).now === (await one(dan, flat, "Dice Jail")).now && !!(await one(eve, moth, "Dice Jail")).now);
  await act(dan, "app.edit", { app: b.id, line: "Lock them up" }); ok("and what it says", (await one(dan, flat, "Dice Jail")).line === "Lock them up");
  const u = await dan.ask("usage"), names = u.apps?.map((x) => x.id) ?? []; ok("it only takes room once", names.filter((x) => x === a.id || x === b.id).length === 1, JSON.stringify(u).slice(0, 200));

  // Its own page.
  await dan.go(`/a/${b.id}`); await sleep(400); ok("its page says where else it is", (await dan.sees("Your other groups")) && (await dan.sees("It's there too"))); await dan.shot("also-11-page"); await dan.press("It's there too"); await sleep(500); ok("and goes there", (await dan.p.evaluate(() => location.pathname)) === `/a/${a.id}`);
  const fox = await one(dan, flat, "Fox Trail"); await dan.go(`/a/${fox.id}`); await dan.press("Add it to Moth Hour"); ok("added from its page", await dan.sees("Fox Trail is in Moth Hour too")); await eve.go(`/a/${b.id}`); await sleep(300); ok("only its maker sees that", !(await eve.sees("Your other groups", 500)));

  // Where somebody looks first, and names that are taken.
  await act(eve, "group.role", { group: moth, who: (await dan.ask("me")).me, role: "ask" });
  await share(eve, moth, "Crystal Cave", "Hers"); const deep = await one(dan, flat, "Deep Dive"), cave = await one(dan, flat, "Crystal Cave");
  const no = await act(dan, "app.also", { group: moth, apps: [cave.id] }); ok("a taken name is refused", no.status === 400 && /already a Crystal Cave/.test(no.error ?? JSON.stringify(no)), JSON.stringify(no)); const not = await act(eve, "app.also", { group: moth, apps: [deep.id] }); ok("nobody else can add yours", not.status >= 400);
  const only = await dan.ask("do", { op: "app.also", a: { group: flat, apps: [b.id] } }); ok("not twice in one group", only.status === 400);
  const asked = await act(dan, "app.also", { group: moth, apps: [deep.id] }); const waits = await one(dan, moth, "Deep Dive"); ok("a group that looks first is asked", asked.asked === true && !!waits?.asking, JSON.stringify(asked)); await act(eve, "app.approve", { app: waits.id }); ok("and then it's in", !(await one(eve, moth, "Deep Dive")).asking);
  await act(dan, "app.stop", { app: b.id }); ok("stopping one leaves the other", !(await one(dan, moth, "Dice Jail")) && !!(await one(dan, flat, "Dice Jail")));
} catch (e) { ok("it got to the end", false, e.stack); } finally { await s.end(); }
