<script lang="ts">
  // On a phone, for something made for a computer. It asks before opening, because it's hard to use here, and it never says no.
  import { fade, fly } from "svelte/transition";
  import { focusIn } from "../lib/focus";
  import { ms } from "../lib/motion";
  import { store } from "../lib/store.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  import LaterDo from "./LaterDo.svelte";
  const i = $derived(store.later ? store.find(store.later) : undefined);
  const close = () => (store.later = null);
</script>

{#if i && !store.sheet}
  <button class="shade" aria-label="Close" onclick={close} transition:fade={{ duration: ms(180) }}></button>
  <div class="later" role="dialog" aria-modal="true" aria-label="{i.name} needs a computer" use:focusIn transition:fly={{ y: 40, duration: ms(260), opacity: 0 }}>
    <div class="art"><Cover id={i.id} /></div>
    <button class="x" aria-label="Close" onclick={close}><Icon name="x" size={18} /></button>
    <h2>{i.name} needs a computer</h2>
    <div class="do"><LaterDo {i} /><button class="link" onclick={() => store.actHere(i)}>{store.verb(i)} it here</button></div>
  </div>
{/if}

<style>
  .shade { position: absolute; inset: 0; z-index: 30; width: 100%; background: rgba(3, 5, 9, 0.72); }
  .later { position: absolute; z-index: 31; inset: auto 0 0; width: min(520px, 100%); max-height: calc(100% - 24px); margin: 0 auto; overflow: auto; border-radius: 26px 26px 0 0; background: var(--bg-raised); box-shadow: 0 0 0 1px var(--line-strong), 0 -30px 80px -20px #000; } .later:focus { outline: none; }
  .art { position: relative; height: min(236px, 32vh); overflow: hidden; mask-image: linear-gradient(#000 45%, transparent); }
  .x { position: absolute; z-index: 1; top: 14px; right: 14px; display: grid; place-items: center; width: 42px; height: 42px; border-radius: 50%; color: var(--cream); background: rgba(5, 8, 14, 0.72); }
  h2 { position: relative; margin: -34px 24px 0; font-size: 42px; line-height: 0.98; overflow-wrap: anywhere; text-wrap: balance; color: var(--cream); }
  .do { display: grid; gap: 10px; padding: 24px 24px max(22px, env(safe-area-inset-bottom)); } .do > .link { justify-self: center; min-height: 44px; padding: 0 20px; font-size: 16px; color: var(--text); }
  /* A tablet has room around it. */
  @media (min-width: 700px) { .later { inset: 0; margin: auto; height: fit-content; border-radius: 26px; } }
</style>
