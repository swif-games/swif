// Everybody you share a group with, now or before.
export type Person = { name: string; doing: string; online: boolean; look: number; /** Their own picture, instead of the drawn one. */ pic?: string };
const nobody: Person = { name: "Somebody", doing: "Online", online: false, look: 0 };
const known = $state<Record<string, Person>>({});
/** Asking for somebody who has gone gives you a stand-in, never a crash. */
export const people: Record<string, Person> = new Proxy(known, { get: (t, k) => (typeof k === "string" ? (t[k] ?? nobody) : Reflect.get(t, k)) });
export function setPeople(all: Record<string, Person>) {
  for (const k of Object.keys(known)) if (!(k in all)) delete known[k];
  for (const [k, p] of Object.entries(all)) { known[k] = p; }
}
