<script lang="ts">
  // Getting from a phone to a computer: a reminder in their library there, or the link. Either way they sign in there, so first they need an email.
  import type { Item } from "../lib/data";
  import { store } from "../lib/store.svelte";
  let { i }: { i: Item } = $props();
  const on = $derived(store.wanted.includes(i.id));
</script>

{#if store.nomail}<p>You'll need to sign in on your computer, so add your email first.</p><button class="btn lg" onclick={() => (store.sheet = { kind: "me", mail: true })}>Add your email</button>
{:else}{#if on}<p role="status">It's waiting in your library on your computer. <button class="link" onclick={() => store.remind(i, false)}>Don't remind me</button></p>{:else}<button class="btn lg" onclick={() => store.remind(i)}>Remind me on my computer</button>{/if}<button class="btn lg quiet" onclick={() => store.sendOn(i)}>Send me the link</button>{/if}

<style>
  p { font-size: 16px; line-height: 1.45; text-wrap: pretty; color: var(--text-1); } .link { display: inline; min-height: 0; margin-left: 4px; padding-block: 10px; margin-block: -10px; color: var(--cream); }
</style>
