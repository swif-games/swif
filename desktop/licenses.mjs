// Writes down whose work is in the app, with the license of each. It goes in beside the app, because most of them ask for that.
// release.mjs does this by itself. To only look: node licenses.mjs <file> [x86_64-pc-windows-msvc]
import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = import.meta.dirname, read = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n").trim(), flat = (t) => t.toLowerCase().replace(/\W+/g, " ").trim();
const isLicense = /^(un)?licen[cs]es?([-_.]|$)|^(copying|copyright|notice)([-_.]|$)/i;
/** Everything that ends up inside. What only helps to build it doesn't. */
function inside(target) {
  const x = spawnSync("cargo", ["metadata", "--format-version", "1", "--locked", "--filter-platform", target], { cwd: join(here, "src-tauri"), encoding: "utf8", maxBuffer: 1e9 });
  if (x.status !== 0) throw new Error(`Couldn't list what's in the app. ${x.stderr}`);
  const { packages, resolve: { root, nodes } } = JSON.parse(x.stdout), by = new Map(packages.map((p) => [p.id, p])), deps = new Map(nodes.map((n) => [n.id, n.deps])), seen = new Set(), next = [root];
  for (let id; (id = next.pop());) {
    if (seen.has(id) || by.get(id).targets.some((t) => t.kind.includes("proc-macro"))) continue;
    seen.add(id); for (const d of deps.get(id)) if (d.dep_kinds.some((k) => k.kind === null)) next.push(d.pkg);
  }
  seen.delete(root); return [...seen].map((id) => by.get(id));
}
const MIT = (who) => `MIT License

Copyright (c) ${who}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.`;
export function licenses(file, targets) {
  const all = [...new Map(targets.flatMap(inside).map((p) => [p.id, p])).values()].sort((a, b) => a.name.localeCompare(b.name, "en") || a.version.localeCompare(b.version, "en", { numeric: true })), texts = new Map(), full = new Map(), bare = [], none = [];
  const add = (t, who) => { const k = flat(t), had = texts.get(k); if (had) had.who.push(who); else texts.set(k, { t, who: [who] }); };
  for (const p of all) {
    const dir = dirname(p.manifest_path), who = `${p.name} ${p.version}`, found = readdirSync(dir, { withFileTypes: true }).filter((f) => f.isFile() && isLicense.test(f.name)).map((f) => join(dir, f.name));
    if (p.license_file) found.push(resolve(dir, p.license_file));
    for (const f of new Set(found)) add(read(f), who);
    if (found.length) full.set(p, found); else bare.push(p);
    // Microsoft's part of it has terms of its own, which the library around it doesn't mention.
    if (p.name === "webview2-com-sys") add(read(join(here, "webview2-license.txt")), "Microsoft's WebView2 loader");
  }
  // These say which license they're under, but leave its text out.
  for (const p of bare) {
    const who = `${p.name} ${p.version}`, like = [...full.keys()].find((x) => x.license === p.license && x.repository === p.repository) ?? (/^MPL-2.0$/.test(p.license ?? "") ? [...full.keys()].find((x) => x.license === p.license) : undefined);
    if (like) for (const f of new Set(full.get(like))) add(read(f), who);
    else if (/\bMIT\b/.test(p.license ?? "")) add(MIT(p.authors.map((a) => a.replace(/\s*<.*?>/, "")).join(", ") || `the authors of ${p.name}`), who);
    else none.push(who);
  }
  if (none.length) throw new Error(`Couldn't find the license of ${none.join(", ")}. Add it in licenses.mjs.`);
  const list = all.map((p) => `  ${p.name} ${p.version}, ${p.license ?? "see its license below"}${p.repository ? `, ${p.repository}` : ""}`).join("\n");
  const mpl = all.filter((p) => /MPL/.test(p.license ?? "")).map((p) => `  https://crates.io/crates/${p.name}/${p.version}`).join("\n");
  const out = `swif is open source under the GNU AGPL 3.0. Its source: https://github.com/swif-games/swif

It has the work of other people inside, listed here with their licenses.

Its fonts are under the SIL Open Font License 1.1, at the end.
Rust's own standard library is under MIT or Apache 2.0: https://github.com/rust-lang/rust

${all.length} libraries:
${list}
${mpl ? `\nThe source of the ones under the MPL 2.0, unchanged:\n${mpl}\n` : ""}
${[...texts.values()].map(({ t, who }) => `==== ${who.join(", ")} ====\n\n${t}\n`).join("\n")}
==== The fonts ====

${read(join(here, "../src/fonts/OFL.txt"))}
`;
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, out);
  return { libraries: all.length, texts: texts.size, bytes: Buffer.byteLength(out) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(licenses(resolve(process.argv[2]), process.argv.slice(3).length ? process.argv.slice(3) : ["x86_64-pc-windows-msvc"]));
