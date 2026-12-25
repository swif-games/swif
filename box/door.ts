// The only way out of a box. Each app reaches the addresses its maker listed and nothing else: not this computer, and nobody's home network.
import { createServer, request, type ClientRequest, type IncomingHttpHeaders, type IncomingMessage, type ServerResponse } from "node:http";
import { Resolver } from "node:dns/promises";
import { BlockList, connect, isIP, type Socket } from "node:net";
import { networkInterfaces } from "node:os";

const closed = new BlockList();
// 168.63.129.16 looks like any other address, but in a server rented from Azure it's Azure itself, and tells whoever asks about that server.
for (const [a, n] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["168.63.129.16", 32], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) closed.addSubnet(a, n, "ipv4");
for (const [a, n] of [["::", 96], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64], ["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8]] as const) closed.addSubnet(a, n, "ipv6");
/** An address out on the internet, and not one that leads back inside. */
export function outside(ip: string): boolean {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1] ?? ip, kind = isIP(v4);
  return kind === 4 ? !closed.check(v4, "ipv4") : kind === 6 ? !/^::ffff:/i.test(v4) && !closed.check(v4, "ipv6") : false;
}
/** This computer's own addresses, and with IPv6 everything beside it: at home, printers and laptops have addresses that look like anybody's. Asked each time, because they change. */
export function besides(ip: string, nics = networkInterfaces()): boolean {
  const near = new BlockList();
  for (const a of Object.values(nics).flatMap((x) => x ?? [])) if (a.family === "IPv4") near.addAddress(a.address, "ipv4"); else near.addSubnet(a.address, a.internal ? 128 : 64, "ipv6");
  const kind = isIP(ip); return !!kind && near.check(ip, kind === 4 ? "ipv4" : "ipv6");
}
/** `*.example.com` covers everything under it, never example.com itself. */
export const listed = (host: string, hosts: string[]) => hosts.some((h) => (h.startsWith("*.") ? host.endsWith(h.slice(1)) && host.length > h.length - 1 : h === host));

/** Whose request this is. Boxes are told apart by address, or by a name of their own where they share one. */
export type Who = (from: string, name: string) => { hosts: string[]; log: (t: string) => void } | undefined;
/** Not the system's own way of looking names up: that has four places for the whole box, and a name that never answers would hold one for a long time. */
const ask = async (h: string) => { const r = new Resolver({ timeout: 2500, tries: 2 }); return (await Promise.all([r.resolve4(h), r.resolve6(h)].map((p) => p.catch(() => [] as string[])))).flat(); };
/** Sends on what somebody else's server answered. An answer can be so odd that Node refuses to repeat it, and that must only ever be the end of this one request. */
export function passOn(r: IncomingMessage, res: ServerResponse, { trailer: _, ...head }: IncomingHttpHeaders, odd: () => void) {
  const n = r.statusCode ?? 0; r.on("error", () => res.destroy());
  try { if (n < 200 || n > 599) throw new Error(`${n} isn't an answer`); res.writeHead(n, head); } catch { r.destroy(); if (res.headersSent) res.destroy(); else odd(); return; }
  r.pipe(res);
}
export function door(who: Who, find: (host: string) => Promise<string[]> = ask) {
  const open = new Map<unknown, number>();
  /** Takes one of an app's hundred places, and gives back how to let go of it. */
  const hold = (key: unknown) => { open.set(key, (open.get(key) ?? 0) + 1); let had = true; return () => { if (!had) return; had = false; const n = (open.get(key) ?? 1) - 1; if (n) open.set(key, n); else open.delete(key); }; };
  const check = async (q: IncomingMessage, host: string, port: number) => {
    const name = Buffer.from(String(q.headers["proxy-authorization"] ?? "").replace(/^Basic /, ""), "base64").toString().split(":")[0], w = who(q.socket.remoteAddress?.replace(/^::ffff:/, "") ?? "", name);
    if (!w) return { no: 407, say: "Who's this?" };
    if (port !== 443 && port !== 80) return { no: 403, say: `swif only lets it use ports 80 and 443, not ${port}` };
    if (isIP(host) || !listed(host, w.hosts)) { w.log(`swif blocked ${host}. List it under "connects" in swif.json.`); return { no: 403, say: `swif blocked ${host}. List it under "connects" in swif.json.` }; }
    if ((open.get(w.hosts) ?? 0) >= 100) return { no: 429, say: "Too many connections at once." };
    // It counts from here, so a pile of names that are slow to look up is held to the same limit.
    const free = hold(w.hosts);
    // The address that was checked is the one that's used, so a name can't change its mind in between.
    const ip = (await find(host).catch(() => [] as string[])).find((x) => outside(x) && !besides(x));
    if (!ip) { free(); return { no: 502, say: `Couldn't find ${host}` }; }
    return { ip, free };
  };
  const server = createServer(async (q, res) => {
    let u: URL; try { u = new URL(q.url ?? ""); } catch { res.writeHead(400).end(); return; }
    if (u.protocol !== "http:") { res.writeHead(400).end(); return; }
    const x = await check(q, u.hostname.toLowerCase(), Number(u.port) || 80);
    if (!x.ip) { res.writeHead(x.no!, { "content-type": "text/plain" }).end(x.say); return; }
    const { "proxy-authorization": _, "proxy-connection": __, connection: ___, trailer: ____, ...headers } = q.headers;
    if (res.destroyed) return x.free!();
    let out: ClientRequest;
    try { out = request({ host: x.ip, port: Number(u.port) || 80, method: q.method, path: u.pathname + u.search, headers: { ...headers, host: u.host } }, (r) => passOn(r, res, r.headers, () => res.writeHead(502).end())); } catch { x.free(); res.writeHead(400).end(); return; }
    out.on("close", x.free); out.setTimeout(120_000, () => out.destroy());
    out.on("error", () => (res.headersSent ? res.destroy() : res.writeHead(502).end())); res.on("close", () => out.destroy()); q.pipe(out);
  });
  server.on("connect", async (q: IncomingMessage, s: Socket, first: Buffer) => {
    s.on("error", () => s.destroy());
    const m = /^([a-z0-9.-]+):(\d{1,5})$/i.exec(q.url ?? ""), x = m ? await check(q, m[1].toLowerCase(), Number(m[2])) : { no: 400, say: "No." };
    if (!x.ip) return void s.end(`HTTP/1.1 ${x.no} No\r\ncontent-type: text/plain\r\nconnection: close\r\n\r\n${x.say}`);
    if (s.destroyed) return x.free!();
    const out = connect(Number(m![2]), x.ip, () => { s.write("HTTP/1.1 200 OK\r\n\r\n"); if (first.length) out.write(first); out.pipe(s); s.pipe(out); });
    out.on("close", x.free); out.setTimeout(600_000, () => out.destroy());
    out.on("error", () => s.destroy()); out.on("close", () => s.destroy()); s.on("close", () => out.destroy());
  });
  return server;
}
