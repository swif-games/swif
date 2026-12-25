<script lang="ts">
  // What you've shared in your other groups, ready to add to this one.
  import { store } from "../lib/store.svelte";
  import Cover from "./Cover.svelte";
  import Emblem from "./Emblem.svelte";
  import Icon from "./Icon.svelte";
  const all = $derived(store.elsewhere), one = $derived(all.length === 1 ? all[0] : undefined);
  let picked = $state<string[]>([]), busy = $state(false);
  const on = $derived(picked.filter((id) => all.some((x) => x.i.id === id)));
  const asks = $derived(store.mustAsk && store.crew.members.length > 1);
  const flip = (id: string) => (picked = on.includes(id) ? on.filter((x) => x !== id) : [...on, id]);
  async function add(ids: string[]) { busy = true; await store.addHere(ids); busy = false; }
  const label = (n: number) => (asks ? (n > 1 ? `Ask to add ${n}` : "Ask to add") : n > 1 ? `Add ${n} to ${store.groupName}` : `Add to ${store.groupName}`);
  /** The row slides once there are more than fit. */
  let row = $state<HTMLElement>(), before = $state(false), after = $state(false);
  const look = () => { if (!row) return; before = row.scrollLeft > 4; after = row.scrollLeft + row.clientWidth < row.scrollWidth - 4; };
  $effect(() => { void all.length; if (!row) return; const o = new ResizeObserver(look); o.observe(row); return () => o.disconnect(); });
  const slide = (by: number) => row?.scrollBy({ left: by * row.clientWidth * 0.8, behavior: "smooth" });
</script>

