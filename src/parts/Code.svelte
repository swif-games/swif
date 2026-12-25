<script lang="ts">
  // A code to point a phone's camera at. It's only the app's own address, so whoever opens it signs in there as themselves.
  import { qr } from "../lib/qr";
  import type { Item } from "../lib/data";
  let { i }: { i: Item } = $props();
  const code = $derived(qr(`${location.origin}/a/${i.id}`));
</script>

{#if code}<span class="code"><svg viewBox="0 0 {code.n} {code.n}" shape-rendering="crispEdges" role="img" aria-label="A code that opens {i.name} on a phone"><path fill="#06223f" d={code.d} /></svg></span>{/if}

<style>
  .code { display: block; width: 176px; padding: 16px; border-radius: 18px; background: var(--cream); } svg { display: block; width: 100%; }
</style>
