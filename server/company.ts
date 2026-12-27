// The companies whose AI this swif can use, and how to ask each of them. Whoever runs swif brings one key, from one of them.
// Names of models, prices and how each wants to be asked are from their own pages, December 2026.
// @ts-ignore It comes without types here.
import Claude from "./vendor/anthropic/index.mjs";
import type { Tool } from "./look.ts";

export type Job = "words" | "cover" | "review";
export type Asked = { model: string; system: string; text: string; effort: "low" | "medium" | "high"; room: number; /** What the answer looks like, when it isn't free text. */ shape?: object; job: Job; /** Who's asking, as letters that mean nothing outside this swif. */ who?: string };
/** Without the text, it didn't finish or wouldn't. It costs what it costs either way. */
export type Answer = { text?: string; cost: number };
export type Company = {
  name: string;
  /** Where somebody makes a key. */ keys: string;
  /** What its keys start with, as far as anybody can tell. */ like: RegExp;
  /** What we'd pick for each job. */ usual: Record<Job, string>;
  /** Dollars for a million tokens in, and out. Where a price is about to go up, it's the higher one. */ price: Record<string, [number, number]>;
  /** Something whoever brings the key has to know. */ mind?: string;
  /** What helps when a key isn't taken, or isn't allowed to do this. */ wrong?: string; barred: string;
  ask(key: string, a: Asked): Promise<Answer>;
  /** The same, but it can look around first. Only for the companies where we've tried how well that works. */
  look?(key: string, a: Asked, l: Looks): Promise<Answer>;
};
export type Which = "anthropic" | "openai" | "google";

