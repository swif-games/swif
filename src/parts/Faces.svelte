<script lang="ts">
  import type { Who } from "../lib/data";
  import Avatar from "./Avatar.svelte";
  let { who, size = 20, max = 5 }: { who: Who[]; size?: number; max?: number } = $props();
</script>

<span class="faces">{#each who.slice(0, who.length > max + 1 ? max : max + 1) as w (w)}<Avatar who={w} {size} />{/each}{#if who.length > max + 1}<b>+{who.length - max}</b>{/if}</span>

<style>
  .faces { flex: none; display: inline-flex; align-items: center; }
  b { margin-left: 7px; font: 500 13px var(--body); color: var(--text-2); }
  .faces :global(.avatar + .avatar) { margin-left: -6px; }
  .faces :global(:is(svg, img)) { box-shadow: 0 0 0 2px var(--rail); }
</style>
