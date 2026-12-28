<script lang="ts">
  // Starting a game night: which game, the nights and the times. Everybody who can open the game gets asked.
  import { onMount, untrack } from "svelte";
  import { people } from "../lib/data";
  import { clock, day, hour, HOURS, moment, nights as next } from "../lib/plans";
  import { store } from "../lib/store.svelte";
  import AppIcon from "./AppIcon.svelte";
  import NightPic from "./NightPic.svelte";
  import NightTop from "./NightTop.svelte";
  let { game }: { /** From the sidebar there's none yet, so it asks which. */ game?: string } = $props();
  const free = $derived(store.playable.filter((i) => !store.planOf(i.id)).sort((a, b) => Number(b.by === store.me) - Number(a.by === store.me)));
  /** What has a time goes first, soonest on top. */
  const coming = $derived([...store.going].sort((a, b) => (a.landed ?? Infinity) - (b.landed ?? Infinity) || 0));
  /** It keeps the one it opened on, whatever else comes in. */
  let picked = $state<string | undefined>(untrack(() => free[0]?.id)), asking = $state(false);
  const id = $derived(game ?? (picked && store.find(picked) ? picked : free[0]?.id)), i = $derived(id ? store.find(id) : undefined);
  // Somebody else asked first, so there's a night to answer.
  $effect(() => { const p = id && !asking ? store.planOf(id) : undefined; if (p) store.sheet = { kind: "night", plan: p.id }; });
  let now = $state(Date.now());
  onMount(() => { const t = setInterval(() => (now = Date.now()), 20000); return () => clearInterval(t); });
  const list = $derived(next(now).filter((n) => HOURS.some((h) => moment(n, h) > now)));
  let chosen = $state<number[]>([]), hours = $state([19, 20, 21]);
  const flip = (l: number[], x: number) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]).sort((a, b) => a - b);
  const nights = $derived(chosen.filter((n) => list.includes(n)));
  /** Tonight, some of the times have passed. */
  const gone = (h: number) => nights.length > 0 && nights.every((n) => moment(n, h) <= now);
  const evenings = $derived(nights.map((n) => hours.map((h) => moment(n, h)).filter((t) => t > now)).filter((l) => l.length));
  const short = $derived(evenings.length < nights.length && hours.length > 0);
  const who = $derived(i ? store.askable(i) : []);
  async function ask() {
    asking = true; const x = (await store.do("plan.start", { app: id, evenings })) as false | { plan: string }; asking = false;
    if (x) store.sheet = { kind: "night", plan: x.plan };
  }
</script>

{#if i}<NightTop id={i.id}>When should we {i.by === store.me ? "try" : "play"} {i.name}?</NightTop>{:else}<h2>Game nights</h2>{/if}
{#if !game && store.going.length}<div class="group"><p class="label">Coming up</p>
  <ul>{#each coming as p (p.id)}{@const x = store.find(p.app)}{#if x}<li><button class="row" onclick={() => (store.sheet = { kind: "night", plan: p.id })}><AppIcon id={p.app} size={30} /><b>{x.name}{#if p.games.length > 1}{" "}<small>+{p.games.length - 1} {p.games.length > 2 ? "others" : "other"}</small>{/if}</b><span>{p.landed ? `${day(p.landed, true)}, ${clock(p.landed)}` : store.asksMe(p) ? "Answer" : p.failed ? "No time suits" : "Finding a time"}</span></button></li>{/if}{/each}</ul></div>{/if}
{#if i}
  {#if !game && free.length > 1}<div class="group"><p class="label">Which game</p><div class="which" role="group" aria-label="Which game">{#each free as x (x.id)}<button aria-label={x.name} aria-pressed={x.id === id} onclick={() => (picked = x.id)}><NightPic id={x.id} /></button>{/each}</div></div>{/if}
  <div class="group"><p class="label">Which nights</p><div class="pick four" role="group" aria-label="Which nights">{#each list as n (n)}<button class={[nights.includes(n) && "on"]} aria-pressed={nights.includes(n)} onclick={() => (chosen = flip(nights, n))}>{day(moment(n, 20), true)}</button>{/each}</div></div>
  <div class="group"><p class="label">Which times</p><div class="pick five" role="group" aria-label="Which times">{#each HOURS as h (h)}<button class={[hours.includes(h) && !gone(h) && "on"]} disabled={gone(h)} aria-pressed={hours.includes(h) && !gone(h)} onclick={() => (hours = flip(hours, h))}>{hour(moment(list[0], h))}</button>{/each}</div>{#if short}<p class="late" role="status">Tonight needs a later time.</p>{/if}</div>
  <div class="bar">{#if i.only}<p>Asks {store.askable(i).map((w) => people[w].name).join(", ")}</p>{/if}<button class="btn lg" disabled={asking || !evenings.length} onclick={ask}>{who.length > 1 ? "Ask everyone" : `Ask ${people[who[0]]?.name ?? "them"}`}</button></div>
{/if}

<style>
  h2 { font-size: 40px; padding-right: 34px; }
  .group { display: grid; gap: 10px; }
  .pick { display: grid; } .four { grid-template-columns: repeat(4, minmax(0, 1fr)); } .five { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
  .pick button { justify-content: center; min-height: 44px; padding: 0 2px; white-space: nowrap; }
  .pick button:disabled { opacity: 0.35; } .late { font: 14px/1.4 var(--body); color: var(--text-2); }
  .which { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; max-height: 212px; margin: -3px; padding: 3px; overflow: auto; } .which button { border-radius: 12px; }
  .which [aria-pressed="true"] { box-shadow: 0 0 0 2.5px var(--cream); } .which [aria-pressed="false"] :global(img) { filter: saturate(0.7) brightness(0.62); }
  .row { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; border-bottom: 1px solid var(--line); font-family: var(--body); } .row b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; font: 600 15px/1.4 var(--body); } .row small { font: 400 15px/1.4 var(--body); color: var(--text-2); } .row span:last-child { flex: none; color: var(--cyan); } .row:hover b { color: var(--cream); }
  .bar { position: sticky; z-index: 2; bottom: calc(-1 * var(--pad)); display: grid; gap: 8px; margin-bottom: calc(-1 * var(--pad)); padding: 10px 0 var(--pad); background: var(--bg-raised); } .bar .btn { width: 100%; } .bar p { font: 14px/1.4 var(--body); color: var(--text-2); }
  @media (max-width: 460px) { .which { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
</style>