/** A question where it may look around before it answers. swif does the looking, and it all costs at most `cap` dollars. */
export type Looks = { tools: Tool[]; go(name: string, a: Record<string, unknown>): Promise<string>; cap: number };
/** How many times it can look, and how long before it has to answer. */
const LOOKS = 12, LONG = 90_000;
/** Why a company said no: its account has run out of money or hit a limit of its own, it doesn't serve where this server is, the key is wrong, or it won't answer that question. */
export type Why = "spent" | "place" | "key" | "wont";
export class No extends Error { status?: number; why?: Why; constructor(m: string, status?: number, why?: Why) { super(m); this.name = "No"; this.status = status; this.why = why; } }
/** What they write is only looked at here, and never kept: it can repeat what it was sent. */
function whyOf(status: number, codes: string[], said: string): Why | undefined {
  const any = (r: RegExp) => codes.some((c) => r.test(c));
  if (status === 402 || any(/credit|insufficient_quota|(spend|usage)_limit|^quota_exceeded$/) || /spending cap|credit balance/i.test(said)) return "spent";
  if (any(/unsupported_country/) || /location is not supported/i.test(said)) return "place";
  if (status === 401 || (status === 400 && /api key/i.test(said))) return "key";
  return any(/safety|policy|prohibited|blocked|^invalid_prompt$/i) ? "wont" : undefined;
}
const at = (usual: string) => process.env.SWIF_AI ?? usual;
const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** How long to wait for an answer. */
const wait = Number(process.env.SWIF_AI_WAIT) || 120_000;
/** One request, and up to two more when they're busy or the line drops. */
async function send(url: string, headers: Record<string, string>, body?: object): Promise<any> {
  for (let k = 0; ; k++) {
    let r: Response, x: any;
    try {
      r = await fetch(url, { method: body ? "POST" : "GET", headers: { ...headers, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(wait) });
      const t = await r.text(); try { x = JSON.parse(t); } catch { x = {}; }
    } catch (e) { if (k < 2 && (e as Error).name !== "TimeoutError") { await rest(500 * 2 ** k); continue; } throw new No((e as Error).name); }
    if (r.ok) return x;
    // Google sometimes has a number for a code, and the word for it in status.
    const codes = [x?.error?.code, x?.error?.type, x?.error?.status].map((s) => String(s ?? "").replace(/[^\w-]/g, "").slice(0, 60)).filter((s) => /\D/.test(s)), why = whyOf(r.status, codes, String(x?.error?.message ?? ""));
    if (k < 2 && !why && (r.status === 408 || r.status === 429 || r.status >= 500)) { await rest(Math.min(8000, (Number(r.headers.get("retry-after")) || 0.5 * 2 ** k) * 1000)); continue; }
    throw new No(codes[0] ?? "", r.status, why);
  }
}
const cost = (price: Company["price"], model: string, i: number, o: number) => { const all = Object.values(price), [a, b] = price[model] ?? all[all.length - 1]; return (i * a + o * b) / 1e6; };
/** Some charge more for a very long question. */
const far = (c: Company, model: string, i: number) => (c === anthropic && model.includes("haiku") && i > 1e5 ? 5 : c === openai && i > 272_000 ? 2 : 1);
/** Squashed code comes to as little as 1.6 letters a token, so this is on the safe side. */
const tokens = (t: string) => Buffer.byteLength(t) / 1.5;
/** The most it can cost to ask something with this many tokens in it. What's new may also be kept for the next turn, which costs a quarter more. */
const top = (c: Company, model: string, i: number, room: number, keep = 1) => cost(c.price, model, i * keep, room) * far(c, model, i);
/** The most a question can cost, for before it's asked, and for when nobody heard back what it did. */
export const most = (c: Company, a: Asked) => top(c, a.model, tokens(a.system + a.text), a.room);
/** What to set aside for one that looks around first. It's usually done for less than a quarter of this. */
export const mostLooks = (c: Company, a: Asked) => most(c, a) * 4;
const count = (n: unknown) => (typeof n === "number" && n > 0 ? n : 0);

/** Again when they're busy or the line drops, but never after waiting too long: they may charge for that one too. */
async function again<T>(f: () => Promise<T>): Promise<T> {
  for (let k = 0; ; k++) try { return await f(); } catch (e) {
    const { status: s, name, message, headers } = e as { status?: number; name: string; message: string; headers?: Headers };
    if (k >= 2 || (s ? ![408, 409, 429].includes(s) && s < 500 : !(e instanceof Claude.APIConnectionError) || /time(d ?)?out/i.test(`${name} ${message}`))) throw e;
    await rest(Math.min(8000, (Number(headers?.get?.("retry-after")) || 0.5 * 2 ** k) * 1000));
  }
}
const claude = (key: string) => new Claude({ apiKey: key, authToken: null, baseURL: at("https://api.anthropic.com"), maxRetries: 0, timeout: wait });
/** One turn with Claude, whether it's the only one or not. */
const turn = (key: string, a: Asked, more: object) => again(() => claude(key).beta.messages.create({
  model: a.model, max_tokens: a.room, system: a.system, ...more,
  output_config: { effort: a.effort, ...(a.shape ? { format: { type: "json_schema", schema: a.shape } } : {}) },
  // Anthropic can turn a request down by mistake. The bigger ones have another model to hand it to.
  ...(a.model.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }),
}));
type Used = { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null };
/** What that was. Keeping something for the next turn costs a quarter more, and reading it again costs a tenth, or half of that on the bigger ones. A long question is counted with everything in it. */
const paid = (model: string, n: Used) => { const made = n.cache_creation_input_tokens ?? 0, old = n.cache_read_input_tokens ?? 0; return cost(anthropic.price, model, n.input_tokens + made * 1.25 + old * (model.includes("haiku") ? 0.1 : 0.05), n.output_tokens) * far(anthropic, model, n.input_tokens + made + old); };
const wrote = (x: { content: unknown }) => (x.content as { type: string; text?: string }[]).filter((b) => b.type === "text").map((b) => b.text).join("");
const anthropic: Company = {
  name: "Anthropic", keys: "platform.claude.com", like: /^sk-ant-/, barred: "Make a new one",
  usual: { words: "claude-haiku-5-5", cover: "claude-sonnet-5-6", review: "claude-sonnet-5-6" },
  price: { "claude-haiku-5-5": [0.1, 0.5], "claude-sonnet-5-6": [2, 10], "claude-opus-5-6": [4, 20] },
  async ask(key, a) {
    const x = await turn(key, a, { messages: [{ role: "user", content: a.text }] });
    return { cost: paid(a.model, x.usage), text: x.stop_reason === "end_turn" ? wrote(x) : undefined };
  },
  async look(key, a, l) {
    const messages: object[] = [{ role: "user", content: a.text }], ends = Date.now() + LONG; let had = tokens(a.system + a.text + JSON.stringify(l.tools)), spent = 0, looks = 0;
    const worst = (i: number) => top(this, a.model, i, a.room, 1.25);
    for (;;) {
      // It's only let look when there's still enough left afterwards for it to answer.
      const now = worst(had), may = looks < LOOKS && Date.now() < ends && spent + now + worst(had + a.room + 2000) <= l.cap;
      let x: Awaited<ReturnType<typeof turn>>;
      try { x = await turn(key, a, { messages, tools: l.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.input })), ...(may ? {} : { tool_choice: { type: "none" } }), cache_control: { type: "ephemeral" } }); }
      // What the turns before this one cost is paid, whatever happened to this one.
      catch (e) { throw Object.assign(e as Error, { paid: spent, most: spent + now }); }
      const n = x.usage; spent += paid(a.model, n); had = n.input_tokens + (n.cache_creation_input_tokens ?? 0) + (n.cache_read_input_tokens ?? 0) + n.output_tokens;
      if (x.stop_reason !== "tool_use" || !may) return { cost: spent, text: x.stop_reason === "end_turn" ? wrote(x) : undefined };
      // What it said goes back just as it came. Everything it asked for is answered together, in as many letters as there's money for.
      messages.push({ role: "assistant", content: x.content }); const calls = (x.content as { type: string; id: string; name: string; input: Record<string, unknown> }[]).filter((c) => c.type === "tool_use");
      const free = (l.cap - spent - worst(0)) / (worst(had) - worst(0)) * had, room = (Math.min(free, had < 1e5 ? 1e5 : free) - had) * 1.5 - 400 * calls.length - 200;
      const back = []; for (const c of calls) { const t = looks++ < LOOKS ? await l.go(c.name, c.input) : "No more looks."; back.push({ type: "tool_result", tool_use_id: c.id, content: t.length <= room / calls.length ? t : "There's no room for that much. Ask for less, or answer." }); }
      had += tokens(JSON.stringify(back)) + 50;
      messages.push({ role: "user", content: [...back, ...(looks >= LOOKS ? [{ type: "text", text: "That was your last look. Give your answer now." }] : [])] });
    }
  },
};

