// Makes swifscene.dll, the picture and the controls people see in the installer. Run it after changing scene.cpp, scene.h,
// the night scene or the wordmark, and commit the .dll with them: releases only pack what's here. Needs the Visual Studio C++ build tools.
// Run: node installer/build.mjs
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { night } from "../../src/lib/night.ts";

const here = import.meta.dirname, page = join(here, "..", "page"), work = mkdtempSync(join(tmpdir(), "swif-scene-"));
const number = (name) => Number(readFileSync(join(here, "scene.h"), "utf8").match(new RegExp(`${name} ([\\d.]+)`))[1]);
const W = 780, H = 480, wide = number("VIEW_W");

// Windows draws these itself, at whatever size the screen needs, so there's no picture to stretch.
const hut = '<g transform="translate(0)">', scene = night(true);
if (!scene.includes(hut)) throw new Error("night.ts changed: the hut isn't its own group any more, so the uninstaller can't put it out.");
/** No stars behind the words or the close button, where they look like specks. */
const clear = (all, a, b, c, d) => { const x = ((a ?? c) - number("VIEW_X")) * W / wide, y = ((b ?? d) - number("VIEW_Y")) * W / wide; return (x > 48 && x < 390 && y > 86 && y < 222) || (x > 728 && y < 54) ? "" : all; };
const dim = `<linearGradient id="dim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#081329" stop-opacity=".5"/><stop offset="1" stop-color="#081329" stop-opacity="0"/></linearGradient>`;
writeFileSync(join(work, "scene.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${number("VIEW_X")} ${number("VIEW_Y")} ${wide} ${(wide * H) / W}">${scene.replace(/<(?:circle cx="([\d.-]+)" cy="([\d.-]+)" r="[\d.]+" opacity="[\d.]+"|path d="M([\d.]+) ([\d.-]+)q[^"]+" opacity="[\d.]+")\/>/g, clear).replace(hut, '<g id="hut">').replace("</defs>", `${dim}</defs>`).replace(/\n\s*/g, "")}<rect x="0" y="0" width="900" height="900" fill="url(#dim)"/></svg>`);
const logo = readFileSync(join(page, "index.html"), "utf8").match(/<svg viewBox="0 -54 324 156"[^>]*>([\s\S]*?)<\/svg>/)[1].replaceAll("currentColor", "#f6f1d9").replace(/\n\s*/g, "");
writeFileSync(join(work, "mark.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><g transform="translate(55.5 111.23) scale(.28205)">${logo}</g></svg>`);
copyFileSync(join(page, "instrument-serif-latin-400-normal.woff2"), join(work, "serif.woff2"));
copyFileSync(join(page, "geist-latin-wght-normal.woff2"), join(work, "sans.woff2"));
writeFileSync(join(work, "scene.rc"), '#include "scene.h"\nSCENE RCDATA "scene.svg"\nMARK RCDATA "mark.svg"\nSERIF RCDATA "serif.woff2"\nSANS RCDATA "sans.woff2"\n');

const finder = join(process.env["ProgramFiles(x86)"], "Microsoft Visual Studio", "Installer"), env = { ...process.env, PATH: `${process.env.PATH};${finder}` };
const where = spawnSync(join(finder, "vswhere.exe"), ["-latest", "-products", "*", "-property", "installationPath"], { encoding: "utf8" }).stdout.trim();
// 32-bit, like every NSIS installer. It runs on 64-bit Windows all the same.
writeFileSync(join(work, "build.cmd"), `@call "${where}\\VC\\Auxiliary\\Build\\vcvarsall.bat" x86 >nul || exit /b 1
rc /nologo /i "${here}" /fo scene.res scene.rc || exit /b 1
cl /nologo /std:c++20 /W3 /O1 /GL /MT /GR- /D_HAS_EXCEPTIONS=0 /I "${here}" "${join(here, "scene.cpp")}" scene.res /link /DLL /LTCG /OPT:REF /OPT:ICF /Brepro /OUT:swifscene.dll user32.lib gdi32.lib msimg32.lib comctl32.lib d2d1.lib dwrite.lib dwmapi.lib shlwapi.lib rstrtmgr.lib || exit /b 1
`);
const built = spawnSync("cmd.exe", ["/d", "/c", ".\\build.cmd"], { cwd: work, env, stdio: "inherit" });
if (built.status === 0) copyFileSync(join(work, "swifscene.dll"), join(here, "swifscene.dll"));
rmSync(work, { recursive: true, force: true });
process.exit(built.status ?? 1);
