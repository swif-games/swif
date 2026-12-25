// Where this swif lives, and what whoever runs it can change. The code is the same everywhere.
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const env = process.env;
export const port = Number(env.PORT ?? 8787);
/** Everything worth keeping is in here: the database, the files, and the desktop app's downloads. */
export const data = resolve(env.SWIF_DATA ?? resolve(import.meta.dirname, "../data"));
/** Where people go. */
export const site = new URL(env.SWIF_SITE ?? `http://swif.localhost:${port}`);
/** What every app's address ends in. It can be a domain of its own, and should be before strangers can share things. */
export const apps = env.SWIF_APPS ?? site.host;
export const secure = site.protocol === "https:";
export const scheme = site.protocol;
/** What links that open this swif's own app start with. A hyphen counts double, or foo-bar.com and foo.bar.com would share theirs. desktop/release.mjs works it out the same way. */
export const links = env.SWIF_LINKS ?? `swif-${site.hostname.replace(/-/g, "--").replace(/[^a-z0-9-]/g, "-")}`;
/** How many people fit in a group, whoever started it included. */
export const groupSize = Math.max(2, Math.floor(Number(env.SWIF_GROUP_SIZE)) || 250);
/** Behind Cloudflare, so its word for who's asking can be believed. */
export const tunnelled = env.SWIF_TUNNEL === "1";
/** Where whatever is in front of swif writes who's asking. The last address counts, because anybody can make up the ones before it. */
export const askedFrom = (env.SWIF_IP_HEADER ?? (tunnelled ? "cf-connecting-ip" : "")).toLowerCase();
/** Where server parts run, and the secret for asking. Without one, swif only hosts pages. */
export const box = env.SWIF_BOX && env.SWIF_BOX_KEY ? { at: new URL(env.SWIF_BOX), key: env.SWIF_BOX_KEY } : undefined;
if (box && box.at.protocol !== "http:") throw new Error("SWIF_BOX has to start with http://. It isn't encrypted, so keep swif and the box on one computer or a private network.");
mkdirSync(resolve(data, "blobs"), { recursive: true });
