// Your own picture, from Settings: a photo moved into the circle, or a drawn one, and going back. SHOTS=<folder> node test/face.mjs
import { deflateSync, crc32 } from "node:zlib"; import { mkdirSync, readFileSync, writeFileSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
import { begin, ok, sleep } from "./kit.mjs";
// The same folder every time, so its few pictures are written over and never pile up.
const s = await begin(8873), m = await s.person("Dan"), at = join(tmpdir(), "swif-face"); mkdirSync(at, { recursive: true });
/** A picture whose left half is red and right half is blue, so it shows which part was kept. */
function png(w, h) {
  const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) row.set(x < w / 2 ? [200, 30, 30] : [30, 30, 200], 1 + x * 3);
  const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc32(b), 4 + b.length); return o; }, head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  const f = join(at, `${w}x${h}.png`); writeFileSync(f, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(Buffer.concat(Array(h).fill(row)))), part("IEND", Buffer.alloc(0))])); return f;
}
/** A phone's photo: on its side, with a note saying so and where it was taken. */
async function phone(p) {
  const jpg = Buffer.from(await p.evaluate(() => { const c = Object.assign(document.createElement("canvas"), { width: 1200, height: 800 }), g = c.getContext("2d"); g.fillStyle = "#c81e1e"; g.fillRect(0, 0, 1200, 800); g.fillStyle = "#1e1ec8"; g.fillRect(0, 400, 1200, 400); return c.toDataURL("image/jpeg").split(",")[1]; }), "base64");
  const tiff = Buffer.alloc(26); tiff.write("II"); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4); tiff.writeUInt16LE(1, 8); tiff.writeUInt16LE(0x112, 10); tiff.writeUInt16LE(3, 12); tiff.writeUInt32LE(1, 14); tiff.writeUInt16LE(6, 18);
  const body = Buffer.concat([Buffer.from("Exif\0\0"), tiff, Buffer.from("GPS 45.4215 -75.6972")]), head = Buffer.from([0xff, 0xe1, 0, 0]); head.writeUInt16BE(body.length + 2, 2);
  const f = join(at, "phone.jpg"); writeFileSync(f, Buffer.concat([jpg.subarray(0, 2), head, body, jpg.subarray(2)])); return f;
}
const me = async () => { const x = await m.ask("me"); return x.people[x.me]; };
/** What shows by your name, outside the window. */
const seen = () => m.p.evaluate(() => [...document.querySelectorAll(".avatar img")].filter((i) => !i.closest(".sheet")).map((i) => i.getAttribute("src"))[0] ?? "drawn");
/** Its size, the colour at its left and right edge, and whether anything is written inside it. */
const look = (src) => m.p.evaluate(async (src) => { const b = await (await fetch(src)).arrayBuffer(), text = new TextDecoder("latin1").decode(b), i = new Image(); i.src = src; await i.decode(); const c = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height }), g = c.getContext("2d"); g.drawImage(i, 0, 0); const px = (x) => { const d = g.getImageData(x, i.height / 2, 1, 1).data; return d[0] > d[2] ? "red" : "blue"; }; return { w: i.width, h: i.height, left: px(1), right: px(i.width - 2), told: /Exif|GPS/.test(text) }; }, src);
const pick = async (f, button = "Use your own") => { const [c] = await Promise.all([m.p.waitForFileChooser(), m.press(button)]); await c.accept([f]); await sleep(500); };
const box = () => m.p.$eval(".sheet", (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); });
const on = () => m.p.evaluate(() => { const e = document.activeElement; return e.getAttribute("aria-label") ?? e.innerText; });
const has = async (sel) => !!(await m.p.$(sel));
/** Lets go of a file over something, and says whether that was dealt with rather than left for the browser to open. */
const drop = async (sel, f) => { const kept = await m.p.evaluate((sel, b64) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], "a.png", { type: "image/png" })); return !document.querySelector(sel).dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: d })); }, sel, readFileSync(f).toString("base64")); await sleep(500); return kept; };
const key = async (k, n = 1) => { for (let i = 0; i < n; i++) await m.p.keyboard.press(k); };
const chosen = () => m.p.$$eval("[role=radio][aria-checked=true]", (a) => a.map((e) => e.getAttribute("aria-label")).join());
const change = async () => { await m.press("Change your picture"); await sleep(300); };
const save = async () => { await m.press("Save"); await sleep(900); return me(); };
try {
  await m.go("/"); const other = await s.person("Hal"); await other.go("/signin"); await other.ask("begin", { name: "Hal", email: "hal@example.com", pass: "a good long password", group: "Hals" }); // The host, so that isn't Dan.
await m.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Reed Shed", emblem: "hut" }); await m.go("/"); await m.press("Settings"); await m.p.waitForFunction(() => { const e = document.querySelector(".sheet"); return e && !e.getAnimations().length; });
  const size = await box(), big = png(1800, 1200), still = async (when) => ok(`the window doesn't move: ${when}`, (await box()) === size, `${size} then ${await box()}`);
  ok("the old button is gone", !(await m.sees("Different picture", 100))); await m.shot("f1-you");

  // A drawn one.
  await change(); await m.shot("f2-choose"); await still("choosing");
  ok("the keyboard is on the title", (await on()) === "Your picture", await on()); ok("yours comes first, and is marked", (await chosen()) === "Picture 1, the one you have now", await chosen());
  ok("there are plenty to see", (await m.p.$$("[role=radio]")).length >= 60); ok("nothing to save yet", await m.p.evaluate(() => [...document.querySelectorAll(".your button")].find((b) => b.innerText === "Save").disabled));
  await m.p.$eval(".your .set", (e) => e.scrollTo(0, e.scrollHeight)); await sleep(300); ok("and more as you go down", (await m.p.$$("[role=radio]")).length >= 100); await m.p.$eval(".your .set", (e) => e.scrollTo(0, 0));
  await m.p.focus("[role=radio][aria-checked=true]"); await key("ArrowRight", 2); await key("ArrowDown"); ok("arrow keys go round them", (await chosen()) === "Picture 7" && (await on()) === "Picture 7", await chosen()); await sleep(300); await m.shot("f3-other");
  ok("looking changes nothing", (await me()).look === 0); await m.press("Back"); await sleep(200); ok("going back puts you on your picture", (await on()) === "Change your picture" && (await me()).look === 0, await on());
  await change(); await m.p.click("[aria-label='Picture 7']"); let x = await save(); ok("saving keeps it", x.look === 6 && (await on()) === "Change your picture", JSON.stringify([x, await on()]));

  // Your own.
  await change(); await pick(png(100, 90)); ok("a tiny one is turned away, and says why", await m.sees("That one is 100 by 90, so it would look blurry. Use one at least 128 each way.")); await m.shot("f4-small"); await still("a no");
  const odd = join(at, "notes.png"); writeFileSync(odd, "hello"); await pick(odd); ok("so is something that isn't a picture", await m.sees("swif can't open that. Use a PNG, JPEG, WebP or GIF."));
  await pick(big); await still("moving it"); ok("the keyboard is on the picture", /arrow keys/.test(await on()), await on()); await m.shot("f5-move");
  await key("Escape"); await sleep(200); ok("Escape goes back a step, not out", (await on()) === "Use your own" && (await has(".your .set")), await on());
  await pick(png(3000, 1000)); await key("ArrowRight", 40); x = await save(); let p = await look(x.pic); ok("arrow keys move it, up to the edge", p.left === "blue" && p.right === "blue", JSON.stringify(p)); ok("it's square, and 512", p.w === 512 && p.h === 512); ok("it shows everywhere", (await seen()) === x.pic, await seen()); ok("you're back on your picture", (await on()) === "Change your picture", await on()); await m.shot("f6-yours"); await still("saved");
  await change(); ok("your own is marked", (await chosen()) === "Your own picture, the one you have now", await chosen()); await m.shot("f7-again");
  await pick(big); const f = await (await m.p.$(".stage")).boundingBox(), mid = [f.x + f.width / 2, f.y + f.height / 2]; await m.p.mouse.move(...mid); for (let k = 0; k < 40; k++) await m.p.mouse.wheel({ deltaY: -100 });
  const zoom = () => m.p.$eval(".zoom input", (e) => +e.value); await sleep(200); ok("the wheel zooms, and stops before it blurs", Math.abs((await zoom()) - 1200 / 256) < 0.02, String(await zoom())); await m.p.mouse.down(); await m.p.mouse.move(f.x + 5, mid[1], { steps: 8 }); await m.p.mouse.up(); await m.shot("f8-close"); p = await look((await save()).pic); ok("dragging moves it, and close in it keeps the size it really is", p.w === 256 && p.h === 256 && p.left === "blue", JSON.stringify(p));
  await change(); await pick(png(300, 200)); p = await look((await save()).pic); ok("a small one isn't blown up", p.w === 200 && p.h === 200 && p.left === "red" && p.right === "blue", JSON.stringify(p));
  ok("one dropped on your picture goes straight to moving it", (await drop(".me .pic", big)) && (await has(".stage")) && /arrow keys/.test(await on()), await on());
  await pick(await phone(m.p), "Pick another"); p = await look((await save()).pic); ok("a phone's photo stands the right way up", p.w === 512 && p.left === "blue" && p.right === "red", JSON.stringify(p)); ok("and where it was taken stays behind", !p.told);
  await change(); ok("one can be dropped while choosing too", (await drop(".your .set", big)) && (await has(".stage"))); await m.press("Back"); await sleep(200);

  // When the server says no.
  await pick(big); await m.p.evaluate(() => { window.__f = window.fetch; window.fetch = (u, o) => (String(u).startsWith("/api/pic") ? Promise.resolve(new Response(JSON.stringify({ sorry: "That's a lot of pictures. Try again in an hour." }), { status: 429 })) : window.__f(u, o)); }); await m.press("Save"); ok("if it doesn't go through, it says so and keeps your place", (await m.sees("Try again in an hour.")) && (await has(".stage"))); await m.shot("f9-no"); await still("a no from the server"); await m.p.evaluate(() => { window.fetch = window.__f; }); await m.press("Back"); await sleep(200);

  // And back to a drawn one.
  await m.p.click("[aria-label='Picture 1']"); x = await save(); ok("a drawn one takes the photo off", !x.pic && x.look === 6 && (await seen()) === "drawn", JSON.stringify(x));
  ok("one page of settings has no list of pages", !(await has("[role=tab]"))); await change(); await m.press("Back"); await sleep(200); ok("and Back still goes back", await has(".me .pic"));

  // On a phone.
  const wide = () => m.p.$eval(".sheet", (e) => [...e.querySelectorAll(".your *")].filter((c) => !c.closest(".hole") && c.getBoundingClientRect().right > e.getBoundingClientRect().right + 1).length);
  await m.p.setViewport({ width: 390, height: 780 }); await change(); await m.shot("f10-phone"); ok("nothing sticks out on a phone", !(await wide())); await pick(big); await m.shot("f11-phone"); ok("nor while moving it", !(await wide())); ok("and it saves there", !!(await save()).pic); await m.shot("f12-phone");
} catch (e) { await m.shot("f-stuck"); ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 4).join("\n")); }
await s.end();