const openai: Company = {
  name: "OpenAI", keys: "platform.openai.com/api-keys", like: /^sk-(?!ant-)/, barred: "Make one with all permissions",
  usual: { words: "gpt-6-luna", cover: "gpt-6.1-terra", review: "gpt-6-luna" },
  price: { "gpt-6-luna": [0.1, 0.5], "gpt-6.1-terra": [1, 5], "gpt-6.2-sol": [2, 10] },
  async ask(key, a) {
    const x = await send(`${at("https://api.openai.com")}/v1/responses`, { authorization: `Bearer ${key}` }, {
      model: a.model, input: [{ role: "developer", content: a.system }, { role: "user", content: a.text }], max_output_tokens: a.room, reasoning: { effort: a.effort }, store: false,
      // So one person's odd app is held against them, and not against everybody's key.
      ...(a.who ? { safety_identifier: a.who } : {}),
      ...(a.shape ? { text: { format: { type: "json_schema", name: a.job, strict: true, schema: a.shape } } } : {}),
    });
    // What was kept from before and what gets kept are both part of the tokens in.
    const n = x.usage ?? {}, all = count(n.input_tokens), old = count(n.input_tokens_details?.cached_tokens), kept = count(n.input_tokens_details?.cache_write_tokens);
    const said = ((x.output ?? []) as { type: string; content?: { type: string; text?: string }[] }[]).filter((o) => o.type === "message").flatMap((o) => o.content ?? []);
    return { cost: cost(this.price, a.model, all - old * 0.9 + kept * 0.25, count(n.output_tokens)) * far(this, a.model, all), text: x.status === "completed" && !said.some((c) => c.type === "refusal") ? said.filter((c) => c.type === "output_text").map((c) => c.text).join("") : undefined };
  },
};

