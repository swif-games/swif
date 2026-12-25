<script lang="ts">
  // What may be a password, word for word, so whoever made it can tell. Only they ever see this.
  import type { Find } from "../lib/store.svelte";
  let { finds, not }: { finds: Find[]; /** Says one isn't a password. Without it, the list is only to read. */ not?: (id: string) => void } = $props();
</script>

<ul class="finds">{#each finds as f, k (k)}<li><p><code>{f.text}</code><small>{f.at}{f.inside ? ", which friends can't open" : ""}{f.tip ? `. ${f.tip}` : ""}</small></p>{#if not && !f.sure && finds.length > 1}<button class="link" aria-label="{f.at} isn't a password" onclick={() => not(f.id)}>It isn't one</button>{/if}</li>{/each}</ul>

<style>
  .finds { max-height: 236px; margin: 0; padding: 4px 18px; overflow-y: auto; border: 1px solid var(--line); border-radius: 12px; list-style: none; }
  li { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px 0; } li + li { border-top: 1px solid var(--line); }
  p { display: grid; gap: 3px; min-width: 0; } code { font-size: 14px; color: var(--text); overflow-wrap: anywhere; } small { font-family: var(--body); font-size: 13px; color: var(--text-3); overflow-wrap: anywhere; } .link { flex: none; }
</style>
