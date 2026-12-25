// AI features with a key from OpenAI or Google, against a pretend one of each. test/ai.mjs has what's the same for everybody, with Anthropic. node test/company.mjs
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { begin, ok, root, sleep } from "./kit.mjs";
const shift = Number(process.env.SHIFT ?? 0), PORT = 8916 + shift, KEYS = { anthropic: "sk-ant-test-0123456789abc", openai: "sk-proj-test_0123456789abc", google: "AIzaTest-0123456789abcdef" };
// ---- The pretend companies. They're as strict as the real ones say they are, and keep what they were asked.
const asked = [], seen = []; let how = "fine", fail = null, times = 0;
const answer = (system) => (/draw covers/.test(system) ? `<svg viewBox="0 0 1200 900"><rect width="1200" height="900" fill="#234"/><circle cx="600" cy="400" r="200" fill="#f2b56b"/><rect x="500" y="300" width="90" height="90" fill="#c33"/></svg>` : JSON.stringify(/look through small apps/.test(system) ? { found: "nothing", about: "x", why: "", file: "", kind: "game", saves: "shared" } : { line: "Keeps score while you play darts." }));
const strict = (s) => s?.type === "object" && s.additionalProperties === false && Object.keys(s.properties).sort().join() === [...s.required].sort().join();
const only = (x, keys) => Object.keys(x).every((k) => keys.includes(k));
const brain = createServer(async (q, r) => {
  let t = ""; for await (const c of q) t += c; const json = (x, s = 200, h = {}) => { r.writeHead(s, { "content-type": "application/json", ...h }); r.end(JSON.stringify(x)); };
  const key = q.headers["x-goog-api-key"] ?? String(q.headers.authorization ?? "").replace("Bearer ", ""), path = q.url.split("?")[0], from = path.startsWith("/v1beta/") ? "google" : path === "/v1/responses" || key.startsWith("sk-proj") ? "openai" : "anthropic"; seen.push({ key, path });
  // A list of models comes for any key that exists, as it does from the real ones, so it says nothing about what a key can do.
  if (q.method === "GET") return json({ data: [], models: [], has_more: false });
  if (key.includes("limited")) return json({ error: { code: "missing_scope", message: "no" } }, 403);
  if (key.includes("broke")) return json({ error: from === "google" ? { code: 402, message: "SECRET prepaid", status: "FAILED_PRECONDITION" } : { type: "insufficient_quota", code: "insufficient_quota", message: "SECRET" } }, from === "google" ? 402 : 429);
  if (key.includes("faraway")) return json({ error: from === "google" ? { code: 400, message: "User location is not supported for the API use.", status: "FAILED_PRECONDITION" } : { code: "unsupported_country_region_territory", message: "SECRET" } }, from === "google" ? 400 : 403);
  if (key.includes("nomodel")) return json({ error: { code: "model_not_found", message: "SECRET" } }, 404);
  if (key.includes("changed")) return json({ error: { code: "unknown_parameter", message: "SECRET" } }, 400);
  if (key !== KEYS[from]) return from === "google" ? json({ error: { code: 400, message: `API key not valid. ${key}`, status: "INVALID_ARGUMENT" } }, 400) : json({ error: { code: "invalid_api_key", message: `Incorrect key ${key}` } }, 401);
  const b = JSON.parse(t); times++; if (how === "slow") return; if (fail && (fail.n === undefined || fail.n-- > 0)) return json({ error: { code: fail.code, message: "SECRET" } }, fail.s, { "retry-after": "0.05" });
  if (from === "anthropic") return json({ id: "msg_1", type: "message", role: "assistant", model: b.model, stop_reason: "end_turn", content: [{ type: "text", text: "ok" }], usage: { input_tokens: 20, output_tokens: 2 } });
  if (from === "openai") {
    if (path !== "/v1/responses" || !only(b, ["model", "input", "max_output_tokens", "reasoning", "store", "text", "safety_identifier"]) || b.input[0].role !== "developer" || b.input[1].role !== "user" || !["low", "medium"].includes(b.reasoning.effort) || (b.text && !(b.text.format.type === "json_schema" && b.text.format.strict === true && /^[\w-]+$/.test(b.text.format.name) && strict(b.text.format.schema)))) return json({ error: { code: "invalid_request", message: "shape" } }, 400);
    const system = b.input[0].content; asked.push({ from, b, system, text: b.input[1].content });
    const content = how === "refused" ? [{ type: "refusal", refusal: "no" }] : [{ type: "output_text", text: answer(system), annotations: [] }], status = { cut: "incomplete", failed: "failed" }[how] ?? "completed";
    return json({ id: "resp_1", object: "response", status, error: how === "failed" ? { code: "server_error" } : null, output: [{ type: "reasoning", summary: [] }, ...(how === "failed" ? [] : [{ type: "message", role: "assistant", content }])], usage: { input_tokens: 100_000, input_tokens_details: { cached_tokens: 50_000, cache_write_tokens: 0 }, output_tokens: 10_000, output_tokens_details: { reasoning_tokens: 9_000 }, total_tokens: 110_000 } });
  }
  if (path !== "/v1beta/interactions" || !only(b, ["model", "input", "system_instruction", "generation_config", "store", "response_format"]) || typeof b.input !== "string" || !["low", "medium"].includes(b.generation_config.thinking_level) || !(b.generation_config.max_output_tokens > 0) || (b.response_format && !(b.response_format.type === "text" && b.response_format.mime_type === "application/json" && strict(b.response_format.schema)))) return json({ error: { code: "invalid_request", message: "shape" } }, 400);
  asked.push({ from, b, system: b.system_instruction, text: b.input });
  if (how === "refused") return json({ error: { code: "safety", message: "no" } }, 400);
  json({ id: "v1_1", object: "interaction", status: { cut: "incomplete", failed: "failed" }[how] ?? "completed", steps: [{ type: "thought", signature: "x", summary: [{ type: "text", text: "Thinking, which isn't the answer" }] }, { type: "model_output", content: [{ type: "text", text: answer(b.system_instruction) }] }], usage: { total_input_tokens: 100_000, total_cached_tokens: 0, total_output_tokens: 1_000, total_thought_tokens: 9_000, total_tokens: 110_000 } });
});
await new Promise((y) => brain.listen(PORT, "127.0.0.1", y));
const at = `http://127.0.0.1:${PORT}`, s = await begin(8917, { SWIF_AI: at, SWIF_AI_WAIT: "1500", ANTHROPIC_API_KEY: "", ANTHROPIC_AUTH_TOKEN: "" });
const admin = (a, ...lines) => new Promise((done) => { const c = execFile(process.execPath, ["server/admin.ts", ...a], { cwd: root, env: s.env }, (e, out, err) => done({ code: e?.code ?? 0, out: out + err })); c.stdin.end(lines.map((l) => `${l}\n`).join("")); });
const db = (f) => { const d = new DatabaseSync(join(s.data, "swif.db")); d.exec("pragma busy_timeout = 4000"); try { return f(d); } finally { d.close(); } };
const last = () => db((d) => d.prepare("select job, cost from spent order by at desc, rowid desc limit 1").get()), clear = () => db((d) => d.exec("delete from spent"));
try {
  const dan = await s.person("Dan"); await dan.go("/signin"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Shed", emblem: "hut" }); const G = (await dan.ask("me")).groups[0].id;
  const drop = (t) => dan.p.evaluate(async ({ t, G }) => { const e = new TextEncoder(), f = e.encode(t); return (await fetch("/api/upload", { method: "POST", headers: { "x-swif": "1" }, body: new Blob([e.encode(JSON.stringify({ group: G, folder: "darts", files: [["index.html", f.length]] }) + "\n"), f]) })).json(); }, { t, G });
  const d = await drop("<title>Darts</title><h1>Darts</h1>"), words = () => dan.ask("ai/words", { id: d.id });
  // A key only ever goes to the company it's from.
  let x = await admin(["ai", "on"], KEYS.openai, "somebody else"); ok("without a company, it asks", /Which company is it from\?/.test(x.out) && /wasn't sent anywhere/.test(x.out) && x.code === 1, x.out);
  x = await admin(["ai", "on", "google"], KEYS.openai); ok("a key that's clearly another company's isn't sent", /looks like a key from OpenAI, not Google/.test(x.out), x.out); ok("anywhere", !seen.length, JSON.stringify(seen));
  x = await admin(["ai", "on", "openai"], "sk-proj-wrong-0123456789"); ok("a wrong key isn't taken", x.out.includes("That key doesn't work") && x.code === 1 && (await dan.ask("me")).ai === null, x.out); x = await admin(["ai", "on", "openai"], "sk-proj-limited-0123456789"); ok("one that isn't allowed to says so", /isn't allowed to do this/.test(x.out), x.out); x = await admin(["ai", "on", "nobody"]); ok("there's no company called that", /The companies are anthropic, openai, google/.test(x.out), x.out);
  for (const [from, name, pre] of [["openai", "OpenAI", "sk-proj-"], ["google", "Google", "AQ."]]) {
    const says = async (label, k, want) => { const y = await admin(["ai", "on", from], `${pre}${k}-0123456789abc`); ok(`${name}: ${label}`, y.code === 1 && want.test(y.out) && !y.out.includes("SECRET") && !y.out.includes(k), y.out); };
    await says("a key with no credit says so", "broke", /key is right, but its account .* has no credit/); await says("a server where it isn't served says so", "faraway", /doesn't serve the place this server is in/); await says("models it can't use, too", "nomodel", /can't use the models swif needs/); await says("and a question it doesn't understand isn't the key's fault", "changed", /didn't understand swif \(400 unknown_parameter\)\. It isn't your key/);
  }
  x = await admin(["ai", "on", "google"], "AQ.wrong-0123456789abcdef"); ok("a new key from Google may need a minute", /That key doesn't work\. If you just made it, wait a minute/.test(x.out), x.out); ok("none of those turned anything on", (await dan.ask("me")).ai === null);
  for (const [from, name, small, big, other, price] of [["openai", "OpenAI", "gpt-6-luna", "gpt-6.1-terra", "gpt-6.2-sol", [0.055 * 0.1 + 0.01 * 0.5, 0.055 * 1 + 0.01 * 5]], ["google", "Google", "gemini-3.5-flash-lite", "gemini-helium", "gemini-4-carbon", [0.1 * 0.3 + 0.01 * 2.5, 0.1 * 1.875 + 0.01 * 7.5]]]) {
    // By name, or by answering.
    if (from === "openai") x = await admin(["ai", "on"], KEYS.openai, "ChatGPT"); else { const f = join(s.data, "key.txt"); writeFileSync(f, `\ufeffGEMINI_API_KEY=${KEYS.google}\r\n`); x = await admin(["ai", "on", "Gemini", f]); ok(`${name}: a key can come from a file, which goes afterwards`, !existsSync(f)); }
    ok(`${name}: it's on`, x.out.includes(`AI features are on, with ${name}`) && !x.out.includes(KEYS[from]), x.out); ok(`${name}: Google's comes with a warning, and only that`, /Turn on billing/.test(x.out) === (from === "google"));
    x = await admin(["ai"]); ok(`${name}: its own models do the work, from the start`, x.out.includes(`On, with ${name}`) && x.out.includes(`words: ${small}\n`) && x.out.includes(`cover: ${big}\n`) && x.out.includes(`review: ${small}\n`), x.out);
    clear(); let n = asked.length; ok(`${name}: it writes a line`, (await words()).text === "Keeps score while you play darts."); let a = asked.at(-1);
    ok(`${name}: the small one does that`, asked.length === n + 1 && a.from === from && a.b.model === small && a.text.includes("<h1>Darts</h1>") && !a.system.includes("<h1>")); ok(`${name}: and is told to keep nothing`, a.b.store === false); ok(`${name}: and never who it is`, !JSON.stringify(a.b).includes("dan@example.com") && (from === "google" || /^[0-9a-f]{32}$/.test(a.b.safety_identifier))); ok(`${name}: it costs what it should`, last().job === "words" && Math.abs(last().cost - price[0]) < 1e-9, `${last().cost} ${price[0]}`);
    const c = await dan.ask("ai/cover", { id: d.id }); ok(`${name}: it draws a cover, with the better one`, /^\/pic\//.test(c.pic) && asked.at(-1).b.model === big && !asked.at(-1).b.text && !asked.at(-1).b.response_format, JSON.stringify(c)); ok(`${name}: which costs more`, Math.abs(last().cost - price[1]) < 1e-9, `${last().cost} ${price[1]}`);
    const v = await dan.ask("ai/review", { id: d.id }); ok(`${name}: it looks through the code`, v.check?.result === "Nothing suspicious found" && v.pick.kind === "Game", JSON.stringify(v));
    // When it doesn't go well
    clear(); for (how of ["refused", "cut", "failed"]) ok(`${name}: ${how}, it says so`, (from === "google" && how === "refused" ? /wouldn't do that one/ : /Try again/).test((await words()).error)); how = "fine";
    fail = { s: 503, code: "server_is_overloaded", n: 2 }; times = 0; ok(`${name}: busy for a moment, it asks again`, !!(await words()).text && times === 3, String(times)); fail = { s: 503, code: "server_is_overloaded" }; ok(`${name}: busy for longer, it says so`, /is busy/.test((await words()).error));
    fail = from === "openai" ? { s: 429, code: "credit_balance_exhausted" } : { s: 402, code: "payment_required" }; times = 0; ok(`${name}: out of money isn't busy, and isn't asked again`, /isn't answering/.test((await words()).error) && times === 1, String(times)); await sleep(100); ok(`${name}: whoever runs it can see why`, s.log().includes(`ai ${from} words ${fail.s} ${fail.code}`) && !s.log().includes("SECRET") && !s.log().includes(KEYS[from]), s.log().slice(-300)); fail = null;
    fail = { s: 400, code: from === "openai" ? "cyber_policy" : "safety" }; times = 0; ok(`${name}: turned down isn't try again`, /wouldn't do that one/.test((await words()).error) && times === 1); fail = null;
    // Nobody knows what an answer that never came has cost, so it counts as the most.
    clear(); how = "slow"; ok(`${name}: too slow, it stops waiting`, /isn't answering/.test((await words()).error)); how = "fine"; { const l = last(), top = 4000 * { openai: 0.5, google: 2.5 }[from] / 1e6; ok(`${name}: and still counts it`, l?.cost > top && l.cost < top * 1.5, JSON.stringify(l)); }
    // The limit
    clear(); await admin(["ai", "each", { openai: "0.01", google: "0.015" }[from]]); n = asked.length; await words(); ok(`${name}: the limit holds`, asked.length === n + 1 && /used up|enough AI left/.test((await words()).error) && asked.length === n + 1); await admin(["ai", "each", "1"]); clear();
    x = await admin(["ai", "review", "claude-haiku-5-5"]); ok(`${name}: another company's model can't be picked`, /Choose one of/.test(x.out) && !x.out.split("Choose one of")[1].includes("claude"), x.out); await admin(["ai", "review", other]); await admin(["ai", "on", from], KEYS[from]); x = await admin(["ai"]); ok(`${name}: a new key keeps what was picked`, x.out.includes(`review: ${other} (we suggest ${small})`), x.out); await dan.ask("ai/review", { id: d.id }); clear();
    // What people are told
    await dan.go("/"); await dan.press(/^You, Dan/); await dan.press(/^AI features$/); ok(`${name}: people are told whose AI it is`, await dan.sees(`What it reads goes to ${name}, whose AI this is.`) && !/Anthropic/.test(await dan.text())); if (process.env.SHOTS) { await sleep(300); await dan.shot(`company-${from}`); }
  }
  // Back to Anthropic, and a swif from before there was a choice
  x = await admin(["ai", "on"], KEYS.anthropic); ok("Anthropic's keys say so themselves", /on, with Anthropic/.test(x.out) && !/Which company/.test(x.out), x.out); ok("each company only ever saw its own keys", seen.every((c) => (c.path.startsWith("/v1beta") ? /^(AIza|AQ\.)/ : /^sk-/).test(c.key)));
  await admin(["ai", "month", "7"]); process.env.SWIF_DATA = s.data; { const { hide, show } = await import("../server/lock.ts"), { setting, setSetting } = await import("../server/db.ts"), { from, ...old } = JSON.parse(show(setting("ai"), "ai")); ok("which company is written down", from === "anthropic"); setSetting("ai", hide(JSON.stringify(old), "ai")); }
  x = await admin(["ai"]); ok("a key from before works as it did", x.out.includes("On, with Anthropic. At most $7") && x.out.includes("words: claude-haiku-5-5\n") && (await dan.ask("me")).ai.by === "Anthropic", x.out);
} catch (e) { ok(`it got to the end: ${e.message}`, false, e.stack.split("\n").slice(0, 5).join("\n")); }
brain.close(); await s.end();
