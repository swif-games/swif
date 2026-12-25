// Turns one drawing into a plain picture and ends. What comes in was written by an AI that had been reading somebody's code, so nothing but shapes
// and colours gets through, and nobody's browser ever opens it.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parentPort, workerData } from "node:worker_threads";
// @ts-ignore It comes without types here.
import { initWasm, Resvg } from "./vendor/resvg/index.mjs";
await initWasm(readFileSync(resolve(import.meta.dirname, "vendor/resvg/index_bg.wasm")));
const p = new Resvg(workerData as string, { fitTo: { mode: "width", value: 1200 }, font: { loadSystemFonts: false } }).render();
// A blank one is no better than none.
const px = p.pixels as Uint8Array, seen = new Set<number>();
for (let i = 0; i < px.length && seen.size < 6; i += 4 * 997) seen.add((px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | px[i + 2] >> 4);
if (p.width !== 1200 || p.height !== 900 || seen.size < 3) throw new Error("There's nothing in it");
parentPort!.postMessage(p.asPng());