{#snippet gem(g: (typeof all)[number]["g"])}<span class="gem"><Emblem id={g.emblem} pic={g.icon} size={18} /><span>{g.name}</span></span>{/snippet}
{#snippet dot()}<span class="dot"><Icon name="check" size={16} /></span>{/snippet}

{#if one}
  <section class="box one"><span class="art"><Cover id={one.i.id} /></span>
    <div class="in">{@render gem(one.g)}<h2>Share {one.i.name} here too?</h2><p class="soft">Your updates reach both groups, and {one.i.kind === "Game" ? "scores" : "saves"} stay separate.</p>
      <button class="btn lg" disabled={busy} onclick={() => add([one.i.id])}>{label(1)}</button></div></section>
{:else if all.length}
  <section>
    <div class="top"><div><h2>{store.callThem[0].toUpperCase()}{store.callThem.slice(1)} you've shared</h2><p class="soft">Add them to {store.groupName} too. Your updates reach every group, and {store.callThem === "apps" ? "saves" : "scores"} stay separate.</p></div>
      <button class="link" onclick={() => (picked = on.length ? [] : all.map((x) => x.i.id))}>{on.length ? "Clear" : `Pick all ${all.length}`}</button><button class="btn lg" disabled={!on.length || busy} onclick={() => add(on)}>{label(on.length)}</button></div>
    {#if all.length < 4}<div class="cards" style="--n:{all.length}">{#each all as { i, g } (i.id)}<button class={["box card", on.includes(i.id) && "on"]} aria-pressed={on.includes(i.id)} aria-label={i.name} onclick={() => flip(i.id)}><span class="art"><Cover id={i.id} /></span><span class="in">{@render gem(g)}<b>{i.name}</b><span class="line">{i.line}</span></span>{@render dot()}</button>{/each}</div>
    {:else}<div class="wrap">
      <div class={["slide", before && "before", after && "after"]} bind:this={row} onscroll={look}>{#each all as { i, g } (i.id)}<button class={["box tile", on.includes(i.id) && "on"]} aria-pressed={on.includes(i.id)} aria-label={i.name} onclick={() => flip(i.id)}><Cover id={i.id} /><span class="foot"><b>{i.name}</b>{@render gem(g)}</span>{@render dot()}</button>{/each}</div>
      {#if before}<button class="more back" aria-label="Earlier ones" onclick={() => slide(-1)}><Icon name="right" size={20} /></button>{/if}{#if after}<button class="more" aria-label="More of them" onclick={() => slide(1)}><Icon name="right" size={20} /></button>{/if}
    </div>{/if}
  </section>
{/if}

<style>
  h2 { font-size: 33px; line-height: 1.05; }
  .gem { display: inline-flex; align-items: center; gap: 7px; max-width: 100%; white-space: nowrap; font: 13px/1.4 var(--body); color: var(--text-1); } .gem span { overflow: hidden; text-overflow: ellipsis; }
  .box { position: relative; display: block; overflow: hidden; border-radius: 14px; text-align: left; background: var(--bg-raised); }
  .box::after { content: ""; position: absolute; z-index: 2; inset: 0; border-radius: inherit; pointer-events: none; box-shadow: 0 0 0 1px var(--line-strong) inset; transition: box-shadow 0.15s; }
  button.box:hover::after { box-shadow: 0 0 0 1.5px rgba(143, 220, 240, 0.75) inset; } .box.on::after, button.box.on:hover::after { box-shadow: 0 0 0 2.5px var(--cream) inset; }
  /* The ring you tick, in the same place on every one. */
  .dot { position: absolute; z-index: 3; top: 10px; right: 10px; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; color: transparent; background: rgba(5, 8, 14, 0.6); box-shadow: 0 0 0 1.5px rgba(246, 241, 217, 0.7) inset; } .on .dot { color: var(--ink); background: var(--cream); }
  .top { display: flex; align-items: end; gap: 24px; margin-bottom: 15px; } .top > div { flex: 1; min-width: 0; } .top p { margin-top: 7px; font-size: 16px; } .top p { text-wrap: balance; } .top .link { min-width: 80px; height: 50px; text-align: right; white-space: nowrap; } .top .btn { min-width: 214px; font-variant-numeric: tabular-nums; }
  .cards { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 12px; }
  .card { height: 148px; }
  .art { position: absolute; inset: 0 0 0 auto; width: min(58%, 300px); mask-image: linear-gradient(90deg, transparent 6%, #000 72%); }
  .in { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: flex-start; }
  .card .in { width: 68%; height: 100%; padding: 16px 0 15px 18px; } .card b { max-width: 100%; margin-top: auto; overflow: hidden; text-overflow: ellipsis; font: 400 27px/1.1 var(--head); color: var(--cream); white-space: nowrap; }
  .line { display: -webkit-box; max-width: 190px; margin-top: 4px; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; font: 13.6px/1.42 var(--body); color: var(--text-2); text-wrap: balance; text-shadow: 0 0 8px var(--bg-raised), 0 0 3px var(--bg-raised); }
  .wrap { position: relative; }
  .slide { display: flex; gap: 12px; overflow-x: auto; scrollbar-width: none; border-radius: 14px; --l: 0px; --r: 0px; } .before { --l: 70px; } .after { --r: 70px; } .before, .after { mask-image: linear-gradient(90deg, rgba(0, 0, 0, 0.12), #000 var(--l), #000 calc(100% - var(--r)), rgba(0, 0, 0, 0.12)); }
  .slide:not(.before) { mask-image: linear-gradient(90deg, #000 calc(100% - var(--r)), rgba(0, 0, 0, 0.12)); } .slide:not(.after):not(.before) { mask-image: none; } .before:not(.after) { mask-image: linear-gradient(90deg, rgba(0, 0, 0, 0.12), #000 var(--l)); }
  .tile { flex: 1 0 182px; height: 148px; }
  .tile .foot { position: absolute; z-index: 1; inset: auto 0 0; display: grid; justify-items: start; padding: 50px 12px 11px 14px; background: linear-gradient(0deg, rgba(5, 8, 14, 0.94), rgba(5, 8, 14, 0.62) 55%, rgba(5, 8, 14, 0)); } .tile b { max-width: 100%; margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; font: 400 24px/1.1 var(--head); color: var(--cream); white-space: nowrap; }
  .more { position: absolute; z-index: 4; right: -14px; top: 52px; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; color: var(--cream); background: var(--bg-hover); box-shadow: 0 0 0 1px var(--line-strong) inset, 0 10px 30px -8px #000; } .back { right: auto; left: -14px; rotate: 180deg; }
  /* One thing, one click. */
  .one { min-height: 214px; border-radius: 18px; } .one .art { width: 56%; mask-image: linear-gradient(90deg, transparent, #000 52%); } .one .in { width: 62%; min-height: 214px; padding: 24px 0 26px 28px; } .one h2 { margin-top: 6px; } .one p { max-width: 47ch; margin: 8px 0 20px; font-size: 16px; } .one .btn { margin-top: auto; }
  @container (max-width: 700px) { .top { flex-wrap: wrap; gap: 10px 20px; } .top > div { flex-basis: 100%; } .top .link { order: 1; } .cards { grid-template-columns: minmax(0, 1fr); } .one .in { width: 78%; } }
</style>
