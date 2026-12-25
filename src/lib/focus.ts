/** Moves the keyboard into a sheet or window when it opens, and back where it was when it closes. */
export function focusIn(node: HTMLElement) {
  const from = document.activeElement as HTMLElement | null;
  node.tabIndex = -1;
  node.focus({ preventScroll: true });
  return { destroy: () => { if (from?.isConnected && (document.activeElement === document.body || node.contains(document.activeElement))) from.focus({ preventScroll: true }); else if (!from?.isConnected) land(); } };
}

/** Puts the keyboard and screen reader somewhere sensible: the open dialog, a question just asked, or the page's title. */
export function land() {
  if (document.activeElement !== document.body && document.activeElement?.isConnected) return;
  const all = [".win", "[data-ask]", ".sheet", "main h1", ".content h1"].map((s) => document.querySelector<HTMLElement>(s)).filter((e) => e && !e.closest("[inert]"));
  if (!all[0]) return;
  all[0].tabIndex = -1;
  all[0].focus({ preventScroll: true });
  if (all[0].matches("[data-ask]")) (all[0].parentElement ?? all[0]).scrollIntoView({ block: "nearest" });
}
/** When the button you pressed goes away, don't leave the keyboard nowhere. */
export function follow() {
  const gone = (e: Event) => { const b = (e.target as Element | null)?.closest?.("button, a"); if (b) setTimeout(() => { if (!b.isConnected || b.closest("[inert]")) land(); }, 60); };
  addEventListener("click", gone, true);
  return () => removeEventListener("click", gone, true);
}
