<script lang="ts">
  // One thing, given room: its cover down the right, and what there is to say and do about it on the left.
  import type { Snippet } from "svelte";
  import { fit } from "../lib/fit";
  import { store } from "../lib/store.svelte";
  import Called from "./Called.svelte";
  import Cover from "./Cover.svelte";
  let { id, name, title = name, pic, land, state = "", warn = false, size = "wide", open, children }: {
    id: string; name: string; /** What to say in its place, if that isn't its name. */ title?: string; pic?: string; land?: string; /** What's up with it, in a few words. */ state?: string; warn?: boolean;
    /** The only thing on the page, one across the page, or one of two side by side. */ size?: "tall" | "wide" | "half"; /** Where its name goes. */ open?: () => void; children: Snippet;
  } = $props();
  /** Its own wordmark, where only its name is said. */
  const mark = $derived(title === name ? store.find(id)?.mark : undefined);
  const big = $derived(innerWidth <= 760 ? 48 : { tall: 84, wide: 64, half: 44 }[size]);
</script>

<article class={["feature", size]}>
  <div class="glow" aria-hidden="true"><Cover {id} {pic} {land} {name} /></div>
  <div class="art"><Cover {id} {pic} {land} {name} /></div>
  <div class="in">
    {#if state}<p class="state"><i class="px {warn ? 'warn' : 'new'}"></i>{state}</p>{/if}
    {#if mark}<h2 class="marked">{#if open}<button onclick={open}><Called {name} {mark} /></button>{:else}<Called {name} {mark} />{/if}</h2>{:else}<h2 use:fit={{ max: big, min: 30, lines: size === "half" ? 2 : 3, lh: 0.95, text: title }}>{#if open}<button onclick={open}>{title}</button>{:else}{title}{/if}</h2>{/if}
    {@render children()}
  </div>
</article>

<style>
  .feature { position: relative; isolation: isolate; display: flex; min-height: 300px; overflow: hidden; border-radius: 20px; background: var(--bg-raised); }
  .feature::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; box-shadow: 0 0 0 1px var(--line-strong) inset; }
  .tall { min-height: clamp(380px, 56vh, 560px); }
  /* The cover's own colours, far out of focus, light the rest of the card. */
  .glow { position: absolute; z-index: -2; inset: -80px; opacity: 0.5; filter: blur(70px) brightness(0.55); }
  .art { position: absolute; z-index: -1; inset: 0 0 0 auto; height: 100%; aspect-ratio: 4 / 3; max-width: 66%; mask-image: linear-gradient(90deg, transparent, #000 50%); }
  /* Keeps the words readable over a bright cover. */
  .in::before { content: ""; position: absolute; z-index: -1; inset: 0; background: linear-gradient(90deg, rgba(7, 11, 19, 0.72) 30%, rgba(7, 11, 19, 0) 72%); }
  .in { display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-start; width: min(60%, 660px); padding: 34px 0 34px 36px; }
  .state { display: flex; align-items: center; gap: 10px; margin-bottom: auto; padding-bottom: 28px; font-weight: 600; color: var(--cream); }
  h2 { max-width: 100%; margin-bottom: 14px; line-height: 0.95; letter-spacing: 0.002em; overflow-wrap: break-word; text-wrap: balance; color: var(--cream); }
  .marked { --tall: 130px; } .half .marked { --tall: 84px; }
  h2 button { text-align: inherit; } h2 button:hover { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.12em; text-decoration-color: rgba(246, 241, 217, 0.5); }
  .in > :global(p:not(.state)) { max-width: 46ch; margin-bottom: 8px; color: var(--text); text-wrap: pretty; overflow-wrap: anywhere; }
  .in > :global(p.soft) { color: rgba(240, 236, 220, 0.78); }
  .in > :global(.do) { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 18px; }
  .half .in { width: 66%; padding: 26px 0 26px 28px; } .half .art { max-width: 64%; } .half .in::before { background: linear-gradient(90deg, rgba(7, 11, 19, 0.86) 42%, rgba(7, 11, 19, 0) 84%); }
  .half .in > :global(p:not(.state)) { max-width: 27ch; }
  @media (max-width: 1200px) { .in { width: 54%; } }
  @media (max-width: 1100px) { .half .in > :global(p:not(.state)) { max-width: 46ch; } }
  @media (max-width: 760px) {
    .feature, .half, .tall { min-height: 0; } .art, .half .art { inset: 0 0 auto; width: 100%; height: auto; max-width: none; aspect-ratio: 3 / 2; mask-image: linear-gradient(0deg, transparent, #000 50%); }
    .in, .half .in { width: 100%; padding: 48vw 22px 24px; } .in::before, .half .in::before { background: linear-gradient(0deg, rgba(7, 11, 19, 0.8) 40%, rgba(7, 11, 19, 0) 72%); } .state { position: absolute; top: 14px; left: 14px; margin: 0; padding: 7px 14px 7px 12px; border-radius: 999px; font-size: 13px; background: rgba(5, 8, 14, 0.78); }
  }
</style>
