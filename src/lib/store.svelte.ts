// What the pages show, and what they ask the server to do. The server decides everything.
import type { Git, Project } from "./hub";
import { tick } from "svelte";
import { get, No, post, send } from "./api";
import { capName, people, type Back, type Cap, type CapKey, type Group as BaseGroup, type Item, type Kind, type Role, type Suits, type Who } from "./data";
import { setPeople, type Person } from "./people.svelte";
import * as r from "./rules";
import { hereToo, hold, useHere, wrong } from "./suits.svelte";
import type { Tell } from "./tell";
import { askDays, clock, firstOf, onDay, type Plan } from "./plans";
import { when } from "./when";
import { forgetYou, keepYou } from "./you";

export type { Role } from "./data";
export type View = "home" | "item" | "share" | "yours";
/** What's on screen: the library, or one of the pages you see before it. */
export type Screen = "wait" | "lost" | "door" | "host" | "handoff" | "app" | "in" | "invite" | "start" | "web" | "agree" | "back" | "download";
export type Tab = "you" | "use" | "host" | "ai" | "allow";
/** The pages of a group's settings. */
export type GroupTab = "look" | "people" | "use";
export type Asked = { id: string; kind: "old" | "other" | "stolen" | "lost"; name: string; who?: Who };
export type Group = BaseGroup & { hidden: Record<Who, number>; asked: Asked[]; /** Joined with just a name, so a lost browser would lock them out. */ nomail: Who[] };
export type Sheet = null | { kind: "friends"; /** Straight to leaving the group. */ leave?: boolean } | { kind: "group" } | { kind: "links"; links: { name: string; code: string }[]; first?: boolean } | { kind: "settings"; tab?: GroupTab } | { kind: "approve"; id: string } | { kind: "friend"; who: Who } | { kind: "hold"; id: string } | { kind: "people"; id: string } | { kind: "want"; id: string } | { kind: "invite"; /** What it opens on. */ thing?: string } | { kind: "art"; /** Without one, it's what you're about to share. */ id?: string } | { kind: "guide" } | { /** Copies shared one by one, to be made one. */ kind: "same"; id: string } | { kind: "me"; tab?: Tab; /** Opened to add an email, so it's done once there is one. */ mail?: boolean; /** Straight to signing in to the account they already have. */ sign?: boolean } | { kind: "github"; no?: boolean } | { /** A code that opens it on a phone. */ kind: "scan"; id: string } | { /** Starting a game night, for one game or whichever you pick. */ kind: "plan"; id?: string } | { kind: "night"; plan: string; /** Opened from the sidebar, so there's a way on to planning another. */ more?: boolean } | { /** The ones a group has going. */ kind: "nights" };
export type Check = { id: string; label: string; state: "wait" | "run" | "ok" | "warn" | "bad" | "skip"; result?: string; /** How many files it's about. */ n?: number };
/** What may be a password: where it is and what it says there. */
export type Find = { at: string; text: string; id: string; sure: boolean; inside?: boolean; tip?: string };
export type Inside = { odd: string[]; goes: string[]; left: string[] };
export type Draft = {
  suits?: Suits; /** What its maker picked here instead. */ fits?: Suits;
  id: string; /** What was shown, sent back with a yes. */ look?: string; from: "link" | "agent" | "github"; git?: Git; group: string; name: string; found: string; what: string; kind: Kind; version?: string;
  host: Item["host"]; hosts: string[]; caps: Cap[]; saves: boolean; together: boolean; pic?: string; land?: string; wide?: string; icon?: string; mark?: string; /** Its pictures were changed here, so what's missing was taken off. */ arted?: boolean; via?: string; /** The line about it, when swif's AI wrote it. */ wrote?: string;
  back?: Back; /** The private values that have been typed in. */ filled?: string[];
  /** Why it can't go on swif, when it can't. */ tip?: string; stop?: boolean; leaks: string[]; /** What may be a password, though its maker can say it isn't. */ guess?: string[];
  /** The one it was sent from the same project as, in another group. */ same?: string; /** Kept separate from the one they have in another group. */ apart?: boolean; /** What changed, for the people who have it already. */ change?: string; /** Where else it went out. */ reached?: string[];
  /** A new version of this item, rather than something new. */ of?: string; /** The library item, once shared. */ app?: string;
  checks: Check[]; note: string; phase: "reading" | "ready" | "sending" | "done";
  to: Who[]; /** Only for you. Not the same as nobody else being here yet. */ mine: boolean;
  /** For a new version: only these few get it, until you send it to everyone. */ first: Who[] | null;
};
type Seen = Omit<State, "groups" | "items"> & { groups: Group[]; items: Record<string, Item[]> };
type State = { me: Who; email: string | null; came: boolean; seen: string[]; off: string[]; yes: string[]; later: string[]; site: string; apps: string; box: boolean; hub: string | null; ai: { on: boolean; by: string; used: number } | null; agents: number; installer: Os[]; app: boolean; mayStart: boolean; host: { friends: number | null } | null; people: Record<Who, Person & { at?: string; on?: string }>; groups: Group[]; items: Record<string, Item[]>; wants: Want[]; plans: Plan[]; tells: Tell[]; news: { n: number; who: Who; id: string; what: string; g: string }[]; drafts: Partial<Draft>[] };
export type Want = { id: string; by: Who; text: string; at: number; when: string; group: string; taken?: Who };
/** A link somebody was sent, before they've said yes to it. */
export type Link = { link: "ok" | "old" | "used" | "off" | "bad" | "in"; /** The computers there's an app for. */ installer?: Os[]; name?: string; by?: string; line?: string; thing?: string; group?: { id: string; name: string; emblem: string; icon?: string; members: Who[] }; people?: Record<Who, Person>; items?: Item[]; known?: { id: Who; name: string; look: number; pic?: string; /** A name is all they've given. */ just?: boolean; /** They use the app. */ app?: boolean }; /** Who used it, when a name is all they gave. */ as?: string; mail?: boolean };
type Mini = { id: string; name: string; emblem: string; icon?: string };
/** What moves when somebody who joined with just a name brings it to the account they have. */
export type Moving = { code: string; name: Person & { id: Who }; account: Person & { id: Who; email: string }; groups: (Mini & { apps: number; notes: number; wishes: number; tells: number; saved: boolean })[]; others: Mini[]; /** Groups they're both in, and where only the account's own stays. */ twice: string[]; saves: string[]; scores: string[]; git: string[]; out: boolean };

export const names = (who: Who[]) => {
  const n = who.map((w) => people[w].name);
  return n.length < 3 ? n.join(" and ") : n.length < 6 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : `${n.slice(0, 3).join(", ")} and ${n.length - 3} others`;
};
/** "Moth Hour", "Moth Hour and Flat 4", or how many. */
export const groupsSaid = (gs: { name: string }[]) => (gs.length > 2 ? `Your ${gs.length} groups` : gs.map((g) => g.name).join(" and "));
const none: Group = { id: "", name: "", slug: "", owner: "", members: [], roles: {}, start: "share", pins: [], open: false, code: "", emblem: "hut", invited: [], hidden: {}, asked: [], nomail: [] };
/** What the library is narrowed to. It stays put while you open something and come back. */
const everything = () => ({ q: "", kind: "", by: "", now: false, sort: "recent" as "recent" | "name" | "maker" });
const remembered = () => { try { return localStorage.getItem("group") ?? ""; } catch { return ""; } };
/** This page is open inside the swif app rather than a browser. */
export const desktop = / SWIFDesktop\//.test(navigator.userAgent);
export type Os = "Windows" | "Mac" | "Linux";
/** The kind of computer this is, if swif has an app for that kind. An iPad says it's a Mac. */
export const os: Os | "" = /Windows/.test(navigator.userAgent) ? "Windows" : /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints < 2 ? "Mac" : /X11; .*Linux/.test(navigator.userAgent) ? "Linux" : "";
export const appFile = { Windows: "/desktop/swif-setup.exe", Mac: "/desktop/swif.dmg", Linux: "/desktop/swif.AppImage" };
/** Asks the app around this page for something. The note shows it's swif asking, and not a friend's app in a frame. */
const tellApp = (what: "show" | "update") => { (window as { swifAsks?: string }).swifAsks = what; location.href = `swif://${what}`; };
/** What links into the app start with. The server says, and works it out the way desktop/src-tauri/src/site.rs does. */
export const scheme = document.querySelector<HTMLMetaElement>('meta[name="swif-links"]')?.content || `swif-${location.hostname.replace(/-/g, "--").replace(/[^a-z0-9-]/g, "-")}`;

/** Where this swif is, to say which one it is. An account on one doesn't work on another. */
export const address = location.hostname;

