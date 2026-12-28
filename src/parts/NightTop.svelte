<script lang="ts">
  // The top of a game night's pop-ups: the game's cover, with what it's about written over it.
  import type { Snippet } from "svelte";
  import Cover from "./Cover.svelte";
  let { id, tall = false, children }: { id: string; tall?: boolean; children: Snippet } = $props();
</script>

<div class={["top", tall && "tall"]}><Cover {id} /><h2>{@render children()}</h2></div>

<style>
  .top { position: relative; height: 190px; margin: calc(-1 * var(--pad)) calc(-1 * var(--pad)) 0; overflow: hidden; border-radius: 22px 22px 0 0; } .tall { height: 246px; }
  .top::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, var(--bg-raised) 4%, rgb(8 12 20 / 0.72) 34%, rgb(8 12 20 / 0) 84%); }
  h2 { position: absolute; z-index: 1; left: var(--pad); right: var(--pad); bottom: 6px; font-size: 36px; line-height: 1.04; color: var(--cream); text-wrap: balance; overflow-wrap: anywhere; }
  @media (max-width: 640px) { .top { border-radius: 0; } .tall { height: 300px; } }
  @media (max-height: 700px) { .top { height: 140px; } .tall { height: 200px; } h2 { font-size: 30px; } }
</style>
