<script lang="ts">
  // Whether it's for phones, computers or both, and what that does.
  import type { Suits } from "../lib/data";
  import { named } from "../lib/suits.svelte";
  let { on, pick }: { on?: Suits; pick: (on: Suits) => void } = $props();
  const says = $derived(!on ? "Pick one, and friends know before they open it." : { computer: "On a phone, friends see that it needs a computer. They can still open it.", phone: "On a computer, it opens in the shape of a phone.", both: "It opens the same everywhere." }[on]);
</script>

<div class="fits"><div class="pick" role="group" aria-label="Works on">{#each ["both", "computer", "phone"] as Suits[] as k (k)}<button class={[on === k && "on"]} aria-pressed={on === k} onclick={() => pick(k)}>{named[k]}</button>{/each}</div>
<p class="soft">{says}</p></div>

<style>
  .fits { display: grid; gap: 12px; } p { margin: 0; font-size: 14px; }
</style>
