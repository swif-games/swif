<script lang="ts">
  // Somebody's profile picture, with a dot when they're online.
  import { people, type Who } from "../lib/data";
  import { face } from "../lib/faces";
  import { store } from "../lib/store.svelte";
  let { who, size = 28, dot = false }: { who: Who; size?: number; dot?: boolean } = $props();
</script>

<span class="avatar" style="width:{size}px;height:{size}px" title={people[who].name}>
  {#if people[who].pic}<img src={people[who].pic} width={size} height={size} alt="" draggable="false" />{:else}<svg viewBox="8 5 48 48" width={size} height={size} aria-hidden="true">{@html face(who, people[who].look)}</svg>{/if}
  {#if dot && store.online(who)}<i></i>{/if}
</span>

<style>
  .avatar { position: relative; flex: none; display: inline-block; }
  svg, img { display: block; border-radius: 50%; } img { object-fit: cover; background: var(--bg-raised); }
  i { position: absolute; right: -1px; bottom: -1px; width: 9px; height: 9px; border-radius: 50%; background: var(--green); box-shadow: 0 0 0 2px var(--rail); }
</style>
