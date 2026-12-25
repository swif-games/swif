// Runs each server part in a sealed box of its own: no way out but the door, no way to change its own code, and only so much memory, processor and disk.
import { execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Driver, Spec } from "./kinds.ts";
const env = process.env;
const IMAGE = { node: env.SWIF_BOX_NODE ?? "node:24-slim", python: env.SWIF_BOX_PYTHON ?? "python:3.13-slim" } as const;
/** Two boxes on one computer, one of them for testing, each get a network of their own. */
const N = Number(env.SWIF_BOX_NET ?? 213), NET = `swif-${N}`, BRIDGE = `swif${N}`, GATE = `10.${N}.0.1`, UID = 10001, USER = `${UID}:${UID}`, DOOR = 3128;
/** gVisor is a second kernel between the app and this one. It takes some memory for itself, so the app gets a little more. Doing without has to be said out loud, as "runc", so a lost setting never does it by accident. */
const SEAL = env.SWIF_BOX_RUNTIME ?? "";
const sh = (cmd: string, args: string[], stdin?: string, ms = 60_000) => new Promise<string>((ok, no) => { const c = execFile(cmd, args, { timeout: ms, maxBuffer: 8e6 }, (e, out, err) => (e ? no(new Error((err || e.message).trim().split("\n").at(-1))) : ok(out.trim()))); if (stdin !== undefined) c.stdin!.end(stdin); });
const docker = (...args: string[]) => sh("docker", args);

/** Who's at which address. An address is given out by us and can't be faked from inside, so it's the only thing the door goes by. */
export const at = new Map<string, { hosts: string[]; log: (t: string) => void }>();
let last = 0;
function address(who: { hosts: string[]; log: (t: string) => void }) {
  for (let k = 0; k < 60_000; k++) { last = (last + 1) % 60_000; const ip = `10.${N}.${1 + Math.floor(last / 250)}.${2 + (last % 250)}`; if (!at.has(ip)) { at.set(ip, who); return ip; } }
  throw new Error("No room for another one.");
}
/** The same for getting packages and for running, so nothing it installs can do more than it could. */
const sealed = (ip: string, mem: string, cpu: string) => ["--runtime", SEAL, "--network", NET, "--ip", ip, "--dns", "127.0.0.1", "--dns-search", ".", "--user", USER, "--read-only", "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--pids-limit", "160", "--memory", mem, "--memory-swap", mem, "--cpus", cpu, "--ulimit", "nofile=2048:2048", "--ulimit", "core=0", "--log-driver", "none", "--init", "--pull", "never"];
const way = () => { const u = `http://${GATE}:${DOOR}`; return ["HTTP_PROXY", "HTTPS_PROXY", "http_proxy", "https_proxy"].flatMap((k) => ["-e", `${k}=${u}`]).concat("-e", "NODE_USE_ENV_PROXY=1"); };
const fetches: Record<Spec["lang"], string[]> = { node: ["registry.npmjs.org", "nodejs.org", "github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"], python: ["pypi.org", "files.pythonhosted.org"] };

/** The number the system counts a folder under. */
const idOf = (dir: string) => String(1000 + (createHash("sha256").update(dir).digest().readUInt32BE(0) % 2_000_000_000));
/** Makes a folder the app's own, and everything that will ever be in it part of one count. */
async function own(dir: string) {
  const id = idOf(dir);
  await sh("chown", ["-hR", USER, dir]);
  await sh("chattr", ["-R", "-p", id, "+P", dir]).catch(async (e) => { if (!/not supported|Operation not/i.test(String(e))) throw e; await sh("chattr", ["-p", id, "+P", dir]); });
}
/** A limit the system keeps, however fast it writes. None at all is written as 0, so it's never less than 1. */
async function hold(dir: string, most: number, more?: number) {
  const now = more === undefined ? 0 : Number((await sh("du", ["-s", "-B1", "--", dir])).split("\t")[0]), k = String(Math.max(1, Math.ceil(Math.min(most, more === undefined ? most : now + more) / 1024)));
  await sh("setquota", ["-P", idOf(dir), k, k, "60000", "60000", MOUNT]);
}
const MOUNT = env.SWIF_BOX_DISK ?? "/srv/swif";

