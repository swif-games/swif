// The windows for inviting, choosing who can open something, and the people in a group. SHOTS=<folder> node test/windows.mjs
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8875), dan = await s.person("Dan"), act = (x, op, a) => x.ask("do", { op, a });
const settled = async (x) => { await x.p.waitForFunction(() => { const e = document.querySelector(".sheet"); return e && !e.getAnimations().length; }); await sleep(120); };
const high = (x) => x.p.$eval(".sheet", (e) => Math.round(e.getBoundingClientRect().height)), shut = async (x) => { await x.p.keyboard.press("Escape"); await sleep(350); };
const text = (x, q) => x.p.$eval(q, (e) => e.innerText), paste = (x) => x.p.evaluate(() => navigator.clipboard.readText());
/** Puts a small page up for the group, the way the Share page does. */
const share = async (x, group, name, note) => {
  const d = await x.p.evaluate(async (group, name) => { const html = `<title>${name}</title><h1>${name}</h1>`; return (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, files: [["index.html", new Blob([html]).size]] }) + "\n", html]) })).json(); }, group, name);
  return act(x, "draft.send", { id: d.id, group, name, note, kind: "App" });
};
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Reed Shed", emblem: "hut" }); await dan.go("/");
  const g = (await dan.ask("me")).groups[0].id; await share(dan, g, "Kite", "Plan a trip");
  const kite = async () => Object.values((await dan.ask("me")).items).flat().find((i) => i.name === "Kite"), app = (await kite()).id, only = async () => (await kite()).only;

  // On your own.
  await dan.go("/"); await dan.p.click(".crew"); await settled(dan); await dan.shot("w1-people-alone"); ok("you're in the list, as the owner", /Dan\s*You, owner/.test(await text(dan, ".sheet ul"))); await shut(dan);
  await dan.go(`/a/${app}`); await dan.press(/^Change$/); await settled(dan); await dan.shot("w2-who-alone"); ok("two choices with nobody else here", (await dan.p.$$(".sheet .pick.big button")).length === 2);
  await dan.press(/^Just me/); await dan.press("Save"); await sleep(400); ok("just you is saved", (await only())?.length === 0); await act(dan, "app.people", { app, to: [], mine: false });

  // One link for a chat.
  const invite = async () => { await dan.p.click(".pickname"); await dan.p.$$eval(".menu button", (b) => b.find((x) => x.innerText.includes("Invite friends")).click()); await settled(dan); };
  await dan.go("/"); await invite(); await dan.shot("w3-invite-friend"); const h = await high(dan);
  if (await dan.p.$("#invite-thing")) { await dan.p.select("#invite-thing", await dan.p.$eval("#invite-thing", (x) => x.options[1].value)); await sleep(400); ok("picking an app keeps its size", (await high(dan)) === h); await dan.shot("w3-invite-app"); }
  await dan.press("For a group chat"); await sleep(200); await dan.shot("w4-chat-off"); ok("the window keeps its size", (await high(dan)) === h); await dan.press("Create the link"); await sleep(700); await dan.shot("w5-chat-on");
  const link = await text(dan, ".url p"); ok("the link is made, copied and still in sight", (await paste(dan)).endsWith(link) && /\/g\/\w{20,}/.test(link), await paste(dan));
  ok("on one line", await dan.p.$eval(".url p", (e) => e.offsetHeight < 30)); ok("and still the same size", (await high(dan)) === h, `${h} then ${await high(dan)}`);
  const ana = await s.person("Ana"); await ana.go(new URL(await paste(dan)).pathname); await ana.newHere("Ana"); await sleep(700); ok("it lets somebody in", (await dan.ask("me")).groups[0].members.length === 2);
  await dan.press("Copy"); await sleep(400); ok("copying closes the window", !(await dan.p.$(".sheet"))); await invite(); await dan.press("Turn it off"); await sleep(500); ok("turning it off stops it", !(await dan.ask("me")).groups[0].open && (await dan.sees("Create the link"))); await shut(dan);

  // More people, and one link each.
  await invite(); await dan.fill("#invite-who", "Rae, Theo"); await dan.press("Make 2 links"); await sleep(500); await settled(dan); await dan.shot("w6-links");
  await dan.press("Copy link"); await sleep(200); ok("each has a link to copy", /\/j\/\w+/.test(await paste(dan)) && (await dan.sees("Copied"))); await dan.press("Done");
  for (const x of (await dan.ask("me")).groups[0].invited) { const p = await s.person(x.name); await p.go(`/j/${x.code}`); await p.ask("join", { code: x.code, name: x.name }); }

  // Who can open it.
  await dan.go(`/a/${app}`); await dan.press(/^Change$/); await settled(dan); const tall = await high(dan); await dan.shot("w7-who-everyone"); ok("everyone is on", /^Everyone/.test(await text(dan, ".pick.big .on")));
  await dan.press(/^Some people/); await sleep(150); ok("nobody is picked for you", !(await dan.p.$(".pal.on")) && (await dan.p.$eval(".sheet .do .btn", (b) => b.disabled)));
  await dan.p.click(".pal"); await sleep(150); await dan.shot("w8-who-some"); ok("the window keeps its size there too", (await high(dan)) === tall, `${tall} then ${await high(dan)}`);
  await dan.press("Save"); await sleep(400); ok("only they can open it", (await only())?.filter((w) => w !== undefined).length === 1, JSON.stringify(await only()));
  await dan.press(/^Change$/); await settled(dan); ok("and it remembers", /^Some people/.test(await text(dan, ".pick.big .on")) && (await dan.p.$$(".pal.on")).length === 1); await dan.press(/^Everyone/); await dan.press("Save"); await sleep(400); ok("back to everyone", !(await only()));

  await dan.go("/"); await dan.p.click(".crew"); await settled(dan); await dan.shot("w9-people"); await shut(dan);
  await ana.go("/"); await ana.p.click(".crew"); await settled(ana); await ana.shot("w10-people-friend"); const list = await text(ana, ".sheet"); ok("a friend can leave, and can't invite", list.includes("Leave Reed Shed") && !list.includes("Invite friends")); await shut(ana);

  // Something waiting for a yes.
  await act(dan, "group.role", { group: g, who: (await ana.ask("me")).me, role: "ask" }); await share(ana, g, "Bin Day", "Which bin goes out");
  await dan.go("/"); await dan.press(/needs your approval/); await settled(dan); await dan.shot("w11-approve"); await dan.press("Approve it"); await sleep(500); ok("approving shares it", !Object.values((await ana.ask("me")).items).flat().find((i) => i.name === "Bin Day").asking);
  await dan.p.click(".pickname"); await dan.press("Start a group"); await settled(dan); await dan.shot("w12-start-group"); await shut(dan);
  await dan.p.setViewport({ width: 390, height: 800 }); await dan.go(`/a/${app}`); await dan.press(/^Change$/); await settled(dan); await dan.shot("w13-phone-who");
} catch (e) { await dan.shot("w-stuck"); ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
