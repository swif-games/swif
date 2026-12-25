// Who signed out of swif in this browser last, so an invite can ask "Is this you?". Kept here and nowhere else, never the password, and only while they're signed out.
// Other people may use this computer too: the page shows a face and a name, never the email, one press forgets them, and so does a month.
import type { Who } from "./data";
export type You = { /** Their face is drawn from it. */ id: Who; name: string; look: number; pic?: string; email: string };
const KEY = "you", MONTH = 30 * 864e5;
export const forgetYou = () => { try { localStorage.removeItem(KEY); } catch {} };
export const keepYou = (y: You) => { try { localStorage.setItem(KEY, JSON.stringify({ ...y, at: Date.now() })); } catch {} };
export function lastHere(): You | undefined {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? "null") as (You & { at: number }) | null;
    if (x && x.id && x.name && x.email && Date.now() - x.at < MONTH) return x;
  } catch {}
  forgetYou(); return undefined;
}
