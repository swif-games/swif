// Whether something was made for what you're holding. Its maker says what it suits. When nobody has, it opens the same everywhere.
import type { Item, Suits } from "./data";

type Hold = "computer" | "tablet" | "phone";
const coarse = matchMedia("(pointer: coarse) and (hover: none)"), fine = matchMedia("(any-pointer: fine)");
/** A finger is all there is. A tablet with a mouse counts as a computer. A phone doesn't, because some say they have one when they don't. */
const now = (): Hold => (!coarse.matches ? "computer" : Math.min(screen.width, screen.height) < 600 ? "phone" : fine.matches ? "computer" : "tablet");
class Held { on = $state<Hold>(now()); }
const held = new Held();
for (const m of [coarse, fine]) m.addEventListener("change", () => (held.on = now()));
export const hold = () => held.on;
/** Something kept at another address opens there, in a tab of its own. */
export const suits = (i?: Pick<Item, "suits" | "host">): Suits | undefined => (i?.host.on === "here" ? i.suits : undefined);
/** What it's made for, when that isn't what you have. A tablet does for something made for phones. */
export const wrong = (i?: Pick<Item, "suits" | "host">): "computer" | "phone" | "" => { const s = suits(i); return s === "computer" && held.on !== "computer" ? s : s === "phone" && held.on === "computer" ? s : ""; };
/** It keeps the shape of a phone anywhere there's room to spare. */
export const tall = (i?: Pick<Item, "suits" | "host">) => suits(i) === "phone" && held.on !== "phone";
export const tag = { computer: "Needs a computer", phone: "Made for phones" }, sign = { computer: "pc", phone: "phone" } as const;
export const named: Record<Suits, string> = { both: "Phones and computers", computer: "Computers", phone: "Phones" };
/** The ones you said you'd use here all the same, so you're only asked once on this phone. */
const KEY = "swif:here", list = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
export const hereToo = (id: string) => list().includes(id);
export const useHere = (id: string) => { try { localStorage.setItem(KEY, JSON.stringify([...list().filter((x) => x !== id), id].slice(-200))); } catch { /* It just asks again. */ } };
/** A phone can't get to a swif that's only on this computer. */
export const reachable = !/^(localhost|127\.[\d.]+|\[::1\])$/.test(location.hostname);
