// Pictures of every screen, for a group just starting, a small one and a full one. To look at, not a check. SHOTS=<folder> [ART=<folder of name-cover|banner|icon.png>] [ONLY=new,small,full,doors] [W=1280] node test/tour.mjs
import { existsSync, mkdirSync, readFileSync } from "node:fs"; import { join } from "node:path";
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(Number(process.env.PORT ?? 8868)), art = process.env.ART ?? "", only = (process.env.ONLY ?? "new,small,full,doors").split(","), W = Number(process.env.W ?? 1280), H = W > 1500 ? 1000 : 860;
if (process.env.SHOTS) mkdirSync(process.env.SHOTS, { recursive: true });
const missed = [];
const make = async (name) => { const x = await s.person(name); await x.p.setViewport({ width: W, height: H }); x.act = (op, a) => x.ask("do", { op, a }); x.hit = (t) => x.press(new RegExp(t)); return x; };
/** One picture. When a screen can't be reached the rest still get taken. */
const snap = async (x, name, how = async () => {}, wait = 550) => { try { await how(); await sleep(wait); await x.shot(name); } catch (e) { missed.push(`${name}: ${e.message.split("\n")[0].slice(0, 90)}`); } };
const shut = async (x) => { const c = await x.p.$(".win button[title=\"Close\"]"); if (c) { await c.click(); await sleep(300); } for (let k = 0; k < 2; k++) { await x.p.keyboard.press("Escape"); await sleep(120); } };
/** A whole page, however long, by making the window that tall. */
const whole = async (x, name, path) => { try { if (path) await x.go(path); await sleep(500); const h = await x.p.evaluate(() => document.querySelector(".content")?.scrollHeight ?? innerHeight); await x.p.setViewport({ width: W, height: Math.min(3200, Math.max(H, h)) }); await sleep(600); await x.shot(name); await x.p.setViewport({ width: W, height: H }); await sleep(150); } catch (e) { missed.push(`${name}: ${e.message}`); } };
const page = (title, more = "") => `<title>${title}</title><style>body{margin:0;height:100vh;display:grid;place-items:center;font:600 40px system-ui;background:#16324a;color:#f6f1d9}</style><h1>${title}</h1>${more}`;
async function share(x, g, { name, line = "", note, more = "", of, kind, art: has = [], only: few }) {
  const d = await x.p.evaluate(async (html, group, of) => (await (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, of, files: [["index.html", new Blob([html]).size]] }) + "\n", html]) })).json()), page(name, more), g, of);
  const pics = {}; for (const [as, k] of [["cover", "pic"], ["banner", "wide"], ["icon", "icon"]]) { const f = join(art, `${name.replace(/\W/g, "")}-${as}.png`); if (!has.includes(as) || !art || !existsSync(f)) continue; const b = readFileSync(f).toString("base64"); const r = await x.p.evaluate(async (b, as) => (await fetch(`/api/pic?as=${as}`, { method: "POST", body: Uint8Array.from(atob(b), (c) => c.charCodeAt(0)) })).json(), b, as); if (r.pic) pics[k] = r.pic; else missed.push(`${name} ${as}: ${JSON.stringify(r)}`); }
  const r = await x.act("draft.send", { id: d.id, group: g, name, note: note ?? line, kind: kind ?? d.kind, ...(few ? { to: few } : {}), ...pics }); if (r.status !== 200) missed.push(`${name}: ${JSON.stringify(r).slice(0, 160)}`);
  const me = await x.ask("me"); return Object.values(me.items).flat().find((i) => i.name === name)?.id;
}
const group = async (x) => (await x.ask("me")).groups[0].id;
const join1 = async (x, g, name, thing) => { const l = (await x.act("group.invite", { group: g, who: [name], thing })).links[0].code, y = await make(name); await y.go(`/j/${l}`); await y.ask("join", { code: l, name }); return y; };
const start = async (name, g, emblem) => { const x = await make(name); await x.go("/"); await x.ask("begin", { name, email: `${name.toLowerCase()}@example.com`, pass: "a good long password", group: g, emblem }); return x; };

