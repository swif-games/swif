// Who gets which version of something, and who may do what. The server decides with these, and the pages show the same.
import type { Build, CapKey, Group, Item, Job, Role, Who } from "./data.ts";

export const capWord: Record<CapKey, string> = { net: "internet", mic: "microphone", cam: "camera", place: "location", ping: "notifications" };
export const list = (a: string[]) => (a.length < 3 ? a.join(" and ") : `${a.slice(0, 2).join(", ")} and ${a.length - 2} more`);
export const buildOf = (i: Build): Build => ({ set: i.set, hosts: i.hosts, caps: i.caps, host: i.host, back: i.back });
export const ver = (i: Item) => i.now ?? i.versions[0].v;
export const verOf = (i: Item, w: Who) => i.at?.[w] || ver(i);
export const buildAt = (i: Item, v: string): Build => i.versions.find((x) => x.v === v)?.build ?? buildOf(i);
/** The new version a few people are trying, if there is one. */
export const trialOf = (i: Item) => { const n = i.versions[0]; return ver(i) !== n.v && !n.asking && !n.hold && i.at?.[i.by] === n.v ? n.v : ""; };
/** The version somebody would be on, once they've said yes to it. */
export const offer = (i: Item, w: Who) => (trialOf(i) && w !== i.by && i.testers?.includes(w) ? trialOf(i) : ver(i));
/** What one build wants that another didn't, in words. */
/** Everywhere it connects to, from the page or from its server part. */
export const allHosts = (b: Pick<Build, "hosts" | "back">) => [...new Set([...(b.hosts ?? []), ...(b.back?.hosts ?? [])])];
export const extra = (b: Pick<Build, "caps" | "hosts" | "back">, was: Pick<Build, "caps" | "hosts" | "back">): string[] => [
  ...allHosts(b).filter((h) => !allHosts(was).includes(h)).map((h) => `connects to ${h}`),
  ...b.caps.filter((c) => c.k !== "net" && !was.caps.some((o) => o.k === c.k)).map((c) => (c.k === "ping" ? "wants to send you notifications" : `wants your ${capWord[c.k]}`)),
];
/** What the version waiting for somebody wants that theirs doesn't. Nobody gets that without saying yes. */
export const asksOf = (i: Item, w: Who): string => {
  const at = verOf(i, w), v = offer(i, w);
  if (w === i.by || at === v) return "";
  const x = extra(buildAt(i, v), buildAt(i, at));
  return x.length ? `It ${list(x)}` : "";
};
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** When something happens by itself, in words. */
export const jobWord = (j: Job): string => {
  if (j.every) return j.every === 60 ? "Every hour" : j.every % 60 === 0 ? `Every ${j.every / 60} hours` : `Every ${j.every} minutes`;
  const [h, m] = j.at!.split(":").map(Number), at = `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`, d = j.days ?? [];
  return !d.length || d.length === 7 ? `Every day at ${at}` : d.length === 5 && !d.includes(0) && !d.includes(6) ? `Weekdays at ${at}` : `${d.map((x) => DAYS[x]).join(" and ")} at ${at}`;
};
/** Groups in the order somebody put them in. One they haven't placed yet comes last, where joining put it. */
export const inOrder = <T extends { id: string }>(gs: T[], ids: string[] = []): T[] => { const at = new Map(ids.map((id, n) => [id, n])); return [...gs].sort((a, b) => (at.get(a.id) ?? 1e9) - (at.get(b.id) ?? 1e9)); };
export const role = (g: Group, w: Who): Role => (w === g.owner ? "run" : (g.roles[w] ?? g.start));
export const runs = (g: Group, w: Who) => g.members.includes(w) && role(g, w) === "run";
export const mayShare = (g: Group, w: Who) => g.members.includes(w) && role(g, w) !== "none";
/** Somebody who has to ask before things go out here. */
export const mustAsk = (g: Group, w: Who) => role(g, w) === "ask" || role(g, w) === "none";
/** Everyone it's shared with. */
export const shared = (i: Item, g: Group): Who[] => (i.only ?? g.members).filter((w) => w !== i.by && g.members.includes(w));
export const maySee = (i: Item, g: Group, w: Who) => g.members.includes(w) && (i.by === w || (i.asking ? runs(g, w) : !i.only || i.only.includes(w)));
/** Its updates need a yes from whoever runs the group, and so do its maker's agent's. */
export const asksIn = (i: Item, g: Group) => mustAsk(g, i.by) && shared(i, g).length > 0;
/** The line about it, for right beside its name: "Orbit, a space game" is only "A space game" there. */
export const lineOf = (i: { name: string; line: string }) => { const n = i.name.trim(), rest = i.line.slice(n.length).replace(/^\s*[,:\u2013\u2014-]\s*/, ""); return i.line.toLowerCase().startsWith(n.toLowerCase()) && /^\s*[,:\u2013\u2014]|^\s+-\s/.test(i.line.slice(n.length)) && rest.length > 2 ? rest[0].toUpperCase() + rest.slice(1) : i.line; };
export const nextV = (v: string) => { const n = v.split("."); n.push(String(Number(n.pop()) + 1)); return n.join("."); };
/** The version to go back to: the one everybody was on before this, not just the next one down. */
export const before = (i: Item): string | undefined => { const k = i.versions.findIndex((v) => v.v === ver(i)), out = i.versions.slice(k + 1).filter((v) => !v.hold && !v.asking && !v.gone); return (out.find((v) => v.v === i.versions[k]?.was) ?? out[0])?.v; };
