// How much room everybody's apps take, and clearing out what nobody needs any more.
import { existsSync, statSync, unlinkSync } from "node:fs";
import type { Who } from "../src/lib/data.ts";
import * as r from "../src/lib/rules.ts";
import { all, one, run, tx } from "./db.ts";
import { during } from "./stuck.ts";
import { drop } from "./back.ts";
import { blobAt } from "./intake.ts";
import * as w from "./world.ts";

const kinds: [name: string, re: RegExp][] = [["sound", /\.(mp3|ogg|oga|opus|m4a|aac|wav|flac|aiff?|mid|midi)$/i], ["pic", /\.(png|jpe?g|webp|avif|gif|svg|bmp|tiff?|ico|psd|ktx2?|basis|dds|tga|hdr|exr)$/i], ["video", /\.(mp4|webm|mov|avi|mkv|m4v)$/i], ["model", /\.(glb|gltf|fbx|obj|stl|blend)$/i], ["code", /\.(html?|css|[mc]?[jt]sx?|json|wasm|map|py|svelte|vue|txt|md)$/i]];
/** Ones that come out far smaller saved another way, with no difference anybody would notice. */
const heavy: [name: string, re: RegExp][] = [["sound", /\.(wav|flac|aiff?)$/i], ["pic", /\.(png|bmp|tiff?|gif|psd|tga)$/i], ["video", /\.(mov|avi|mkv)$/i]];
const nameOf = (list: typeof kinds, p: string) => list.find(([, re]) => re.test(p))?.[0];

/** What each of these takes up, biggest first. */
const sized = (items: ReturnType<typeof w.madeBy>) => items.filter((i) => i.set).map((i) => {
  const files = w.filesIn(i), by: Record<string, number> = {}, fat: Record<string, number> = {};
  for (const f of files) { const k = nameOf(kinds, f.path) ?? "rest"; by[k] = (by[k] ?? 0) + f.size; const h = f.size > 500_000 && nameOf(heavy, f.path); if (h) fat[h] = (fat[h] ?? 0) + f.size; }
  const lots = Object.values(fat).reduce((a, b) => a + b, 0) >= 5e6;
  return { id: i.id, size: files.reduce((a, f) => a + f.size, 0), saved: w.savedIn(i.id), kinds: by, big: files.slice(0, 4).filter((f) => f.size >= 100_000).map((f) => [f.path, f.size]), heavy: lots ? Object.keys(fat).filter((k) => fat[k] >= 1e6) : [] };
}).sort((a, b) => b.size - a.size);

/** What somebody's apps take up, in every group. */
export function usage(u: Who) {
  // One that's in several groups only takes room once, but what's saved in it is separate.
  const made = w.madeBy(u), apps = sized(w.oneEach(made)).map((x) => { const kin = made.find((i) => i.id === x.id)!.kin; return kin ? { ...x, saved: made.filter((i) => i.kin === kin).reduce((a, i) => a + w.savedIn(i.id), 0) } : x; });
  return { apps, size: apps.reduce((a, x) => a + x.size, 0), saved: apps.reduce((a, x) => a + x.saved, 0), room: w.ROOM };
}

/** What a group's apps take up, for its owner. Room belongs to each person, so there's no limit here, and nothing about their other groups or about what isn't shared with the owner. */
export function groupUsage(id: unknown, u: Who) {
  const apps = sized(w.inThe(id, u));
  return { apps, size: apps.reduce((a, x) => a + x.size, 0), saved: apps.reduce((a, x) => a + x.saved, 0) };
}