// The wall. Boxes can't see each other, and there's no road from here to anywhere: only this computer's end of it, where the door is.
const T = `swif${N}`, OURS = `true false ${BRIDGE} false 10.${N}.0.0/16 ${GATE}`;
const net = () => docker("network", "inspect", "-f", '{{.Internal}} {{.EnableIPv6}} {{index .Options "com.docker.network.bridge.name"}} {{index .Options "com.docker.network.bridge.enable_icc"}}{{range .IPAM.Config}} {{.Subnet}} {{.Gateway}}{{end}}', NET);
/** Where Linux can't put a rule between two boxes on one bridge, this other setting has to send what's between them past the rules below. */
const past = () => { try { return ["iptables", "ip6tables"].map((x) => readFileSync(`/proc/sys/net/bridge/bridge-nf-call-${x}`, "utf8").trim()).join(""); } catch { return "no"; } };
let between = false, asPut = "";
const seen = async () => [await net(), await sh("nft", ["list", "table", "inet", T]), between ? await sh("nft", ["list", "table", "bridge", T]) : past()].join("\n");
async function wall() {
  asPut = "";
  // A network of this name that isn't quite ours would have another bridge, and rules about ours would hold back nothing.
  if ((await net().catch(() => "")) !== OURS) {
    if (await docker("network", "ls", "-q", "--filter", `name=^${NET}$`)) await docker("network", "rm", NET);
    await docker("network", "create", "--internal", "--subnet", `10.${N}.0.0/16`, "--gateway", GATE, "-o", "com.docker.network.bridge.enable_icc=false", "-o", `com.docker.network.bridge.name=${BRIDGE}`, NET);
    const now = await net(); if (now !== OURS) throw new Error(`Docker made the network another way: ${now}`);
  }
  // This computer's end has other things on it. The door is the only one they can knock on. Without this, nothing starts.
  await sh("nft", [`add table inet ${T}\ndelete table inet ${T}\ntable inet ${T} {\n  chain in { type filter hook input priority -10; policy accept;\n    iifname "${BRIDGE}" ct state established,related accept\n    iifname "${BRIDGE}" ip daddr ${GATE} tcp dport ${DOOR} accept\n    iifname "${BRIDGE}" drop\n  }\n  chain through { type filter hook forward priority -10; policy accept;\n    iifname "${BRIDGE}" drop\n    oifname "${BRIDGE}" drop\n  }\n}\n`]);
  // From one box to the next never has to leave the bridge, so that has a rule of its own, for anything they could send.
  between = await sh("nft", [`add table bridge ${T}\ndelete table bridge ${T}\ntable bridge ${T} {\n  chain between { type filter hook forward priority -10; policy accept;\n    meta ibrname "${BRIDGE}" drop\n    meta obrname "${BRIDGE}" drop\n  }\n}\n`]).then(() => true, () => false);
  if (!between && past() !== "11") throw new Error("This Linux can't keep two apps apart: it has neither rules for bridges nor br_netfilter.");
  asPut = await seen();
}
const running = async (name: string, over: () => boolean) => { for (let k = 0; k < 300 && !over(); k++) { if ((await docker("inspect", "-f", "{{.State.Running}}", name).catch(() => "")) === "true") return; await new Promise((ok) => setTimeout(ok, 50)); } };

