// What somebody sees when a game isn't for what they're holding: a computer game on a phone, and a phone game on a computer. SHOTS=<folder> node test/fits.mjs
import { createHash } from "node:crypto";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok, sleep } from "./kit.mjs";
import { squares } from "../src/lib/qr.ts";
// Checked square by square against another maker of these. The first is a short address, the second a long one.
const print = (t) => createHash("sha256").update(squares(t).map((r) => r.map(Number).join("")).join()).digest("hex").slice(0, 16);
ok("the code is drawn right", print("https://example.com/a/k3v9x2m7") === "f9da2774ce77a9e9" && print(`https://${"a".repeat(150)}.example.com/a/k3v9x2m7`) === "a8c0bbcde2fb556f" && squares("a".repeat(231)) === null);
const s = await begin(8943), m = await s.person("Maya"), act = (x, op, a) => x.ask("do", { op, a });
/** The same person, on something they hold. */
const phoneUA = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
async function held(name, width = 390, height = 844, from) { const x = await s.person(name); await x.p.setUserAgent(phoneUA); await x.p.setViewport({ width, height, isMobile: true, hasTouch: true, /* At two, the browser tells a frame from another address half its size. */ deviceScaleFactor: 1 }); if (from) await x.ctx.setCookie(...(await from.ctx.cookies())); return x; }
const tags = (x) => x.p.$$eval(".shelf li", (l) => Object.fromEntries(l.map((e) => [e.querySelector(".name").ariaLabel, [...e.querySelectorAll(".tag")].map((t) => t.innerText.trim().toLowerCase()).join("+")])));
const sheet = (x) => x.p.evaluate(() => document.querySelector(".later")?.innerText ?? ""), sideways = (x) => x.p.evaluate(() => [...document.querySelectorAll(".content, .later, .page")].some((e) => e.scrollWidth > e.clientWidth + 1));
try {
  await m.go("/"); await m.ask("begin", { name: "Maya", email: "maya@example.com", pass: "a good long password", group: "Moth Hour", emblem: "moon" });
  const g = (await m.ask("me")).groups[0].id, ids = {};
  for (const [name, kind, suits, note] of [["Snack Court", "Game", undefined, "Put a snack on trial"], ["Tea Timer", "App", "both", "Three minutes, then it nags you"], ["Dice Jail", "Game", "phone", "Put your worst dice in jail"], ["Trail Race", "Game", "computer", "Six tracks, one very small town"]]) {
    const html = `<title>${name}</title><meta name="viewport" content="width=device-width"><body style="margin:0;display:grid;place-items:center;height:100vh;font:700 40px sans-serif;color:#fff;background:linear-gradient(#27452b,#5a2a86)">${name}`;
    const d = await m.p.evaluate(async (html, group) => (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, files: [["index.html", new Blob([html]).size]] }) + "\n", html]) })).json(), html, g);
    ids[name] = (await act(m, "draft.send", { id: d.id, group: g, name, kind, note, suits })).app;
  }
  const code = async (who, thing) => (await act(m, "group.invite", { group: g, who: [who], thing })).links[0].code;

  // On a computer
  await m.go("/"); await m.p.waitForSelector(".wall li"); await sleep(700); let t = await tags(m);
  ok("a computer says which one's made for phones", /made for phones/.test(t["Dice Jail"]) && !/phones|computer/.test(t["Trail Race"] + t["Tea Timer"] + t["Snack Court"]), JSON.stringify(t)); await m.shot("fits-1-library");
  await m.go(`/a/${ids["Dice Jail"]}`); await m.sees("Play on your phone"); await sleep(400); await m.shot("fits-2-page"); await m.press("Play on your phone"); await sleep(400); ok("its page has the code", !!(await m.p.$(".sheet .code svg"))); await m.shot("fits-3-code"); await m.press("Close", ".sheet");
  const read = () => m.p.evaluate(() => { const v = document.querySelector("aside svg"); return { n: Number(v.getAttribute("viewBox").split(" ")[2]), d: v.querySelector("path").getAttribute("d") }; });
  await sleep(300); await m.press(/^Play Dice Jail/, ".actions"); await m.app(); await sleep(500); await m.shot("fits-4-tall");
  const w = await m.p.evaluate(() => { const r = document.querySelector("iframe").getBoundingClientRect(); return [r.width, r.height]; }); ok("it opens in the shape of a phone", w[0] === 420 && w[1] > 700, w.join());
  const c = await read(), want = squares(`${s.site}/a/${ids["Dice Jail"]}`); ok("the code is only the game's own address", c.n === want.length && c.d === want.map((row, r) => row.map((on, k) => (on ? `M${k} ${r}h1v1h-1z` : "")).join("")).join(""));
  await m.p.setViewport({ width: 900, height: 700 }); await sleep(300); ok("with no room beside it, there's no code", await m.p.evaluate(() => !document.querySelector("aside").offsetParent)); await m.p.setViewport({ width: 1280, height: 860 });
  await m.press("Close Dice Jail"); await sleep(300); await m.go(`/a/${ids["Trail Race"]}`); await m.press(/^Play Trail Race/, ".actions"); await m.app(); ok("one that suits a computer opens as it always did", !(await m.p.$(".tall")) && !(await m.p.$("aside")));
  await m.press("Close Trail Race"); await sleep(300);

  // Its maker's choice
  await m.press(/^Manage/); await sleep(500); await m.p.evaluate(() => document.querySelector('[aria-label="Works on"]').scrollIntoView({ block: "center" })); await sleep(300); ok("its maker sees what it works on", await m.p.$eval('[aria-label="Works on"] .on', (e) => e.innerText === "Computers")); await m.shot("fits-5-manage");
  await m.press(/^Phones$/, '[aria-label="Works on"]'); await m.sees("it opens in the shape of a phone"); ok("and can change it", (await m.ask("me")).items[g].find((i) => i.name === "Trail Race").suits === "phone"); await m.press(/^Computers$/, '[aria-label="Works on"]'); await m.sees("friends see that it needs a computer");

  // While it's being shared, when nobody has said
  const token = "agent-of-maya-for-this-test", page = Buffer.from("<title>Bin Rota</title><h1>Bin Rota</h1>"); { const db = new DatabaseSync(join(s.data, "swif.db")); db.exec("pragma busy_timeout = 4000"); db.prepare("insert into sessions values (?, ?, 'agent', 'Claude Code', ?, ?)").run(createHash("sha256").update(token).digest("hex"), (await m.ask("me")).me, Date.now(), Date.now()); db.close(); }
  const sent = await (await fetch(`${s.site}/api/agent/push`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: Buffer.concat([Buffer.from(JSON.stringify({ helper: 5, group: (await m.ask("me")).groups[0].slug, project: "b".repeat(24), via: "Claude Code", about: "Whose turn it is", files: [["index.html", page.length]] }) + "\n"), page]) })).json(), d = { id: sent.url.split("/").pop() };
  await m.go(`/share/${d.id}`); ok("sharing says when nobody has said", await m.sees("Not said, so it opens the same everywhere")); await m.press("Change what it works on"); await sleep(400); await m.press(/^Phones$/, '[aria-label="Works on"]'); await sleep(200); await m.shot("fits-18-share"); await m.press("Change what it works on"); await sleep(300); await m.press(/^Add to Moth Hour$/); await m.sees("Bin Rota is live"); { const b = (await m.ask("me")).items[g].find((i) => i.name === "Bin Rota"); ok("and it's kept", b?.suits === "phone"); await act(m, "app.stop", { app: b.id }); }

  // On a phone, already in
  const mp = await held("Maya", 390, 844, m); await mp.go("/"); await mp.p.waitForSelector(".wall li"); await sleep(700); t = await tags(mp);
  ok("a phone says which one needs a computer", /needs a computer/.test(t["Trail Race"]) && !/phones|computer/.test(t["Dice Jail"] + t["Tea Timer"] + t["Snack Court"]), JSON.stringify(t)); await mp.shot("fits-6-phone");
  await mp.press(/^Play Trail Race/); await sleep(500); ok("it asks first", /Trail Race needs a computer/.test(await sheet(mp)) && !(await mp.p.$("iframe"))); await mp.shot("fits-7-ask");
  await mp.press("Remind me on my computer"); ok("it says it'll be waiting", await mp.sees("waiting on your computer")); await sleep(300);
  await mp.press(/^Play Trail Race/); await sleep(400); ok("asked again, it says so", /waiting in your library/.test(await sheet(mp))); await mp.shot("fits-8-waiting"); await mp.press("Send me the link"); await sleep(300); await mp.press("Close", ".later"); await sleep(300);
  await m.go("/"); ok("it's in the library on a computer", await m.sees("You wanted to play Trail Race here")); await sleep(500); await m.shot("fits-9-reminded");
  await m.p.evaluate(() => [...document.querySelectorAll(".need button")].find((b) => /You wanted/.test(b.innerText)).click()); await m.app(); await sleep(500); ok("opening it there is the end of it", !(await m.ask("me")).later.length); await m.press("Close Trail Race"); await sleep(300); ok("and it's gone", !(await m.sees("You wanted to play", 400)));
  await mp.go(`/a/${ids["Trail Race"]}`); await mp.sees("Play it here"); await sleep(400); ok("its page says where to play it", await mp.sees("Play on your computer")); await mp.shot("fits-10-phone-page"); await mp.press("Play it here"); ok("it opens on a phone all the same", !!(await mp.app())); await sleep(300); await mp.press("Close Trail Race"); await sleep(300);
  await mp.go("/"); await mp.p.waitForSelector(".wall li"); await sleep(500); await mp.press(/^Play Trail Race/); ok("and isn't asked about again", !!(await mp.app()) && !(await sheet(mp))); await mp.press("Close Trail Race"); await sleep(300);
  await mp.go(`/a/${ids["Dice Jail"]}`); await mp.press(/^Play Dice Jail/, ".actions"); await mp.app(); ok("one made for phones fills the phone", await mp.p.evaluate(() => document.querySelector("iframe").getBoundingClientRect().width === 390) && !(await mp.p.$(".tall")));

  // Somebody new, on a phone, invited to a computer game
  const kim = await held("Kim"); await kim.go(`/j/${await code("Kim", ids["Trail Race"])}`); ok("the invite says it's for a computer", await kim.sees("Maya made this. Join here, then play it on a computer.")); await sleep(500); await kim.shot("fits-11-invite");
  await kim.press("I'm new here"); await sleep(300); await kim.press(/^Join Moth Hour$/); ok("they're in", await kim.sees("You're in, Kim")); await sleep(600); await kim.shot("fits-12-in"); ok("nothing opened by itself", !(await kim.p.$("iframe")));
  ok("with only a name, an email comes first", (await kim.sees("add your email first")) && !(await kim.sees("Remind me", 200))); ok("there's something to play now", (await kim.p.$$eval("section li button", (l) => l.map((b) => b.ariaLabel).join())) === "Play Dice Jail,Open Tea Timer,Play Snack Court");
  await kim.press("Add your email"); await kim.fill("#my-email", "kim@example.com"); await kim.fill('.sheet input[type="password"]', "a good long password"); await sleep(200); await kim.shot("fits-13-email"); await kim.p.keyboard.press("Enter"); ok("then it can remind them", await kim.sees("Remind me on my computer")); await sleep(500); await kim.shot("fits-14-ready");
  await kim.press("Remind me on my computer"); await kim.sees("waiting in your library on your computer"); await kim.press(/^Play Dice Jail/); ok("and they can play the rest", !!(await kim.app())); ok("nothing's too wide", !(await sideways(kim)));

  // The link, on a computer that doesn't know them
  const kc = await s.person("Kim"); await kc.go(`/a/${ids["Trail Race"]}`); await kc.sees("Password").catch(() => {}); ok("the link asks who they are", !(await kc.sees("Six tracks", 300))); await kc.fill('input[type="email"]', "kim@example.com"); await kc.fill('input[type="password"]', "a good long password"); await kc.p.keyboard.press("Enter"); ok("and then it's that game", (await kc.sees("Six tracks")) && kc.p.url().endsWith(ids["Trail Race"])); await kc.go("/"); ok("with the reminder there too", await kc.sees("You wanted to play Trail Race here"));

  // A tablet
  const mt = await held("Maya", 834, 1112, m); await mt.go("/"); await mt.p.waitForSelector(".wall li"); await sleep(700); t = await tags(mt); ok("a tablet only minds the computer one", /needs a computer/.test(t["Trail Race"]) && !/phones/.test(t["Dice Jail"]), JSON.stringify(t)); await mt.shot("fits-15-tablet"); await mt.press(/^Play Trail Race/); await sleep(500); ok("and asks the same", /needs a computer/.test(await sheet(mt))); await mt.shot("fits-16-tablet-ask"); await mt.press("Close", ".later"); await sleep(300);
  await mt.go(`/a/${ids["Dice Jail"]}`); await mt.press(/^Play Dice Jail/, ".actions"); await mt.app(); await sleep(400); ok("and the game knows its size", (await (await mt.app()).evaluate(() => innerWidth)) === 420); ok("a phone game keeps its shape there, with no code", (await mt.p.evaluate(() => document.querySelector("iframe").getBoundingClientRect().width)) === 420 && !(await mt.p.$("aside"))); await mt.shot("fits-17-tablet-tall");

  // Too late to be reminded, and nobody else's business
  const theo = await s.person("Theo"); await theo.go(`/j/${await code("Theo", ids["Tea Timer"])}`); await theo.newHere(); await theo.app(); ok("nobody else is reminded", !(await theo.ask("me")).later.length); ok("nor can anybody ask about what they can't see", (await theo.ask("do", { op: "me.later", a: { app: "nothere", on: true } }))?.error !== undefined);
  for (const x of [m, mp, mt, kim, kc, theo]) ok(`${x.name} saw no errors`, !x.errors.length, x.errors.join(" | "));
} catch (e) { await m.shot("fits-stuck"); ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
