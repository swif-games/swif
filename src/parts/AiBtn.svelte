<script lang="ts">
  // Anything AI does starts with one of these, and it always says so. Gone if you've turned AI off.
  import { store } from "../lib/store.svelte";
  let { id, run, label, busy, look = "link" }: { id: string; run: () => Promise<void>; label: string; busy: string; look?: string } = $props();
  const on = $derived(store.aiBusy === id);
</script>

{#if store.ai?.on}<button type="button" class={[look, "ai", on && "on"]} disabled={!!store.aiBusy} aria-label="{label}, with AI" onclick={() => store.useAi(id, run)}><span aria-live="polite">{on ? busy : label}</span><em class="aitag">AI</em></button>{/if}

<style>
  .ai { display: inline-flex; align-items: center; gap: 9px; }
  .on { color: var(--text); opacity: 1; } .on em { animation: p 1s ease-in-out infinite alternate; }
  @keyframes p { to { opacity: 0.35; } }
</style>