/** One thing done in a sealed box of its own, with the packages it needs and no other way out. */
async function once(dir: string, lang: Spec["lang"], cmd: string[], mem: string, log: (t: string) => void) {
  const ip = address({ hosts: fetches[lang], log }), name = `swif-build-${ip.replace(/\./g, "-")}`;
  try {
    await new Promise<void>((ok, no) => {
      const c = spawn("docker", ["run", "--rm", "--name", name, "--label", `swif=${N}`, ...sealed(ip, mem, "2"), ...way(), "-e", "HOME=/tmp", "-e", "npm_config_cache=/tmp/npm", "--tmpfs", "/tmp:rw,exec,nosuid,nodev,size=700m", "-v", `${dir}:/app`, "-w", "/app", IMAGE[lang], ...cmd]);
      let tail = "", late = false; const hear = (d: Buffer) => { log(String(d)); tail = (tail + d).slice(-4000); }; c.stdout.on("data", hear); c.stderr.on("data", hear);
      const t = setTimeout(() => { late = true; void docker("kill", name).catch(() => {}); }, 5 * 60_000); c.on("error", no);
      c.on("close", (code) => { clearTimeout(t); if (code === 0) ok(); else no(new Error(late ? "It took more than five minutes." : wrong(tail))); });
    });
  } finally { at.delete(ip); }
}
/** The lines somebody would want to read, out of everything npm prints when it stops. */
const wrong = (tail: string) => { const l = tail.replace(/\u001b\[[\d;]*m/g, "").split("\n").map((x) => x.trim()).filter((x) => x && !/^npm (error|ERR!) (A complete log|code|path|command|errno|signal|Lifecycle)|^npm (warn|notice)|^at |^> /i.test(x)); return l.filter((x) => /error|cannot|not found|failed|missing/i.test(x)).slice(0, 3).join(" ").slice(0, 300) || l.slice(-2).join(" ").slice(0, 300) || "Something went wrong."; };

export const docker_ = (): Driver => ({
  name: "docker", seal: SEAL, own, hold, door: `${GATE}:${DOOR}`,
  // Linux does the counting. An app can nest folders until their path is too long for Node to open, or move them while they're being read.
  sizes: (dirs) => new Promise((ok) => {
    if (!dirs.length) return ok({});
    const c = spawn("du", ["-sb", "--", ...dirs], { stdio: ["ignore", "pipe", "ignore"], timeout: 60_000 }); let t = ""; c.stdout.on("data", (d) => (t += d));
    const done = () => ok(Object.fromEntries(t.split("\n").flatMap((l) => { const [n, d] = l.split("\t"); return d ? [[d, Number(n)]] : []; }))); c.on("error", done); c.on("close", done);
  }),
  copy: async (from, to) => { await sh("cp", ["-a", "--sparse=auto", from, to], undefined, 5 * 60_000); },
  // Everything stops when this says no, so Docker being slow to answer once isn't enough.
  stands: async () => !!asPut && (await seen().catch(async () => { await new Promise((ok) => setTimeout(ok, 2000)); return seen().catch(() => ""); })) === asPut,
  async clean() {
    if (!SEAL) throw new Error("SWIF_BOX_RUNTIME isn't set, so it doesn't know what to seal apps with. Put SWIF_BOX_RUNTIME=runsc in /etc/swif/box.env.");
    const old = (await docker("ps", "-aq", "--filter", `label=swif=${N}`)).split("\n").filter(Boolean);
    if (old.length) await docker("rm", "-f", ...old);
    await wall();
    for (const i of Object.values(IMAGE)) await docker("image", "inspect", "-f", "{{.Id}}", i).catch(() => sh("docker", ["pull", "-q", i], undefined, 10 * 60_000));
    await sh("repquota", ["-P", MOUNT]);
  },
  async build(dir, lang, log) {
    if (!existsSync(resolve(dir, lang === "node" ? "package.json" : "requirements.txt"))) return;
    const lock = existsSync(resolve(dir, "package-lock.json"));
    const cmd = lang === "node" ? ["npm", lock ? "ci" : "install", "--omit=dev", "--no-audit", "--no-fund", "--no-update-notifier"] : ["pip", "install", "--no-cache-dir", "--disable-pip-version-check", "--target", "/app/.packages", "-r", "requirements.txt"];
    await once(dir, lang, cmd, "1g", log);
  },
  async make(dir, log) {
    const get = "--no-audit --no-fund --no-update-notifier", tidy = existsSync(resolve(dir, "package-lock.json")) ? `npm ci ${get} || npm install --legacy-peer-deps ${get}` : `npm install --legacy-peer-deps ${get}`;
    await once(dir, "node", ["sh", "-c", `(${tidy}) && npm run build`], "2g", log);
  },
  async run(s, dir, data, log) {
    const name = `swif-${N}-${s.keep}-${Math.random().toString(36).slice(2, 8)}`.replace(/[^a-zA-Z0-9_.-]/g, "-");
    // Its private values go in as words for it, never as settings of the program that starts it: a value called LD_PRELOAD would run code out here.
    const vars = Object.entries({ ...s.env, PORT: "8080", HOST: "0.0.0.0", DATA_DIR: "/data", HOME: "/tmp", PYTHONUNBUFFERED: "1", PYTHONPATH: "/app/.packages" }).flatMap(([k, v]) => ["-e", `${k}=${v}`]);
    const ip = address({ hosts: s.hosts, log });
    const c = spawn("docker", ["run", "--rm", "--name", name, "--label", `swif=${N}`, ...sealed(ip, SEAL === "runc" ? "256m" : "320m", "0.5"), ...way(), ...vars, "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=64m", "-v", `${dir}:/app:ro`, "-v", `${data}:/data`, "-w", "/app", IMAGE[s.lang], s.lang === "node" ? "node" : "python", s.start]);
    c.stdout.on("data", (d) => log(String(d))); c.stderr.on("data", (d) => log(String(d)));
    let over = false; const ended = new Promise<number | null>((ok) => { const end = (n: number | null) => { over = true; at.delete(ip); ok(n); }; c.on("error", (e) => { log(String(e)); end(1); }); c.on("close", end); });
    await running(name, () => over);
    return { host: ip, port: 8080, from: ip, ended, stop: async () => { await docker("stop", "-t", "5", name).catch(() => {}); await ended; } };
  },
});
