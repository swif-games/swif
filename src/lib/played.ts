// How long a game has been played, in words. Always rounded down, so it never says more than was played.
export type Played = { /** Whole minutes, by everybody together. */ min: number; /** How many people. */ by: number; /** When counting began, if the game is older than that. */ since?: number };
/** "12 minutes", "1½ hours", "1,200 hours", or nothing under a minute. Halves only show up to ten hours. */
export function howLong(min: number): string {
  if (min < 1) return "";
  if (min < 60) return min < 2 ? "1 minute" : `${Math.floor(min)} minutes`;
  if (min < 90) return "1 hour";
  const h = Math.floor(min / 60);
  return `${h.toLocaleString("en-US")}${h < 10 && min % 60 >= 30 ? "½" : ""} hours`;
}
export const since = (at: number) => `Counted since ${new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(new Date(at).getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) })}`;
