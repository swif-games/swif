// Puts Anthropic's library into one file for the server. node deploy/vendor.mjs
import { copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "esbuild";
const root = resolve(import.meta.dirname, ".."), to = resolve(root, "server/vendor/anthropic");
await build({ stdin: { contents: 'export { default } from "@anthropic-ai/sdk";', resolveDir: root }, bundle: true, platform: "node", format: "esm", minify: true, legalComments: "none", outfile: resolve(to, "index.mjs"), banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' } });
copyFileSync(resolve(root, "node_modules/@anthropic-ai/sdk/LICENSE"), resolve(to, "LICENSE"));
console.log("Done. If it brings along anything new, add its licence to LICENSES-OTHERS.");
