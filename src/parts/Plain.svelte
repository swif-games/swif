<script lang="ts">
  import type { Snippet } from "svelte";
  // One short column on the night sky: signing in, and links that don't work.
  import Logo from "./Logo.svelte";
  import Night from "./Night.svelte";
  import { fit } from "../lib/fit";
  let { head, body = "", lines = 0, children }: { head: string; body?: string; /** For a heading that could be any length: it gets smaller until it takes no more lines than this. */ lines?: number; children?: Snippet } = $props();
  const small = matchMedia("(max-width: 1000px), (max-height: 700px)").matches;
  let h = $state<HTMLElement>();
  /** Every new step starts at its heading, for the keyboard and for screen readers. */
  $effect(() => { void head; h?.focus({ preventScroll: true }); });
</script>

<div class="plain">
  <div class="sky"><Night hut={false} /></div>
  <div class="col">
    <div class="brand"><Logo height={40} /></div>
    {#if lines}<h1 bind:this={h} tabindex="-1" use:fit={{ max: small ? 40 : 64, min: 22, lines, lh: 0.95, text: head }}>{head}</h1>{:else}<h1 bind:this={h} tabindex="-1">{head}</h1>{/if}
    {#if body}<p class="body">{body}</p>{/if}
    {@render children?.()}
  </div>
</div>

<style>
  .plain { position: relative; display: grid; place-items: center; min-height: 100%; padding: 40px 20px; overflow: hidden; }
  .sky { position: absolute; inset: 0; } .sky::after { content: ""; position: absolute; inset: 0; background: radial-gradient(560px 460px at 50% 50%, rgba(5, 8, 14, 0.55), rgba(5, 8, 14, 0.1)); }
  .col { position: relative; display: grid; justify-items: center; gap: 18px; width: min(400px, 100%); text-align: center; }
  .brand { margin-bottom: 14px; color: var(--cream); }
  h1 { font-size: 64px; line-height: 0.95; max-width: 100%; color: var(--cream); overflow-wrap: anywhere; text-wrap: balance; }
  .body { font-size: 16px; max-width: 34ch; text-wrap: balance; }
  .col > :global(form) { display: grid; justify-items: center; gap: 12px; width: 100%; } .col :global(.btn.lg) { min-width: 260px; } .col :global(.field) { background: rgba(5, 8, 14, 0.7); } .col > :global(.link) { color: var(--text); }
  @media (max-width: 1000px), (max-height: 700px) { h1 { font-size: 40px; } .plain { padding-block: 24px; } .brand { margin-bottom: 4px; } }
</style>
