// MIT licensed, unlike the rest of swif, because it ends up in other people's projects. See LICENSE-MIT.
// Runs first inside every page swif hosts: gives it saves of its own, tells it who's looking, and reports errors.
(() => {
  const S = window.__swif, up = (m) => { try { if (parent !== window) parent.postMessage(m, S.site); } catch {} };
  delete window.__swif;
  const post = (path, body, last) => fetch(`/__swif/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), keepalive: last && JSON.stringify(body).length < 60000 }).catch(() => null);
  let told = 0;
  const broke = (t) => { t = String(t || "").replace(/^Uncaught /, "").slice(0, 140); if (!t || told++ > 4) return; up({ broke: t }); post("broke", { text: t }); };
  addEventListener("error", (e) => { if (e.message) broke(e.message); });
  addEventListener("unhandledrejection", (e) => broke((e.reason && e.reason.message) || e.reason));
  // A file of its own that didn't load. Its maker hears, and whoever is playing isn't bothered with it.
  let lost = 0;
  addEventListener("error", (e) => {
    const el = e.target, src = el && el.tagName && (el.currentSrc || el.src || el.href); if (!src || typeof src !== "string") return;
    // Some pages try one picture and then another, so it only counts if it's still broken a moment later.
    setTimeout(() => { let u; try { u = new URL(src); } catch { return; } if (u.origin !== location.origin || !el.isConnected || (el.currentSrc || el.src || el.href) !== src || el.naturalWidth || lost++) return; let p = u.pathname.slice(1); try { p = decodeURIComponent(p); } catch {} post("broke", { text: p, gone: true }); }, 1500);
  }, true);
  // What it saves lives with swif, so it's there on every computer, and shared if its maker says so.
  const m = new Map(Object.entries(S.saves)), waiting = new Map(), going = new Set(), hear = new Set();
  let t = 0, busy = false, newer = null;
  const send = async (last) => {
    clearTimeout(t); t = 0;
    if (!waiting.size || (busy && !last)) return;
    const ch = [...waiting]; waiting.clear(); busy = true; for (const [k] of ch) going.add(k);
    const r = await post("save", { ch, from: S.id }, last); busy = false; for (const [k] of ch) going.delete(k);
    if (!r || r.status >= 500 || r.status === 429) { for (const [k, v] of ch) if (!waiting.has(k)) waiting.set(k, v); t = setTimeout(send, 3000); } else if (waiting.size) t = setTimeout(send, 60);
  };
  const put = (k, v) => { waiting.set(k, v); if (newer) newer.add(k); if (!t && !busy) t = setTimeout(send, 120); };
  addEventListener("pagehide", () => send(true));
  document.addEventListener("visibilitychange", () => { if (document.hidden) send(true); });
  const like = (m, put) => new Proxy({
    getItem: (k) => (m.has(k + "") ? m.get(k + "") : null), setItem(k, v) { k += ""; v += ""; if (m.get(k) !== v) { m.set(k, v); put(k, v); } },
    removeItem(k) { k += ""; if (m.delete(k)) put(k, null); }, clear() { for (const k of [...m.keys()]) { m.delete(k); put(k, null); } }, key: (n) => [...m.keys()][n] ?? null,
  }, { get: (t, k) => (k === "length" ? m.size : k in t ? t[k] : m.get(k)), set(t, k, v) { t.setItem(k, v); return true; }, has: (t, k) => k in t || m.has(k), deleteProperty(t, k) { t.removeItem(k); return true; }, ownKeys: () => [...m.keys()], getOwnPropertyDescriptor: (t, k) => (m.has(k) ? { value: m.get(k), enumerable: true, configurable: true, writable: true } : undefined) });
  const local = like(m, put);
  Object.defineProperty(window, "localStorage", { value: local, configurable: true });
  Object.defineProperty(window, "sessionStorage", { value: like(new Map(), () => {}), configurable: true });
  const json = (s) => { try { return JSON.parse(s); } catch { return undefined; } };
  const data = Object.freeze({ get: (k) => (m.has(k + "") ? json(m.get(k + "")) : undefined), set: (k, v) => local.setItem(k, JSON.stringify(v)), remove: (k) => local.removeItem(k), keys: () => [...m.keys()], on: (f) => { hear.add(f); return () => hear.delete(f); } });
  Object.defineProperty(window, "swif", { value: Object.freeze({ me: S.me, maker: S.maker, people: Object.freeze(S.people), data, turn: (n) => { post("turn", { name: String(n) }); } }) });
  for (const k of ["RTCPeerConnection", "webkitRTCPeerConnection"]) Object.defineProperty(window, k, { value: undefined });
  // Somebody else changed something while you're looking.
  const took = (k, v) => {
    const old = m.has(k) ? m.get(k) : null;
    if (v === null) m.delete(k); else m.set(k, v);
    if (old === v) return;
    const ev = new Event("storage"); Object.assign(ev, { key: k, oldValue: old, newValue: v, url: location.href }); try { Object.defineProperty(ev, "storageArea", { value: local }); } catch {}
    dispatchEvent(ev);
    for (const f of hear) try { f(k, v === null ? undefined : json(v)); } catch (err) { setTimeout(() => { throw err; }); }
  };
  // What they changed while the line was down. Anything that changed here since it asked is newer, so that stays.
  const catchUp = async () => {
    const mine = (newer = new Set([...waiting.keys(), ...going]));
    const r = await fetch("/__swif/saves").catch(() => null), x = r && r.status === 200 ? await r.json().catch(() => null) : null;
    if (newer !== mine) return;
    newer = null; if (!x) return;
    const now = new Map(Object.entries(x));
    for (const k of new Set([...m.keys(), ...now.keys()])) if (!mine.has(k)) took(k, now.has(k) ? now.get(k) : null);
  };
  let live, later = 0;
  const listen = (back) => {
    live = new EventSource(`/__swif/live?from=${S.id}`);
    live.onopen = () => { if (back) catchUp(); back = true; };
    live.onerror = () => { if (live.readyState === 2) again(); };
    live.onmessage = (e) => {
      const x = json(e.data);
      if (!x) return;
      if (x.again) return location.reload();
      if (waiting.has(x.k)) return;
      if (newer) newer.add(x.k);
      took(x.k, x.v);
    };
  };
  // The browser stops trying once something in between says swif isn't there. This asks until it is, or until swif itself says no.
  const again = () => { later = setTimeout(async () => { const r = await fetch("/__swif/saves", { method: "HEAD" }).catch(() => null); if (!r || r.status >= 500 || r.status === 429) again(); else if (r.status === 200) listen(true); }, 5000); };
  listen();
  // A page you've left lets go of its line. Coming back to it starts it again, with what changed since.
  addEventListener("pagehide", () => { clearTimeout(later); live.close(); }); addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
  // How long a game is played: half a minute at a time, while it's in front of somebody who did something in the last ten minutes.
  if (S.counts) {
    let on = false, did = Date.now();
    const pad = () => { try { return [...navigator.getGamepads()].some((p) => p && p.buttons.some((b) => b.pressed)); } catch { return false; } };
    const look = (gone) => { if (pad()) did = Date.now(); const now = gone !== true && !document.hidden && Date.now() - did < 6e5; if (now || on) post("played", { on: now }, !now); on = now; };
    const here = () => { did = Date.now(); if (!on && !document.hidden) look(); };
    for (const e of ["pointerdown", "pointermove", "touchmove", "keydown", "wheel"]) addEventListener(e, here, { capture: true, passive: true });
    document.addEventListener("visibilitychange", () => { did = Date.now(); look(); }); addEventListener("pagehide", () => look(true));
    setInterval(look, 3e4); look();
  }
  // How many pictures a second it draws, and the longest wait between two in the last five seconds. Only counted when whoever is playing asked swif to show it.
  if (parent !== window) {
    const next = requestAnimationFrame.bind(window), began = performance.now(); let on = false, last = began, since = began, n = 0, most = 0, waits = [];
    const fresh = () => { last = since = performance.now(); n = most = 0; };
    const frame = (t) => {
      if (!on) return; next(frame);
      n++; most = Math.max(most, t - last); last = Math.max(last, t); if (t - since < 500) return;
      waits = [...waits, [t, most]].filter(([at]) => t - at < 5000); up({ fps: (n * 1000) / (t - since), wait: Math.max(...waits.map((w) => w[1])) }); since = t; n = most = 0;
    };
    // A page nobody can see isn't drawn, and that isn't the game being slow.
    document.addEventListener("visibilitychange", fresh);
    addEventListener("message", (e) => { if (e.source !== parent || e.origin !== S.site || !e.data || e.data.swif !== "fps") return; e.stopImmediatePropagation(); if (!on) { on = true; next(frame); } });
    up({ here: true });
  }
  document.currentScript.remove();
})();
