<script lang="ts">
  // What something can use, the same everywhere it matters.
  import type { Snippet } from "svelte";
  import { capName, people, type Item } from "../lib/data";
  import { store } from "../lib/store.svelte";
  import Icon from "./Icon.svelte";
  let { item, children }: { item: Item; /** More rows, under the rest. */ children?: Snippet } = $props();
  const away = $derived(item.host.on === "web");
</script>

<ul class="caps">
  {#each item.caps as c (c.k)}
    {@const off = store.isOff(item.id, c.k)}
    <li class={[off && "off"]}><Icon name={c.k} /><p><b>{capName[c.k]}</b>{off ? "You switched this off" : c.text}</p>{#if off}<button class="link allow" onclick={() => store.toggle(item.id, c.k)}>Allow it</button>{/if}</li>
  {:else}
    {#if away}<li><Icon name="net" /><p><b>Opens {item.by === store.me ? "your" : `${people[item.by].name}'s`} own site</b>Your browser asks before it uses your microphone, camera or location.</p></li>
    {:else}<li><Icon name="safety" /><p><b>Nothing private</b>It isn't allowed the internet, microphone, camera or location. It does see your name.</p></li>{/if}
  {/each}
  {@render children?.()}
</ul>
{#if item.caps.length && !away}<p class="foot dim">It isn't allowed anything else.</p>{/if}

<style>
  .off { opacity: 0.6; }
  .off b { text-decoration: line-through; }
  .allow { flex: none; white-space: nowrap; }
  .foot { padding-top: 12px; font-size: 13px; }
</style>
