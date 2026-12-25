<script lang="ts">
  // An app's name where it's written large: its own wordmark if it has one, or typed.
  let { name, mark }: { name: string; mark?: string } = $props();
</script>

{#if mark}<img src={mark} alt={name} draggable="false" />{:else}{name}{/if}

<style>
  /* Never drawn bigger than it is. Whoever uses it says how tall it may be. */
  img { display: block; width: auto; height: auto; max-width: 100%; max-height: var(--tall, 84px); filter: drop-shadow(0 2px 10px rgba(5, 8, 14, 0.55)); }
</style>
