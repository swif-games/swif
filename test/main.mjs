// The main path: start a group, share something, invite a friend, use it together, update it, go back, and leave feedback.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8791);
const dir = join(s.data, "votes"); mkdirSync(join(dir, "js"), { recursive: true });
const page = (v) => `<!doctype html><html><head><title>Movie Votes</title><script src="js/a.js"></script></head><body><h1>Votes ${v}</h1><p id=who></p><p id=n></p><button id=b>Vote</button></body></html>`;
writeFileSync(join(dir, "index.html"), page(1));
writeFileSync(join(dir, "js/a.js"), `addEventListener("load",()=>{const n=document.getElementById("n");const show=()=>n.textContent="n="+(localStorage.getItem("n")||0);show();document.getElementById("who").textContent=swif.me+"|"+swif.maker+"|"+swif.people.join(",");document.getElementById("b").onclick=()=>{localStorage.setItem("n",+(localStorage.getItem("n")||0)+1);show()};addEventListener("storage",show)})`);
const put = (x, of) => x.look([["index.html", readFileSync(join(dir, "index.html"), "utf8")], ["js/a.js", readFileSync(join(dir, "js/a.js"), "utf8")]], { folder: "votes", of });

try {
  const dan = await s.person("Dan");
  await dan.go(s.hostPath());
  ok("the host's link starts at Start a group", await dan.sees("Start a group"));
  await dan.fill("#group-name", "Friday Film Club"); await dan.press(/^Start Friday/);
  await dan.fill("#my-name", "Dan"); await dan.fill("#sign-email", "dan@example.com"); await dan.fill("#sign-pass", "short"); await dan.press("Create account");
  ok("a short password is turned away", await dan.sees("at least 8 characters"));
  await dan.fill("#sign-pass", "a good long password"); await dan.press("Create account"); await dan.press("Continue");
  ok("Dan is in the library", await dan.sees("Nothing to open yet")); await dan.shot("1-empty");
  ok("the group has its name", await dan.sees("Friday Film Club"));
  await dan.press("Share the first one", ".blank"); ok("nobody's asked for files or folders", !/\b(folder|files?|drop)\b/i.test(await dan.text()) && !(await dan.p.$("input[type=file]"))); await dan.shot("2-share");
  await put(dan);
  ok("it's read, and named from its title", await dan.sees("Movie Votes") && await dan.sees("Share it") || await dan.sees("Add to Friday Film Club")); await dan.shot("3-ready");
  await dan.press("Try it first"); let f = await dan.app(); await sleep(300);
  ok("trying it runs it for real", (await f.evaluate(() => document.body.innerText)).includes("Dan|true"), await f.evaluate(() => document.body.innerText)); await dan.shot("4-try");
  await dan.press(/^Close Movie/); await dan.press(/^Add to Friday/);
  ok("it's up", await dan.sees("Movie Votes is live")); await dan.shot("5-up");
  ok("inviting is offered, not asked", await dan.sees("Nobody else is in") && !(await dan.p.$("#invite-who"))); await dan.press("Invite friends"); await dan.sees("Your friend's name"); await sleep(300); await dan.shot("5b-invite"); ok("on your own computer, it says the links only work there", await dan.sees("so these links only open here")); ok("an invite is to the group unless you pick an app", (await dan.p.$eval("#invite-thing", (s) => s.value === "" && s.selectedOptions[0].text.startsWith("Join "))) && !/invited you to (play|try) /.test(await dan.p.$eval(".lc", (e) => e.innerText))); await dan.p.select("#invite-thing", await dan.p.$eval("#invite-thing", (s) => s.options[1].value)); await sleep(500); ok("and picking one says so", await dan.sees(/invited you to (play|try) /)); await dan.shot("5c-invite-app"); await dan.fill("#invite-who", "Ana"); await dan.press(/^Copy link for Ana/); await sleep(300);
  const link = await dan.copied(); ok("a link for Ana is copied", /\/j\/[a-z0-9]+$/.test(link), link);

  const ana = await s.person("Ana");
  await ana.go(new URL(link).pathname);
  ok("the invite says who and what", await ana.sees("Dan invited you to") && await ana.sees("Have an account on swif.localhost?")); await ana.shot("6-invite"); await ana.press("I'm new here"); ok("and her name is in it now", (await ana.p.$eval("#invite-name", (e) => e.value)) === "Ana");
  await ana.press("Join and open Movie Votes"); f = await ana.app(); await sleep(300);
  ok("Ana lands in the app", (await f.evaluate(() => document.body.innerText)).includes("Ana|false"), await f.evaluate(() => document.body.innerText)); await ana.shot("7-in");
  ok("Dan sees Ana is in it", await dan.sees("Ana's in") || await dan.sees("In Movie Votes"));

  await dan.press("Open it"); const df = await dan.app(); await sleep(400);
  await f.evaluate(() => document.getElementById("b").click()); await sleep(700);
  ok("a vote reaches the other person live", (await df.evaluate(() => document.getElementById("n").textContent)) === "n=1", await df.evaluate(() => document.getElementById("n").textContent));
  await df.evaluate(() => document.getElementById("b").click()); await sleep(700);
  ok("and back again", (await f.evaluate(() => document.getElementById("n").textContent)) === "n=2");
  await dan.press(/^Close Movie/); await ana.press(/^Close Movie/);
  await ana.p.reload(); ok("a reload keeps Ana in", await ana.sees("Movie Votes")); await ana.shot("8-home");
  await ana.press(/^Add your email/); await ana.fill("#my-email", "ana@example.com"); await ana.fill("#my-pass", "anas own password"); await ana.press("Save");
  ok("Ana adds an email", await ana.sees("gets you back in"));

  // An update, and going back
  writeFileSync(join(dir, "index.html"), page(2));
  await dan.press("See it in the library"); await dan.shot("9-page"); { const id = new URL(dan.p.url()).pathname.split("/").pop(); await dan.press("Share a new version"); await dan.sees("Update Movie Votes"); await dan.shot("9b-again"); await put(dan, id); }
  await dan.fill("#own-note", "Bigger buttons"); await dan.press("Send the update");
  { const y = await dan.sees("Movie Votes is updated"); ok("the update is out", y, y ? "" : (await dan.text()).slice(0, 1500) + dan.errors.join("|")); } await dan.shot("10-updated");
  await ana.press(/^Open Movie Votes/); f = await ana.app(); await sleep(300);
  ok("Ana gets 1.1", (await f.evaluate(() => document.body.innerText)).includes("Votes 2")); ok("votes are still there", (await f.evaluate(() => document.getElementById("n").textContent)) === "n=2");
  await f.evaluate(() => { const s = document.createElement("script"); s.textContent = "votes()"; document.body.append(s); });
  ok("Ana is asked what happened", await ana.sees("hit an error")); await ana.press("Say what happened");
  await ana.fill(".tellbox textarea", "It broke when I voted twice"); await ana.shot("11-tell"); await ana.press("Send feedback");
  ok("feedback is sent", await ana.sees("Feedback sent to Dan")); await ana.press(/^Close Movie/);
  await dan.go("/"); ok("Dan hears about both", await dan.sees("2 things need you") || await dan.sees("broke for Ana")); await dan.shot("12-needs");
  await dan.press("Made by you", "nav"); ok("the error is there", await dan.sees("votes is not defined")); await dan.shot("13-yours");
  await dan.press(/^Put everyone back on 1\.0/); ok("everyone goes back", await dan.sees("Everyone gets 1.0 next time"));
  await dan.press(/feedback on Movie Votes/i); await dan.press("Reply"); await dan.fill(".do input", "Fixed tomorrow, sorry"); await dan.press("Send"); 
  ok("Ana hears back", await ana.sees("replied to your feedback")); await ana.shot("14-answer");
  // Feedback that's neither a fault nor an idea
  { const m = await ana.ask("me"); await ana.go(`/a/${Object.values(m.items).flat().find((x) => x.name === "Movie Votes").id}`); } await ana.press("Give feedback"); await ana.p.waitForSelector(".tellbox"); ok("feedback starts with nothing chosen", await ana.p.$$eval(".tellbox .pick button", (b) => b.length === 2 && b.every((x) => x.getAttribute("aria-pressed") === "false"))); await ana.press("I have an idea"); await ana.press("I have an idea"); ok("and a choice can be taken back", await ana.p.$$eval(".tellbox .pick button", (b) => b.every((x) => x.getAttribute("aria-pressed") === "false")));
  await ana.fill(".tellbox textarea", "We love this one"); await ana.shot("14b-say"); await ana.press("Send feedback"); await ana.sees("Feedback sent to Dan");
  const praise = async (who) => (await who.ask("me")).tells.find((t) => t.text === "We love this one"); await dan.go("/yours"); await dan.press(/feedback on Movie Votes[\s\S]*love this one/); ok("it isn't called a fault", (await praise(dan)).kind === "say" && await dan.sees("A message,")); await dan.press("More", ".body"); ok("there's nothing to fix or add", !/I've (fixed|added) it|won't be changing/.test(await dan.text())); await dan.shot("14c-said"); await dan.press("Put it away"); await sleep(300); ok("and putting it away tells nobody it's fixed", (await praise(dan)).state === "done" && !(await praise(ana)).news && !(await praise(ana)).note); await ana.go("/");
  await ana.press(/^Open Movie Votes/); f = await ana.app(); ok("Ana is back on the old one", (await f.evaluate(() => document.body.innerText)).includes("Votes 1")); await ana.press(/^Close Movie/);

  // Taking Ana out shuts the app too
  const addr = f.url(); await dan.press(/^People/, "nav"); await dan.press(/^Ana/, ".sheet"); await dan.shot("15-friend"); await dan.press("More for Ana"); await dan.press(/^Remove from/); await dan.press("Remove Ana");
  ok("Ana loses the group at once", await ana.sees("not in a group right now"));
  const still = await ana.ask("open", { app: "x" }); ok("and can't open things", still.status >= 400); void addr;

  // Coming back
  await dan.press(/^You, Dan/); await dan.shot("16-settings"); await dan.press("Sign out"); await sleep(600);
  ok("signed out", await dan.sees("Sign in")); ok("it remembers who was here", await dan.sees("Is this you?")); await dan.press("That's not me"); await dan.fill("#sign-email", "DAN@example.com"); await dan.fill("#sign-pass", "wrong password"); await dan.press("Sign in"); ok("a wrong password is refused", await dan.sees("isn't right"));
  await dan.fill("#sign-pass", "a good long password"); await dan.press("Sign in"); ok("Dan is back", await dan.sees("Movie Votes"));
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