class Store {
  screen = $state<Screen>("wait");
  view = $state<View>("home");
  me = $state<Who>("");
  email = $state<string | null>(null);
  site = $state(location.host);
  agents = $state(0);
  /** Your name on GitHub, nothing before you connect it, and null when this swif can't. */
  hub = $state<string | null>(null);
  groups = $state<Group[]>([]);
  group = $state(remembered());
  itemId = $state("");
  all = $state<Record<string, Item[]>>({});
  seen = $state<string[]>([]);
  off = $state<string[]>([]);
  yes = $state<string[]>([]);
  /** What you asked, on your phone, to be reminded of on a computer. */
  wanted = $state<string[]>([]);
  came = $state(false);
  #news = $state<State["news"]>([]);
  /** Up to where you've looked, for each thing you opened since you got here. */
  #opened = $state<Record<string, number>>({});
  #caught: Record<string, number> = {};
  wants = $state<Want[]>([]);
  plans = $state<Plan[]>([]);
  tells = $state<Tell[]>([]);
  drafts = $state<Partial<Draft>[]>([]);
  toast = $state<string | null>(null);
  #toastTimer = 0;
  /** swif can't be reached right now. */
  adrift = $state(false);

  // ---- Keeping up
  #asking: Promise<void> | null = null;
  #again = false;
  /** The computers there's an app for. */
  installer = $state<Os[]>([]);
  /** You're signed in to the app, here or on another computer. */
  app = $state(false);
  /** You've just joined in a browser, on a computer there's an app for. It stays until you have it or say no. */
  getApp = $state((() => { try { return localStorage.getItem("swif:get-app") === "1"; } catch { return false; } })());
  /** Whether games show how smoothly they run. It's for this browser only, because every computer is different. */
  fps = $state((() => { try { return localStorage.getItem("swif:fps") === "1"; } catch { return false; } })());
  showFps(on: boolean) { this.fps = on; try { if (on) localStorage.setItem("swif:fps", "1"); else localStorage.removeItem("swif:fps"); } catch { /* It just won't be remembered. */ } }
  offerApp(on: boolean) { this.getApp = on; try { if (on) localStorage.setItem("swif:get-app", "1"); else localStorage.removeItem("swif:get-app"); } catch { /* It just won't be remembered. */ } }
  /** Whether you can start a group here. */
  mayStart = $state(false);
  /** Only for the host: how many groups the people you invite can start, or nothing if you haven't said yet. */
  host = $state<{ friends: number | null } | null>(null);
  /** Nobody has been in this swif yet. */
  fresh = $state(false);
  /** Where somebody lands who isn't signed in. */
  #front(): Screen { return this.fresh || desktop ? "door" : "web"; }
  /** This swif can run server parts. */
  box = $state(false);
  /** Everything you may see, fresh. Two at once become one. */
  load(): Promise<void> {
    if (this.#asking) { this.#again = true; return this.#asking; }
    return (this.#asking = (async () => {
      do {
        this.#again = false;
        const s = await get<{ in: boolean; fresh?: boolean; mail?: boolean; page?: string } & Partial<State>>("me");
        this.adrift = false;
        if (!s.in) { this.me = ""; this.fresh = !!s.fresh; this.#live?.close(); this.#live = null; if (this.screen === "app" || this.screen === "wait") this.screen = this.#front(); this.mails = !!s.mail; continue; }
        this.mails = !!s.mail; forgetYou();
        this.#take(s as unknown as Seen); this.#renew(s.page);
      } while (this.#again);
    })().finally(() => (this.#asking = null)));
  }
  // A window can stay open for days, and swif changes meanwhile. It loads the new page by itself, once nothing you're in the middle of would be lost.
  #newer = "";
  #touched = 0;
  #renew(page?: string) {
    const mine = document.querySelector('script[type="module"][src^="/assets/"]')?.getAttribute("src");
    if (!page || !mine || page === mine || this.#newer) return;
    // Once for each new page: if something in between still hands out the old one, that's no reason to go round and round.
    try { if (sessionStorage.getItem("renewed") === page) return; } catch { return; }
    this.#newer = page;
    for (const e of ["pointerdown", "keydown", "wheel"]) addEventListener(e, () => (this.#touched = Date.now()), { passive: true, capture: true });
    this.#touched = Date.now(); setInterval(() => { if (document.hidden || Date.now() - this.#touched > 10000) this.#swap(); }, 2000);
  }
  #swap() {
    if (!this.#newer || this.screen !== "app" || this.view === "share" || this.running || this.draft || this.sheet || this.later || this.telling || Object.values(this.words).some((w) => w.text.trim())) return false;
    if ([...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("textarea, input:not([type=checkbox], [type=radio], [type=file], [type=hidden])")].some((f) => f.value.trim())) return false;
    try { sessionStorage.setItem("renewed", this.#newer); } catch { return false; }
    this.#newer = ""; location.reload(); return true;
  }
  /** The swif app has a newer version than the one that's open. */
  newApp = $state<"" | "ready" | "going">("");
  /** This copy knows what to do when the page asks it to restart. */
  readonly restarts = desktop && !/ SWIFDesktop\/0\.1\.[01]\b/.test(navigator.userAgent);
  async lookForApp() {
    const have = / SWIFDesktop\/([\d.]+)/.exec(navigator.userAgent)?.[1]; if (!have) return;
    try { const { version, platforms } = (await (await fetch("/desktop/latest.json", { cache: "no-store" })).json()) as { version: string; platforms: object }, mine = { Windows: "windows", Mac: "darwin", Linux: "linux", "": "none" }[os]; this.newApp = Object.keys(platforms ?? {}).some((p) => p.startsWith(mine)) && version.localeCompare(have, "en", { numeric: true }) > 0 ? this.newApp || "ready" : ""; } catch {}
  }
  /** Closes the app, updates it and opens it again. */
  updateApp() { this.newApp = "going"; tellApp("update"); setTimeout(() => { if (this.newApp === "going") { this.newApp = "ready"; this.say("That didn't work. Close swif and open it again"); } }, 60000); }
  /** It can email somebody a way back in. */
  mails = $state(false);
  /** swif is still asking strangers for a password. */
  #take(s: Seen) {
    const now = Date.now();
    // Somebody else is signed in here now, from this tab or another. What was open was the last one's.
    if (this.me && this.me !== s.me) { this.running = null; this.later = null; this.telling = null; this.sheet = null; this.joined = false; }
    setPeople(s.people);
    for (const list of Object.values(s.items)) for (const i of list) { for (const v of i.versions) v.when = when(v.at, now); for (const n of i.notes) n.when = when(n.at, now); }
    for (const t of s.tells) t.when = when(t.at, now);
    for (const w of s.wants) w.when = when(w.at, now);
    this.me = s.me; this.email = s.email; this.site = s.site; this.box = s.box; this.hub = s.hub; this.ai = s.ai; this.agents = s.agents; this.installer = s.installer; this.app = s.app; this.came = s.came; this.mayStart = s.mayStart; this.host = s.host;
    this.#order = s.groups.map((g) => g.id); this.groups = this.#placed ? r.inOrder(s.groups, this.#placed) : s.groups; this.all = s.items; this.seen = s.seen; this.off = s.off; this.yes = s.yes; this.wanted = s.later; this.#news = [...s.news, ...this.#news.filter((o) => !s.news.some((n) => n.n === o.n && n.g === o.g))]; this.wants = s.wants; this.plans = s.plans; this.tells = s.tells; this.drafts = s.drafts;
    if (!this.groups.some((g) => g.id === this.group)) { this.group = this.groups[0]?.id ?? ""; if (this.view === "item") this.view = "home"; }
    if (this.running && this.running !== "draft" && !this.find(this.running)) { this.running = null; this.say("That isn't shared with you any more"); }
    if (this.sheet?.kind === "friend" && !this.crew.members.includes(this.sheet.who)) this.sheet = null;
    if (this.sheet?.kind === "night" && !this.plans.some((p) => p.id === (this.sheet as { plan: string }).plan && !p.off)) { if ((this.sheet as { plan: string }).plan !== this.ending) this.say("That game night isn't on any more"); this.sheet = null; }
    if (this.sheet?.kind === "plan" && this.sheet.id && !this.find(this.sheet.id)) this.sheet = null;
    this.#call();
    this.#listen();
  }
  #live: EventSource | null = null;
  #listen() {
    if (this.#live) return;
    const live = (this.#live = new EventSource("/api/live"));
    let was = false;
    live.onopen = () => { if (was) void this.load(); was = true; this.adrift = false; };
    live.onmessage = () => void this.load().catch(() => {});
    live.onerror = () => { this.adrift = true; if (live.readyState === 2 && this.#live === live) { this.#live = null; this.#later(); } };
  }
  /** The browser stops trying once something in between says swif isn't there. This keeps asking until it is. */
  #trying: ReturnType<typeof setTimeout> | undefined;
  #later() { clearTimeout(this.#trying); this.#trying = setTimeout(() => void this.load().catch(() => this.#later()), 5000); }
  /** The browser keeps pages you've left, and their connections, and it only allows a few. So one that's left lets go. */
  leave() { clearTimeout(this.#trying); this.#live?.close(); this.#live = null; }
  /** Asks the server to do something, then shows how things stand. False when it said no, which you've been told. */
  async do(op: string, a: Record<string, unknown> = {}, said = "", /** Shows a no where it belongs, not in the corner. */ no?: (text: string, status: number) => void): Promise<false | Record<string, never> & { say?: string }> {
    try {
      const x = await post<Record<string, never> & { say?: string }>("do", { op, a });
      await this.load();
      if (x.say ?? said) this.say(x.say ?? said);
      return x;
    } catch (e) { if (no && e instanceof No && (e.status === 400 || e.status === 409)) no(e.message, e.status); else this.no(e); return false; }
  }
  no(e: unknown) { if (!(e instanceof No)) console.error(e); this.say(e instanceof Error ? e.message : String(e)); if (e instanceof No && e.status === 401) void this.load().catch(() => {}); }

  // ---- The order you keep your groups in
  /** As the server has it, and as you just put it, until it has that too. */
  #order: string[] = [];
  #placed: string[] | null = null;
  #placing: Promise<boolean> | null = null;
  /** Shows at once, and goes back if it can't be kept. Moved again meanwhile, only the last one counts. */
  arrange(ids: string[]) {
    this.#placed = ids; this.groups = r.inOrder(this.groups, ids);
    return (this.#placing ??= (async () => {
      try { for (let sent: string[] | null = null; sent !== this.#placed; ) { sent = this.#placed!; await post("do", { op: "me.order", a: { groups: sent } }); this.#order = sent; await this.load().catch(() => {}); } return true; }
      catch (e) { this.no(e); return false; }
      finally { this.#placed = this.#placing = null; this.groups = r.inOrder(this.groups, this.#order); }
    })());
  }

  // ---- What's what
  crew = $derived(this.groups.find((g) => g.id === this.group) ?? this.groups[0] ?? none);
  mineGroups = $derived(this.groups);
  groupName = $derived(this.crew.name);
  itemsIn = (g: string) => this.all[g] ?? [];
  items = $derived(this.itemsIn(this.group));
  item = $derived(this.items.find((i) => i.id === this.itemId) ?? this.items[0]);
  find = (id: string) => Object.values(this.all).flat().find((i) => i.id === id);
  groupOf = (id: string) => this.groups.find((g) => this.all[g.id]?.some((i) => i.id === id)) ?? this.crew;
  /** Everyone else in this group. */
  room = $derived(this.crew.members.filter((w) => w !== this.me));
  role = (w: Who): Role => r.role(this.crew, w);
  runsIn = (id: string) => { const g = this.groups.find((g) => g.id === id); return !!g && r.runs(g, this.me); };
  runs = $derived(r.runs(this.crew, this.me));
  mayShare = $derived(r.mayShare(this.crew, this.me));
  mustAsk = $derived(r.mustAsk(this.crew, this.me));
  mayLeave = $derived(this.crew.owner !== this.me);
  mayClose = $derived(!!this.group && this.crew.owner === this.me && this.crew.members.length === 1);
  /** What somebody's called beside the things they do: "You", or their first name, with an initial if two people share it. */
  nick = (w: Who) => {
    const full = people[w].name.trim(), [first, ...more] = full.split(/\s+/);
    if (w === this.me) return "You"; if (!more.length || /^(the|mr|mrs|ms|dr|big|lil|little|old|uncle|aunt|auntie)\.?$/i.test(first)) return full;
    const twin = this.crew?.members.some((x) => x !== w && x !== this.me && people[x]?.name.trim().split(/\s+/)[0].toLowerCase() === first.toLowerCase());
    return twin ? `${first} ${[...more.at(-1)!][0]}.` : first;
  };
  left = (w: Who, g = this.crew) => !g.members.includes(w);
  online = (w: Who) => people[w].online;
  doing = (w: Who) => people[w].doing;
  /** They have it open on a version they won't get again. */
  behind = (i: Item, w: Who) => { const p = people[w] as Person & { at?: string; on?: string }; return p.at === i.id && !!p.on && p.on !== r.verOf(i, w); };
  /** Friends using this right now. */
  inNow = (i: Item): Who[] => this.groupOf(i.id).members.filter((w) => w !== this.me && (people[w] as Person & { at?: string }).at === i.id);
  hiddenBy = (w: Who) => this.crew.hidden[w] ?? 0;
  nomail = $derived(!!this.me && !this.email);

  ver = r.ver; verOf = r.verOf; buildAt = r.buildAt; trialOf = r.trialOf; offer = r.offer; asksOf = r.asksOf; extra = r.extra;
  shared = (i: Item) => r.shared(i, this.groupOf(i.id));
  asksIn = (i: Item) => r.asksIn(i, this.groupOf(i.id));
  liveOf = (i: Item) => i.versions.find((v) => v.v === r.ver(i)) ?? i.versions[0];
  /** What the version on this person's screen is made of. */
  built = (i: Item): Item => ({ ...i, ...r.buildAt(i, (this.running === i.id && this.tryV) || r.verOf(i, this.me)) });
  address = (i: Item) => (i.host.on === "web" ? i.host.url : `${this.site}/a/${i.id}`);
  needsUpdate = (i: Item) => !!r.asksOf(i, this.me);
  standing(i: Item, w: Who): string {
    const v = r.verOf(i, w), to = r.offer(i, w);
    if (v === to) return v === r.ver(i) ? "" : v;
    return w === i.by ? v : r.asksOf(i, w) ? `${v}, hasn't allowed ${to} yet` : `${v}, gets ${to} when they reopen it`;
  }
  isOff = (id: string, k: CapKey) => this.off.includes(`${id}:${k}`);
  /** You've been asked, whatever you said. Being online is the app's own business, so nobody's asked about that. */
  answered = (id: string, k: CapKey) => k === "net" || this.isOff(id, k) || this.yes.includes(`${id}:${k}`);
  mayPull = (i: Item) => i.by === this.me || this.runs;
  mayTake = (i: Item) => this.runs && i.by !== this.me && this.left(i.by) && i.host.on === "here";
  mayTell = (i: Item) => i.by !== this.me && !this.left(i.by, this.groupOf(i.id)) && i.id !== "draft";

  // ---- The same thing in more than one of your groups
  /** What you've shared in other groups that this one doesn't have, newest first and once each. */
  elsewhere = $derived.by(() => {
    if (this.groups.length < 2 || !this.mayShare) return [];
    const has = new Set(this.items.flatMap((i) => [i.kin ?? i.id, i.name.toLowerCase()])), all: { i: Item; g: Group }[] = [];
    for (const g of this.groups) if (g.id !== this.group) for (const i of this.itemsIn(g.id)) if (i.by === this.me && !i.asking && !(i.only && !i.only.length)) all.push({ i, g });
    return all.sort((a, b) => this.liveOf(b.i).at - this.liveOf(a.i).at).filter(({ i }) => { const k = i.kin ?? i.id, n = i.name.toLowerCase(); if (has.has(k) || has.has(n)) return false; has.add(k).add(n); return true; });
  });
  /** What to call them: games, apps, or both. */
  callThem = $derived.by(() => { const g = this.elsewhere.some((x) => x.i.kind === "Game"), a = this.elsewhere.some((x) => x.i.kind !== "Game"); return g && a ? "games and apps" : a ? "apps" : "games"; });
  /** Whether to bring them up in this group. Putting it away is for good. */
  bringUp = $derived(this.elsewhere.length > 0 && !this.seen.includes(`share:${this.group}`));
  putAway() { this.looked(`share:${this.group}`); }
  /** Where else this one is, and where it could be. */
  alsoIn = (i: Item) => this.groups.filter((g) => !this.itemsIn(g.id).some((x) => x.id === i.id)).map((g) => ({ g, there: this.itemsIn(g.id).find((x) => x.by === i.by && !!i.kin && x.kin === i.kin), taken: this.itemsIn(g.id).some((x) => x.name.toLowerCase() === i.name.toLowerCase()), copy: this.itemsIn(g.id).find((x) => x.name.toLowerCase() === i.name.toLowerCase() && this.#pairs(i, x)), may: r.mayShare(g, this.me), asks: r.mustAsk(g, this.me) && g.members.length > 1 }));
  /** Two of yours that could be one, but were shared by themselves. */
  #pairs = (a: Item, b: Item) => a.by === this.me && b.by === this.me && a.id !== b.id && (!a.kin || a.kin !== b.kin) && a.host.on === b.host.on && !b.asking && !(b.only && !b.only.length);
  /** This one and every separate copy of it, newest first, once for each set that's already kept the same. */
  copies = (i: Item) => { const l = [{ i, g: this.groupOf(i.id) }, ...this.alsoIn(i).flatMap((x) => (x.copy && !x.there ? [{ i: x.copy, g: x.g }] : []))], had = new Set<string>(); return l.filter(({ i }) => !i.kin || (!had.has(i.kin) && had.add(i.kin))).sort((a, b) => this.liveOf(b.i).at - this.liveOf(a.i).at); };
  /** Every group something is in, for its maker. */
  inAll = (i: Item) => [this.groupOf(i.id), ...this.alsoIn(i).filter((x) => x.there).map((x) => x.g)];
  async makeOne(keep: string, others: string[]) { return (await this.do("app.same", { keep, with: others })) as false | { groups: string[]; waits: string[] }; }
  /** What you just added from your other groups, until you go somewhere else. */
  added = $state<{ group: string; ids: string[]; names: string[]; asked: boolean } | null>(null);
  async addTo(group: string, ids: string[]) {
    const x = (await this.do("app.also", { group, apps: ids })) as false | { added: string[]; names: string[]; asked: boolean };
    return x && { group, ids: x.added, names: x.names, asked: x.asked };
  }
  /** Adds them here, and shows them on the shelf. */
  async addHere(ids: string[]) { const x = await this.addTo(this.group, ids); if (!x) return false; this.go("home"); this.added = x; return true; }
  async unadd() { const x = this.added; if (!x) return; this.added = null; for (const id of x.ids) if (!(await this.do("app.stop", { app: id }))) return; this.say(`Took ${x.ids.length > 1 ? "them" : "it"} out`); }

  // ---- Getting your attention when swif isn't in front
  /** What others are waiting on you for, in any of your groups. */
  calls = $derived([
    ...this.drafts.filter((d) => d.id !== this.draft?.id).map((d) => ({ key: `draft ${d.id}`, text: `${d.name} is ready to look over`, more: `${d.via ?? "Your AI"} sent it. Nobody else can open it yet.`, go: `/share/${d.id}` })),
    ...this.groups.flatMap((g) => [
      ...this.itemsIn(g.id).filter((i) => i.by === this.me && i.versions[0].hold).map((i) => ({ key: `hold ${i.id} ${i.versions[0].v}`, text: `${i.name} ${i.versions[0].v} is waiting for you`, more: `${i.versions[0].hold}.`, go: `/a/${i.id}` })),
      ...this.waitingIn(g.id).map((i) => ({ key: `ok ${i.id} ${i.versions[0].v}`, text: `${i.name} needs your approval`, more: `${people[i.by]?.name} ${i.asking ? `wants to share it in ${g.name}` : i.wider ? "wants to share it with more people" : `wants to send an update in ${g.name}`}.`, go: `/a/${i.id}` })),
      ...this.toldIn(g.id).map((t) => { const who = people[t.by]?.name, app = this.itemsIn(g.id).find((i) => i.id === t.app)?.name; return { key: `tell ${t.id} ${t.said.length}`, text: t.again ? `${who} says ${app} still isn't right` : t.said.length ? `${who} wrote back about ${app}` : `${who} left feedback on ${app}`, more: t.said.at(-1)?.text ?? t.text, go: "/yours" }; }),
    ]),
  ]);
  /** Good to know, and nothing to do: yours is live, or a friend shared something. Updates stay quiet, since the library lists them. */
  arrived = $derived(this.groups.flatMap((g) => this.itemsIn(g.id).filter((i) => !i.asking && (!i.only || i.only.length)).map((i) => ({
    key: `fyi ${i.id}`, group: g.id, icon: i.icon, go: `/a/${i.id}`,
    text: i.by === this.me ? `${i.name} is live in ${g.name}` : `${people[i.by]?.name} shared ${i.name}`,
    more: i.by === this.me ? (i.only ? `${names(i.only.filter((w) => w !== this.me))} can open it now.` : g.members.length > 1 ? "Your friends can open it now." : "Invite a friend to try it.") : `New in ${g.name}. ${i.line}`.trim(),
  }))));
  /** Game nights: a friend asks, somebody suggests another night, and then it's settled. */
  #nightCalls = (): { key: string; group: string; text: string; more: string; go: string; icon?: string; /** Nothing to tell you, and it isn't news later either. */ quiet?: boolean }[] => this.plans.flatMap((p) => {
    const i = this.find(p.app), who = people[p.by]?.name; if (!i && !p.gone) return [];
    const say = (key: string, text: string, more: string) => ({ key: `night ${p.id} ${key}`, group: p.group, text, more, go: `/night/${p.id}`, icon: i?.icon });
    if (p.gone || !i) return [say("off", `Game night for ${p.gone} is off`, "The game was taken out.")];
    if (p.off) return [say("off", `${i.name} is called off`, `${who} called it off.`)];
    if (p.landed && p.moved && !p.started) return [{ ...say(`at ${p.landed}`, "", ""), quiet: true }, say(`moved ${p.moved} ${p.landed}`, `${i.name} moved to ${onDay(p.landed)} at ${clock(p.landed)}`, p.miss ? "That's not one of the times you picked." : "It's a new time, so check you can still come.")];
    if (p.landed) return !this.coming(p) && !this.asksMe(p) ? [{ ...say(`at ${p.landed}`, "", ""), quiet: true }] : [say(`at ${p.landed}`, `${i.name} is on, ${onDay(p.landed)} at ${clock(p.landed)}`, p.miss ? "That's not one of the times you picked." : `${(p.times[p.landed] ?? []).length} people are coming${this.coming(p) ? ", you included." : ". Can you?"}`), ...(p.started && this.coming(p) ? [say("now", `Time for ${i.name}`, "It's starting now.")] : [])];
    if (p.by === this.me && p.failed) return [say("none", `No time suits enough people for ${i.name}`, "You can try other nights.")];
    const asks = p.evenings.filter((e) => p.ask.includes(e.id)), ideas = p.mine || p.by === this.me ? asks.filter((e) => e.by) : [];
    if (ideas.length) return ideas.map((e) => say(e.id, `${people[e.by!]?.name} suggests ${onDay(firstOf(e, p.offer))} for ${i.name}`, "Can you make it?"));
    return asks.length ? [say("ask", `${i.by === p.by ? "Try " : ""}${i.name} with ${who}?`, `When can you make it? ${askDays(asks.map((e) => firstOf(e, p.offer)))}`)] : [];
  });
  /** The app may always. A browser has to be asked first, from a click. */
  alerts = $state<"on" | "off" | "ask" | "no">(!("Notification" in window) ? "no" : localStorage.getItem("alerts") === "off" ? "off" : ({ granted: "on", denied: "no", default: "ask" } as const)[Notification.permission]);
  async setAlerts(on: boolean, quiet = false) {
    try { localStorage.setItem("alerts", on ? "on" : "off"); } catch {}
    if (!on) return void (this.alerts = "off");
    this.alerts = (await Notification.requestPermission()) === "granted" ? "on" : "no";
    if (!quiet) this.say(this.alerts === "on" ? "Notifications are on while swif is open" : "Your browser is blocking notifications from swif");
  }
  #called: Set<string> | null = null;
  #call() {
    // Everything in a group you've only just joined is new to you, and none of it is news.
    const had = this.#called, nights = this.#nightCalls(), now = [...this.calls, ...[...nights, ...this.arrived].filter((a) => had?.has(a.group))];
    this.#called = new Set([...this.groups.map((g) => g.id), ...this.calls.map((c) => c.key), ...nights.map((c) => c.key), ...this.arrived.map((a) => a.key)]);
    if (!had || this.alerts !== "on" || (document.visibilityState === "visible" && document.hasFocus())) return;
    for (const c of now.filter((c) => !had.has(c.key) && !("quiet" in c && c.quiet)).slice(0, 3)) try {
      const n = new Notification(c.text, { body: c.more, icon: String(("icon" in c && c.icon) || "/icon.png"), tag: c.key });
      n.onclick = () => { if (desktop) tellApp("show"); else window.focus(); n.close(); this.running = null; this.later = null; this.telling = null; history.pushState(null, "", c.go); void this.route(); };
    } catch {}
  }

  // ---- Game nights
  /** Who would be asked to play something: everybody else who can open it. */
  askable = (i: Item): Who[] => { const g = this.groupOf(i.id); return g.members.filter((w) => w !== this.me && r.maySee(i, g, w)); };
  mayPlan = (i: Item) => i.kind === "Game" && !i.asking && i.id !== "draft" && this.askable(i).length > 0;
  playable = $derived(this.items.filter((i) => this.mayPlan(i)));
  /** Whether everybody who can open one can open the other. */
  reaches = (i: Item, like: Item) => this.askable(like).every((w) => r.maySee(i, this.groupOf(i.id), w));
  /** The one you're calling off yourself. */
  ending = "";
  plansIn = (g: string) => this.plans.filter((p) => p.group === g && !p.off);
  going = $derived(this.plansIn(this.group));
  /** The game night something is part of: its own, or one it was added to. */
  planOf = (app: string) => this.plans.find((p) => p.app === app && !p.off) ?? this.plans.find((p) => !p.off && p.games.some((x) => x.app === app));
  asksMe = (p: Plan) => !p.off && !p.failed && !p.started && p.ask.length > 0;
  coming = (p: Plan) => !!p.landed && !!p.times[p.landed]?.includes(this.me);
  /** Games you could plan a night for: the ones that aren't in one yet. */
  unplanned = $derived(this.playable.filter((i) => !this.planOf(i.id)));
  /** For one game, its night or the form for one. From the sidebar, what the group has going already, and the form when that's nothing. */
  openNight(app?: string) { const l = app ? [this.planOf(app)].flatMap((p) => p ?? []) : this.going; this.sheet = l.length > 1 ? { kind: "nights" } : l.length ? { kind: "night", plan: l[0].id, more: !app } : { kind: "plan", id: app }; }
  planAnother() { this.sheet = { kind: "plan" }; }
  /** Puts a night's link in the clipboard, or hands it to whatever a phone sends things with. Chats keep the first picture they got for an address, so once it has a time, or another one, the address is another too. */
  async shareNight(p: Plan) {
    const url = `${location.origin}/night/${p.id}${p.landed ? `?at=${(p.landed / 6e4).toString(36)}` : ""}`, tell = post("do", { op: "plan.share", a: { id: p.id, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } }).catch(() => {});
    if (hold() === "computer" || !navigator.share) return this.copy(url, "Link copied");
    // The phone looks at the link itself, so what it shows has to be there first. It only lets this happen soon after the press.
    await Promise.race([tell, new Promise((ok) => setTimeout(ok, 1500))]);
    try { await navigator.share({ url }); return false; } catch (e) { return (e as Error).name === "AbortError" ? false : this.copy(url, "Link copied"); }
  }

  // ---- What needs you
  holds = $derived(this.items.filter((i) => i.by === this.me && i.versions[0].hold));
  waitingIn = (g: string) => (this.runsIn(g) ? this.itemsIn(g).filter((i) => i.by !== this.me && (i.asking || i.wider || i.versions[0].asking)) : []);
  waiting = $derived(this.waitingIn(this.group));
  offersIn = (g: string) => this.itemsIn(g).filter((i) => r.asksOf(i, this.me));
  /** What your agent sent for the first time, waiting for you. */
  sentIn = (g: string) => this.drafts.filter((d) => d.group === g && d.id !== this.draft?.id);
  toldMe = $derived(this.tells.filter((t) => t.to === this.me && this.items.some((i) => i.id === t.app)));
  toldIn = (g: string) => this.tells.filter((t) => t.fresh && t.to === this.me && this.itemsIn(g).some((i) => i.id === t.app));
  answers = $derived(this.tells.filter((t) => t.by === this.me && t.news && this.items.some((i) => i.id === t.app)));
  broken = $derived(this.items.filter((i) => i.by === this.me && i.broke));
  needsIn = (g: string) => this.plansIn(g).filter((p) => this.asksMe(p) || (p.failed && p.by === this.me)).length + this.waitingIn(g).length + this.itemsIn(g).filter((i) => i.by === this.me && (i.versions[0].hold || i.broke)).length + this.offersIn(g).length + (this.toldIn(g).length ? 1 : 0) + this.sentIn(g).length + (this.groups.find((x) => x.id === g)?.asked.length ?? 0);
  worstIn = (gs: string[]) => (gs.some((g) => this.itemsIn(g).some((i) => i.by === this.me && i.broke)) ? "warn" : gs.some((g) => this.needsIn(g)) ? "new" : "");
  news = $derived(this.#news.filter((e) => e.g === this.group && e.n > (this.#opened[e.id] ?? 0) && this.items.some((i) => i.id === e.id)));
  asks = $derived(this.wants.filter((w) => w.group === this.group));

  // ---- Moving around. Every page has an address, so Back, reload and sharing it all work.
  sheet = $state<Sheet>(null);
  lib = $state(everything());
  widen() { this.lib = { ...everything(), sort: this.lib.sort }; }
  from = $state<"home" | "yours">("home");
  #down = 0;
  quiet = false;
  where() { return this.screen !== "app" ? location.pathname : this.view === "item" ? `/a/${this.itemId}` : this.view === "home" ? "/" : `/${this.view}`; }
  mark(swap = false) { if (!this.quiet) history[swap || location.pathname === this.where() ? "replaceState" : "pushState"]({ group: this.group }, "", this.where()); }
  go(view: View, id?: string) {
    this.added = null;
    if (this.screen === "app" && this.view === "home" && view !== "home") this.caught();
    if (view === "item" && this.view !== "item") {
      this.from = this.view === "yours" ? "yours" : "home";
      this.#down = this.view === this.from ? (document.querySelector(".content")?.scrollTop ?? 0) : 0;
    }
    if (view === "item" && id) this.looked(id);
    if (id) this.itemId = id;
    this.view = view; this.screen = "app"; this.sheet = null; this.later = null;
    this.mark();
    document.querySelector(".content")?.scrollTo(0, 0);
    void tick().then(() => this.#swap());
  }
  looked(id: string) { this.#opened[id] = Math.max(0, ...this.#news.map((e) => e.n)); if (!this.seen.includes(id)) { this.seen.push(id); void post("do", { op: "me.seen", a: { app: id } }).catch(() => {}); } }
  /** Out of an app's page, back to the spot you left. */
  async leaveItem() { const y = this.#down; this.go(this.from); await tick(); document.querySelector(".content")?.scrollTo(0, y); }
  switchGroup(g: string) {
    if (g !== this.group) { this.caught(); if (this.draft?.phase === "ready") this.#kept[this.group] = this.draft; this.draft = this.#kept[g] ?? null; this.lib = everything(); this.group = g; try { localStorage.setItem("group", g); } catch {} }
    this.go(this.view === "yours" ? "yours" : "home");
  }
  /** You've seen what's new here, so next time it starts from now. It stays up until then. */
  caught() { const g = this.group, n = Math.max(0, ...this.#news.filter((e) => e.g === g).map((e) => e.n)); if (g && n > (this.#caught[g] ?? 0)) { this.#caught[g] = n; void post("do", { op: "me.caught", a: { group: g, n } }).catch(() => {}); } }
  /** Goes to whatever the address bar says. */
  async route(first = false) {
    const p = location.pathname, code = /^\/([jg]|signin|agent|host)\/([a-z0-9]{6,64})$/.exec(p);
    if (p === "/download") return void (this.screen = "download");
    this.quiet = true;
    try {
      if (code && (code[1] === "j" || code[1] === "g")) { this.code = code[2]; await this.readLink(); return; }
      if (code?.[1] === "signin" && first) { this.code = code[2]; await this.load(); this.screen = "back"; return; }
      await this.load();
      if (code?.[1] === "host") { this.code = code[2]; this.screen = "host"; return; }
      if (code?.[1] === "agent") { this.code = code[2]; this.screen = this.me ? "agree" : this.fresh ? "door" : "web"; return; }
      if (!this.me) { this.screen = !this.fresh && (p === "/signin" || p === "/desktop" || p.startsWith("/a/") || p.startsWith("/night/") || p.startsWith("/share")) ? "web" : this.#front(); return; }
      if (p === "/desktop" && !desktop) return void (this.screen = "handoff");
      this.screen = "app";
      if (first) this.#backTo();
      const hub = /^#github(-no)?$/.exec(location.hash);
      if (hub) { history.replaceState(null, "", p); let of = ""; try { of = sessionStorage.getItem("hubfor") ?? ""; sessionStorage.removeItem("hubfor"); } catch {} this.updating = this.find(of)?.by === this.me ? of : null; this.sheet = { kind: "github", no: !!hub[1] }; }
      const plan = /^\/night\/([\w-]+)$/.exec(p)?.[1];
      if (plan) { const x = this.plans.find((x) => x.id === plan); history.replaceState(null, "", "/"); this.view = "home"; if (x) { this.group = x.group; this.sheet = x.off ? null : { kind: "night", plan }; } else this.say("That game night isn't on any more"); return; }
      const id = /^\/a\/([a-z0-9]+)$/.exec(p)?.[1], sent = /^\/share\/([a-z0-9]+)$/.exec(p)?.[1];
      if (id) { const g = this.groups.find((g) => this.all[g.id]?.some((i) => i.id === id)); if (g) { this.group = g.id; this.itemId = id; this.view = "item"; this.looked(id); } else { this.view = "home"; history.replaceState(null, "", "/"); this.say("That isn't shared with you"); } }
      else if (sent) { const d = this.drafts.find((d) => d.id === sent); if (d) this.carryOn(d); else await this.#sentBefore(sent); }
      else this.view = p === "/share" ? "share" : p === "/yours" ? "yours" : "home";
    } finally { this.quiet = false; }
  }
  home() { this.screen = "app"; this.view = "home"; history.replaceState(null, "", "/"); }
  code = $state("");
  /** After signing in: back to whatever you were on the way to. */
  async signedIn() { await this.load(); await this.route(); if (location.pathname === "/signin" || location.pathname === "/start") this.home(); }

  /** Another group, or your first once you're already known. Everybody you named gets a link. */
  async startGroup(name: string, who: string[], emblem: string) {
    const x = await post<{ group: string }>("do", { op: "group.start", a: { name, emblem, who } });
    await this.load();
    this.switchGroup(x.group);
    const links = this.crew.invited.map(({ name, code }) => ({ name, code }));
    if (links.length) this.sheet = { kind: "links", links, first: true }; else this.say(`${name} is ready`);
  }

  // ---- Joining
  /** Opens an invite from its link, or from the whole message it came in. Says what's wrong when it can't. */
  async openInvite(text: string): Promise<string> {
    const at = /([\w.-]+(?::\d+)?)\/([jg])\/([a-z0-9]{6,64})(?![a-z0-9])/i.exec(text), app = new RegExp(`(?<![\\w-])${scheme}://join/([a-z0-9]{6,64})(?![a-z0-9])`, "i").exec(text);
    if (!text.trim()) return "Paste the link first.";
    if (!at && !app) return "That isn't an invite link. Ask your friend to send it again.";
    if (at && at[1].toLowerCase() !== location.host) return `That link is for ${at[1]}, and this is ${location.host}.`;
    const kind = at ? at[2].toLowerCase() : "j", was = this.code; this.code = (at ? at[3] : app![1]).toLowerCase();
    try { await this.readLink(); } catch (e) { this.code = was; return (e as Error).message; }
    this.sheet = null; history.pushState(null, "", `/${kind}/${this.code}`); return "";
  }
  link = $state<Link | null>(null);
  async readLink() {
    const x = await get<Link>(`link/${this.code}`);
    if (x.people) setPeople({ ...x.people, ...(x.known ? { [x.known.id]: { ...x.known, online: true, doing: "" } } : {}) });
    this.link = x; this.mails = !!x.mail; this.screen = "invite";
  }
  /** Joined with just a name a moment ago, so it's the time to say they may have an account. Gone by the next visit. */
  joined = $state(false);
  async join(name: string, stranger: boolean) {
    const x = await post<{ group: string; thing?: string }>("join", { code: this.code, name, stranger });
    this.group = x.group; try { localStorage.setItem("group", x.group); } catch {}
    this.link = null; this.view = "home"; history.replaceState(null, "", "/");
    await this.load();
    const i = x.thing ? this.find(x.thing) : undefined;
    // What they came for needs a computer, and they're on a phone. They're told how to get there, and what they can open right now.
    this.landed = i && wrong(i) === "computer" ? i.id : ""; this.screen = this.landed ? "in" : "app";
    this.joined = stranger && this.nomail;
    if (!desktop && os && this.installer.includes(os)) this.offerApp(!this.app);
    if (this.landed) return;
    this.say(`You're in ${this.groupName}`);
    // So the phone's Back button closes it and lands in the library, instead of leaving swif.
    if (i && i.host.on === "here") { history.pushState(null, "", "/"); void this.act(i); }
  }
  /** What the link they joined with was for, when it isn't for what they're holding. */
  landed = $state("");
  /** The next time they're here, it can ask if it's them. Without an email there'd be nothing to sign in with. */
  async signOut() { const { id, name, look, pic } = { id: this.me, ...people[this.me] }; await post("signout").catch(() => {}); if (this.email) keepYou({ id, name, look, pic, email: this.email }); else forgetYou(); location.href = "/signin"; }
  /** Everything a name did goes to the account they already had, and this browser is signed in as that. */
  async bringOver(m: Moving) {
    const { groups } = await post<{ groups: { id: string; name: string }[] }>("fold", { code: m.code });
    this.leave(); this.sheet = null; if (groups[0] && !groups.some((g) => g.id === this.group)) this.group = groups[0].id;
    await this.load(); this.go("home");
    this.say(`All moved. ${groupsSaid(groups)} ${groups.length > 1 ? "are" : "is"} with your account now`);
  }

  say(text: string) { this.toast = text; clearTimeout(this.#toastTimer); this.#toastTimer = window.setTimeout(() => (this.toast = null), Math.max(3400, text.length * 60)); }
  async copy(text: string, said: string) { try { await navigator.clipboard.writeText(text); this.say(said); return true; } catch { this.say("Your browser blocked the copy"); return false; } }
  linkTo = (code: string) => `${location.origin}/j/${code}`;
  groupLink = (g = this.crew) => `${this.site}/g/${g.code}`;

  // ---- Opening things
  #running = $state<string | null>(null);
  /** Where the open app is, and what its frame may pass on. */
  frame = $state<{ url: string; allow: string[] } | null>(null);
  /** The version you're trying before it's out, if you are. */
  tryV = $state("");
  #tryBack: Sheet = null;
  get running() { return this.#running; }
  set running(id: string | null) { this.#running = id; this.frame = null; this.tryV = ""; if (!id && this.#tryBack) this.sheet = this.#tryBack; this.#tryBack = null; }
  verb = (i: Item): string => (i.host.on === "web" ? "Open" : { Game: "Play", App: "Open", Bot: "Open" }[i.kind]);
  /** Something made for a computer, and you're on your phone. You're asked before it opens. */
  later = $state<string | null>(null);
  /** It opens here all the same, and next time without asking. */
  actHere(i: Item) { useHere(i.id); this.later = null; return this.act(i); }
  /** On your computer it's the first thing in your library, until you've opened it there. */
  async remind(i: Item, on = true) { if (await this.do("me.later", { app: i.id, on }, on ? "It'll be waiting on your computer" : "You won't be reminded")) this.later = null; }
  /** Hands its link to whatever you send things with. */
  async sendOn(i: Item) {
    const url = `${location.origin}/a/${i.id}`;
    if (!navigator.share) return void this.copy(url, "Link copied. Send it to yourself");
    try { await navigator.share({ title: i.name, url }); } catch (e) { if ((e as Error).name !== "AbortError") void this.copy(url, "Link copied. Send it to yourself"); }
  }
  async act(i: Item, v = "") {
    if (this.sheet?.kind === "night") this.sheet = null;
    this.looked(i.id);
    if (!v && wrong(i) === "computer" && !hereToo(i.id)) return void (this.later = i.id);
    if (hold() === "computer" && this.wanted.includes(i.id)) void this.do("me.later", { app: i.id });
    if (i.host.on === "web") { window.open(`https://${i.host.url}`, "_blank", "noopener"); return; }
    this.running = i.id; this.tryV = v;
    await this.refresh();
  }
  /** Starts the open app again, with whatever it may use now. */
  async refresh() {
    const id = this.running;
    if (!id) return;
    try { const f = await post<{ url: string; allow: string[] }>("open", id === "draft" ? { draft: this.draft?.id } : { app: id, v: this.tryV || undefined }); if (this.running === id) this.frame = f; } catch (e) { if (this.running === id) this.running = null; this.no(e); }
  }
  async tryDraft() { this.running = "draft"; await this.refresh(); }
  /** Try the version that's waiting for you. When you close it, you're back where you were asked. */
  /** Which one it was, so the sheet can say when there's a newer one. */
  tried: Record<string, string | undefined> = $state({});
  async tryOut(i: Item) { const back = this.sheet; this.tried[i.id] = i.versions[0].look; this.sheet = null; await this.act(i, i.versions[0].v); this.#tryBack = back; }
  async answer(id: string, ks: CapKey[], ok: boolean) { if ((await this.do("app.answer", { app: id, caps: ks, ok })) && ok && this.running === id) await this.refresh(); }
  toggle(id: string, k: CapKey) { const on = this.isOff(id, k); return this.do("app.answer", { app: id, caps: [k], ok: on }, `${this.find(id)?.name}: ${capName[k].toLowerCase()} ${on ? "back on" : "off"}`); }

  // ---- Sharing
  draft = $state<Draft | null>(null);
  #kept: Record<string, Draft | null | undefined> = {};
  /** Sharing a new version of this. */
  updating = $state<string | null>(null);
  tossed = $state<Draft | null>(null);
  #turn = 0;
  /** What you're in the middle of sharing outlives a refresh, in this tab. */
  holdDraft() { const d = this.draft; try { if (d?.phase === "ready" && !this.empty) sessionStorage.setItem("draft", JSON.stringify({ me: this.me, group: this.group, of: this.updating, d })); else sessionStorage.removeItem("draft"); } catch {} }
  #backTo() {
    try {
      const x = JSON.parse(sessionStorage.getItem("draft") ?? "null") as { me: Who; group: string; of: string | null; d: Draft } | null;
      if (!x || x.me !== this.me || x.group !== this.group || this.draft || (x.d.of && this.find(x.d.of)?.by !== this.me)) return;
      this.updating = x.of; this.draft = { ...x.d, checks: x.d.checks.filter((c) => c.state !== "run"), to: x.d.to.filter((w) => this.room.includes(w)) };
    } catch {}
  }
  openShare(of?: string) { this.tossed = null; this.#turn++; this.draft = null; this.updating = of ?? null; this.go("share"); }
  /** Back to what you were in the middle of sharing, if there is one. */
  shareMore() { const d = this.draft; if (d?.phase !== "ready" || d.stop) return this.openShare(); if (this.view === "share") this.say(`Share or discard ${d.name.trim() || "this one"} first`); this.go("share"); }
  discard() { const d = this.draft, of = d?.of; this.openShare(of); this.tossed = d; if (d?.id) void this.do("draft.drop", { id: d.id }); }
  async untoss() { const d = this.tossed; if (!d) return; this.tossed = null; if (d.id && !(await this.do("draft.back", { id: d.id }))) return; if (this.draft || this.view !== "share") return; this.draft = d; this.updating = d.of ?? null; }
  /** An old link to look something over. Thrown away, it can still be put back. Shared since, its page opens. */
  async #sentBefore(id: string) {
    const d = await post<Partial<Draft> & { dropped?: number }>("draft", { id }).catch(() => undefined), g = d?.app ? this.groups.find((g) => this.all[g.id]?.some((i) => i.id === d.app)) : undefined;
    if (g && d?.app) { this.group = g.id; this.itemId = d.app; this.view = "item"; history.replaceState(null, "", `/a/${d.app}`); this.looked(d.app); }
    else if (d?.dropped && d.host && !d.app) { if (this.groups.some((x) => x.id === d.group)) this.group = d.group!; this.updating = d.of ?? null; this.view = "share"; this.tossed = this.#ready(d); history.replaceState(null, "", "/share"); }
    else { this.view = "home"; history.replaceState(null, "", "/"); this.say("That one isn't waiting any more"); }
  }
  #ready(d: Partial<Draft>): Draft { return { ...(d as Draft), phase: "ready", to: [...this.room], mine: false, first: null }; }
  /** Something your agent sent, to look over. */
  carryOn(d: Partial<Draft>) { if (d.group && d.group !== this.group && this.groups.some((g) => g.id === d.group)) this.group = d.group; this.updating = d.of ?? null; this.tossed = null; this.draft = this.#ready(d); this.view = "share"; this.sheet = null; this.mark(); }
  /** Your AI sent it again while you were looking, and this page still has the one before. */
  newerDraft = $derived.by(() => { const d = this.draft; return d?.phase === "ready" && !!d.look && this.drafts.some((x) => x.id === d.id && x.look !== d.look); });
  /** Brings in the newest, and keeps what you typed. */
  async newest() {
    const d = this.draft; if (!d?.id) return;
    try {
      const x = await post<Partial<Draft>>("draft", { id: d.id }); if (this.draft?.id !== d.id) return;
      const { name, note, change, kind, fits, to, mine, first, together, apart } = d;
      this.draft = { ...this.#ready(x), name, note, change, kind, fits, to, mine, first, together, apart, ...(d.arted ? { arted: true, pic: d.pic, wide: d.wide, icon: d.icon, mark: d.mark } : {}) };
      this.#sameLook(x);
    } catch (e) { this.no(e); }
  }
  #sameLook(x: Partial<Draft>) { const l = this.drafts.find((y) => y.id === x.id); if (l) l.look = x.look; }
  /** Asks for something about what's on the page. When something newer came in, that's shown instead. */
  async #about<T>(path: string, d: Draft, more: Record<string, unknown> = {}): Promise<T | undefined> {
    try { const x = await post<Partial<Draft>>(path, { id: d.id, look: d.look, ...more }); if (this.draft?.id === d.id) Object.assign(this.draft!, { look: x.look, found: x.found, leaks: x.leaks, guess: x.guess, checks: x.checks }); this.#sameLook(x); return x as T; }
    catch (e) { this.no(e); if (e instanceof No && e.status === 409) await this.newest(); }
  }
  shareWith(g: string) { if (g === this.group || !this.draft) return; const alone = this.draft.mine; this.group = g; this.draft.to = alone ? [] : [...this.room]; }
  async #read(name: string, go: (said: (t: string) => void, still: () => boolean) => Promise<Partial<Draft>>) {
    const turn = ++this.#turn, had = this.updating;
    this.tossed = null;
    this.draft = { ...this.#ready({ id: "", from: "link", group: this.group, name, found: "", what: "", kind: "App", host: { on: "here" }, hosts: [], caps: [], saves: false, together: true, leaks: [], note: "", of: had ?? undefined }), phase: "reading", checks: [{ id: "send", label: "Send it to swif", state: "run" }, { id: "what", label: "Work out what it is", state: "wait" }, { id: "keys", label: "Look for passwords left in it", state: "wait" }] };
    try { const d = await go((t) => { if (turn === this.#turn && this.draft?.checks[0]) this.draft.checks[0].result = t; }, () => turn === this.#turn); if (turn === this.#turn) this.draft = this.#ready(d); return true; } catch (e) { if (turn === this.#turn) { this.draft = null; this.no(e); } return false; }
  }
  takeLink = (url: string) => this.#read(url, () => post<Partial<Draft>>("uplink", { group: this.group, url, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, of: this.updating ?? undefined }));
  // ---- AI features
  /** Null when this swif hasn't any. */
  ai = $state<{ on: boolean; by: string; used: number } | null>(null);
  aiBusy = $state("");
  aiLeft = $derived(!!this.ai?.on && this.ai.used < 100);
  async useAi(id: string, run: () => Promise<void>) {
    if (this.aiBusy) return;
    if (!this.aiLeft) return void (this.sheet = { kind: "me", tab: "ai" });
    this.aiBusy = id;
    try { await run(); } catch (e) { this.no(e); } finally { this.aiBusy = ""; void this.#bill(); }
  }
  async #bill() { try { this.ai = (await get<{ ai: { on: boolean; by: string; used: number } | null }>("ai")).ai; } catch {} }
  /** A line about it, or what changed. */
  async aiWords(not?: string) { const d = this.draft!; return (await post<{ text: string }>("ai/words", { id: d.id, name: d.name, not })).text; }
  /** Sends a picture for one of the three places, and says where it's kept. */
  async sendArt(as: "cover" | "landscape" | "banner" | "icon" | "wordmark" | "you" | "top", f: Blob): Promise<string> { const r = await fetch(`/api/pic?as=${as}`, { method: "POST", body: f }), x = (await r.json().catch(() => ({}))) as { pic?: string; sorry?: string; error?: string }; if (!x.pic) throw new Error(x.sorry ?? x.error ?? "That didn't work. Try again."); return x.pic; }
  /** Your own picture. Choosing a drawn one takes a photo off. */
  setFace(to: { pic: string } | { look: number }) { return this.do("me.edit", "pic" in to ? { pic: to.pic } : { look: to.look, pic: null }); }
  /** Puts it there, or takes away what is. Without an id, it's for what you're about to share. */
  async setArt(id: string | undefined, as: "cover" | "landscape" | "banner" | "icon" | "wordmark", at: string | null): Promise<boolean> {
    const k = ({ cover: "pic", landscape: "land", banner: "wide", icon: "icon", wordmark: "mark" } as const)[as], said = as === "landscape" ? "landscape cover" : as;
    if (id) return !!(await this.do("app.edit", { app: id, [k]: at }, at ? `New ${said}'s up` : `The ${said} is gone`));
    if (!this.draft) return false;
    this.draft[k] = at ?? undefined; this.draft.arted = true; return true;
  }
  async aiCover(again: boolean) { const d = this.draft!, { pic } = await post<{ pic: string }>("ai/cover", { id: d.id, name: d.name, line: d.note, again }); if (this.draft?.id !== d.id) return; this.draft.pic = pic; /* Theirs would be of something else. */ if (this.draft.land) { this.draft.land = undefined; this.draft.arted = true; } }
  /** Reads what you're about to share, by itself. It never holds you up: you can send it before this is done. */
  #reads = 0;
  async aiReview() {
    const d = this.draft; if (!d || !this.aiLeft || d.host.on === "web" || d.stop || d.leaks.length || d.checks.some((c) => c.id === "review")) return;
    d.checks.push({ id: "review", label: "AI review", state: "run", result: "Reading the code" });
    const was = { kind: d.kind, together: d.together }, n = ++this.#reads;
    let c: Check, pick: { kind: Kind; together: boolean; what: string } | undefined; try { ({ check: c, pick } = await post<{ check: Check; pick?: typeof pick }>("ai/review", { id: d.id, name: d.name })); } catch (e) { c = { id: "review", label: "AI review", state: "skip", result: `Skipped. ${(e as Error).message}` }; }
    const now = this.draft; if (now?.id === d.id && n === this.#reads) {
      now.checks = now.checks.map((x) => (x.id === "review" ? c : pick && x.id === "what" ? { ...x, result: pick.what } : x));
      // What it is and how it saves, unless you've said so yourself in the meantime.
      if (pick) { if (now.kind === was.kind) now.kind = pick.kind; if (now.together === was.together) now.together = pick.together; }
    }
    void this.#bill();
  }
  async aiSwitch(on: boolean) { if (this.ai) this.ai.on = on; await this.do("me.ai", { on }); }

  /** From the app: your browser may already be signed in, and passes that back. */
  viaBrowser() { try { if (this.screen === "invite") sessionStorage.setItem("invite", location.pathname); else sessionStorage.removeItem("invite"); } catch {} window.open(`${location.origin}/desktop`, "_blank"); }
  /** Where to go once the browser has signed them in: back to the invite they'd opened, unless they're in that group already. */
  async afterBrowser() {
    let at = ""; try { at = sessionStorage.getItem("invite") ?? ""; sessionStorage.removeItem("invite"); } catch {}
    const code = /^\/[jg]\/([a-z0-9]+)$/.exec(at)?.[1]; if (!code) return "/";
    const x = await get<Link>(`link/${code}`).catch(() => undefined);
    if (x?.link === "in" && x.group) { try { localStorage.setItem("group", x.group.id); } catch {} return x.thing ? `/a/${x.thing}` : "/"; }
    return x?.link === "ok" ? at : "/";
  }

  // ---- GitHub
  openHub(of?: string) { if (of) this.openShare(of); this.sheet = { kind: "github" }; }
  /** Off to GitHub's own page. The app sends you to your browser for that, where you may already be signed in. */
  async goHub(more = false): Promise<boolean> {
    if (desktop) { window.open(`${location.origin}/share#github`, "_blank"); return true; }
    try { sessionStorage.setItem("hubfor", this.updating ?? ""); } catch {}
    try { location.href = (await post<{ url: string }>("hub/go", { to: "/share", more })).url; } catch (e) { this.no(e); }
    return false;
  }
  projects = async () => (await get<{ projects: Project[] }>("projects")).projects;
  bring(p: { id: number; name: string }) { this.sheet = null; if (this.view !== "share") this.go("share"); return this.#read(p.name, () => post<Partial<Draft>>("hub/bring", { id: p.id, group: this.group, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, of: this.updating ?? undefined })); }
  /** You took something out on GitHub and pushed, so look at it again. */
  lookAgain() { const d = this.draft; if (d?.git?.id) void this.bring({ id: d.git.id, name: d.name }); }
  async cutHub() { try { await post("hub/cut"); await this.load(); this.say("GitHub is disconnected"); } catch (e) { this.no(e); } }
  follows = (i: Item) => !!i.git?.id && !i.git.off && !i.git.once;
  /** Every file in what you're looking over: what swif can't see it using, what it uses, and what was left out. */
  async inside() { const d = this.draft; if (!d) return; try { return await post<Inside>("inside", { id: d.id }); } catch (e) { this.no(e); } }
  /** Leaves out what swif can't see the app using, or only the ones you pick. */
  async leaveOut(files?: string[]) { const d = this.draft; if (d) { const x = await this.#about<Inside>("leaveout", d, { files }); void this.aiReview(); return x; } }
  /** The other way round. */
  async putBack() { const d = this.draft; if (d) { const x = await this.#about<Inside>("putback", d); void this.aiReview(); return x; } }
  /** What may be a password in what you're looking over, or in an update that's waiting. */
  async finds(what: { id: string } | { app: string }) { try { return (await post<{ finds: Find[] }>("finds", what)).finds; } catch (e) { this.no(e); } }
  /** Says those aren't passwords. Only what you've seen counts, so it says which. */
  async notKeys(ids: string[]) { const d = this.draft; if (d) return (await this.#about<{ finds: Find[] }>("notkeys", d, { ids }))?.finds; }
  /** Leaves new files out of an update that's waiting. */
  async holdOut(i: Item, files?: string[]) { try { await post("holdout", { app: i.id, look: i.versions[0].look, files }); } catch (e) { this.no(e); } await this.load().catch(() => {}); }
  /** Yes to an update that's waiting, the way it was shown. */
  release(i: Item) { return this.do("app.release", { app: i.id, look: i.versions[0].look }, "", (t, status) => { this.say(t); if (status === 409) void this.load().catch(() => {}); }); }
  async fixKey() { const d = this.draft; if (d) { await this.#about("fixkeys", d); void this.aiReview(); } }
  /** Something only its server part gets to know. */
  async fill(name: string, v: string) {
    const d = this.draft; if (!d) return false;
    const x = await this.do("app.value", { draft: d.id, name, v });
    if (x && this.draft?.id === d.id) this.draft.filled = (x as unknown as { filled: string[] }).filled;
    return !!x;
  }
  async picture(f: Blob): Promise<string> { return (await send<{ pic: string }>("pic", f)).pic; }
  keyLeaks = $derived(!!this.draft?.leaks.length);
  empty = $derived(!!this.draft?.stop);
  /** Something here already has that name. Yours becomes a new version; somebody else's means pick another. */
  clash = $derived(this.draft && !this.draft.of && !this.draft.app ? this.items.find((i) => i.name.toLowerCase() === this.draft!.name.trim().replace(/\s+/g, " ").toLowerCase()) : undefined);
  replaces = $derived(this.draft?.of ?? (this.clash?.by === this.me ? this.clash.id : undefined));
  /** You have this in another group already. */
  twin = $derived.by(() => {
    const d = this.draft; if (!d || d.of || d.app || d.stop || this.groups.length < 2) return undefined;
    const n = d.name.trim().replace(/\s+/g, " ").toLowerCase(), all = this.groups.filter((g) => g.id !== this.group).flatMap((g) => this.itemsIn(g.id).map((i) => ({ i, g }))).filter(({ i }) => i.by === this.me && i.host.on === d.host.on && !i.asking && !(i.only && !i.only.length) && !this.items.some((x) => (!!i.kin && x.kin === i.kin) || x.name.toLowerCase() === i.name.toLowerCase()));
    return all.find(({ i }) => i.id === d.same) ?? all.filter(({ i }) => i.name.toLowerCase() === n).sort((a, b) => this.liveOf(b.i).at - this.liveOf(a.i).at)[0];
  });
  /** The one it's kept the same as, unless you said to keep them separate. */
  linked = $derived(this.draft?.apart ? undefined : this.twin);
  /** What the new version wants that the old one never had. */
  wantsMore = $derived.by(() => {
    const d = this.draft, old = this.replaces ? this.find(this.replaces) : this.linked?.i;
    return !old || !d ? [] : [...new Set(this.shared(old).flatMap((w) => r.extra({ caps: d.caps, hosts: d.hosts }, r.buildAt(old, r.verOf(old, w)))))];
  });
  async send() {
    const d = this.draft;
    if (!d || d.phase !== "ready" || !this.mayShare || this.keyLeaks || this.empty || !d.name.trim() || (this.clash && this.clash.by !== this.me)) return;
    const like = this.linked, reach = like ? this.inAll(like.i).filter((g) => !r.asksIn(like.i, g)).map((g) => g.name) : undefined;
    let old = false;
    d.phase = "sending";
    const x = await this.do("draft.send", { id: d.id, look: d.look, group: this.group, name: d.name, same: like?.i.id, note: like ? d.change ?? "" : d.note, kind: d.kind, suits: d.fits, to: d.to, mine: d.mine, together: d.together, ...(d.arted ? { pic: d.pic ?? null, land: d.land ?? null, wide: d.wide ?? null, icon: d.icon ?? null, mark: d.mark ?? null } : { pic: d.pic }), first: d.first ?? undefined }, "", (t, status) => { this.say(t); old = status === 409; });
    if (this.draft?.id !== d.id) return;
    if (!x) { this.draft.phase = "ready"; if (old) await this.newest(); return; }
    if (like) { this.draft.name = like.i.name; this.draft.reached = reach; }
    this.draft.app = (x as unknown as { app: string }).app; this.draft.phase = "done";
  }

  // ---- Feedback
  telling = $state<{ id: string; error?: string; over: boolean } | null>(null);
  words = $state<Record<string, { kind: Tell["kind"]; text: string; pic?: string }>>({});
  toldOpen = "";
  tell = (id: string) => this.tells.find((t) => t.id === id);
  openTell(id: string, error?: string) { this.words[id] ??= { kind: "say", text: "" }; if (error) this.words[id].kind = "wrong"; this.telling = { id, error, over: this.running === id }; }
  async sendTell(app: string, kind: Tell["kind"], text: string, more: { error?: string; pic?: string } = {}) {
    const i = this.find(app);
    if (!i || !(await this.do("tell.send", { app, kind, text, ...more }, `Feedback sent to ${people[i.by].name}. Any answer shows up in your library`))) return false;
    delete this.words[app]; this.telling = null; return true;
  }
  answerTell = (t: Tell, state: "done" | "no" | "reply", text = "") => this.do("tell.answer", { id: t.id, state, text }, this.left(t.by) || (t.kind === "say" && state === "done") ? "" : `Sent to ${people[t.by].name}`);
  tellMore = (t: Tell, text: string, again = false) => this.do("tell.more", { id: t.id, text, again }, `Sent to ${people[t.to].name}`);
  readTell(t: Tell, a: { unread?: false; note?: false } = {}) { Object.assign(t, a, { fresh: false, news: false }); void post("do", { op: "tell.read", a: { id: t.id, ...a } }).catch(() => {}); }
}
export const store = new Store();
/** For the tests, and for looking around in the console. */
if (import.meta.env.DEV) Object.assign(window, { store });
