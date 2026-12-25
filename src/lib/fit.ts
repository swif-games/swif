// Shrinks a heading until it fits in a few lines. The hero grows upward from its bottom edge, so a
// long group name beside the live card would otherwise run off the top.

import { tick } from "svelte";

type Fit ={ max: number; min: number; lines: number; lh: number; text?: string };

export function fit(node: HTMLElement, opts: Fit) {
  let o = opts;

  // A clipped heading keeps its height, so when a whole line is hidden, ask how tall it wants to be.
  const tall = () => (node.scrollHeight - node.offsetHeight > o.min / 2 ? node.scrollHeight : node.offsetHeight);

  function run() {
    let size = o.max;
    for (; size > o.min; size -= 2) {
      node.style.fontSize = `${size}px`;
      if (tall() <= o.lines * size * o.lh + 2) break;
    }
    node.style.fontSize = `${Math.max(size, o.min)}px`;
  }

  run();
  // Width changes with the window and the live card; the serif may arrive after the first pass.
  let width = 0;
  const ro = new ResizeObserver(([e]) => {
    // Only the width matters; the height changes because of us.
    if (Math.abs(e.contentRect.width - width) < 0.5) return;
    width = e.contentRect.width;
    run();
  });
  if (node.parentElement) ro.observe(node.parentElement);
  document.fonts?.ready.then(run);

  return {
    update(next: Fit) {
      o = next;
      // A new name reaches the page after this runs, so measure once it's there.
      tick().then(run);
    },
    destroy() {
      ro.disconnect();
    },
  };
}
