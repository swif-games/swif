// The window a game opens in, and full screen. SHOTS=<folder> node test/play.mjs
import { begin, ok, sleep } from "./kit.mjs";
const s = await begin(8897), dan = await s.person("Dan");
const share = async (group, name, kind, body = "") => {
  const d = await dan.p.evaluate(async (group, name, body) => { const html = `<title>${name}</title><body style="background:#14532d;color:#fff"><h1>${name}</h1>${body}`; return (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, files: [["index.html", new Blob([html]).size]] }) + "\n", html]) })).json(); }, group, name, body);
  await dan.ask("do", { op: "draft.send", a: { id: d.id, look: d.look, group, name, note: "", kind } }); return Object.values((await dan.ask("me")).items).flat().find((i) => i.name === name).id;
};
const p = dan.p, size = (q) => p.$eval(q, (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }), full = () => p.evaluate(() => !!document.fullscreenElement), open = () => p.$(".win").then(Boolean);
const play = async (id) => { await dan.go(`/a/${id}`); await dan.press(/^(Play|Open)$/); const f = await dan.app(); await f.waitForSelector("h1"); await sleep(400); return f; };
const close = async () => { await p.click('.win button[title="Close"]'); await sleep(400); };
try {
  await dan.go("/"); await dan.ask("begin", { name: "Dan", email: "dan@example.com", pass: "a good long password", group: "Reed Shed", emblem: "hut" }); await dan.go("/");
  const g = (await dan.ask("me")).groups[0].id, game = await share(g, "Lamplight", "Game", `<p id="m">playing</p><script>addEventListener("keydown", (e) => { if (e.key === "Escape") m.textContent = m.textContent === "menu" ? "playing" : "menu"; })</script>`), app = await share(g, "Week Off", "App"), w = await p.evaluate(() => [innerWidth, innerHeight]);

  await play(app); const a = await size(".win"); await dan.shot("play-1-app"); ok("an app keeps a window of its own", a[0] > 0 && a[2] <= 1180, a.join()); await p.keyboard.press("Escape"); await sleep(400); ok("Escape doesn't close it", await open()); await close();
  let f = await play(game); ok("a game fills swif", (await size(".win")).join() === [0, 0, ...w].join(), (await size(".win")).join()); await dan.shot("play-2-game"); ok("under a bar of 48", (await size("iframe"))[1] === 49 || (await size("iframe"))[1] === 48, (await size("iframe")).join());

  const menu = () => f.$eval("#m", (e) => e.textContent === "menu"), esc = async () => { await p.keyboard.press("Escape"); await sleep(400); };
  await esc(); ok("Escape opens the game's own menu", (await open()) && (await menu())); await esc(); ok("and shuts it again", (await open()) && !(await menu()));
  await p.focus('.win button[title="Close"]'); await esc(); ok("Escape on swif's bar goes back to the game", (await open()) && (await p.evaluate(() => document.activeElement?.tagName)) === "IFRAME");

  await p.evaluate(() => { window.asked = []; navigator.keyboard.lock = async (k) => { asked.push(k.join()); }; navigator.keyboard.unlock = () => asked.push("let go"); });
  await dan.press("Full screen"); await sleep(700); ok("in full screen it asks the browser for Escape", (await p.evaluate(() => asked.join("|"))) === "Escape", await p.evaluate(() => asked.join("|"))); ok("full screen is only the game", (await full()) && (await size("iframe"))[1] === 0 && (await p.$eval(".win header", (e) => getComputedStyle(e).visibility)) === "hidden"); await dan.shot("play-3-full");
  await p.mouse.move(400, 300); await p.mouse.move(400, 1); await sleep(700); ok("the bar comes back at the very top", (await p.$eval(".win header", (e) => getComputedStyle(e).visibility)) === "visible" && (await dan.sees("Leave full screen", 500))); await dan.shot("play-4-bar");
  await p.mouse.move(400, 300); await sleep(900); ok("and goes again", (await p.$eval(".win header", (e) => getComputedStyle(e).visibility)) === "hidden");
  const typing = await p.evaluate(() => document.activeElement?.tagName); ok("the game has the keyboard", typing === "IFRAME", typing);
  await esc(); ok("Escape opens the menu there too", (await full()) && (await menu())); await esc();
  await p.evaluate(() => document.exitFullscreen()); await sleep(500); ok("leaving full screen keeps the game open, and lets go of Escape", !(await full()) && (await open()) && (await p.evaluate(() => asked.at(-1))) === "let go"); await close();

  await play(game); await sleep(400); ok("it opens that way again", await full()); await p.mouse.move(400, 300); await p.mouse.move(400, 1); await sleep(700); await p.click('.win button[title="Close"]'); await sleep(500); ok("closing leaves full screen too", !(await full()) && !(await open()));
  await play(app); ok("others don't", !(await full())); await close();
  await p.evaluate(() => localStorage.clear()); await p.setViewport({ width: 860, height: 700 }); await play(game); await dan.shot("play-5-narrow"); ok("the bar fits a narrow window", await p.$eval(".win header", (e) => e.scrollWidth <= e.clientWidth));

  // ---- How smoothly it runs. This one stops dead for a moment while it starts, and again when it's clicked.
  await p.setViewport({ width: 1280, height: 800 }); const stuck = (ms) => `const until = performance.now() + ${ms}; while (performance.now() < until);`, body = `<p id="n">0</p><script>window.heard = []; addEventListener("message", (e) => heard.push(e.data)); addEventListener("click", () => { n.textContent = +n.textContent + 1; ${stuck(700)} }); ${stuck(1300)}</script>`;
  const slow = await share(g, "Slow Boat", "Game", body), notGame = await share(g, "Slow List", "App", body), pace = () => p.$eval(".pace", (e) => e.innerText.replace(/\s+/g, " ")).catch(() => ""), wait = async () => { const [, n, u] = /([\d.]+) (ms|s)$/.exec(await pace()) ?? []; return n * (u === "s" ? 1000 : 1); };
  await play(slow); await sleep(900); ok("nothing is shown until you ask for it", (await pace()) === ""); await close();
  await dan.go("/"); await dan.press(/^You, Dan/); await p.$eval('[aria-label="Show FPS in games"]', (e) => { e.scrollIntoView({ block: "center" }); e.click(); }); await sleep(300); ok("it's a switch in Settings", (await p.$eval('[aria-label="Show FPS in games"]', (e) => e.getAttribute("aria-checked"))) === "true"); await dan.shot("play-6-setting");
  f = await play(slow); await p.waitForSelector(".pace"); const first = await wait(); ok("a game says how smoothly it runs", /^\d+ fps /.test(await pace()), await pace()); ok("from the moment it starts", first >= 1200, `${first}`); await dan.shot("play-7-fps");
  const [x, y, wide, tall] = await size(".pace"); ok("in the top right corner of the game", x + wide === 1272 && y > 48 && y < 70, [x, y, wide, tall].join());
  await sleep(5600); const calm = await wait(); ok("a pause is forgotten after five seconds", calm < 400, `${calm}`); ok("and it counts what's really drawn", parseInt(await pace()) > 20, await pace());
  await p.mouse.click(x + wide / 2, y + tall / 2); await sleep(1700); ok("clicks go through it to the game", (await f.$eval("#n", (e) => e.textContent)) === "1"); ok("and a new pause shows", (await wait()) >= 650, await pace()); ok("the game never hears about it", (await f.evaluate(() => heard.length)) === 0);
  await dan.press("Full screen"); await sleep(1200); const at = await size(".pace"); ok("it's there in full screen", (await full()) && at[1] < 12, at.join()); await dan.shot("play-8-fps-full"); await p.evaluate(() => document.exitFullscreen()); await sleep(500);
  await f.evaluate(() => { location.reload(); }); await sleep(3500); ok("and after the game starts itself again", /fps/.test(await pace())); await close();
  await play(notGame); await sleep(900); ok("apps don't have it", (await pace()) === ""); await close();
} catch (e) { ok("it got to the end", false, e.stack); } finally { await s.end(); }
