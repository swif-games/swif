// The pictures invites turn into. node test/cards.mjs, and SHOTS=<folder> to look at them.
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { begin, ok } from "./kit.mjs";
const at = mkdtempSync(join(tmpdir(), "swif-cards-")); process.env.SWIF_DATA = at; process.env.SWIF_SITE = `http://swif.localhost:${8797 + Number(process.env.SHIFT ?? 0)}`;
const w = await import("../server/world.ts"), { setSetting, token } = await import("../server/db.ts"), { putBlob, lookLink } = await import("../server/intake.ts");
const zed = w.newUser("Robin"); setSetting("host", zed); const g = w.startGroup(zed, "Reed Shed", "hut"), g2 = w.startGroup(zed, `The <b>"Tuesday" & Thursday</b> Boardgames Club`, "mug"), g3 = w.startGroup(zed, "日本の友達", "moon");
const add = (group, name, pic) => { const d = lookLink("example.com", group); w.putDraft(zed, { ...d, name }); return w.act(zed, "draft.send", { id: d.id, look: w.lookOf(d), group, name, kind: "Game", pic }).app; };
let n = 0; const invite = (group, thing) => w.act(zed, "group.invite", { group, who: [`Ana ${++n}`], thing }).links[0].code;
const pic = `/pic/${putBlob(readFileSync("public/cards/site.png"))}`, fake = `/pic/${putBlob(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(5000, 7)]))}`;
const codes = { group: invite(g), long: invite(g2), other: invite(g3), app: invite(g, add(g, "Dice Jail")), pic: invite(g, add(g, "Movie Night Voting", pic)), broken: invite(g, add(g, "Broken Picture", fake)) };
const s = await begin(8797, { SWIF_DATA: at }), out = process.env.SHOTS; if (out) mkdirSync(out, { recursive: true });
const site = process.env.SWIF_SITE, meta = async (p) => { const t = await (await fetch(site + p)).text(); return Object.fromEntries([...t.matchAll(/property="(og:[\w:]+)" content="([^"]*)"/g)].map((m) => [m[1], m[2]])); };
await Promise.all(Object.entries(codes).map(async ([k, c]) => {
  const m = await meta(`/j/${c}`), t = Date.now(), r = await fetch(m["og:image"]), b = Buffer.from(await r.arrayBuffer());
  const plain = k === "other"; ok(`${k}: a picture comes back`, r.ok && /png/.test(r.headers.get("content-type")) && b.length > 10000, `${r.status} ${r.headers.get("content-type")} ${b.length}`);
  if (/png/.test(r.headers.get("content-type"))) ok(`${k}: 1200 by 630`, b.readUInt32BE(16) === 1200 && b.readUInt32BE(20) === 630);
  ok(`${k}: ${plain ? "the plain one" : "its own, not the plain one"}`, b.equals(readFileSync("public/cards/site.png")) === plain);
  if (out) { writeFileSync(join(out, `card-${k}.${/png/.test(r.headers.get("content-type")) ? "png" : "jpg"}`), b); console.log(k, Math.round(b.length / 1024), "KB", Date.now() - t, "ms", m["og:title"]); }
}));
const a = await meta(`/j/${codes.app}`); ok("an app's invite says which app", a["og:title"] === "Robin invited you to play Dice Jail" && /in Reed Shed/.test(a["og:description"]), JSON.stringify(a));
ok("nothing in a name gets into the page", !(await (await fetch(`${site}/j/${codes.long}`)).text()).includes("<b>"));
ok("a made-up link gets the plain picture", /broken\.png/.test((await meta(`/j/${token(20)}`))["og:image"]) && (await (await fetch(`${site}/card/${token(20)}/${"0".repeat(24)}.png`)).arrayBuffer()).byteLength === readFileSync("public/cards/site.png").length);
{ const before = (await meta(`/j/${codes.group}`))["og:image"]; const p = await s.person("Ana"); await p.go(`/j/${codes.group}`); await p.sees("Reed Shed"); ok("looking at the picture doesn't use the link up", (await meta(`/j/${codes.group}`))["og:image"] === before); }
{ const four = await Promise.all([1, 2, 3, 4, 5].map(async () => { const m = await meta(`/j/${invite(g2)}`); return Buffer.from(await (await fetch(m["og:image"])).arrayBuffer()); })), same = (a, b) => four[a].equals(four[b]);
  if (out) four.slice(0, 4).forEach((b, i) => writeFileSync(join(out, `turn-${i + 1}.png`), b));
  ok("a group's invites take turns between four pictures", ![[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]].some(([a, b]) => same(a, b)) && same(0, 4)); }
await s.end();
