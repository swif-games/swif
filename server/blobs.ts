// Files are kept once, by what's in them.
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, utimesSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { data } from "./config.ts";

export const blobAt = (h: string) => resolve(data, "blobs", h.slice(0, 2), h);
export const blob = (h: string) => readFileSync(blobAt(h));
export function putBlob(b: Buffer): string {
  const h = createHash("sha256").update(b).digest("hex"), to = blobAt(h);
  // Marked as wanted today, so it isn't cleared out from under whoever just sent it.
  if (existsSync(to)) { const t = new Date(); utimesSync(to, t, t); }
  else { mkdirSync(resolve(to, ".."), { recursive: true }); const tmp = `${to}.${randomBytes(4).toString("hex")}`; writeFileSync(tmp, b); renameSync(tmp, to); }
  return h;
}
