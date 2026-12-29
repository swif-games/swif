// When swif gets stuck, everybody waits. This writes down for how long, whether it was working or waiting, and what it was in the middle of.
import { Worker } from "node:worker_threads";

const EVERY = 250, LONG = Number(process.env.SWIF_STUCK_MS ?? 1000);
type Did = Map<string, { ms: number; n: number; /** It was part of something else. */ in: boolean }>;
/** What it did since the last look, and how long each kind of thing took altogether. */
let did: Did = new Map(), deep = 0;
/** Does it, and remembers how long it took. The name only says what kind of thing it is, never what's in it. */
export function during<T>(what: string, f: () => T): T {
  const t = performance.now(); deep++;
  try { return f(); } finally { deep--; const ms = performance.now() - t, had = did.get(what); if (had) { had.ms += ms; had.n++; } else did.set(what, { ms, n: 1, in: deep > 0 }); }
}
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const list = (did: Did, inner: boolean) => [...did].filter(([, x]) => x.in === inner && x.ms >= 50).sort((a, b) => b[1].ms - a[1].ms).slice(0, 4).map(([k, x]) => `${k} (${secs(x.ms)}${x.n > 1 ? `, ${x.n} times` : ""})`).join(", ");
function say(ms: number, work: number, beside: number | undefined, did: Did) {
  const top = list(did, false), inner = list(did, true);
  return `STUCK for ${secs(ms)}, and working for ${secs(Math.min(ms, work))} of it. ${beside === undefined ? "Nothing beside it was looking" : beside > ms / 2 ? "What runs beside it was held up too, so it was the whole computer, or that was asleep" : "What runs beside it wasn't held up"}. ${top ? `It was at: ${top}` : "It wasn't at anything that's followed"}${inner ? `. In there: ${inner}` : ""}`;
}

/** Looks four times a second. A look that comes late means nothing else got a turn either. */
export function keepWatch() {
  let gone = false;
  // The one beside it does nothing but write down how late it is itself.
  const late = new Float64Array(new SharedArrayBuffer(8)), beside = new Worker(`const late = new Float64Array(process.getBuiltinModule("node:worker_threads").workerData); let was = performance.now(); setInterval(() => { const now = performance.now(); late[0] = Math.max(late[0], now - was - ${EVERY}); was = now; }, ${EVERY});`, { eval: true, workerData: late.buffer, resourceLimits: { maxOldGenerationSizeMb: 16 } });
  beside.on("error", (e) => { gone = true; console.error(new Date().toISOString(), "stuck", e); }); beside.unref();
  let was = performance.now(), cpu = process.cpuUsage(), telling = false;
  setInterval(() => {
    const now = performance.now(), used = process.cpuUsage(cpu), ms = now - was - EVERY, then = did;
    was = now; cpu = process.cpuUsage(); did = new Map();
    // If both were held up, the other one may only write it down a moment from now.
    if (ms >= LONG) { const at = new Date().toISOString(); telling = true; setTimeout(() => { telling = false; console.error(at, say(ms, (used.user + used.system) / 1000, gone ? undefined : late[0], then)); late[0] = 0; }, EVERY * 2).unref(); }
    else if (!telling) late[0] = 0;
  }, EVERY).unref();
}
