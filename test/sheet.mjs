// Lays screenshots out four to a picture, to look over quickly. node test/sheet.mjs tmp/shots
import { readdirSync, readFileSync } from "node:fs";
import puppeteer from "puppeteer-core";
const dir = process.argv[2], f = readdirSync(dir).filter((x) => x.endsWith(".png") && !x.startsWith("sheet")).sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? { win32: "C:/Program Files/Google/Chrome/Application/chrome.exe", darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" }[process.platform] ?? "/usr/bin/google-chrome" }), p = await b.newPage();
await p.setViewport({ width: 1940, height: 1340 });
for (let k = 0; k < f.length; k += 4) { await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;gap:10px;background:#888">${f.slice(k, k + 4).map((x) => `<img style="width:965px" src="data:image/png;base64,${readFileSync(`${dir}/${x}`).toString("base64")}">`).join("")}`); await p.screenshot({ path: `${dir}/sheet${k / 4}.jpg`, type: "jpeg", quality: 82 }); }
await b.close();
