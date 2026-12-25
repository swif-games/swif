// A pretend swif for trying test builds: a page with a friend's app in a frame, and /desktop/* from a folder.
// Run: node test/server.mjs <folder with latest.json> [port]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";

const [folder = ".", port = "4787"] = process.argv.slice(2);
const other = `http://localhost:${port}`; // another address as far as a browser is concerned, like a friend's app
const html = (body) => `<!doctype html><meta charset="utf-8"><title>Pretend swif</title><style>body{background:#05080e;color:#f0ecdc;font:16px sans-serif;padding:24px}a{color:#8fdcf0;display:inline-block;margin:0 16px 12px 0}iframe{display:block;width:600px;height:220px;border:1px solid #6a7180}</style>${body}`;

const pages = {
  "/": () => html(`<h1>Pretend swif</h1><p id="agent"></p>
<a id="out" href="${other}/outside">Outside link</a><a id="tab" href="${other}/outside" target="_blank">New tab</a><a id="file" href="/file.zip">Download</a><a id="inside" href="/inside">Inside link</a><a id="update" href="swif://update">Restart to update</a>
<iframe id="app" src="${other}/app"></iframe><script>agent.textContent = navigator.userAgent</script>`),
  "/app": () => html(`<h2>A friend's app</h2><a id="next" href="/app2">Next page in the frame</a><a id="top" href="${other}/outside" target="_top">Take over the window</a><button id="play">Play</button>`),
  "/app2": () => html(`<h2>Second page in the frame</h2>`),
  "/inside": () => html(`<h1>Inside</h1>`),
  "/popup": () => html(`<h1>Opens a tab without being asked</h1><script>window.open("${other}/outside?unasked")</script>`),
  // What swif shows when something needs somebody (blinks the taskbar) and when it's only news (doesn't).
  "/needs": () => html(`<h1>Needs you</h1><p id="may"></p><script>Notification.requestPermission().then((p) => (may.textContent = p)); setTimeout(() => new Notification("Kite is ready to look over", { tag: "sent 1" }), 4000)</script>`),
  "/news": () => html(`<h1>News</h1><p id="may"></p><script>Notification.requestPermission().then((p) => (may.textContent = p)); setTimeout(() => new Notification("Rae shared Kite", { tag: "fyi 1" }), 4000)</script>`),
  "/outside": () => html(`<h1>Outside</h1><p>This belongs in your own browser.</p>`),
};

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, other);
  const say = (status, type, body) => {
    res.writeHead(status, { "content-type": type, "cache-control": "no-store" }).end(body);
    console.log(new Date().toISOString(), status, req.headers.host, pathname, /SWIFDesktop\/\S+|tauri-plugin-updater\S*/.exec(req.headers["user-agent"] ?? "")?.[0] ?? "-");
  };
  if (pathname.startsWith("/desktop/")) {
    const file = await readFile(join(folder, basename(decodeURIComponent(pathname)))).catch(() => null);
    return file ? say(200, pathname.endsWith(".json") ? "application/json" : "application/octet-stream", file) : say(404, "text/plain", "Not here");
  }
  if (pathname === "/file.zip") {
    res.setHeader("content-disposition", 'attachment; filename="swif-test-file.zip"');
    return say(200, "application/zip", "not really a zip");
  }
  if (pathname === "/j/needsyou" || pathname === "/j/onlynews") return say(200, "text/html", pages[pathname === "/j/needsyou" ? "/needs" : "/news"]());
  if (/^\/(j|signin|agent|share)\//.test(pathname)) return say(200, "text/html", html(`<h1>${pathname}</h1>`));
  return pages[pathname] ? say(200, "text/html", pages[pathname]()) : say(404, "text/plain", "Not here");
}).listen(Number(port), () => console.log(`Pretend swif on http://127.0.0.1:${port}, ${folder}`));
