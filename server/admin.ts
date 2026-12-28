// For whoever runs this swif, at its own keyboard. Nothing here can be reached from the web.
//   node server/admin.ts host: a link that makes you the host      node server/admin.ts signin <email or name>      node server/admin.ts people
//   node server/admin.ts backup <folder>     node server/admin.ts restore <app> <its .data file>: puts back what an app's server part had saved
//   node server/admin.ts github: introduces this swif to GitHub, once
//   node server/admin.ts ai: whether AI features are on, and what they cost. ai on [anthropic|openai|google], ai off, ai month 20, ai each 2, ai words|cover|review <model>
//   node server/admin.ts email on: lets swif email people who forget their password
//   node server/admin.ts away on: a locked second copy of every backup, off this computer. away get <folder> brings it all back
//   node server/admin.ts forgot <email or name>: a link that lets them choose a new password
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { data, site } from "./config.ts";
import { all, one, token } from "./db.ts";
import { groupsOf, host, hostLink, pass, user, type Row } from "./world.ts";

const [cmd, what = "", file = ""] = process.argv.slice(2);
/** Kept in a file, so it never shows up in a log. It's next to the data it belongs to, when that has a place of its own, so a second swif never writes over the first one's. */
function put(name: string, text: string) { const dir = resolve(process.env.SWIF_DATA ? data : homedir(), ".swif"); mkdirSync(dir, { recursive: true }); const f = resolve(dir, name); writeFileSync(f, `${text}\n`, { mode: 0o600 }); return f; }
/** Asks at the keyboard, so nothing secret ends up in what was typed before. What's secret isn't shown either. */
let quiet = false; const out = new Writable({ write(d, _, ok) { if (!quiet) process.stdout.write(d); ok(); } });
const typed = createInterface({ input: process.stdin, output: out, terminal: !!process.stdin.isTTY, historySize: 0 }), lines = typed[Symbol.asyncIterator]();
typed.on("SIGINT", () => process.exit(1));
const ask = async (t: string, secret = false) => { process.stdout.write(t); quiet = secret; const v = String((await lines.next()).value ?? "").trim(); quiet = false; if (secret) process.stdout.write("\n"); return v; };
if (cmd === "host") {
  // deploy/host.sh asks every time it runs. Once there's a host, that changes nothing.
  const h = host(); if (h && what === "first") process.exit(0);
  console.log(`${h ? `${user(h)!.name} is the host now. A link that makes somebody else the host instead` : "A link that makes you the host"}, once, within a week, is in ${put("host-link.txt", hostLink())}`);
}
else if (cmd === "signin" || cmd === "forgot") {
  const named = all<Row>("select * from users").filter((r) => r.id === what || user(r.id)!.name.toLowerCase() === what.toLowerCase()), u = one<Row>("select * from users where email = ?", what) ?? named[0];
  if (named.length > 1 && u === named[0]) { console.error(`${named.length} people are called that here. Use their email, or one of these instead of the name:\n${named.map((r) => `  ${r.id}, in ${groupsOf(r.id).map((g) => g.name).join(", ") || "no group"}`).join("\n")}`); process.exit(1); }
  if (!u) { console.error("There's nobody called that here."); process.exit(1); }
  const s = token(32); pass({ signin: u.id, ...(cmd === "forgot" ? { reset: true } : {}) }, cmd === "forgot" ? 864e5 : 36e5, s);
  console.log(`A link that signs ${user(u.id)!.name} in once, within ${cmd === "forgot" ? "a day, and lets them choose a new password," : "the hour,"} is in ${put("sign-in-link.txt", `${site.origin}/signin/${s}`)}`);
}
else if (cmd === "backup" && what) { const { backUp } = await import("./backup.ts"), { backUpData } = await import("./back.ts"); console.log(await backUp(resolve(what))); const { n, failed } = await backUpData(resolve(what)); if (n) console.log(`What ${n === 1 ? "1 app has" : `${n} apps have`} saved`); if (failed.length) { console.error(`Not what these saved: ${failed.map((f) => `${f.id} (${f.why})`).join(", ")}`); process.exitCode = 1; } }
else if (cmd === "restore" && file) {
  const a = all<{ id: string; doc: string }>("select id, doc from apps").filter((x) => x.id === what || JSON.parse(x.doc).name.toLowerCase() === what.toLowerCase());
  if (a.length !== 1) { console.error(a.length ? `There's more than one. Say which: ${a.map((x) => x.id).join(", ")}` : "There's no app called that."); process.exit(1); }
  await (await import("./back.ts")).putBack(a[0].id, resolve(file)); console.log(`${JSON.parse(a[0].doc).name} has what it had then. What it had a moment ago is kept too.`);
}
else if (cmd === "github") { const { introduce } = await import("./hub.ts"); console.log(`Open this within the hour, signed in to GitHub, to connect swif to it. The link is in ${put("github-link.txt", `${site.origin}/hub/set/${introduce()}`)}`); }
else if (cmd === "email") {
  const post = await import("./post.ts");
  if (what === "off") { post.setUp(null); console.log("swif doesn't send email any more."); }
  else if (what === "on") { const p = { account: await ask("Cloudflare account id: "), key: await ask("Cloudflare API token that can send email: ", true), from: (await ask(`Send from (Enter for hello@${site.hostname}): `)) || `hello@${site.hostname}` }, to = await ask("Your own email, for a test: "); post.setUp(p); try { await post.send(to, "swif can send email", "It works.", "<p>It works.</p>"); console.log("Sent. swif emails people a link when they forget their password."); } catch (e) { post.setUp(null); console.error(`That didn't work, so it's still off. ${(e as Error).message}`); process.exit(1); } }
  else console.log(post.on() ? "On." : "Off. Turn it on with: node server/admin.ts email on");
}
else if (cmd === "away") {
  const away = await import("./away.ts"), keyFile = resolve(homedir(), ".swif/keys/backup.key"), details = async () => ({ at: (await ask("Cloudflare account id, or the storage's whole address: ")).replace(/^([0-9a-f]{32})$/, "https://$1.r2.cloudflarestorage.com"), bucket: await ask("Bucket: "), id: await ask("Access key id: "), secret: await ask("Secret access key: ", true) });
  if (what === "off") { away.setUp(null); console.log("Backups stay on this computer now."); }
  else if (what === "on") { mkdirSync(resolve(keyFile, ".."), { recursive: true }); if (!existsSync(keyFile)) writeFileSync(keyFile, randomBytes(32).toString("hex"), { mode: 0o600 }); const a = { ...(await details()), key: readFileSync(keyFile, "utf8").trim() }, bad = await away.works(a); if (bad) { console.error(`That didn't work, so nothing changed. ${bad}`); process.exit(1); } away.setUp(a); console.log(`On, from the next daily backup. Keep a copy of ${keyFile} somewhere that isn't this computer: without it nobody can open them, you included.`); }
  else if (what === "now" && file) console.log(await away.sendAway(resolve(file)) || "It isn't on.");
  else if (what === "get" && file) { const c = away.conf() ?? { ...(await details()), key: readFileSync(keyFile, "utf8").trim() }; console.log(await away.fetchBack(c, resolve(file))); }
  else console.log(away.conf() ? "On." : "Off. Turn it on with: node server/admin.ts away on");
}
else if (cmd === "ai") {
  const ai = await import("./ai.ts"), { companies, which, works } = await import("./company.ts"), no = (t: string): never => { console.error(t); process.exit(1); };
  const c = ai.settings(), known = c && Object.keys(c.from.price);
  if (what === "off") { ai.setUp(null); console.log("AI features are off."); }
  else if (what === "on") {
    // ai on [anthropic|openai|google] [a file with the key in it]. Without a name it asks, unless the key can only be one company's.
    let from = which(file); const path = from ? process.argv[5] : file;
    if (path && !existsSync(path)) no(`There's no file called ${path}. The companies are ${Object.keys(companies).join(", ")}.`);
    const key = path ? (/[\w.-]{20,}/.exec(readFileSync(path, "utf8").replace(/\0/g, ""))?.[0] ?? "") : await ask(`Paste ${from ? `the key from ${companies[from].keys}` : "your key"}, then press Enter: `, true);
    if (!key) no("There's no key there.");
    if (!from && companies.anthropic.like.test(key)) from = "anthropic";
    if (!from) from = which(await ask("Which company is it from? anthropic, openai or google: ")) ?? no("Say anthropic, openai or google. The key wasn't sent anywhere.");
    const bad = await works(from!, key); if (bad) no(bad);
    ai.use(from!, key); if (path) { writeFileSync(path, ""); rmSync(path); }
    console.log(`AI features are on, with ${companies[from!].name}.${companies[from!].mind ? `\n${companies[from!].mind}` : ""}`);
  }
  else if (what === "month" || what === "each") { const n = Number(file); if (!(n > 0) || !c) no(c ? "Say how many dollars." : "Turn it on first."); ai.setUp({ [what]: n }); console.log(`At most $${n} a month${what === "each" ? " for each person" : ""}.`); }
  else if (["words", "cover", "review"].includes(what)) { if (!c || !known!.includes(file)) no(c ? `Choose one of: ${known!.join(", ")}` : "Turn it on first."); ai.setUp({ models: { ...c!.models, [what]: file } }); console.log(`${file} does that now.`); }
  else { console.log(c ? `On, with ${c.from.name}. At most $${c.month} a month, and $${c.each} for each person.\n${Object.entries(c.models).map(([j, m]) => { const best = c.from.usual[j as keyof typeof c.from.usual]; return `  ${j}: ${m}${m === best ? "" : ` (we suggest ${best})`}`; }).join("\n")}\nTo change one: ai words|cover|review <${known!.join("|")}>` : "Off. Turn it on with: node server/admin.ts ai on"); for (const b of ai.bill()) console.log(`  ${b.month} ${b.job}: ${b.n} times, $${b.cost.toFixed(2)}`); }
}
else if (cmd === "people") for (const u of all<Row>("select * from users")) console.log(`${user(u.id)!.name}${u.id === host() ? " (host)" : ""}${u.pass ? "" : " (no email yet)"}: ${groupsOf(u.id).map((g) => g.name).join(", ") || "no group"}`);
else console.log("host | signin <email or name> | forgot <email or name> | people | github | ai [on|off] | email [on|off] | away [on|off|now <folder>|get <folder>] | backup <folder> | restore <app> <file>");
process.exit(process.exitCode ?? 0);
