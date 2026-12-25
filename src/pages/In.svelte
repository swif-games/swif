<script lang="ts">
  // They joined on a phone, for something that needs a computer. How to get it there, and what they can open right now.
  import { people, type Item } from "../lib/data";
  import { hold, wrong } from "../lib/suits.svelte";
  import { store } from "../lib/store.svelte";
  import Called from "../parts/Called.svelte";
  import Cover from "../parts/Cover.svelte";
  import LaterDo from "../parts/LaterDo.svelte";
  import Logo from "../parts/Logo.svelte";
  import Night from "../parts/Night.svelte";
  const i = $derived(store.find(store.landed));
  const rest = $derived(store.items.filter((x) => x.id !== i?.id && x.host.on === "here" && !x.asking && !wrong(x)).sort((a, b) => store.liveOf(b).at - store.liveOf(a).at).slice(0, 4));
  const first = $derived(people[store.me]?.name.trim().split(/\s+/)[0] ?? "");
  /** So the phone's Back button closes it and lands in the library. */
  function open(x: Item) { store.home(); history.pushState(null, "", "/"); void store.act(x); }
  let h = $state<HTMLElement>();
  $effect(() => h?.focus({ preventScroll: true }));
</script>

<div class="page">
  <header><div class="sky"><Night hut={false} /></div>
    <div class="brand"><Logo height={30} /></div>
    <h1 bind:this={h} tabindex="-1">You're in, {first}</h1>
    {#if i}<div class="next"><span class="cover big"><Cover id={i.id} /><b><Called name={i.name} mark={i.mark} /></b></span><p>{i.name} needs a computer.</p><LaterDo {i} /></div>{/if}
  </header>
  {#if rest.length}<section><h2 class="section-h">{i?.kind === "Game" && rest.every((x) => x.kind === "Game") ? "Play" : "Open"} now{hold() === "phone" ? ", on your phone" : ""}</h2>
    <ul>{#each rest as x (x.id)}<li><button aria-label="{store.verb(x)} {x.name}" onclick={() => open(x)}><span class="cover"><Cover id={x.id} /><b><Called name={x.name} mark={x.mark} /></b></span></button></li>{/each}</ul></section>{/if}
  <div class="on"><button class="link" onclick={() => store.home()}>Go to the library</button></div>
</div>

<style>
  .page { min-height: 100%; padding-bottom: 34px; }
  header { position: relative; overflow: hidden; padding: 20px var(--gutter) 30px; } .sky { position: absolute; inset: 0; } header::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(5, 8, 14, 0.1) 60%, var(--bg)); }
  header > :not(.sky), section, .on { position: relative; z-index: 1; width: min(520px, 100%); margin-inline: auto; }
  .brand { margin-bottom: 26px; color: var(--cream); } .brand :global(svg) { display: block; }
  h1 { font-size: 58px; line-height: 0.95; overflow-wrap: anywhere; color: var(--cream); } h1:focus { outline: none; }
  .next { display: grid; gap: 12px; margin-top: 18px; } .next > p { margin-top: 4px; font: 600 17px/1.4 var(--body); color: var(--text); }
  section { box-sizing: border-box; padding: 6px var(--gutter) 0; } ul { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding-top: 16px; } li button { display: block; width: 100%; }
  .cover { position: relative; display: block; aspect-ratio: 3 / 4; overflow: hidden; border-radius: 14px; box-shadow: 0 0 0 1px var(--line-strong); text-align: left; } .cover::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(5, 8, 14, 0.92), rgba(5, 8, 14, 0) 52%); }
  .cover b { position: absolute; z-index: 1; left: 14px; right: 10px; bottom: 12px; font: 400 25px/0.95 var(--head); color: var(--cream); } .big { aspect-ratio: 12 / 5; border-radius: 18px; } .big b { left: 16px; bottom: 14px; font-size: 30px; }
  .on { display: grid; justify-items: center; padding-top: 22px; } .on .link { min-height: 44px; padding: 0 20px; font-size: 16px; color: var(--text); }
</style>
