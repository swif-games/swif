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
  const m = new Map(Object.entries(S.saves)), waiting = new Map(), hear = new Set();
  let t = 0, busy = false;
  const send = async (last) => {
    clearTimeout(t); t = 0;
    if (!waiting.size || (busy && !last)) return;
    const ch = [...waiting]; waiting.clear(); busy = true;
    const r = await post("save", { ch, from: S.id }, last); busy = false;
    if (!r || r.status >= 500 || r.status === 429) { for (const [k, v] of ch) if (!waiting.has(k)) waiting.set(k, v); t = setTimeout(send, 3000); } else if (waiting.size) t = setTimeout(send, 60);
  };
  const put = (k, v) => { waiting.set(k, v); if (!t && !busy) t = setTimeout(send, 120); };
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
  const live = new EventSource(`/__swif/live?from=${S.id}`);
  // A page you've left lets go of its line. Coming back to it starts it again, with what changed since.
  addEventListener("pagehide", () => live.close()); addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
  live.onmessage = (e) => {
    const x = json(e.data);
    if (!x) return;
    if (x.again) return location.reload();
    if (waiting.has(x.k)) return;
    const old = m.has(x.k) ? m.get(x.k) : null;
    if (x.v === null) m.delete(x.k); else m.set(x.k, x.v);
    if (old === x.v) return;
    const ev = new Event("storage"); Object.assign(ev, { key: x.k, oldValue: old, newValue: x.v, url: location.href }); try { Object.defineProperty(ev, "storageArea", { value: local }); } catch {}
    dispatchEvent(ev);
    for (const f of hear) try { f(x.k, x.v === null ? undefined : json(x.v)); } catch (err) { setTimeout(() => { throw err; }); }
  };
  document.currentScript.remove();
})();
