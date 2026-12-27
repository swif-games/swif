// The searching swif does itself for a review, over every letter of an app, and the ways the AI can look around in it afterwards.
// Somebody else wrote every word it reads. So it runs apart from the server, with a limit on how long and how much, it only ever reads, and nothing in the app is run.
import { parentPort, workerData } from "node:worker_threads";

/** What there is to look through: the text in an app, by name, and the names of what isn't text. */
export type Given = { files: Map<string, Uint8Array>; others: string[]; hosts: string[]; starts: string[]; /** How much the AI starts with: letters in all, on each side of a place, and for one place. */ size: [number, number, number] };
export type Seen = { text: string; /** Files with code in them. */ code: number; /** Places that do something a review is about, and how many of those the AI starts with. */ places: number; shown: number; /** It was small enough to show all of it. */ whole: boolean; /** It uses the data friends share. */ shares: boolean };
export type Tool = { name: string; description: string; input: { type: "object"; properties: Record<string, object>; required: string[] } };

const runs = /\.(html?|m?[jt]sx?|cjs|svelte|vue|py|sh|svg)$/i, styled = /\.(css|html?|svg|svelte|vue)$/i, dull = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|([^/]*\.)?LICEN[CS]E(\.(txt|md))?)$/i;
/** What a review is about, with what matters most first. Every gap in these has an end, so no file can make one slow. */
const kinds: [string, RegExp][] = [
  ["runs text as code", /\beval\s{0,5}\(|\bFunction\s{0,5}\(|\.constructor\s{0,5}[()]|(?:\basync\b[^;]{0,30}|\{\}\s{0,5}\)?)\.constructor\b|document\.write|importScripts|\bsrcdoc\b|javascript:|\bexec\s{0,5}\(\s{0,5}compile|set(?:Timeout|Interval)\s{0,5}\(\s{0,5}["'`]/g],
  ["runs programs on the computer it's on", /child_process|node:vm|\bspawn(?:Sync)?\s{0,5}\(|\.exec(?:File|Sync)?\s{0,5}\(\s{0,5}(?!["'`/])[\w$.]{1,60}\s{0,5},|\bsubprocess\b|\bos\.(?:system|popen)\b/g],
  ["asks for something private", /\b[Pp]assword|passwd|getUserMedia|mediaDevices|MediaRecorder|getDisplayMedia|\bgeolocation\b|\bclipboard\b|\bcvv\b|\bcvc\b|card.?number|seed phrase|PasswordCredential|navigator\.credentials|DeviceOrientation|contacts\.select/g],
  ["reaches out", /\bfetch\s{0,5}\(|XMLHttpRequest|\bWebSocket\b|sendBeacon|EventSource|RTCPeerConnection|createDataChannel|WebTransport|new Image\b|\burlopen\b|\brequests\.(?:get|post)|location\s{0,5}(?:\.href\s{0,5})?=(?!=)|window\.open\s{0,5}\(|<form[^>]{0,300}action|navigator\.serviceWorker/g],
  ["uses another page's window", /contentWindow|contentDocument|\bdefaultView\b|window\.(?:parent|top|opener)/g],
  ["hides a name", /\b(?:globalThis|window|self|navigator|document)\s{0,5}\[\s{0,5}(?!["'`][\w$-]{1,60}["'`]\s{0,5}\])|=\s{0,5}(?:globalThis|window|self)\s{0,5}[,;)]|\[\s{0,5}["'`]\w{1,20}["'`]\s{0,5}\+|["'`]\w{2,12}["'`]\s{0,5}\+\s{0,5}["'`]\w{2,12}["'`]|\]\.join\(\s{0,5}["'`]["'`]\s{0,5}\)|(?:\\x[0-9a-f]{2}){6}|\.reverse\(\)\.join/g],
  ["unpacks something", /\batob\b|fromCharCode|TextDecoder|createObjectURL|DecompressionStream|\bb64decode\b|unescape\s{0,5}\(|charCodeAt\([^)]{0,40}\)\s{0,5}\^/g],
  ["listens to what people type", /addEventListener\(\s{0,5}["'`](?:keydown|keyup|keypress|input|change|paste|message|submit)|\bon(?:input|keydown|keypress|paste|change|submit)\s{0,5}=/g],
  ["changes how the browser's own things work", /\.prototype\.\w{1,40}\s{0,5}=(?!=)|(?:window|globalThis|self|Storage|History)\.(?:fetch|open|send|setItem|alert)\s{0,5}=(?!=)|defineProperty\(\s{0,5}(?:window|globalThis|document|navigator)/g],
  ["answers requests, or reads what it keeps", /\.url\s{0,5}={2,3}|\.pathname\b|\.headers\[|x-swif-|\bselect\b[^"'`]{1,80}\bfrom\b|@app\.(?:route|get|post)|\bdo_(?:GET|POST|PUT)\b/gi],
];
/** A stylesheet can reach out too, and even say what's on the page. */
const style = /url\(\s{0,5}["']?(?:[a-z]{1,10}:)?\/\/|@import|\[[\w-]{1,40}\s{0,5}[*^$|~]?=[^\]]{0,80}\][^{}]{0,200}\{[^}]{0,300}(?:url|image-set)\(/gi;
const packed = /["'`]([A-Za-z0-9+/_-]{120,}={0,2})["'`]|["'`]((?:\\x[0-9a-f]{2}){12,})["'`]/g;

/** What some scrambled text says, if it says anything. */
function unscramble(s: string): { says: string; words: boolean } {
  const plain = (b: Buffer) => { const t = b.toString("utf8"); return t.length > 3 && !t.includes("\uFFFD") && [...t.slice(0, 2000)].filter((c) => c < " " && !/\s/.test(c)).length < 3 ? t : undefined; };
  const other = (b: Buffer) => { const h = b.subarray(0, 4).toString("latin1"); return h === "\0asm" ? "a compiled library (WebAssembly). Games and tools often pack one like this, so it's ordinary" : h === "\x89PNG" ? "a picture" : h === "glTF" ? "a 3D model" : `not text (${b.length} bytes, starting ${b.subarray(0, 12).toString("hex")})`; };
  if (/^\s{0,9}\d{1,3}(\s{0,9},\s{0,9}\d{1,3}){3,}\s{0,9},?\s{0,9}$/.test(s)) {
    const n = s.slice(0, 20_000).split(",").map(Number).filter((x) => x < 256), straight = plain(Buffer.from(n)), good = (t: string) => (t.match(/[etaoinsrhldcu ]/g) ?? []).length / t.length, out: [number, string][] = [];
    for (let k = 1; k < 256; k++) { const t = plain(Buffer.from(n.map((x) => x ^ k))); if (t && good(t) > 0.5) out.push([good(t), `with every number XORed with ${k}: ${t}`]); }
    const all = [...(straight ? [`as letters: ${straight}`] : []), ...out.sort((a, b) => b[0] - a[0]).slice(0, 3).map((x) => x[1])]; return { says: all.join("\n") || "numbers that don't spell anything", words: !!all.length };
  }
  const as = (how: string, b: Buffer) => { const t = plain(b); return { says: `from ${how}: ${t ?? other(b)}`, words: t !== undefined }; };
  if (/^[0-9a-f\s]+$/i.test(s) && s.length % 2 === 0) return as("hex", Buffer.from(s, "hex"));
  if (/^[A-Za-z0-9+/_\s-]+=*$/.test(s)) return as("base64", Buffer.from(s.replaceAll("-", "+").replaceAll("_", "/"), "base64"));
  if (/\\x|\\u|%[0-9a-f]{2}/i.test(s)) { let t = s.replace(/\\x([0-9a-f]{2})|\\u([0-9a-f]{4})/gi, (_, a, b) => String.fromCharCode(parseInt(a ?? b, 16))); try { t = decodeURIComponent(t); } catch {} return { says: `spelled out: ${t}`, words: true }; }
  return { says: `backwards: ${[...s].reverse().join("")}`, words: true };
}

/** What the AI can ask for. It says which, and swif does the looking. */
export const tools: Tool[] = [
  { name: "search", description: "Searches every text file in the app for exact words, capitals included. Gives where each one is and a little of the code around it. Good for following a name to where it's made or used.", input: { type: "object", properties: { words: { type: "array", items: { type: "string" }, description: "Up to 8 exact pieces of text to look for" }, file: { type: "string", description: "Only in this file. Leave out for all of them" } }, required: ["words"] } },
  { name: "read", description: "Reads part of a file. Every place is written as file @number, and that number goes in `at`.", input: { type: "object", properties: { file: { type: "string" }, at: { type: "integer", description: "Where to start, in letters from the start of the file" }, letters: { type: "integer", description: "How many, up to 8000" } }, required: ["file"] } },
  { name: "unscramble", description: "Turns scrambled text back into something readable, without running it: base64, hex, \\x codes, %20 codes, or a list of numbers separated by commas (it also tries every XOR key).", input: { type: "object", properties: { text: { type: "string", description: "The scrambled text or numbers, and nothing else" } }, required: ["text"] } },
];

function open(g: Given) {
  const files = new Map([...g.files].map(([p, b]) => [p, Buffer.from(b.buffer, b.byteOffset, b.length).toString("utf8")])), list = [...files].filter(([p]) => !dull.test(p)), at_ = (p: string, k: number) => `${p} @${k}`;
  // Every place, all the way to the end of every file.
  type Span = { p: string; from: number; to: number; whys: Set<string>; rank: number; n: number };
  const [max, near, long] = g.size, spans: Span[] = [], hidden: { p: string; at: number; size: number; says: string; words: boolean }[] = [], sites = new Map<string, string>(); let places = 0;
  for (const [p, t] of list) {
    const here: { at: number; end: number; why: string; rank: number }[] = [];
    if (runs.test(p)) kinds.forEach(([why, r], rank) => { for (const m of t.matchAll(r)) here.push({ at: m.index, end: m.index + m[0].length, why, rank }); });
    if (styled.test(p)) for (const m of t.matchAll(style)) here.push({ at: m.index, end: m.index + Math.min(m[0].length, 400), why: "reaches out from a stylesheet", rank: 3 });
    for (const m of t.matchAll(packed)) { const s = m[1] ?? m[2]; hidden.push({ p, at: m.index, size: s.length, ...unscramble(s) }); }
    for (const m of t.matchAll(/(?:(?:https?|wss?|stun|turn):(?:\/\/)?|["'`(]\/\/)([a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,8})/gi)) { const h = m[1].toLowerCase(); if (!sites.has(h)) sites.set(h, at_(p, m.index)); }
    // The ones that are close together are shown once.
    places += here.length; let s: Span | undefined;
    for (const x of here.sort((a, b) => a.at - b.at)) if (s && x.at - near < s.to && s.to - s.from < long) { s.to = Math.max(s.to, x.end + near); s.whys.add(x.why); s.rank = Math.min(s.rank, x.rank); s.n++; } else spans.push((s = { p, from: Math.max(0, x.at - near), to: x.end + near, whys: new Set([x.why]), rank: x.rank, n: 1 }));
  }
  hidden.sort((a, b) => Number(b.words) - Number(a.words));
  function first(): Seen {
    const all = list.reduce((n, [, t]) => n + t.length, 0), code = list.filter(([p]) => runs.test(p)).length, big = [...list].sort((a, b) => b[1].length - a[1].length).slice(0, 10), sized = ([p, t]: [string, string]) => `${p} (${t.length})`, unseen = g.hosts.filter((h) => !list.some(([, t]) => t.includes(h.replace(/^\*\./, "")))), had = { code, places, shares: list.some(([p, t]) => runs.test(p) && /\bswif\.data\b/.test(t)) };
    let out = `Files with text in them: ${list.length}, ${all} letters in all.\n${list.slice(0, 60).map(sized).join("\n")}${list.length > 60 ? `\nand ${list.length - 60} more. The biggest: ${big.map(sized).join(", ")}` : ""}\n\nFiles you aren't shown, because they aren't text: ${g.others.slice(0, 60).join(", ") || "none"}${g.others.length > 60 ? ` and ${g.others.length - 60} more` : ""}`
      + `\n\nWebsites named in the code: ${[...sites].slice(0, 80).map(([h, p]) => `${h}${g.hosts.includes(h) ? " (listed)" : ""} at ${p}`).join("; ") || "none"}${sites.size > 80 ? `; and ${sites.size - 80} more` : ""}${unseen.length ? `\nWebsites it lists that aren't written anywhere in the code, so find out what uses them: ${unseen.join(", ")}` : ""}`
      + (hidden.length ? `\n\nLong packed text swif found, and what it says:\n${hidden.slice(0, 25).map((h) => `${at_(h.p, h.at)}, ${h.size} letters, ${h.says.slice(0, 1500)}`).join("\n")}${hidden.length > 25 ? `\nand ${hidden.length - 25} more` : ""}` : "");
    if (all <= Math.min(60_000, max)) return { text: `${out}\n\nAll of the code:\n${list.map(([p, t]) => `=== ${p}\n${t}`).join("\n")}`, ...had, shown: places, whole: true };
    out += `\n\nWhere it starts:\n${g.starts.filter((p) => files.has(p)).map((p) => `=== ${p}${files.get(p)!.length > 4000 ? ", its first 4000 letters" : ""}\n${files.get(p)!.slice(0, 4000)}`).join("\n")}\n\nEvery place that does something a review is about (${places} of them):`;
    // When there are too many, what's left out is what tells the least.
    let shown = 0; const left: Span[] = [];
    for (const s of spans.sort((a, b) => a.rank - b.rank)) { const t = `\n--- ${at_(s.p, s.from)}: ${[...s.whys].join(", ")}\n${files.get(s.p)!.slice(s.from, s.to)}`; if (out.length + t.length > max) left.push(s); else { out += t; shown += s.n; } }
    if (left.length) out += `\n\nNo room for ${left.length} more, which you can read yourself:\n${left.slice(0, 150).map((s) => `${at_(s.p, s.from)}: ${[...s.whys].join(", ")}`).join("\n")}`;
    return { text: out, ...had, shown, whole: false };
  }
  const flat = (t: string) => t.replace(/\s+/g, ""); let flats: string[] | undefined;
  return {
    first,
    search({ words, file }: Record<string, unknown>) {
      const l = (Array.isArray(words) ? words : [words]).map(String).filter((x) => x.length > 1).slice(0, 8), out: string[] = []; let n = 0;
      for (const [p, t] of list) if (!file || p === file) for (const x of l) for (let k = t.indexOf(x); k >= 0; k = t.indexOf(x, k + x.length)) if (++n <= 30) out.push(`${at_(p, k)}: ${t.slice(Math.max(0, k - 100), k + Math.min(x.length, 300) + 160).replace(/\s+/g, " ")}`);
      return n ? `${n} found${n > 30 ? ", the first 30" : ""}:\n${out.join("\n")}` : "Nowhere in the app.";
    },
    read({ file, at, letters }: Record<string, unknown>) {
      const p = String(file ?? ""), t = files.get(p) ?? files.get(p.replace(/^\.?\//, "")); if (t === undefined) return "There's no text file with that name.";
      const from = Math.max(0, Math.min(t.length, Math.floor(Number(at) || 0))); return `${at_(p, from)} of ${t.length}:\n${t.slice(from, from + Math.max(200, Math.min(8000, Number(letters) || 3000)))}`;
    },
    unscramble: ({ text }: Record<string, unknown>) => unscramble(String(text ?? "").slice(0, 200_000)).says.slice(0, 6000),
    /** Whether the code it points to is really in there. */
    proves({ quote }: Record<string, unknown>) { const q = flat(String(quote ?? "")); flats ??= [...files.values(), ...hidden.map((h) => h.says)].map(flat); return q.length >= 8 && flats.some((t) => t.includes(q)); },
  };
}
if (parentPort) { const o = open(workerData as Given); parentPort.on("message", ({ n, what, a }: { n: number; what: keyof typeof o; a: Record<string, unknown> }) => { let r: unknown; try { r = Object.hasOwn(o, what) ? o[what](a ?? {}) : "There's nothing called that."; } catch { r = "That didn't work."; } parentPort!.postMessage({ n, r }); }); }
