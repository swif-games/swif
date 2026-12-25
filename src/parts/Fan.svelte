<script lang="ts">
  // Up to three of your covers, fanned out like cards. It fills whatever it's put in.
  import Cover from "./Cover.svelte";
  let { ids }: { ids: string[] } = $props();
</script>

<span class="fan n{ids.length}" aria-hidden="true">{#each ids as id (id)}<i><Cover {id} /></i>{/each}</span>

<style>
  .fan { position: absolute; inset: 0; container-type: inline-size; }
  i { position: absolute; width: 41cqw; aspect-ratio: 3 / 4; overflow: hidden; border-radius: 4cqw; box-shadow: 0 0 0 1px rgba(246, 241, 217, 0.22), 0 8cqw 14cqw -4cqw rgba(0, 0, 0, 0.85); }
  /* The newest is in front. */
  i:nth-child(1) { z-index: 1; left: 29.5cqw; top: 0; } i:nth-child(2) { left: 0; top: 8cqw; rotate: -7deg; } i:nth-child(3) { right: 0; top: 8cqw; rotate: 7deg; }
  .n1 i { rotate: 4deg; } .n2 i:nth-child(1) { left: 42cqw; rotate: 5deg; } .n2 i:nth-child(2) { left: 12cqw; }
</style>
