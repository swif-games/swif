<script lang="ts">
  // An address stays out of sight until somebody wants it. Asking for it shows it and copies it.
  import type { Snippet } from "svelte";
  import { store } from "../lib/store.svelte";
  let { to, said, children }: { to: string; /** What to say once it's copied. */ said: string; children: Snippet } = $props();
  let seen = $state(false);
</script>

<span>{@render children()}{#if seen}<small class="mono">{to}</small>{/if}</span>
<button class="link" onclick={() => { seen = true; void store.copy(`${location.protocol}//${to}`, said); }}>Copy link</button>

<style>
  small { display: block; margin-top: 2px; font-size: 13px; font-family: var(--body); color: var(--text-2); overflow-wrap: anywhere; }
  button { flex: none; white-space: nowrap; }
</style>
