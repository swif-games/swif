<script lang="ts">
  // The one button for a game night: a round one with a calendar in the sidebar and on each game, and one with words on a game's page.
  import type { Item } from "../lib/data";
  import { clock, day, tiny } from "../lib/plans";
  import { store } from "../lib/store.svelte";
  import Icon from "./Icon.svelte";
  let { item, words = false, corner = false, big = false, wide = false }: { /** Without one, it's for the whole group. */ item?: Item; words?: boolean; /** On a card, over its cover. */ corner?: boolean; /** As tall as the large button beside it. */ big?: boolean; /** There's room beside it for a day and a time. */ wide?: boolean } = $props();
  const plans = $derived(item ? [store.planOf(item.id)].flatMap((p) => p ?? []) : store.going);
  const asks = $derived(plans.find((p) => store.asksMe(p))), mine = $derived(plans.find((p) => p.by === store.me && !p.landed)), set = $derived(plans.find((p) => p.landed && store.coming(p)));
  const p = $derived(asks ?? mine ?? set ?? (item ? plans[0] : undefined)), said = $derived(mine ? mine.all - mine.left : 0);
  const label = $derived(asks ? "Answer" : p?.landed ? `${day(p.landed, true)}, ${clock(p.landed)}` : p ? "See answers" : "Find a time");
  /** On a cover, a night you're going to says when it is. */
  const when = $derived(corner && !asks && !mine && set ? set.landed : undefined);
  const called = $derived(`${item ? (p ? `${label}: game night for ${item.name}` : `Plan a game night for ${item.name}`) : asks ? "Game nights, one to answer" : mine && said ? `Game nights, ${said} answered` : set ? "Game nights, one is on" : plans.length ? "Game nights" : "Plan a game night"}`);
</script>

<button class={["btn", words ? "lg words" : "round", corner && "corner", big && "big", when && "when", when && wide && "wide"]} aria-haspopup="dialog" aria-label={called} title={words ? undefined : called} onclick={() => store.openNight(item?.id)}>
  {#if !when || wide}<Icon name="calendar" size={words || wide && when ? 19 : big ? 23 : 20} />{/if}{#if when}<b>{tiny(when, !wide)}</b>{:else if words}<span>{label}{#if mine && !asks}<small>, {said} of {mine.all}</small>{/if}</span>
  {:else if asks}<i></i>{:else if mine}{#if said}<i class="n">{said}</i>{/if}{:else if set}<i class="done"></i>{/if}
</button>

<style>
  .btn { color: #d3f3fb; background: #1f5266; box-shadow: none; } .btn:hover { background: #28667e; } .btn :global(svg) { color: #8fdcf0; }
  .words { gap: 9px; } small { font-size: 0.86em; font-weight: 500; color: #a9dcea; }
  .round { position: relative; width: 40px; min-width: 0; height: 40px; padding: 0; border-radius: 50%; overflow: visible; --edge_: var(--rail); }
  i { position: absolute; top: 0; right: 0; display: grid; place-items: center; min-width: 12px; height: 12px; border-radius: 99px; font: 600 12px/1 var(--body); color: var(--ink); background: var(--cyan); box-shadow: 0 0 0 3px var(--edge_); }
  .n { top: -5px; right: -5px; min-width: 20px; height: 20px; padding: 0 5px; } .done { background: var(--green); }
  /* On a cover it looks like the tag across from it. */
  .corner { --edge_: rgba(5, 8, 14, 0.75); background: rgba(5, 8, 14, 0.75); box-shadow: 0 0 0 1px rgba(246, 241, 217, 0.35) inset; } .corner:hover:not(:disabled) { background: rgba(5, 8, 14, 0.92); box-shadow: 0 0 0 1px rgba(246, 241, 217, 0.7) inset; } .corner :global(svg) { color: var(--cream); }
  @media (max-width: 640px) { .round { width: 44px; height: 44px; } }
  .round.big { width: 50px; height: 50px; }
  .when { color: var(--cream); } .when b { font: 600 13.5px/1 var(--body); letter-spacing: -0.01em; white-space: nowrap; }
  .round.wide { width: auto; padding: 0 20px 0 16px; border-radius: 99px; gap: 9px; } .wide b { font-size: 16px; letter-spacing: 0; }
</style>
