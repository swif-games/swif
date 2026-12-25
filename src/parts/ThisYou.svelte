<script lang="ts">
  // Whoever signed out here last. Their email is only there for whatever fills in passwords, never on the page.
  import type { You } from "../lib/you";
  import Avatar from "./Avatar.svelte";
  let { you }: { you: You } = $props();
</script>

<div class="you"><Avatar who={you.id} size={64} /><p>Is this you?<b>{you.name}</b></p></div>
<input type="email" autocomplete="username" value={you.email} hidden readonly tabindex="-1" />

<style>
  .you { display: flex; align-items: center; justify-content: center; gap: 14px; margin-bottom: 4px; text-align: left; font-size: 14px; color: var(--text-1); }
  b { display: block; margin-top: 2px; font: 400 32px/1 var(--head); color: var(--cream); }
</style>
