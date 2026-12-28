// What a game night's picture says in a chat.
const USA: Record<string, string> = { Eastern: "America/New_York", Central: "America/Chicago", Mountain: "America/Denver", Pacific: "America/Los_Angeles" };
/** A game night's days and times, on the clock of whoever asked. A chat keeps the picture for good, so there's always a date and never a "tonight". */
export function nightWords(nights: number[][], tz: string, set: boolean) {
  const say = (t: number, o: Intl.DateTimeFormatOptions, at = tz) => new Intl.DateTimeFormat("en-US", { timeZone: at, ...o }).format(t).replace(/\s/g, " "), week = (t: number) => say(t, { weekday: "long" }), clock = (t: number, at = tz) => say(t, { hour: "numeric", minute: "2-digit" }, at).replace(":00", "");
  /** "Eastern". Arizona is on Mountain time for half the year, and says so then. */
  const place = (t: number) => { const n = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longGeneric" }).formatToParts(t).find((p) => p.type === "timeZoneName")!.value.replace(/ Time$/, ""), short = n.replace(/ Standard$/, ""); return n !== short && USA[short] && clock(t, USA[short]) !== clock(t) ? n : short.replace(/^GMT\+00:00$/, "GMT"); };
  const or = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} or ${l.at(-1)}`), at = (t: number) => `${week(t)} at ${clock(t)} ${place(t)}`, date = (t: number) => say(t, { month: "long", day: "numeric" });
  const firsts = nights.map((l) => l[0]).sort((a, b) => a - b), one = nights.length === 1 && nights[0].length === 1, many = firsts.length > 3; let was = "";
  const dates = many ? `${date(firsts[0])} to ${date(firsts.at(-1)!).replace(`${date(firsts[0]).split(" ")[0]} `, "")}` : or(firsts.map((t) => { const [m, d] = date(t).split(" "), same = m === was; was = m; return same ? d : `${m} ${d}`; }));
  return { big: set ? at(firsts[0]) : "Your RSVP is requested", line: set ? "" : one ? at(firsts[0]) : many ? `${firsts.length} nights to pick from` : or(firsts.map(week)), date: dates, one };
}