const tours = {
  /** Day one: nobody else, nothing shared. */
  async new() {
    const x = await start("Mia", "Sunday Club", "cat"); await whole(x, "new-01-library", "/"); await whole(x, "new-02-made-by-you", "/yours"); await whole(x, "new-03-share", "/share");
    await x.go("/"); await snap(x, "new-04-invite", () => x.hit("Invite friends")); await shut(x); await snap(x, "new-05-people", () => x.hit("^Just you")); await shut(x);
    await snap(x, "new-06-settings", () => x.hit("^Settings$")); await shut(x); await snap(x, "new-07-start-another", async () => { await x.hit("Just you$|Sunday Club"); await x.hit("^Start a group"); }); await shut(x);
    await share(x, await group(x), { name: "Tea Timer", line: "Three minutes, then it nags you" }); await whole(x, "new-08-library-one-app", "/"); await whole(x, "new-09-yours-one-app", "/yours");
  },
  /** Two people and two things. */
  async small() {
    const x = await start("Mia", "Flat 4", "cat"), g = await group(x), a = await share(x, g, { name: "Chore Wheel", line: "Spin it. No arguing.", art: ["cover", "icon"] }), y = await join1(x, g, "Sam"); const b = await share(y, g, { name: "Tea Timer", line: "Three minutes, then it nags you" });
    await whole(x, "small-01-library", "/"); await whole(x, "small-02-made-by-you", "/yours"); await whole(x, "small-03-my-app", `/a/${a}`); await whole(x, "small-04-friends-app", `/a/${b}`); await whole(y, "small-05-friend-library", "/");
    await snap(x, "small-06-friend-card", async () => { await x.go("/"); await x.hit("^Sam"); }); await shut(x);
  },
  /** A group that's been going a while, with most things that can happen, happening. */
  async full() {
    const x = await start("Dan", "Reed Shed", "hut"), g = await group(x), n = await share(x, g, { name: "Kite", line: "Plan a trip together, day by day", art: ["cover", "banner", "icon"] }), p = await share(x, g, { name: "Plant Sitter", line: "Whose turn it is to water what" });
    const ana = await join1(x, g, "Ana"), pri = await join1(x, g, "Priya"), theo = await join1(x, g, "Theo");
    const f = await share(ana, g, { name: "Which Film", line: "Everyone picks one, everyone gets one veto", art: ["cover", "icon"] }), c = await share(pri, g, { name: "Chore Wheel", line: "Spin it. No arguing.", art: ["cover", "icon"] }), dj = await share(theo, g, { name: "Dice Jail", line: "Put your worst dice in jail", more: "<canvas></canvas>", kind: "Game", art: ["cover", "icon"] }); await share(theo, g, { name: "Tiny Golf", line: "Nine holes, one button", more: "<canvas></canvas>", kind: "Game" }); await share(ana, g, { name: "Bin Day", line: "Which bin goes out tonight" });
    await share(x, g, { name: "Plant Sitter", note: "It remembers holidays now", of: p, more: "<p>2</p>" }); await share(theo, g, { name: "Dice Jail", note: "Dice can serve longer sentences", of: dj, more: "<canvas></canvas><p>2</p>" });
    await share(x, g, { name: "Kite", note: "Find places near you", of: n, more: "<script>if(0)navigator.geolocation.getCurrentPosition(()=>{})</script>" });
    for (const [w, app, text] of [[ana, n, "Booked Lisbon with this, it worked"], [pri, n, "Can it do trains?"], [theo, f, "I'm vetoing everything"]]) await w.act("app.note", { app, text });
    await ana.act("want.add", { group: g, text: "Something that splits the bill when somebody only had soup" }); await x.act("want.add", { group: g, text: "A countdown to the cabin trip" });
    await ana.act("tell.send", { app: n, kind: "wrong", text: "The map is blank on my laptop" }); await pri.act("tell.send", { app: p, kind: "idea", text: "Let me add a photo of each plant" }); await x.act("group.invite", { group: g, who: ["Jo"] });
    await ana.go("/"); await pri.go("/"); await theo.go("/"); void ana.p.evaluate(() => 0); try { await theo.go(`/a/${n}`); await theo.hit("^Open"); } catch {}
    await sleep(500); await whole(x, "full-01-library", "/"); await whole(x, "full-02-made-by-you", "/yours"); await whole(x, "full-03-my-app", `/a/${n}`); await whole(x, "full-04-my-plain-app", `/a/${p}`); await whole(x, "full-05-friends-app", `/a/${dj}`);
    await snap(x, "full-06-my-app-top", () => x.go(`/a/${n}`)); await snap(x, "full-07-manage", async () => { await x.hit("^Manage "); }, 900); await snap(x, "full-08-update-waiting", async () => { await x.go(`/a/${n}`); await x.hit("^Review"); }); await shut(x);
    await snap(x, "full-09-who-can-open", () => x.hit("Change who can open|^Change$")); await shut(x); await snap(x, "full-10-pictures", () => x.hit("Change pictures")); await shut(x);
    await snap(x, "full-11-app-open", async () => { await x.go(`/a/${f}`); await x.hit("^Open"); await sleep(900); }); await snap(x, "full-12-feedback-form", () => x.hit("Give feedback on")); await shut(x); await shut(x);
    await x.go("/"); await snap(x, "full-13-people", () => x.hit("^People")); await shut(x); await snap(x, "full-14-friend-card", () => x.hit("^Ana")); await shut(x); await snap(x, "full-15-friend-in-app", () => x.hit("^Theo")); await shut(x);
    await snap(x, "full-16-invite", async () => { await x.hit("^Invite friends"); }); await shut(x); await snap(x, "full-17-group-menu", () => x.p.click(".pickname")); await snap(x, "full-18-group-settings", () => x.hit("^Group settings")); await snap(x, "full-18b-group-people", () => x.hit("^People$")); await snap(x, "full-18c-group-usage", () => x.hit("^Usage$")); await shut(x); await snap(x, "full-19-settings", () => x.hit("^Settings$")); await shut(x);
    await snap(x, "full-20-make-it", () => x.hit("^I'll make")); await shut(x); await snap(x, "full-21-feedback-open", async () => { await x.go("/yours"); await x.hit("Ana"); }); await shut(x);
    await snap(x, "full-22-nothing-found", async () => { await x.go("/"); await x.fill("#find", "zebra"); }); await whole(x, "full-23-share", "/share"); await whole(x, "full-24-share-update", `/a/${p}`); await snap(x, "full-25-update-page", async () => { await x.hit("Share a new version"); });
    await whole(ana, "full-26-friend-library", "/"); await whole(ana, "full-27-friend-sees-app", `/a/${n}`); await whole(ana, "full-28-friend-made", "/yours");
    const l2 = await start("Mia", "Flat 4", "cat"), g2 = await group(l2), code = (await l2.act("group.invite", { group: g2, who: ["Dan"] })).links[0].code; await x.go(`/j/${code}`); await x.ask("join", { code }); await whole(x, "full-29-two-groups", "/");
  },
  /** Everything before you're in. */
  async doors() {
    const x = await start("Dan", "Reed Shed", "hut"), g = await group(x), a = await share(x, g, { name: "Kite", line: "Plan a trip together, day by day", art: ["cover", "banner", "icon"] }), c = (await x.act("group.invite", { group: g, who: ["Ana"] })).links[0].code, d = (await x.act("group.invite", { group: g, who: ["Sam"], thing: a })).links[0].code, back = (await x.act("me.app", {})).code;
    const y = await make("Stranger"); for (const [k, path] of [["01-start", "/"], ["02-sign-in", "/signin"], ["03-invite-group", `/j/${c}`], ["04-invite-app", `/j/${d}`], ["05-dead-link", "/j/abcdefgh2345"], ["06-app-address", `/a/${a}`], ["07-download", "/download"], ["08-sign-in-link", `/signin/${back}`], ["09-used-link", "/signin/abcdefgh2345"]]) await whole(y, `door-${k}`, path);
    await snap(y, "door-10-start-friends", async () => { await y.go(s.hostPath()); await y.sees("Start a group"); }); await whole(x, "door-11-desktop", "/desktop"); await whole(x, "door-12-known-invite", `/j/${c}`);
  },
};
for (const k of only) try { await tours[k](); } catch (e) { missed.push(`${k}: ${e.stack.split("\n").slice(0, 3).join(" ")}`); }
console.log(missed.length ? `Not taken:\n${missed.join("\n")}` : "All taken"); ok("done", true); await s.end();
