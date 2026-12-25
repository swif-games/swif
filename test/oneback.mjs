// Making copies one when the app has a server part: what each group saved stays, and private values are only typed once. node test/oneback.mjs
process.env.BOX_AT ??= "8809";
const { act, api, club, done, files, open, s, up } = await import("./backkit.mjs");
import { ok, sleep } from "./kit.mjs";
const who = await club(), { dan, ana, g } = who;
try {
  const eve = await s.person("Eve"); await eve.go("/"); await eve.ask("begin", { name: "Eve", email: "eve@example.com", pass: "a good long password", group: "Moth Hour", emblem: "moon" }); const moth = (await eve.ask("me")).groups[0].id;
  const inv = (await act(eve, "group.invite", { group: moth, who: ["Dan"] })).links[0]; await dan.ask("join", { code: inv.code, name: "Dan" });
  const at = async (g) => (await dan.ask("me")).items[g].find((i) => i.name === "Film Votes");
  const share = async (g, v, value, more = {}) => { const d = await up(dan, g, files(v)); if (value) await act(dan, "app.value", { draft: d.id, name: "WEATHER_PASS", v: value }); return act(dan, "draft.send", { id: d.id, group: g, name: "Film Votes", note: v, ...more }); };
  await share(g, "1.0", "hunter22"); let f = await open(ana); await api(f, "/api/votes", { film: "Alien" }); ok("a vote in one group", (await api(f, "/api/votes")).n === 1);
  await share(moth, "2.0"); f = await open(eve); await api(f, "/api/votes", { film: "Heat" }); let e = await api(f, "/api/votes"); ok("another copy knows nothing of it", e.n === 1 && e.secret === "" && e.v === "2.0", JSON.stringify(e));
  const a = await at(g), b = await at(moth), x = await act(dan, "app.same", { keep: b.id, with: [a.id] }); ok("made one", x.status === 200 && (await at(g)).kin === (await at(moth)).kin, JSON.stringify(x)); await sleep(500);
  f = await open(ana); let n = await api(f, "/api/votes"); ok("the older one moved up, with its votes and its value", n.v === "2.0" && n.n === 1 && n.secret === "hunter22", JSON.stringify(n));
  f = await open(eve); e = await api(f, "/api/votes"); ok("the kept one has its own votes", e.v === "2.0" && e.n === 1, JSON.stringify(e)); ok("and the value it was missing", (await at(moth)).filled?.[0] === "WEATHER_PASS");
  await act(dan, "app.version", { app: a.id, v: "1.0" }); await sleep(500); f = await open(ana); n = await api(f, "/api/votes"); ok("its own old version still opens", n.v === "1.0" && n.n === 1, JSON.stringify(n)); f = await open(eve); ok("and the other group stays", (await api(f, "/api/votes")).v === "2.0");

  // The next one.
  const d = await up(dan, g, files("3.0")), kept = await at(moth); ok("still one", !!kept.kin);
  await act(dan, "app.version", { app: a.id, v: (await at(g)).versions[0].v }); await act(dan, "draft.send", { id: d.id, group: g, name: "Film Votes", note: "3.0" }); await sleep(500); f = await open(eve); e = await api(f, "/api/votes"); ok("one update for both, votes kept", e.v === "3.0" && e.n === 1, JSON.stringify(e)); f = await open(ana); n = await api(f, "/api/votes"); ok("in the first group too", n.v === "3.0" && n.n === 1, JSON.stringify(n));
} catch (e) { ok("it got to the end", false, e.stack); } finally { await done(...Object.values(who).filter((x) => x.p)); }
