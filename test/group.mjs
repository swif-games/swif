// A group's own page: its name, its icon and banner, what new people can do, and Discord. SHOTS=<folder> node test/group.mjs
import { deflateSync, crc32 } from "node:zlib"; import { mkdirSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8874), m = await s.person("Dan"), at = join(tmpdir(), "swif-face"); mkdirSync(at, { recursive: true });
/** Orange on the left, blue on the right, with stripes across so it's plain when it has been moved. */
function png(w, h) {
  const row = (y) => { const r = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) r.set(y % 80 < 6 ? [246, 241, 217] : x < w / 2 ? [214, 110, 60] : [40, 90, 170], 1 + x * 3); return r; };
  const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), 4 + b.length); return o; }, head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2], 8);
  const f = join(at, `g${w}x${h}.png`); writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(Buffer.concat(Array.from({ length: h }, (_, y) => row(y))))), part("IEND", Buffer.alloc(0))])); return f;
}
const group = async () => (await m.ask("me")).groups[0], has = async (q) => !!(await m.p.$(q));
const box = () => m.p.$eval(".sheet", (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); });
const pick = async (f, b = "Use your own") => { const [c] = await Promise.all([m.p.waitForFileChooser(), m.press(b)]); await c.accept([f]); await sleep(500); };
const open = async (what) => { await m.p.click(`[data-part=${what}]`); await sleep(250); };
const save = async () => { await m.press("Save"); await sleep(900); return group(); };
const side = (sel) => m.p.$eval(sel, (e) => e.getAttribute("src")).catch(() => "drawn");
try {
  await m.go("/"); await m.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Reed Shed", emblem: "hut" }); await m.go("/");
  await m.p.click(".pickname"); await m.press("Group settings"); await m.p.waitForFunction(() => { const e = document.querySelector(".sheet"); return e && !e.getAnimations().length; }); const size = await box(), still = async (w) => ok(`the window doesn't move: ${w}`, (await box()) === size, `${size} then ${await box()}`); await m.shot("g1-page");
  await m.fill("#group-title", "Moth Hour"); ok("the name shows before it's saved", (await m.p.$eval(".top .called b", (e) => e.innerText)) === "Moth Hour"); await save(); ok("and is saved", (await group()).name === "Moth Hour");
  await m.press("People", ".side"); await sleep(250); await still("the people page"); ok("alone, it says so", (await m.sees("Nobody else is here yet")) && !(await m.sees("People already here"))); await m.press(/^Ask to share/); await sleep(300); ok("new people can be made to ask", (await group()).start === "ask" && (await m.sees("You say yes before anybody else sees it.")));
  await m.fill("#voice", "example.com/x"); ok("something that isn't Discord can't be saved", await m.p.$eval(".page form:last-of-type .btn", (e) => e.disabled)); await m.fill("#voice", "discord.gg/moth"); await save(); ok("Discord is kept, and everyone gets the link", (await group()).voice === "discord.gg/moth" && (await m.p.$eval("nav", (e) => e.innerText.includes("Open Discord")))); await m.shot("g1b-people");
  await m.press("Usage", ".side"); await sleep(500); await still("usage"); ok("an empty group says so", await m.sees("Nothing here takes up any room yet.")); await m.shot("g1c-nothing"); await m.press("Look", ".side"); await sleep(250);

  await open("icon"); await still("picking an icon"); await m.shot("g2-icon"); ok("nothing to save yet", await m.p.$eval(".do .btn", (e) => e.disabled));
  await m.p.click("[aria-label='Cat']").catch(() => m.p.$$eval(".drawn .set button", (a) => a[9].click())); await sleep(200); ok("looking changes nothing", (await group()).emblem === "hut"); let g = await save(); ok("a drawn one is saved", g.emblem !== "hut" && !g.icon, g.emblem);
  await open("icon"); await pick(png(80, 80)); ok("a tiny one is turned away, and says why", await m.sees("That one is 80 by 80, so it would look blurry. Use one at least 96 by 96.")); await pick(png(900, 600)); await still("moving an icon"); await m.shot("g3-icon-move"); g = await save(); ok("your own icon is saved", /^\/pic\//.test(g.icon ?? "")); 

  await open("banner"); await still("picking a banner"); await m.shot("g4-banner"); await m.p.$$eval(".drawn .set button", (a) => a[2].click()); g = await save(); ok("a drawn banner can differ from the icon", g.sky && g.sky !== g.emblem && !!g.icon, JSON.stringify([g.sky, g.emblem]));
  await open("banner"); await pick(png(500, 300)); ok("a small banner is turned away", await m.sees("That one is 500 by 300, so it would look blurry. Use one at least 600 by 400.")); await pick(png(1800, 1000)); await still("moving a banner"); await m.p.focus(".stage"); for (let i = 0; i < 3; i++) await m.p.keyboard.press("+"); await m.shot("g5-banner-move"); g = await save(); ok("your own banner is saved", /^\/pic\//.test(g.wide ?? "")); ok("and heads the side menu", (await side("nav .art img")) === g.wide); await m.shot("g6-done");
  await m.p.keyboard.press("Escape"); await sleep(400); await m.shot("g7-library"); ok("Escape closes it", !(await has(".sheet")));

  // What a friend sees before they join, and in the chat.
  const { links } = await m.ask("do", { op: "group.invite", a: { group: g.id, who: ["Ana"] } }), ana = await s.person("Ana"); await ana.go(`/j/${links[0].code}`); await sleep(500); await ana.shot("g8-invite"); ok("the invite has the group's icon", await ana.p.evaluate((u) => [...document.images].some((i) => i.getAttribute("src") === u && i.naturalWidth), g.icon));
  const card = await ana.p.evaluate(async () => { const h = await (await fetch(location.href)).text(); return /og:image" content="[^"]*?(\/card[^"]+)"/.exec(h)?.[1]; }), draw = async (n, y = 200, spots = [540, 660]) => { const x = await ana.p.evaluate(async () => { const at = /og:image" content="[^"]*?(\/card[^"]+)"/.exec(await (await fetch(location.href)).text())?.[1], b = new Uint8Array(await (await fetch(at)).arrayBuffer()); let t = ""; for (const c of b) t += String.fromCharCode(c); return btoa(t); }), b = Buffer.from(x, "base64"); if (process.env.SHOTS) writeFileSync(join(process.env.SHOTS, `${n}.png`), b); /** The colours either side of the middle of the art. */
    return ana.p.evaluate(async (x, y, spots) => { const i = new Image(); i.src = `data:image/png;base64,${x}`; await i.decode(); const c = Object.assign(document.createElement("canvas"), { width: 1200, height: 630 }).getContext("2d"); c.drawImage(i, 0, 0); return spots.map((at) => { const [r, , b] = c.getImageData(at, y, 1, 1).data; return r > b + 40 ? "orange" : b > r + 40 ? "blue" : "other"; }).join(); }, x, y, spots); };
  ok("the picture in a chat has the group's icon", !!card && (await draw("g9-card-icon", 327, [300, 430])) === "orange,blue");

  await m.p.click(".pickname"); await m.press("Group settings"); await sleep(400); await open("icon"); ok("yours comes first", (await m.p.$eval("[role=radio][aria-checked=true]", (e) => e.getAttribute("aria-label"))) === "Your own, the one you have now"); await m.press("Adjust this one"); await sleep(400); ok("and can be adjusted", await has(".stage")); await m.p.keyboard.press("Escape"); await sleep(200); await m.p.$$eval(".drawn .set button", (a) => a[4].click()); g = await save(); ok("a drawn one takes your own off", !g.icon);
  await m.p.setViewport({ width: 390, height: 800 }); await sleep(300); await m.shot("g11-phone");
  const bad = await m.p.evaluate(async (id) => { const r = await fetch("/api/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "group.edit", a: { group: id, wide: "https://example.com/x.png" } }) }); return (await r.json(), (await (await fetch("/api/me")).json()).groups[0].wide); }, g.id); ok("a picture from somewhere else isn't taken", !bad);
} catch (e) { await m.shot("g-stuck"); ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
