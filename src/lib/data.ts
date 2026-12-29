// What a group's library is made of. The server and the pages both use these shapes.
import type { Played } from "./played.ts";
import type { Git } from "./hub.ts";
export { people } from "./people.svelte";
/** Somebody's id in `people`. */
export type Who = string;
export type Kind = "Game" | "App" | "Bot";
export type CapKey = "net" | "mic" | "cam" | "place" | "ping";
export type Cap = { k: CapKey; text: string };
/** Something it does by itself: every day at a time, or every so many minutes. */
export type Job = { call: string; at?: string; days?: number[]; every?: number };
/** The part that runs on swif rather than in the browser. */
export type Back = { /** Its files. */ set?: string; lang: "node" | "python"; start: string; hosts: string[]; jobs: Job[]; /** Whose clock the times are on. */ tz: string; /** Private values it needs, by name. */ secrets: string[] };
/** Here, or somewhere else that swif only links to. */
export type Host = { on: "here" } | { on: "web"; url: string };
/** What one version is made of, so going back really goes back. */
/** Where an app can be used. Somebody has to say: swif never guesses. */
export type Suits = "phone" | "computer" | "both";
export type Build = { /** Its files. */ set?: string; hosts?: string[]; caps: Cap[]; host: Host; back?: Back };
export type Version = {
  v: string; at: number; /** In words, worked out when it's shown. */ when: string; notes: string; build: Build;
  /** The one everybody was on when this went out. */ was?: string;
  /** Waiting for whoever runs the group. */ asking?: boolean;
  /** Sent by the maker's agent, and waiting for the maker, because of this. */ hold?: string; /** What the AI review found, when that's a reason to wait. */ flaw?: string; /** What was shown, sent back with a yes. */ look?: string; /** Files swif can't see it using, which weren't there before. */ adds?: string[]; /** Where those are, and which swif.json asked for. */ odd?: { root?: string; named: string[] }; /** What may be a password in it. */ guess?: string[];
  /** What it wants that the one before never did. */ more?: string;
  /** What the AI review found, for whoever has to say yes. */ review?: string; /** It couldn't run on this one. */ missed?: boolean;
  /** The agent that sent it. Unset when a person did. */ via?: string;
  /** Saves as they were when the next one went out. */ snap?: boolean;
  /** Only its note is left. swif keeps the files of the last few. */ gone?: boolean;
};
export type Note = { id: string; by: Who; at: number; when: string; text: string; v?: string };
export type Item = Build & {
  id: string; name: string; kind: Kind; by: Who; line: string; about: string; /** The name its drawn cover comes from, when it had another one before. */ drawn?: string;
  /** Its own address, without the https. */ addr: string;
  versions: Version[]; notes: Note[];
  /** Shared with only these people. Unset means the whole group, including whoever joins later. */ only?: Who[];
  /** The same app is in more than one of its maker's groups. They all carry this, and an update to one reaches the rest. */ kin?: string;
  /** The version everyone gets, when it isn't the newest. */ now?: string;
  /** Friends still on another version. */ at?: Partial<Record<Who, string>>;
  /** Your own picture for its cover. */ pic?: string; /** The same one cut landscape, for wide cards. */ land?: string; /** A wide one, for the top of its page. */ wide?: string; /** A small square one, for its notifications and beside its name. */ icon?: string; /** Its name as a see-through logo, shown in place of the typed one. */ mark?: string;
  /** It saves things, and everyone shares one copy of them. Unset when it saves nothing. */ together?: boolean;
  /** Shared by somebody who has to ask first. */ asking?: boolean;
  /** Its maker wants more people to have it, and has to ask first. */ wider?: Who[];
  /** Whoever made it, when somebody else looks after it now. */ first?: Who;
  /** What swif.json said it is last, the same way as `suited`. */ kinded?: Kind;
  /** Unset when nobody has said. */ suits?: Suits; /** What swif.json said last, so what its maker chose stays until that says something new. */ suited?: Suits;
  git?: Git;
  /** Its maker looks over what their agent sends before it goes out. */ askMe?: boolean; /** What its maker has said isn't a password. */ okay?: string[]; /** What its maker left out, which stays out. */ out?: string[];
  /** Whose go it is, if the page says so. */ turn?: Who;
  /** Who changed the shared copy last, and whether that can be undone. */ touched?: Who; before?: boolean;
  /** The few who get new versions before everyone else. */ testers?: Who[];
  /** The last error somebody hit in it. */ broke?: { v: string; who: Who; text: string; at: number; /** A file it asks for was never sent. */ gone?: boolean };
  /** After going back a version: the saves from then are still here, or in use. */ old?: { v: string; used?: boolean };
  /** What whoever runs the group said, until its maker has seen it. */ word?: { ok: boolean; text: string };
  /** The private values that have been filled in. Never what they are. */ filled?: string[];
  /** How long a game has been played in this group, by everybody together. */ played?: Played;
  fresh?: boolean; made: number;
};
export type Role = "none" | "ask" | "share" | "run";
export type Invited = { name: string; state: "sent" | "old"; until: string; thing?: string; code: string };
export type Group = { id: string; name: string; slug: string; owner: Who; /** Who started it, if somebody else owns it now. */ from?: Who; members: Who[]; roles: Record<Who, Role>; /** What new people start as. */ start: Role; pins: string[]; /** One link anybody can join with, and how it ends. */ open: boolean; code: string; voice?: string; emblem: string; /** Its own icon and banner, and a drawn banner that isn't the icon's. */ icon?: string; wide?: string; sky?: string; invited: Invited[] };
export const capName: Record<CapKey, string> = { net: "Internet", mic: "Microphone", cam: "Camera", place: "Location", ping: "Notifications" };
