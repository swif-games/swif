<script lang="ts">
  // A group's icon: its own picture, or a flat drawing made to be read at 33px.
  import { emblems } from "../lib/emblems";
  let { id, pic, size = 33 }: { id: string; pic?: string; size?: number } = $props();
</script>

{#if pic}<img src={pic} alt="" width={size} height={size} draggable="false" style="border-radius:{size * 0.3}px" />{:else}<svg viewBox="0 0 40 40" width={size} height={size} style="border-radius:{size * 0.3}px" aria-hidden="true">{@html (emblems[id] ?? emblems.hut)[1]}</svg>{/if}

<style>
  img, svg { flex: none; display: block; object-fit: cover; }
</style>
