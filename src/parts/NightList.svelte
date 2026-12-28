<script lang="ts">
  // The game nights a group has going, when there's more than one.
  import { clock, day } from "../lib/plans";
  import { store } from "../lib/store.svelte";
  import Cover from "./Cover.svelte";
  /** What needs you goes first. Then what has a time, soonest on top. */
  const list = $derived([...store.going].sort((a, b) => Number(store.asksMe(b)) - Number(store.asksMe(a)) || (a.landed ?? Infinity) - (b.landed ?? Infinity) || 0));
  // The last one was called off while this was open.
  $effect(() => { if (!store.going.length) store.openNight(); });
</script>

<h2>Game nights</h2>
<ul>{#each list as p (p.id)}{@const i = store.find(p.app)}{#if i}<li><button onclick={() => (store.sheet = { kind: "night", plan: p.id })}>
  <span class="pic"><Cover id={p.app} /></span>
  <span class="name"><b>{i.name}</b>{#if p.games.length > 1}<small>+{p.games.length - 1} {p.games.length > 2 ? "others" : "other"}</small>{/if}</span>
  <span class="at">{#if store.asksMe(p)}<b class="you">Needs your answer</b>{:else if p.landed}<b>{day(p.landed)}</b><small>{clock(p.landed)}</small>{:else}{p.failed ? "No time suits" : "Finding a time"}{/if}</span>
</button></li>{/if}{/each}</ul>
{#if store.unplanned.length}<button class="btn lg" onclick={() => store.planAnother()}>Plan another</button>{/if}

<style>
  h2 { font-size: 40px; padding-right: 34px; }
  li { border-bottom: 1px solid var(--line); } li button { display: flex; align-items: center; gap: 16px; width: 100%; padding: 12px 0; font-family: var(--body); text-align: left; } li button:hover .name b { color: var(--cream); }
  .pic { position: relative; flex: none; width: 92px; height: 68px; overflow: hidden; border-radius: 12px; box-shadow: 0 0 0 1px var(--line-strong); }
  .name { flex: 1; display: grid; gap: 2px; min-width: 0; } .name b { overflow-wrap: anywhere; font: 600 18px/1.25 var(--body); color: var(--text); }
  small { font: 14px/1.3 var(--body); color: var(--text-2); } .at { flex: none; display: grid; gap: 2px; text-align: right; font: 15px/1.3 var(--body); color: var(--text-2); } .at b { font: 600 15px/1.3 var(--body); color: var(--text); } .at .you { color: var(--cyan); }
  .btn { width: 100%; }
  @media (max-width: 460px) { .pic { width: 72px; height: 56px; } li button { gap: 12px; } .at .you { max-width: 84px; } }
</style>
