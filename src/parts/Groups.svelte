<script lang="ts">
  // Your groups, once you're in more than one: a strip down the far left, or along the top of a narrow window. Drag one to where you want it, and a line shows where it would land.
  import { tick } from "svelte";
  import { flip } from "svelte/animate";
  import { quintOut } from "svelte/easing";
  import { ms } from "../lib/motion";
  import { store, type Group } from "../lib/store.svelte";
  import Emblem from "./Emblem.svelte";
  import Icon from "./Icon.svelte";
  /** How far a mouse goes before it's a drag, how long a finger stays put, how far off the strip still counts, and how long it takes to settle. */
  const SLIP = 5, HOLD = 300, REACH = 56, SETTLE = 240;
  let wide = $state(1280);
  let strip = $state<HTMLElement>()!;
  /** It runs sideways. */
  const side = $derived(wide <= 820);
  const things = (n: number) => (n === 1 ? "1 thing needs you" : `${n} things need you`);
  /** With a lot of groups the strip scrolls, so keep the open one in sight. */
  function seen(node: HTMLElement, here: boolean) {
    const look = (h: boolean) => h && node.scrollIntoView({ block: "nearest", inline: "center" });
    look(here);
    return { update: look };
  }

  // ---- Moving one
  /** The one you're pressing, where you took hold of it, and where you are now. */
  let press: { id: string; node: HTMLElement; pointer: number; mouse: boolean; dx: number; dy: number; x0: number; y0: number; x: number; y: number; went: boolean } | null = null;
  /** The copy in your hand, and then on its way to its place. */
  let lift = $state<{ g: Group; x: number; y: number; home: boolean } | null>(null);
  /** Where the line is along the strip, and which one it would go before. */
  let line = $state<number | null>(null);
  let to = -1, hold = 0;
  /** Letting go of one you moved is a click to the browser. It isn't one here. */
  let dragged = false;
  /** Said to a screen reader. */
  let told = $state("");
  // Measured from the strip itself, so neither scrolling nor one still settling throws it off.
  const at = (t: HTMLElement) => (side ? t.offsetLeft : t.offsetTop), long = (t: HTMLElement) => (side ? t.offsetWidth : t.offsetHeight);
  const tiles = () => [...strip.querySelectorAll<HTMLElement>("[data-group]")];

  /** Puts one before whichever is there now. Nothing happens if that's where it was. */
  function place(id: string, n: number) {
    const ids = store.groups.map((g) => g.id), was = ids.indexOf(id);
    if (was < 0 || n < 0 || n === was || n === was + 1) return;
    ids.splice(was, 1); ids.splice(n > was ? n - 1 : n, 0, id);
    const say = () => { const l = store.groups, k = l.findIndex((g) => g.id === id); if (k >= 0) told = `${l[k].name}, ${k + 1} of ${l.length}`; };
    const kept = store.arrange(ids); say();
    return kept.then((yes) => { if (!yes) say(); });
  }
  function down(e: PointerEvent & { currentTarget: HTMLElement }, id: string) {
    dragged = false;
    if (press || !e.isPrimary || e.button) return;
    const r = e.currentTarget.getBoundingClientRect(), mouse = e.pointerType === "mouse";
    lift = null; press = { id, node: e.currentTarget, pointer: e.pointerId, mouse, dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, went: false };
    // A finger that moves straight away is scrolling.
    if (!mouse) hold = window.setTimeout(pick, HOLD);
  }
  function pick() {
    const g = store.groups.find((g) => g.id === press?.id); if (!press || !g) return;
    dragged = true; lift = { g, x: press.x - press.dx, y: press.y - press.dy, home: false };
    try { press.node.setPointerCapture(press.pointer); } catch { /* It let go this moment, and that's on its way. */ }
    aim(); creep(performance.now());
  }
  function move(e: PointerEvent) {
    if (!press || e.pointerId !== press.pointer) return;
    if (press.mouse && !(e.buttons & 1)) return drop(false);
    press.x = e.clientX; press.y = e.clientY;
    if (Math.hypot(press.x - press.x0, press.y - press.y0) >= SLIP) press.went = true;
    if (!lift) { if (press.went) { if (press.mouse) pick(); else drop(false); } return; }
    lift.x = press.x - press.dx; lift.y = press.y - press.dy;
    aim();
  }
  /** How the pointer lies along the strip, or nothing when it's well away from it. */
  function along() {
    const r = strip.getBoundingClientRect(), { x, y } = press!;
    if (x < r.left - REACH || x > r.right + REACH || y < r.top - REACH || y > r.bottom + REACH) return null;
    return side ? { p: x - r.left, size: r.width } : { p: y - r.top, size: r.height };
  }
  function aim() {
    if (!press || !lift) return;
    const l = tiles(), was = l.indexOf(press.node), a = along();
    if (was < 0) return drop(false);
    const p = a && a.p + (side ? strip.scrollLeft : strip.scrollTop), n = p === null ? -1 : l.filter((t) => at(t) + long(t) / 2 < p).length;
    to = n === was || n === was + 1 ? -1 : n;
    const gap = l.length > 1 ? at(l[1]) - at(l[0]) - long(l[0]) : 0;
    line = to < 0 ? null : to < l.length ? at(l[to]) - gap / 2 : at(l[to - 1]) + long(l[to - 1]) + gap / 2;
  }
  /** Near either end of a long strip, it scrolls, faster the closer you are. */
  function creep(then: number) {
    requestAnimationFrame((now) => {
      if (!press || !lift || lift.home) return;
      const a = along(), edge = a ? Math.min(48, a.size / 4) : 1, v = !a ? 0 : a.p < edge ? a.p / edge - 1 : a.p > a.size - edge ? 1 - (a.size - a.p) / edge : 0;
      if (v) { const by = Math.sign(v) * Math.max(1, Math.min(1, Math.abs(v)) * 0.7 * Math.min(now - then, 50)); if (side) strip.scrollLeft += by; else strip.scrollTop += by; aim(); }
      creep(now);
    });
  }
  /** Lets go of it: where the line is, or back where it was. */
  async function drop(yes: boolean) {
    const p = press, had = lift; if (!p) return;
    if (yes) aim();
    const n = yes ? to : -1;
    clearTimeout(hold); press = null; line = null; to = -1;
    if (!had) return;
    // Held for a moment and let go without moving, it's a slow press.
    if (yes && !p.went) dragged = false;
    try { p.node.releasePointerCapture(p.pointer); } catch { /* It has already. */ }
    void place(p.id, n);
    if (!ms(1)) return void (lift = null);
    await tick();
    if (lift !== had) return;
    const r = strip.getBoundingClientRect();
    if (p.node.isConnected) { had.home = true; had.x = r.left + p.node.offsetLeft - strip.scrollLeft; had.y = r.top + p.node.offsetTop - strip.scrollTop; }
    setTimeout(() => { if (lift === had) lift = null; }, p.node.isConnected ? SETTLE : 0);
  }
  async function key(e: KeyboardEvent & { currentTarget: HTMLElement }, id: string, k: number) {
    const by = !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ? 0 : e.key === "ArrowUp" || (side && e.key === "ArrowLeft") ? -1 : e.key === "ArrowDown" || (side && e.key === "ArrowRight") ? 1 : 0;
    if (!by) return;
    e.preventDefault(); if (press || k + by < 0 || k + by >= store.groups.length) return;
    // Moving it on the page takes the keyboard off it, and so does putting it back.
    const node = e.currentTarget, on = () => { if (document.activeElement !== document.body || !node.isConnected) return; node.focus({ preventScroll: true }); const a = at(node) - 16, b = at(node) + long(node) + 16, from = side ? strip.scrollLeft : strip.scrollTop, size = side ? strip.clientWidth : strip.clientHeight, go = a < from ? a : b > from + size ? b - size : from; if (side) strip.scrollLeft = go; else strip.scrollTop = go; };
    const kept = place(id, by < 0 ? k - 1 : k + 2);
    await tick(); on(); await kept; await tick(); on();
  }
  /** Once it's in your hand, a finger moves it and not the strip. */
  function still(node: HTMLElement) {
    const no = (e: Event) => { if (lift && press) e.preventDefault(); };
    node.addEventListener("touchmove", no, { passive: false });
    return { destroy: () => node.removeEventListener("touchmove", no) };
  }
