// A sealed box of its own for one test, in Linux, away from the live one.
import { execFileSync, spawn } from "node:child_process";
import { connect } from "node:net";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, ".."), wsl = ["-d", "swif", "-u", "root", "--cd", "/", "--exec"];
export async function linuxBox({ port, net, key, env = {} }) {
  const sh = (c, input) => execFileSync("wsl.exe", [...wsl, "bash", "-c", c], { encoding: "utf8", input, windowsHide: true, maxBuffer: 5e7 });
  const at = `/opt/swif-test-${net}`, data = `/srv/swif/test-${net}`;
  const tar = execFileSync("tar", ["-cf", "-", "box"], { cwd: root, maxBuffer: 5e7 }); sh(`rm -rf ${at} ${data}; mkdir -p ${at} ${data}; tar -xf - -C ${at}; echo '{"type":"module"}' > ${at}/package.json`, tar);
  const all = { SWIF_BOX_KEY: key, SWIF_BOX_PORT: port, SWIF_BOX_NET: net, SWIF_BOX_DATA: data, SWIF_BOX_RUNTIME: process.env.RUNTIME || "runsc", ...env };
  const c = spawn("wsl.exe", [...wsl, "env", ...Object.entries(all).map(([k, v]) => `${k}=${v}`), "/opt/node/bin/node", `${at}/box/box.ts`], { windowsHide: true });
  // Whatever the test does, nothing is left running in there.
  let log = ""; const hear = (d) => { log += d; if (!/Warning|trace-warnings/.test(String(d)) && !/The box is on/.test(String(d))) process.stderr.write(`[box] ${d}`); }; c.stdout.on("data", hear); c.stderr.on("data", hear);
  for (let k = 0; k < 300 && !log.includes("The box is on"); k++) { if (c.exitCode !== null) throw new Error(`The box didn't start: ${log}`); await new Promise((r) => setTimeout(r, 100)); }
  // Windows takes a moment to notice there's something to reach in there.
  for (let k = 0; k < 100; k++) { if (await new Promise((y) => { const c = connect(port, "127.0.0.1", () => { c.destroy(); y(true); }); c.on("error", () => y(false)); })) break; await new Promise((r) => setTimeout(r, 100)); }
  return { sh, end: async () => { try { sh(`pkill -TERM -f "${at}/box/[b]ox.ts"; for k in $(seq 50); do pgrep -f "${at}/box/[b]ox.ts" >/dev/null || break; sleep 0.1; done; docker ps -aq --filter label=swif=${net} | xargs -r docker rm -f >/dev/null; docker network rm swif-${net} >/dev/null; nft delete table inet swif${net}; nft delete table bridge swif${net} 2>/dev/null; rm -rf ${at} ${data}`); } catch (e) { console.log("clean-up:", e.message.slice(0, 300)); } c.kill(); } };
}
