import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";

const server = "http://127.0.0.1:8787";
/** The guide to running your own goes out at /start.md, for somebody's AI to read. */
const start: Plugin = {
  name: "start.md", apply: "build",
  generateBundle() { this.emitFile({ type: "asset", fileName: "start.md", source: readFileSync(new URL("docs/getting-started.md", import.meta.url), "utf8") }); },
};
export default defineConfig({
  plugins: [svelte(), start],
  clearScreen: false,
  // While building the pages: Vite serves them, and everything else goes to the real server.
  server: { port: 1440, strictPort: true, proxy: Object.fromEntries(["/api", "/pic", "/desktop", "/swif.mjs"].map((p) => [p, server])) },
  build: { target: "es2022" },
});
