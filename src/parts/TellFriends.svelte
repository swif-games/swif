<script lang="ts">
  // It's in everybody's library already. What's left is saying so where they talk, or bringing in somebody new.
  import type { Item } from "../lib/data";
  import { names, store } from "../lib/store.svelte";
  let { i, only = false }: { i: Item; /** Just the button, where the page says the rest. */ only?: boolean } = $props();
  /** Who it was shared with, when that isn't everyone. */
  const few = $derived(i.only?.filter((w) => w !== store.me) ?? []);
  const link = $derived(`${location.protocol}//${store.address(i)}`);
</script>

{#snippet copy()}<button class={["btn quiet", only && "lg"]} onclick={() => store.copy(`${i.name} is in ${store.groupName}: ${link}`, few.length ? "Copied with a short message. Paste it to them" : "Copied with a short message. Paste it in the chat")}>{few.length ? "Copy link" : "Copy link for the chat"}</button>{/snippet}
{#if only}{@render copy()}{:else}<div class="tell">
  <p>{#if few.length}{names(few)} already {few.length > 1 ? "have" : "has"} it in the library. Send a link so they know.{:else}It's already in everyone's library. Drop a link in the group chat so they know.{/if}</p>
  {@render copy()}
  {#if store.runs && !i.only}<p class="new">Somebody not in {store.groupName} yet? <button class="link" onclick={() => (store.sheet = { kind: "invite", thing: i.id })}>Invite them</button></p>{/if}
</div>{/if}

<style>
  .tell { font-family: var(--body); display: grid; gap: 12px; margin-top: 4px; font-size: 14px; color: var(--text-2); }
  .new .link { min-height: 0; color: var(--text); }
</style>