const DAY = 864e5, HOUR = 36e5;
/** Everywhere a picture can be used from. */
const docs = ["apps", "users", "groups", "drafts", "tells", "asked", "invites", "wants"];
/** Old versions keep their notes and lose their files, and then files nothing uses go. Everything waits at least a day, so nobody is still in the middle of something. */
export function sweep(now = Date.now()): string {
  let old = 0, sets = 0, files = 0, bytes = 0;
  for (const { id } of all<{ id: string }>("select id from apps where gone is null")) {
    const { i } = w.app(id), on = new Set([r.ver(i), ...Object.values(i.at ?? {}), i.old?.v, i.versions.find((x) => x.v === r.ver(i))?.was]);
    let n = 0, any = false;
    i.versions.forEach((x, k) => {
      if (!x.build.set || ++n <= w.ROOM.keep || on.has(x.v) || now - i.versions[k - 1].at < DAY) return;
      x.gone = true; x.build = { ...x.build, set: undefined, back: x.build.back && { ...x.build.back, set: undefined } }; x.snap = undefined; any = true; old++;
      run("delete from snaps where app = ? and name = ?", id, x.v);
    });
    if (any) w.save(i);
  }
  const x = during("files nobody uses", () => clearSets(now, DAY)); sets = x.sets; files = x.files; bytes = x.bytes;
  return old || sets ? `Cleared ${old} old version${old === 1 ? "" : "s"} and ${files} file${files === 1 ? "" : "s"}, ${Math.round(bytes / 1e6)} MB` : "";
}
/** What nothing uses any more, once it's been around for a while. Apps that were stopped keep their files, and so does anything still waiting to be shared. */
function clearSets(now: number, wait: number) {
  let sets = 0, files = 0, bytes = 0;
  const used = new Set<string>(), see = (o: unknown): void => { if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { if (k === "set" && typeof v === "string") used.add(v); else see(v); } };
  for (const { doc } of [...all<{ doc: string }>("select doc from apps"), ...all<{ doc: string }>("select doc from drafts where json_extract(doc, '$.app') is null"), ...all<{ doc: string }>("select doc from passes")]) see(JSON.parse(doc));
  // Every picture that's used anywhere, read once, and only if there's something to clear out. A longer run of letters may hold one at any place in it.
  let pics: Set<string> | undefined;
  const pictures = () => { const l = new Set<string>(); for (const t of docs) for (const { doc } of all<{ doc: string }>(`select doc from ${t}`)) for (const [h] of doc.matchAll(/[0-9a-f]{64,}/g)) for (let k = 0; k + 64 <= h.length; k++) l.add(h.slice(k, k + 64)); return l; };
  for (const { id } of all<{ id: string }>("select id from sets where made < ?", now - wait)) {
    if (used.has(id)) continue;
    const alone = all<{ hash: string }>("select distinct hash from files f where sid = ? and not exists (select 1 from files g where g.hash = f.hash and g.sid <> f.sid)", id).map((f) => f.hash).filter((h) => !(pics ??= pictures()).has(h) && existsSync(blobAt(h)));
    // Something else just started using one of them, so it's left for the next time.
    if (alone.some((h) => now - statSync(blobAt(h)).mtimeMs < wait)) continue;
    tx(() => { run("delete from files where sid = ?", id); run("delete from sets where id = ?", id); }); sets++; drop(id);
    for (const h of alone) { bytes += statSync(blobAt(h)).size; unlinkSync(blobAt(h)); files++; }
  }
  return { sets, files, bytes };
}
/** Something private may have been in what somebody threw away, or sent again without it, so that doesn't wait for the day's clearing out. It can be put back for an hour. */
export function sweepSoon(now = Date.now()): string {
  for (const { id, project, doc } of all<{ id: string; project: string | null; doc: string }>("select id, project, doc from drafts where json_extract(doc, '$.dropped') < ?", now - HOUR)) {
    // What its maker said about it still counts if it's sent again.
    const { okay, out, group, from, name, dropped, host } = JSON.parse(doc) as w.Draft; if (!host) continue;
    if (project && (okay?.length || out?.length)) run("update drafts set doc = ? where id = ?", JSON.stringify({ id, group, from, name, dropped, okay, out }), id); else run("delete from drafts where id = ?", id);
  }
  const { sets, files, bytes } = clearSets(now, HOUR);
  return sets ? `Cleared ${sets} thing${sets === 1 ? "" : "s"} nobody kept: ${files} file${files === 1 ? "" : "s"}, ${Math.round(bytes / 1e6)} MB` : "";
}
export const sweepOften = () => void setInterval(() => { try { const x = during("clearing out", () => sweepSoon()); if (x) console.log(`${new Date().toISOString()} ${x}`); } catch (e) { console.error(new Date().toISOString(), "CLEARING OUT FAILED", e); } }, 10 * 6e4).unref();
export function sweepDaily(now?: number) { try { const x = during("the daily clearing out", () => sweep(now)); if (x) console.log(`${new Date().toISOString()} ${x}`); } catch (e) { console.error(new Date().toISOString(), "CLEARING OUT FAILED", e); } }
