<script lang="ts">
  // The picture across the top of a group: its own, or a drawn one.
  import { banners } from "../lib/emblems";
  let { wide, sky, high = 176 }: { wide?: string; /** Which drawn one. */ sky: string; /** How much of the drawing shows, of the 248 across. */ high?: number } = $props();
  const art = $derived(banners[sky] ?? banners.hut);
</script>

{#if wide}<img src={wide} alt="" draggable="false" />{:else}<span style="background-color:{art[0]}"></span><svg viewBox="0 0 248 {high}" preserveAspectRatio="xMidYMin slice" aria-hidden="true">{@html art[1]}</svg>{/if}

<style>
  img, svg { display: block; width: 100%; height: 100%; object-fit: cover; }
  span { position: absolute; z-index: -1; inset: 0; } svg { position: relative; }
</style>
