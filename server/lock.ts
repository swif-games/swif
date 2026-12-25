// Things that have to be read again later, like the password to somebody's weather service. Locked with a key that isn't in the database, so a copy of that alone says nothing.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { data } from "./config.ts";
const file = resolve(data, "values.key");
const key = () => { if (!existsSync(file)) writeFileSync(file, randomBytes(32), { mode: 0o600 }); return readFileSync(file); };
/** `what` says what it's for, so one can't be put in another's place. */
export function hide(v: string, what: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv); c.setAAD(Buffer.from(what));
  const x = Buffer.concat([c.update(v, "utf8"), c.final()]); return Buffer.concat([iv, c.getAuthTag(), x]).toString("base64");
}
export function show(kept: string, what: string): string {
  const b = Buffer.from(kept, "base64"), d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12)); d.setAAD(Buffer.from(what)); d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