</script>

<svelte:window bind:innerWidth={wide} onpointermove={move} onpointerup={(e) => { if (e.pointerId === press?.pointer) void drop(true); }} onpointercancel={(e) => { if (e.pointerId === press?.pointer) void drop(false); }} onlostpointercapture={(e) => { if (e.pointerId === press?.pointer) void drop(false); }} onblur={() => drop(false)}
  onkeydowncapture={(e) => { if (e.key === "Escape" && press && lift) { e.preventDefault(); e.stopPropagation(); void drop(false); } }} />
<div class={["groups", lift && !lift.home && "moving"]} role="group" aria-label="Your groups" bind:this={strip} use:still onscroll={aim}>
  {#each store.groups as g, k (g.id)}
    {@const n = store.needsIn(g.id)}
    {@const here = g.id === store.group}
    <button class={["tile", lift?.g.id === g.id && (lift.home ? "gone" : "held")]} data-group={g.id} animate:flip={{ duration: ms(SETTLE), easing: quintOut }} use:seen={here} aria-current={here ? "true" : undefined} aria-keyshortcuts={side ? "Alt+ArrowLeft Alt+ArrowRight" : "Alt+ArrowUp Alt+ArrowDown"} aria-label={n && !here ? `${g.name}, ${things(n)}` : g.name} title={n && !here ? `${g.name}: ${things(n)}` : g.name}
      onpointerdown={(e) => down(e, g.id)} onkeydown={(e) => key(e, g.id, k)} oncontextmenu={(e) => { if (press) e.preventDefault(); }} ondragstart={(e) => e.preventDefault()} onclick={(e) => { if (dragged && e.detail) return; if (here) store.go("home"); else store.switchGroup(g.id); }}>{@render face(g)}</button>
  {/each}
  {#if store.mayStart}<button class="tile line" aria-label="Start a group" title="Start a group" onclick={() => (store.sheet = { kind: "group" })}><Icon name="plus" size={16} /></button>{/if}
  {#if line !== null}<i class="drop" style:translate={side ? `${line}px 0` : `0 ${line}px`}></i>{/if}
</div>
{#if lift}<div class={["tile", "lift", lift.home && "home"]} aria-hidden="true" style:translate="{lift.x}px {lift.y}px">{@render face(lift.g)}</div>{/if}
<p class="told" aria-live="polite">{told}</p>

{#snippet face(g: Group)}<Emblem id={g.emblem} pic={g.icon} size={side ? 30 : 40} />{#if store.needsIn(g.id) && g.id !== store.group}<i class="px {store.worstIn([g.id])}"></i>{/if}{/snippet}

<style>
  .groups { position: absolute; inset: 0 auto 0 0; display: flex; flex-direction: column; align-items: center; gap: 12px; width: 64px; padding: 16px 0; overflow: hidden auto; scrollbar-width: none; background: #08131f; }
  .tile { position: relative; flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; color: var(--cream); transition: filter 0.2s; user-select: none; -webkit-touch-callout: none; }
  .tile::before { content: ""; position: absolute; inset: -5px; }
  .tile::after { content: ""; position: absolute; left: -12px; width: 4px; height: 0; border-radius: 0 4px 4px 0; background: var(--cream); transition: height 0.25s var(--ease); }
  .tile:not(.line):hover::after { height: 12px; } .tile[aria-current]::after, .tile[aria-current]:hover::after { height: 26px; }
  .tile:hover { filter: brightness(1.15); }
  .tile .px { position: absolute; top: -3px; right: -3px; width: 10px; height: 10px; box-shadow: 0 0 0 2.5px #08131f; }
  .line { color: var(--text-2); box-shadow: 0 0 0 1px var(--line-strong) inset; } .line:hover { color: var(--cream); }
  /* One being moved: it dims where it was, a copy is in your hand, and the line is where it would go. */
  .moving .tile { cursor: grabbing; filter: none; } .moving .tile:not([aria-current]):hover::after { height: 0; }
  .held { opacity: 0.3; outline: none; } .gone { opacity: 0; }
  .lift { position: fixed; z-index: 30; top: 0; left: 0; pointer-events: none; opacity: 0.88; scale: 1.08; box-shadow: 0 14px 30px -8px #000, 0 0 0 1px rgba(5, 8, 14, 0.5); animation: up 0.18s var(--ease); } .lift::after { display: none; }
  .lift.home { opacity: 1; scale: 1; box-shadow: none; transition: translate 0.24s var(--ease), scale 0.24s var(--ease), opacity 0.24s, box-shadow 0.24s; }
  @keyframes up { from { scale: 1; } }
  /* Behind the copy, and wider than it, so it still shows on both sides of what's in your hand. */
  .drop { position: absolute; z-index: 29; top: -1.5px; left: 3px; width: 58px; height: 3px; border-radius: 3px; background: var(--cyan); box-shadow: 0 0 0 1.5px #08131f; pointer-events: none; }
  .told { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media (max-width: 820px) {
    /* The groups run along the top, well clear of the logo, and slide sideways if there are a lot. */
    .groups { position: relative; grid-row: 1; grid-column: 2 / -1; justify-self: end; flex-direction: row; gap: 13px; width: auto; max-width: calc(100% + 4px); margin-right: -4px; padding: 6px 9px; overflow: auto hidden; background: none; }
    .tile { width: 30px; height: 30px; border-radius: 9px; } .tile::after { display: none; } .tile[aria-current] { box-shadow: 0 0 0 2px var(--rail), 0 0 0 4px var(--cream); } .tile .px { box-shadow: 0 0 0 2.5px var(--rail); }
    .drop { top: 0; left: -1.5px; width: 3px; height: 42px; box-shadow: 0 0 0 1.5px var(--rail); }
  }
</style>
