// A second copy of every backup, somewhere that isn't this computer. Everything is locked here first, with a key that never goes along,
// so whoever holds the copies can't read them. Works with Cloudflare R2, or anything else that talks like S3.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setSetting, setting } from "./db.ts";
import { hide, show } from "./lock.ts";
export type Away = { at: string; bucket: string; id: string; secret: string; /** Locks the copies. In hex. */ key: string };
export const conf = (): Away | undefined => { const s = setting("away"); return s ? JSON.parse(show(s, "away")) : undefined; };
export const setUp = (a: Away | null) => { setSetting("away", a ? hide(JSON.stringify(a), "away") : ""); setSetting("sent", ""); };

const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex"), mac = (k: Buffer | string, t: string) => createHmac("sha256", k).update(t).digest();
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
/** One request, signed the way S3 wants it. */
async function call(a: Away, method: string, name: string, q: Record<string, string> = {}, body?: Buffer): Promise<Response> {
  const at = new URL(a.at), path = `/${[a.bucket, ...name.split("/")].filter(Boolean).map(enc).join("/")}`, query = Object.keys(q).sort().map((k) => `${enc(k)}=${enc(q[k])}`).join("&");
  const now = new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""), day = now.slice(0, 8), hash = sha(body ?? ""), scope = `${day}/auto/s3/aws4_request`;
  const text = ["AWS4-HMAC-SHA256", now, scope, sha([method, path, query, `host:${at.host}`, `x-amz-content-sha256:${hash}`, `x-amz-date:${now}`, "", "host;x-amz-content-sha256;x-amz-date", hash].join("\n"))].join("\n");
  const sign = mac(mac(mac(mac(mac(`AWS4${a.secret}`, day), "auto"), "s3"), "aws4_request"), text).toString("hex");
  return fetch(`${at.origin}${path}${query ? `?${query}` : ""}`, { method, body: body as BodyInit | undefined, headers: { "x-amz-date": now, "x-amz-content-sha256": hash, authorization: `AWS4-HMAC-SHA256 Credential=${a.id}/${scope}, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=${sign}` }, signal: AbortSignal.timeout(10 * 6e4) });
}
async function good(p: Promise<Response>, what: string): Promise<Response> { const r = await p; if (!r.ok) { await r.body?.cancel(); throw new Error(`${what}: ${r.status}`); } return r; }
/** The name is part of the lock, so one copy can't be passed off as another. */
function lockUp(a: Away, name: string, b: Buffer): Buffer { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", Buffer.from(a.key, "hex"), iv); c.setAAD(Buffer.from(name)); return Buffer.concat([iv, c.update(b), c.final(), c.getAuthTag()]); }
function open(a: Away, name: string, b: Buffer): Buffer { const d = createDecipheriv("aes-256-gcm", Buffer.from(a.key, "hex"), b.subarray(0, 12)); d.setAAD(Buffer.from(name)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]); }
async function names(a: Away): Promise<string[]> {
  const out: string[] = [];
  for (let next = ""; ; ) {
    const t = await (await good(call(a, "GET", "", { "list-type": "2", ...(next ? { "continuation-token": next } : {}) }), "Couldn't list the copies")).text(), un = (s: string) => s.replace(/&(amp|lt|gt|quot|apos);/g, (_, k: string) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[k]!);
    out.push(...[...t.matchAll(/<Key>([^<]*)<\/Key>/g)].map((m) => un(m[1]))); next = un(/<NextContinuationToken>([^<]*)</.exec(t)?.[1] ?? ""); if (!next) return out;
  }
}
const get = async (a: Away, name: string) => open(a, name, Buffer.from(await (await good(call(a, "GET", name), `Couldn't fetch ${name}`)).arrayBuffer()));
function* files(dir: string, under = ""): Generator<string> { for (const e of readdirSync(resolve(dir, under), { withFileTypes: true })) { const p = under ? `${under}/${e.name}` : e.name; if (e.isDirectory()) yield* files(dir, p); else if (e.isFile() && !e.name.endsWith(".part")) yield p; } }
const KEEP = 45 * 864e5;
/** Sends whatever isn't there yet, then fetches the newest database back to see that it opens. */
export async function sendAway(dir: string): Promise<string> {
  const a = conf(); if (!a) return "";
  const there = new Set(await names(a)), sent = JSON.parse(setting("sent") || "{}") as Record<string, number>, now: Record<string, number> = {}; let n = 0;
  const todo = [...files(dir)].filter((p) => { const at = Math.round(statSync(resolve(dir, p)).mtimeMs); if (p.startsWith("blobs/")) return !there.has(p); now[p] = at; return !there.has(p) || sent[p] !== at; });
  // The database goes last, so there's never one there whose uploads aren't.
  todo.sort((x, y) => Number(/^swif-/.test(x)) - Number(/^swif-/.test(y)));
  const put = async (p: string) => { await good(call(a, "PUT", p, {}, lockUp(a, p, readFileSync(resolve(dir, p)))), `Couldn't send ${p}`); n++; };
  const rest = todo.filter((p) => !/^swif-/.test(p)); await Promise.all(Array.from({ length: 4 }, async () => { for (let p = rest.shift(); p; p = rest.shift()) await put(p); }));
  for (const p of todo.filter((p) => /^swif-/.test(p))) await put(p);
  setSetting("sent", JSON.stringify(now));
  // Old days go. Uploads stay, because an older database may still need them.
  for (const p of there) { const d = /(\d{4}-\d\d-\d\d)\.(db|data)$/.exec(p)?.[1]; if (d && Date.now() - Date.parse(d) > KEEP) await good(call(a, "DELETE", p), `Couldn't clear ${p}`); }
  const last = [...files(dir)].filter((p) => /^swif-[\d-]+\.db$/.test(p)).sort().at(-1);
  if (last && sha(await get(a, last)) !== sha(readFileSync(resolve(dir, last)))) throw new Error("The copy that came back isn't the same");
  return `${n} file${n === 1 ? "" : "s"} sent, and the newest opens`;
}
/** Everything back, into a folder that looks just like the one it came from. */
export async function fetchBack(a: Away, to: string): Promise<string> {
  const all = await names(a), root = resolve(to), db = all.filter((p) => /^swif-[\d-]+\.db$/.test(p)).sort().at(-1); if (!db) throw new Error("There's no backup there");
  const list = [...all]; await Promise.all(Array.from({ length: 6 }, async () => { for (let p = list.shift(); p; p = list.shift()) { const at = resolve(root, p); if (!at.startsWith(root + sep)) throw new Error(`Not a name swif uses: ${p}`); const b = await get(a, p); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, b); } }));
  const x = new DatabaseSync(resolve(root, db), { readOnly: true }), fine = (x.prepare("pragma integrity_check").get() as { integrity_check: string }).integrity_check, people = (x.prepare("select count(*) n from users").get() as { n: number }).n; x.close();
  if (fine !== "ok") throw new Error(`The database didn't come out right: ${fine}`);
  return `${all.length} files are in ${root}. The newest database is ${db}, with ${people} ${people === 1 ? "person" : "people"} in it`;
}
/** Whether these details work, by leaving something small there and taking it away again. */
export async function works(a: Away): Promise<string> { try { const n = `check-${randomBytes(6).toString("hex")}`, b = randomBytes(64); await good(call(a, "PUT", n, {}, lockUp(a, n, b)), "Couldn't write there"); const same = (await get(a, n)).equals(b); await good(call(a, "DELETE", n), "Couldn't clear up there"); return same ? "" : "What came back wasn't the same"; } catch (e) { return (e as Error).message; } }
