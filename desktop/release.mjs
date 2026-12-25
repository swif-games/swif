// Builds swif for the computer it's run on (Windows, Linux or a Mac), signs it for updates, and makes everything the site needs to hand it out.
// Run: node release.mjs --site https://example.com, with your swif's address. It counts the version up by itself, or adds this kind of computer to the version that's out.
// Only for the app the swif project hands out, which needs the project's own key: node release.mjs <version> --official [--notes "What changed"] [--out <folder>]
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { availableParallelism, homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { licenses } from "./licenses.mjs";

const here = import.meta.dirname;
const { values, positionals } = parseArgs({ allowPositionals: true, options: { notes: { type: "string", default: "" }, out: { type: "string" }, site: { type: "string" }, official: { type: "boolean" } } });
const stop = (why) => { console.error(why); process.exit(1); };
if (!values.site === !values.official) stop("Say your swif's address, like: node release.mjs --site https://example.com");
/** Ours. What isn't in here is the same for every swif. */
const ours = JSON.parse(readFileSync(join(here, "official.json"), "utf8"));
let site = ours.bundle.homepage;
if (values.site) { try { const u = new URL(/^https?:/.test(values.site) ? values.site : `https://${values.site}`); if (u.protocol !== "https:" || u.pathname !== "/" || u.search || !u.hostname.includes(".")) throw 0; site = u.origin; } catch { stop("Say your swif's address, like: node release.mjs --site https://example.com"); } }
const host = new URL(site).hostname, own = !values.official, tauri = join(here, "src-tauri");
/** `up` is what a copy that's out there downloads, `get` is what a person does. `on` is what the updater calls the computers it runs on. */
const kinds = {
  win32: { name: "Windows", on: ["windows-x86_64"], bundles: "nsis", made: (n, v) => ({ up: `nsis/${n}_${v}_x64-setup.exe`, get: `nsis/${n}_${v}_x64-setup.exe` }), as: (v) => ({ up: `swif_${v}_x64-setup.exe`, get: "swif-setup.exe" }) },
  linux: { name: "Linux", on: ["linux-x86_64"], bundles: "appimage", made: (n, v) => ({ up: `appimage/${n}_${v}_amd64.AppImage`, get: `appimage/${n}_${v}_amd64.AppImage` }), as: (v) => ({ up: `swif_${v}_amd64.AppImage`, get: "swif.AppImage" }) },
  darwin: { name: "Mac", on: ["darwin-aarch64", "darwin-x86_64"], bundles: "app,dmg", target: "universal-apple-darwin", made: (n, v) => ({ up: `macos/${n}.app.tar.gz`, get: `dmg/${n}_${v}_universal.dmg` }), as: (v) => ({ up: `swif_${v}.app.tar.gz`, get: "swif.dmg" }) },
};
const kind = kinds[process.platform];
if (!kind || (process.platform !== "darwin" && process.arch !== "x64")) stop("This can only build on Windows, Linux or a Mac, and on Windows and Linux only with an Intel or AMD processor.");
const newer = (a, b) => a.localeCompare(b, "en", { numeric: true }) > 0;
const out = resolve(values.out ?? join(here, own ? `../data/desktop-${host}` : "../data/desktop")), latest = join(out, "latest.json");
/** What's out already, here or on the site. Another kind of computer may have been built somewhere else. */
const local = existsSync(latest) ? JSON.parse(readFileSync(latest, "utf8")) : null;
const there = own ? await fetch(`${site}/desktop/latest.json`, { cache: "no-store", signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null;
const before = [local, there].filter((v) => v?.version && v.platforms).sort((a, b) => (newer(a.version, b.version) ? -1 : 1));
const found = before[0]?.version ?? "", have = Object.assign({}, ...before.filter((v) => v.version === found).map((v) => v.platforms).reverse());
const keys = join(homedir(), ".swif", "keys"), key = join(keys, own ? `${host}.key` : "swif-updater.key"), password = join(keys, own ? `${host}.password` : "swif-updater.password");
/** The last number made here, kept beside the key. A new copy of this folder while the site is away would otherwise start over, and a lower number never updates anybody. */
const count = join(keys, `${host}.version`), kept = own && existsSync(count) ? readFileSync(count, "utf8").trim() : "", ahead = !!kept && (!found || newer(kept, found));
const last = ahead ? kept : found, missing = !!last && !ahead && !kind.on.some((k) => have[k]);
/** Copies from before the other kinds went ahead are still out there, though `latest.json` no longer says so. */
const handed = own && missing && (existsSync(join(out, kind.as("").get)) || (await fetch(`${site}/desktop/${kind.as("").get}`, { method: "HEAD", signal: AbortSignal.timeout(10000) }).then((r) => r.ok, () => false)));
const next = () => (!last ? JSON.parse(readFileSync(join(tauri, "tauri.conf.json"), "utf8")).version : missing ? last : last.replace(/\d+$/, (n) => Number(n) + 1));
const version = positionals[0] ?? (own ? next() : undefined);
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) stop('Say which version, like: node release.mjs 0.1.1 --official --notes "What changed"');

const cli = join(here, "node_modules", "@tauri-apps", "cli", "tauri.js");
if (!existsSync(cli)) stop("Run npm install in this folder first.");
if (spawnSync("cargo", ["--version"], { stdio: "ignore" }).status !== 0) stop("This needs Rust. Get it at https://rustup.rs, open a new terminal, and run this again.");
// A new key would leave everybody who has the app already without updates.
if (own && last && (!missing || handed) && !existsSync(key)) stop(`Missing ${key}. Your ${kind.name} app was signed with it, so copy everything that starts with ${host} here from the computer you built it on.`);
if (own && !existsSync(key)) {
  mkdirSync(keys, { recursive: true }); const pass = randomBytes(24).toString("hex"); writeFileSync(password, pass, { mode: 0o600 });
  if (spawnSync(process.execPath, [cli, "signer", "generate", "--ci", "-w", key, "-p", pass], { stdio: "ignore" }).status !== 0) stop("Couldn't make a key to sign updates with.");
  console.log(`Made ${key}. Keep a copy of everything in there that starts with ${host}: without it, the apps you hand out can't update.`);
}
for (const file of [key, password, ...(own ? [`${key}.pub`] : [])]) if (!existsSync(file)) stop(`Missing ${file}. Updates only work when signed with this key, see README.md.`);

// The same number twice would break updates: the site's cache may still hold the old file.
if (last && !newer(version, last) && !(missing && version === last)) stop(`${last} is already out for ${kind.name}, so this has to be a higher number.`);

const edit = (path, from, to) => {
  const before = readFileSync(path, "utf8");
  if (!from.test(before)) stop(`No version found in ${path}`);
  writeFileSync(path, before.replace(from, to));
};
// Your own is told apart by its address everywhere Windows looks, so it can sit beside others. Nothing in this folder changes for it.
const mine = !own ? ours : { productName: `swif ${host}`, version, identifier: `${host.split(".").reverse().join(".")}.swif`, bundle: { homepage: site },
  plugins: { "deep-link": { desktop: { schemes: [`swif-${host.replace(/-/g, "--").replace(/[^a-z0-9-]/g, "-")}`] } }, updater: { endpoints: [`${site}/desktop/latest.json`], pubkey: readFileSync(`${key}.pub`, "utf8").trim() } } };
if (!own) {
  edit(join(tauri, "tauri.conf.json"), /^( {2}"version": )"[^"]*"/m, `$1"${version}"`);
  edit(join(tauri, "Cargo.toml"), /^version = "[^"]*"/m, `version = "${version}"`);
  edit(join(tauri, "Cargo.lock"), /^(name = "swif"\r?\nversion = )"[^"]*"/m, `$1"${version}"`); // licenses.mjs reads it as it is
  edit(join(here, "package.json"), /^( {2}"version": )"[^"]*"/m, `$1"${version}"`);
}

const env = { ...process.env, TAURI_SIGNING_PRIVATE_KEY: readFileSync(key, "utf8").trim(), TAURI_SIGNING_PRIVATE_KEY_PASSWORD: readFileSync(password, "utf8").trim() };
delete env.TAURI_CONFIG; delete env.SWIF_LINKS; // no overrides in the build people get
env.SWIF_HOME = `${site}/`; if (!own) env.SWIF_LINKS = ours.plugins["deep-link"].desktop.schemes[0];
// Rust writes down where every file was on this computer, and that has your user name in it.
const from = [[homedir(), "home"], [env.CARGO_HOME ?? "", "cargo"], [env.RUSTUP_HOME ?? "", "rustup"], [resolve(here, ".."), "swif"]].filter(([a]) => a);
env.CARGO_ENCODED_RUSTFLAGS = [...(env.CARGO_ENCODED_RUSTFLAGS?.split("\x1f") ?? env.RUSTFLAGS?.split(/\s+/) ?? []), ...from.map(([a, b]) => `--remap-path-prefix=${a}=${b}`)].filter(Boolean).join("\x1f");
// Whose work is in it goes beside the app.
licenses(join(tauri, "target", "licenses.txt"), { win32: ["x86_64-pc-windows-msvc"], linux: ["x86_64-unknown-linux-gnu"], darwin: ["aarch64-apple-darwin", "x86_64-apple-darwin"] }[process.platform]);
const build = spawnSync(process.execPath, [cli, "build", "--ci", "--bundles", kind.bundles, ...(kind.target ? ["--target", kind.target] : []), "--config", JSON.stringify({ ...mine, bundle: { ...mine.bundle, resources: { "target/licenses.txt": "licenses.txt" } } }), "--", "-j", String(Math.min(8, availableParallelism()))], { cwd: here, env, stdio: "inherit" });
if (build.status !== 0) stop("The build failed.");

const bundle = join(tauri, "target", ...(kind.target ? [kind.target] : []), "release", "bundle");
const made = kind.made(own ? `swif ${host}` : "swif", version), as = kind.as(version);
const signature = readFileSync(join(bundle, `${made.up}.sig`), "utf8").trim();
mkdirSync(out, { recursive: true });
/** The site may be reading these, so they appear whole or not at all. */
const place = (name, write) => { const half = join(out, `.${name}.part`); write(half); renameSync(half, join(out, name)); };
place(as.up, (to) => copyFileSync(join(bundle, made.up), to));
place(as.get, (to) => copyFileSync(join(bundle, made.get), to));
// Last, because this is what tells the apps out there to update. The other kinds of computer stay in it only while they have this very version.
const platforms = { ...(version === last ? have : {}), ...Object.fromEntries(kind.on.map((k) => [k, { signature, url: `${site}/desktop/${as.up}` }])) };
place("latest.json", (to) => writeFileSync(to, `${JSON.stringify({ version, notes: values.notes, pub_date: new Date().toISOString(), platforms }, null, 2)}\n`));
if (own) writeFileSync(count, `${version}\n`);
console.log(`\n${version} for ${kind.name} is in ${out}`);
// An upload that stopped halfway leaves desktop.new there, and the next one then lands inside it.
const inner = `desktop.new/${basename(out)}`;
if (own) console.log(`Put it on your server, and your friends can download it at ${site}/download:\n  scp -r "${out}" root@your-server:/srv/swif/swif-web/desktop.new\n  ssh root@your-server "cd /srv/swif/swif-web && mkdir -p desktop && if [ -d ${inner} ]; then mv -f ${inner}/* desktop.new/ && rmdir ${inner}; fi && mv -f desktop.new/* desktop/ && rmdir desktop.new && chown -R swif-web: desktop"`);