const google: Company = {
  name: "Google", keys: "aistudio.google.com/apikey", like: /^(AIza|AQ\.)/, barred: "Make a new one", wrong: "If you just made it, wait a minute and try again.",
  usual: { words: "gemini-3.5-flash-lite", cover: "gemini-helium", review: "gemini-3.5-flash-lite" },
  // From January 12, 2027 the two bigger ones charge a quarter more for what they keep of a question, without saying how much that was. So all of it counts as kept.
  price: { "gemini-3.5-flash-lite": [0.3, 2.5], "gemini-helium": [1.875, 7.5], "gemini-4-carbon": [5, 20] },
  mind: "Turn on billing for this key at Google. Without it, Google may use the code swif reads to improve its products, and people there may see it. Google's terms also rule out a swif that people under 18 are likely to use.",
  async ask(key, a) {
    const x = await send(`${at("https://generativelanguage.googleapis.com")}/v1beta/interactions`, { "x-goog-api-key": key, "api-revision": "2026-05-20" }, {
      model: a.model, system_instruction: a.system, input: a.text, generation_config: { max_output_tokens: a.room, thinking_level: a.effort }, store: false,
      ...(a.shape ? { response_format: { type: "text", mime_type: "application/json", schema: a.shape } } : {}),
    });
    // Thinking is counted apart from the answer and costs the same. Whatever else is in the total counts as tokens in, at the full price.
    const n = x.usage ?? {}, o = count(n.total_output_tokens) + count(n.total_thought_tokens), i = Math.max(count(n.total_input_tokens), count(n.total_tokens) - o);
    return { cost: cost(this.price, a.model, i, o), text: x.status === "completed" ? ((x.steps ?? []) as { type: string; content?: { type: string; text?: string }[] }[]).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).filter((c) => c.type === "text").map((c) => c.text).join("") : undefined };
  },
};

export const companies: Record<Which, Company> = { anthropic, openai, google };
/** Which one somebody means, by name or by what they call its AI. */
export function which(s: string): Which | undefined { const t = s.trim().toLowerCase().replace(/^the /, ""); return ({ anthropic: "anthropic", claude: "anthropic", openai: "openai", "open ai": "openai", chatgpt: "openai", gpt: "openai", google: "google", gemini: "google" } as Record<string, Which>)[t]; }
/** Nothing when a key works, or what's wrong with it. It only ever goes to the company it's said to be from.
    Each model gets one tiny question. It costs far less than a cent, and it's the only way to know: a list of models also comes for a key with no money or without the right to ask. */
export async function works(who: Which, key: string): Promise<string> {
  const c = companies[who], other = (Object.keys(companies) as Which[]).find((k) => k !== who && companies[k].like.test(key));
  if (other && !c.like.test(key)) return `That looks like a key from ${companies[other].name}, not ${c.name}. It wasn't sent anywhere.`;
  try { await Promise.all([...new Set(Object.values(c.usual))].map((model) => c.ask(key, { model, system: "Answer with one word.", text: "Say ok.", effort: "low", room: 200, job: "words" }))); return ""; } catch (e) {
    const { status: s, message: m } = e as { status?: number; message: string }, why = e instanceof No ? e.why : s ? whyOf(s, [], m) : undefined;
    if (why === "spent") return `That key is right, but its account at ${c.name} has no credit, or reached a limit there. Sort that out with ${c.name}, then try again.`;
    if (why === "place") return `${c.name} doesn't serve the place this server is in, so its keys don't work here. Try another company.`;
    if (why === "key") return `That key doesn't work.${c.wrong ? ` ${c.wrong}` : ""}`;
    if (!s || s >= 500 || s === 429) return `${c.name} isn't answering, so the key couldn't be checked. Try again in a while.`;
    if (s === 403) return `${c.name} knows that key, but it isn't allowed to do this. ${c.barred} at ${c.keys}`;
    if (s === 404) return `That key is right, but its account at ${c.name} can't use the models swif needs.`;
    // Something changed on their side, or we have it wrong. Another key won't help.
    return `${c.name} didn't understand swif (${s}${e instanceof No && m ? ` ${m}` : ""}). It isn't your key. Please tell whoever makes swif.`;
  }
}
