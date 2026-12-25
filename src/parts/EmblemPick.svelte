<script lang="ts">
  import { emblems } from "../lib/emblems";
  import Emblem from "./Emblem.svelte";
  let { value, onpick }: { value: string; onpick: (id: string) => void } = $props();
</script>

<div role="group" aria-label="Emblem">{#each Object.keys(emblems) as id (id)}<button type="button" class={[value === id && "on"]} aria-pressed={value === id} aria-label="{emblems[id][0]} emblem" title={emblems[id][0]} onclick={() => onpick(id)}><Emblem {id} size={44} /></button>{/each}</div>

<style>
  div { display: grid; grid-template-columns: repeat(6, 44px); justify-content: space-between; gap: 12px 6px; padding: 4px; }
  button { border-radius: 13px; opacity: 0.7; transition: opacity 0.2s; } button:hover { opacity: 1; }
  .on { opacity: 1; box-shadow: 0 0 0 2px var(--bg-raised), 0 0 0 4px var(--cream); }
  @media (max-width: 380px) { div { gap: 10px 3px; padding: 4px 2px; } }
</style>
