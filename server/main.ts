import { apps, data, site } from "./config.ts";
import { daily } from "./backup.ts";
import { keepTime, moveIn } from "./back.ts";
import { keepUp } from "./hub.ts";
import { keepNights } from "./plans.ts";
import { start } from "./web.ts";
import { keepWatch } from "./stuck.ts";
import { sweepDaily, sweepOften } from "./usage.ts";
import { host, hostLink, settle } from "./world.ts";
/** One thing going wrong is never a reason for everybody to be thrown out. It's written down, and swif carries on. */
for (const s of ["uncaughtException", "unhandledRejection"] as const) process.on(s, (e: unknown) => { if ((e as NodeJS.ErrnoException)?.code === "EADDRINUSE") { console.error(e); process.exit(1); } console.error(new Date().toISOString(), s, e); });
const moved = settle(); if (moved) console.log(`${new Date().toISOString()} ${moved} app${moved === 1 ? "" : "s"} moved to *.${apps}`);
// Before anybody opens an app that moved here, it gets what it had saved. If the box isn't up yet, that happens as soon as it is.
const later = async () => { if (!(await moveIn())) setTimeout(later, 5000).unref(); }; await later();
await start();
console.log(`${new Date().toISOString()} swif is on ${site.origin}, apps on *.${apps}, keeping everything in ${data}`);
// On your own computer there's no installer to hand you the link. On a server it stays out of the logs.
if (!host() && /\.localhost$/.test(site.hostname)) console.log(`\nOpen this to start:\n  ${hostLink()}\n`);
// Nothing is cleared out before it has been backed up.
if (process.env.SWIF_BACKUP) daily(process.env.SWIF_BACKUP, sweepDaily); else { setTimeout(sweepDaily, 6e5).unref(); setInterval(sweepDaily, 864e5).unref(); }
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => process.exit(0));
keepTime(); keepUp(); sweepOften(); keepNights(); keepWatch();
