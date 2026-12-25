<script lang="ts">
  // The one main button for something: open it, right here.
  import type { Item } from "../lib/data";
  import { store } from "../lib/store.svelte";
  let { item, size = "" }: { item: Item; size?: "" | "sm" | "lg" } = $props();
</script>

<button class={["btn", size]} aria-label={store.verb(item).includes(item.name) ? store.verb(item) : `${store.verb(item)} ${item.name}`} onclick={(e) => { e.stopPropagation(); store.act(item); }}>{store.verb(item)}</button>
