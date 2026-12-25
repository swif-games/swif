// What whoever runs a swif can change for themselves: how big a group gets, and what links that open their app start with. node test/settings.mjs
import { execFileSync } from "node:child_process";
import { begin, ok, root } from "./kit.mjs";
const people = async (s, name) => { const x = await s.person(name); await x.go("/"); return x; }, begun = (name, group) => ({ name, email: `${name.toLowerCase()}@example.com`, pass: "a good long password", group, emblem: "cat" });
const meta = (x) => x.p.evaluate(() => document.querySelector('meta[name="swif-links"]')?.content), script = async (s) => /links = "([^"]*)"/.exec(await (await fetch(`${s.site}/swif.mjs`)).text())?.[1];
{
  const s = await begin(8903, { SWIF_GROUP_SIZE: "2", SWIF_LINKS: "swif" });
  try {
    const m = await people(s, "Maya"); await m.ask("begin", begun("Maya", "Flat 4")); const g = (await m.ask("me")).groups[0].id;
    const invite = async (name) => (await m.ask("do", { op: "group.invite", a: { group: g, who: [name] } })).links[0].code, one = await invite("Theo"), two = await invite("Rae"), join = async (name, code) => (await people(s, name)).ask("join", { code, name });
    ok("the second person fits", (await join("Theo", one)).ok); const full = await join("Rae", two); ok("the third doesn't", /This group is full/.test(full.error), JSON.stringify(full));
    ok("the page and the script use the links it was given", (await meta(m)) === "swif" && (await script(s)) === "swif");
  } catch (e) { ok("it got to the end", false, e.stack); } finally { await s.end(); }
}
{
  const of = (site) => execFileSync(process.execPath, ["--input-type=module", "-e", `console.log((await import("./server/config.ts")).links)`], { cwd: root, encoding: "utf8", env: { ...process.env, NODE_NO_WARNINGS: "1", SWIF_SITE: site, SWIF_LINKS: undefined } }).trim();
  ok("two addresses that look alike don't share links", of("https://foo-bar.com") === "swif-foo--bar-com" && of("https://foo.bar.com") === "swif-foo-bar-com", of("https://foo-bar.com"));
}
{
  const s = await begin(8904);
  try { const m = await people(s, "Maya"); ok("without a setting they come from the address", (await meta(m)) === "swif-swif-localhost" && (await script(s)) === "swif-swif-localhost"); }
  catch (e) { ok("it got to the end", false, e.stack); } finally { await s.end(); }
}
