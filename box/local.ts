// Runs server parts as plain programs, with nothing sealed off. Only for testing swif itself: never for anybody's app.
import { spawn } from "node:child_process";
import { cpSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createServer, type AddressInfo } from "node:net";
import type { Driver } from "./kinds.ts";
const free = () => new Promise<number>((ok) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address() as AddressInfo; s.close(() => ok(port)); }); });
const sized = (d: string): number => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? sized(join(d, e.name)) : e.isFile() ? statSync(join(d, e.name), { throwIfNoEntry: false })?.size ?? 0 : 0), 0);
export const local = (door: string): Driver => ({
  name: "local", seal: "nothing", door, clean: async () => {}, own: async () => {}, hold: async () => {}, stands: async () => true, sizes: async (dirs) => Object.fromEntries(dirs.flatMap((d) => { try { return [[d, sized(d)]]; } catch { return []; } })), copy: async (from, to) => cpSync(from, to, { recursive: true }),
  build: async () => {},
  make: (dir) => new Promise((ok, no) => { let t = ""; const c = spawn("npm", ["run", "build"], { cwd: dir, shell: true, windowsHide: true }); c.stderr.on("data", (d) => (t += d)); c.on("close", (n) => (n ? no(new Error(t.trim().split("\n")[0].slice(0, 300))) : ok())); }),
  async run(s, dir, data, log) {
    const port = await free(), from = `t${port}`, way = `http://${from}:x@${door}`;
    const c = spawn(s.lang === "node" ? process.execPath : process.platform === "win32" ? "python" : "python3", [s.start], { cwd: dir, windowsHide: true, env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NODE_NO_WARNINGS: "1", ...s.env, PORT: String(port), DATA_DIR: data, NODE_USE_ENV_PROXY: "1", HTTP_PROXY: way, HTTPS_PROXY: way, NO_PROXY: "" } });
    c.stdout.on("data", (d) => log(String(d))); c.stderr.on("data", (d) => log(String(d)));
    const ended = new Promise<number | null>((ok) => { c.on("error", (e) => { log(String(e)); ok(1); }); c.on("close", ok); });
    return { host: "127.0.0.1", port, from, ended, stop: async () => { c.kill(); await ended; } };
  },
});
