// Reads one thing somebody sent, and ends. It runs apart from the server, so a file that takes for ever to read only stops this. intake.ts starts it.
import { parentPort, workerData } from "node:worker_threads";
import { blob, putBlob } from "./blobs.ts";
import { cutKeys, leaksIn, look, MAX, No, reading, tidied, type Draft_, type Files, type From, type Keep, type Leak } from "./read.ts";

/** Where each file is in what was sent: its name, where it starts and how long it is. */
export type Place = [path: string, from: number, size: number];
/** A file that's kept already, by what's in it. */
export type Kept = [path: string, hash: string, size: number];
/** Something swif has: what the page is made of, and its server part. */
export type Had = { page: Kept[]; back: Kept[]; okay?: string[] };
export type Job = { do: "look"; body: ArrayBuffer; at: Place[]; o: From; /** How much more this person can send today. */ room: number } | { do: "finds" | "cut" } & Had;
export type Looked = { d: Draft_; kept: { [k in keyof Keep]?: Kept[] }; /** Its code, when it has to be built first. */ make?: Uint8Array; folder?: string; body: ArrayBuffer };
export type Answer = { file: string } | { saving: true } | { sorry: string; status: number } | { looked: Looked } | { finds: Leak[] } | { cut: { page: Kept[]; back: Kept[] } };

const job = workerData as Job, say = (x: Answer, move: ArrayBuffer[] = []) => parentPort!.postMessage(x, move);
let last = ""; reading.now = (file) => { if (file !== last) say({ file: (last = file) }); };
const keep = (files: Files): Kept[] => [...files].map(([p, b]) => [p, putBlob(b), b.length]), open = (l: Kept[]): Files => new Map(l.map(([p, h]) => [p, blob(h)]));
/** The server part's own files. The ones the page has too are only looked at once. */
const rest = (x: Had) => { const had = new Set(x.page.map(([, h]) => h)); return x.back.filter(([, h]) => !had.has(h)); };
try {
  if (job.do === "look") {
    const files: Files = new Map(job.at.map(([p, from, size]) => [p, Buffer.from(job.body, from, size)])), { d, keep: k } = look(files, job.o), kept: Looked["kept"] = {};
    let make: Uint8Array | undefined;
    if (d.build) { const l = [...tidied(files, { ...job.o }).files]; make = Buffer.concat([Buffer.from(`${JSON.stringify({ files: l.map(([p, b]) => [p, b.length]) })}\n`), ...l.map(([, b]) => b)]); }
    // An AI is told to take a password out and send it again, so nothing of this one is kept.
    else if (job.o.from !== "agent" || !d.leaks.length || d.guess) {
      const each = new Set([k.page, k.back, k.both, k.under].flatMap((f) => [...(f?.values() ?? [])]));
      if ([...each].reduce((n, b) => n + b.length, 0) > job.room) throw new No("You've sent more than swif can take in a day. Try again tomorrow.", 429);
      say({ saving: true }); for (const n of ["page", "back", "both", "under"] as const) if (k[n]) kept[n] = keep(k[n]!);
    }
    say({ looked: { d, kept, make, folder: job.o.folder, body: job.body } }, [job.body]);
  } else if (job.do === "finds") say({ finds: [...leaksIn(open(job.page), job.okay), ...leaksIn(open(rest(job)), job.okay, true)] });
  else { const page = cutKeys(open(job.page), job.okay), back = cutKeys(open(job.back), job.okay); say({ saving: true }); say({ cut: { page: keep(page), back: keep(back) } }); }
} catch (e) { if (!(e instanceof No)) throw e; say({ sorry: e.message, status: e.status }); }
