// Draws the pictures chats show for links that aren't an invite, with the same drawing code as the rest. Run it after the artwork changes: node deploy/pictures.mjs
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Worker } from "node:worker_threads";
const all = { site: ["Software with friends", true], address: ["Sign in to open this", false], broken: ["This link isn't working", false] };
for (const [name, [say, hut]] of Object.entries(all)) writeFileSync(resolve(import.meta.dirname, `../public/cards/${name}.png`), await new Promise((ok, no) => { const w = new Worker(new URL("../server/draw.ts", import.meta.url), { workerData: { kind: "plain", say, hut } }); w.once("message", ok); w.once("error", no); }));
