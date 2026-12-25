/** The names in a pasted list, however it's separated. "Rae Lin <rae@example.com>" is Rae Lin, and a bare address goes by what's before the @. */
const allNames = (text: string): string[] =>
  text.split(/[,;\n\t]| and /).flatMap((t) => { const w = t.trim().split(/\s+/); return w.length > 1 && w.every((x) => /^<?[^\s<>]+@[^\s<>]+>?$/.test(x)) ? w : [t.trim()]; })
    .map((t) => {
      const named = /^"?([^"<]+?)"?\s*<[^>]*>?$/.exec(t)?.[1], bare = t.replace(/[<>"]/g, "");
      const n = named ?? (bare.includes("@") ? bare.split("@")[0].replace(/[._+-]+/g, " ").replace(/(^| )\p{L}/gu, (c) => c.toUpperCase()) : bare);
      return [...n.trim()].slice(0, 24).join("").trim();
    }).filter(Boolean);
const same = (a: string) => (b: string) => a.toLowerCase() === b.toLowerCase();
/** One of each. Somebody listed twice gets one link. */
export const nameList = (text: string): string[] => allNames(text).filter((n, i, all) => all.findIndex(same(n)) === i);
/** Whoever is in the list more than once, so you can say if they're two people. */
export const twice = (text: string): string[] => allNames(text).filter((n, i, all) => all.findIndex(same(n)) === i && all.filter(same(n)).length > 1);
export const join = (a: string[]) => (a.length < 3 ? a.join(" and ") : `${a.slice(0, 2).join(", ")} and ${a.length - 2} more`);
