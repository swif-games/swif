<script lang="ts">
  // A game as a small cover with its name on it, to pick one or to show what's in a night.
  import { store } from "../lib/store.svelte";
  import Cover from "./Cover.svelte";
  let { id, tall = false }: { id: string; tall?: boolean } = $props();
</script>

<span class={["pic", tall && "tall"]}><Cover {id} /><b>{store.find(id)?.name}</b></span>

<style>
  .pic { position: relative; display: block; width: 100%; height: 92px; overflow: hidden; border-radius: 12px; box-shadow: 0 0 0 1px var(--line-strong); } .tall { height: 118px; }
  .pic::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, rgb(5 8 14 / 0.92), rgb(5 8 14 / 0) 70%); }
  b { position: absolute; z-index: 1; left: 9px; right: 6px; bottom: 7px; display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; font: 400 18px/1.05 var(--head); text-align: left; color: var(--cream); overflow-wrap: anywhere; }
</style>
