// The pictures in the README, taken from a real swif with an example group in it. Run it again after a change to how swif looks: node test/pictures.mjs
import { join } from "node:path";
import { begin, ok, root, sleep } from "./kit.mjs";
import { moment, nights } from "../src/lib/plans.ts";
const s = await begin(8931), PASS = "a good long password", out = (f) => join(root, "docs/pictures", f);
const act = (x, op, a) => x.ask("do", { op, a });

/** A working app: everybody votes, and everybody sees it at once. */
const votes = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Movie Night</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-content:center;padding:4vh 5vw;background:radial-gradient(90% 80% at 50% 0,#3b1d4f,#170b24);color:#fff4e2;font:500 20px/1.4 "Segoe UI",system-ui,sans-serif}
h1{margin:0 0 4px;font-size:46px;letter-spacing:-.02em}p{margin:0 0 30px;color:#d9b9dd}main{width:min(860px,88vw)}
button{display:grid;grid-template-columns:64px 1fr auto;gap:22px;align-items:center;width:100%;margin:0 0 14px;padding:16px 22px 16px 16px;border:2px solid #ffffff1c;border-radius:18px;background:linear-gradient(90deg,#ffb84d3d var(--w),#ffffff0d var(--w));color:inherit;font:inherit;text-align:left;cursor:pointer;transition:border-color .2s}
button.mine{border-color:#ffb84d}i{display:block;height:64px;border-radius:12px;background:var(--c)}b{font-size:25px}.who{display:flex}.who span{display:grid;place-items:center;width:42px;height:42px;margin-left:-9px;border-radius:50%;border:3px solid #28143a;color:#28143a;font-weight:700;font-size:17px}</style>
<main><h1>What are we watching?</h1><p id="p"></p><div id="l"></div></main>
<script>const films=[["The Last Lighthouse","linear-gradient(160deg,#5fd0d6,#14506e)"],["Robots on Holiday","linear-gradient(160deg,#ffd36b,#e0523f)"],["Midnight at the Pie Shop","linear-gradient(160deg,#f2a0c9,#6d2f8e)"],["A Very Small Heist","linear-gradient(160deg,#b8e07a,#2f7d58)"]],tint=["#8fdcf0","#ffb48a","#f2c14e","#c3e88d","#e6a8f0"],seen={};
const draw=()=>{const by=films.map((_,k)=>swif.people.filter(n=>seen["vote:"+n]===k)),n=by.flat().length;p.textContent=n+" of "+swif.people.length+" have voted";l.replaceChildren(...films.map(([t,c],k)=>{const b=document.createElement("button");b.className=seen["vote:"+swif.me]===k?"mine":"";b.style.cssText="--w:"+by[k].length/swif.people.length*100+"%;--c:"+c;b.innerHTML="<i></i><b></b><div class=who></div>";b.children[1].textContent=t;for(const w of by[k]){const e=document.createElement("span");e.textContent=w[0];e.style.background=tint[swif.people.indexOf(w)%5];b.children[2].append(e)}b.onclick=()=>{swif.data.set("vote:"+swif.me,seen["vote:"+swif.me]=k);draw()};return b}))};
swif.data.on((k,v)=>{seen[k]=v;draw()});for(const n of swif.people)seen["vote:"+n]=swif.data.get("vote:"+n);draw()</script>`;
const page = (n) => `<!doctype html><title>${n}</title><h1>${n}</h1>`;

const maya = await s.person("Maya"); await maya.go("/"); await maya.ask("begin", { name: "Maya", email: "maya@example.com", pass: PASS, group: "The Lake House", emblem: "hut" });
const g = (await maya.ask("me")).groups[0].id, friends = {};
const names = ["Theo", "Rae", "Sam"], { links } = await act(maya, "group.invite", { group: g, who: names });
for (const [k, who] of names.entries()) { const { code } = links[k]; const x = (friends[who] = await s.person(who)); await x.go(`/j/${code}`); await x.ask("join", { code, name: who }); await x.go("/"); }
const { Theo, Rae, Sam } = friends;
async function share(x, name, note, kind, html = page(name)) { const d = await x.p.evaluate(async (html, group) => (await fetch("/api/upload", { method: "POST", body: new Blob([JSON.stringify({ group, files: [["index.html", new Blob([html]).size]] }) + "\n", html]) })).json(), html, g); return (await act(x, "draft.send", { id: d.id, group: g, name, kind, note })).app; }
await share(Rae, "Plant Sitter", "Whose turn is it to water them?", "App");
await share(Theo, "Dice Jail", "Roll a one and you're in", "Game"); await share(Rae, "Trail Race", "Six tracks through the woods", "Game");
const movie = await share(maya, "Movie Night", "Vote on what we watch on Friday", "App", votes); const golf = await share(Theo, "Moon Golf", "Nine holes and hardly any gravity", "Game");

const take = async (x, file, width = 1440, height = 900) => { await x.p.setViewport({ width, height, deviceScaleFactor: 1.5 }); await sleep(1200); await x.p.mouse.move(2, height - 2); await sleep(300); await x.p.screenshot({ path: out(file), type: "webp", quality: 88 }); };
await maya.go("/"); await maya.sees("Moon Golf"); await take(maya, "library.webp", 1440, 790);
await maya.p.setViewport({ width: 1440, height: 900 }); // An app in its frame only comes out right at this scale.
for (const [x, k] of [[Theo, 1], [Rae, 1], [Sam, 0], [maya, 1]]) { await x.go(`/a/${movie}`); await x.press(/^(Open|Play)/); const f = await x.app(); await f.waitForSelector("button"); await f.evaluate((k) => document.querySelectorAll("button")[k].click(), k); await sleep(400); }
ok("everybody's vote is there", (await (await maya.app()).evaluate(() => document.body.innerText)).includes("4 of 4 have voted"));
await Theo.go(`/a/${movie}`); await take(Theo, "app.webp", 1440, 780);
// Theo asked when to play Moon Golf. Two friends have answered, and Maya hasn't yet, so it's still open.
const soon = nights().slice(1), on = (d, ...h) => h.map((x) => moment(soon.find((n) => new Date(n).getDay() === d), x)), asked = [on(4, 19, 20, 21), on(5, 19, 20, 21), on(6, 19, 20, 21)].sort((a, b) => a[0] - b[0]);
const { plan } = await act(Theo, "plan.start", { app: golf, evenings: asked }), seenBy = async (x) => (await x.ask("me")).plans.find((p) => p.id === plan);
for (const [x, times] of [[Rae, [[], [0, 1], []]], [Sam, [[1], [1, 2], []]]]) { const p = await seenBy(x); await act(x, "plan.answer", { id: plan, at: Object.fromEntries(p.evenings.map((e, k) => [e.id, times[k].map((i) => e.times[i])])) }); }
{ const p = await seenBy(Theo); ok("the night is on, and not settled", p.on && !p.landed && p.left === 1, JSON.stringify(p)); }
await Theo.go(`/night/${plan}`); ok("it can be locked in", await Theo.sees("Lock in Friday at 8 PM")); await take(Theo, "night.webp", 1440, 780);
const { code } = await act(maya, "group.link", { group: g, on: true }), kim = await s.person("Kim"); await kim.go(`/j/${code}`); await kim.sees("Have an account on");
// It names the address you're at, which is this computer here.
await kim.p.evaluate(() => { const q = document.querySelector("#before"); q.textContent = q.textContent.replace(location.hostname, "example.com"); });
await take(kim, "invite.webp", 1440, 780);
// The top of the README: swif's night, with only the name and the line on it.
await kim.go("/download"); await kim.p.addStyleTag({ content: `.sky > :is(a, button, .only, svg), .lake > * { display: none !important } .sky { justify-content: flex-start !important; padding-top: 181px !important } .brand { top: 46px !important; left: 0 !important; right: 0; display: grid; justify-items: center } .brand svg { width: auto; height: 104px } .line { margin: 0 !important; font-size: 64px !important }` });
await take(kim, "banner.webp", 1440, 480);
await s.end();
