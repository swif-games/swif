<script lang="ts" module>
  import { art } from "../lib/art";
  // Each cover is a drawing, not a photo, so it stays sharp from a thumbnail to a full-width header.
  const cache = new Map<string, string>();
  export function picture(id: string) {
    let src = cache.get(id);
    if (!src) cache.set(id, (src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">${art(id, "a")}</svg>`)}`));
    return src;
  }
</script>

<script lang="ts">
  import { store } from "../lib/store.svelte";
  let { id, pic, land, name }: { id: string; pic?: string; land?: string; name?: string } = $props();
  const it = $derived(store.find(id));
  const flat = $derived(land ?? it?.land);
  /** One stands in for the other when there's only one. */
  const own = $derived(pic ?? it?.pic ?? flat);
  /** The wide one takes over where there's room for it. */
  const wide = $derived(it?.wide);
  /** Things without a picture get one made from their name. */
  const key = $derived(name ?? it?.drawn ?? it?.name ?? id);
  /** How big their picture really is, so it never gets drawn bigger. */
  const real = (e: Event) => { const i = e.currentTarget as HTMLImageElement; i.style.setProperty("--w", `${i.naturalWidth}px`); i.style.setProperty("--h", `${i.naturalHeight}px`); };
</script>

{#if own || wide}
  <!-- Somebody's own picture is never drawn bigger than it is. A blurred copy fills the rest. -->
  <span>{#if own}<img class="blur" src={own} alt="" draggable="false" /><img class={["own", flat && flat !== own && "tall"]} src={own} alt="" draggable="false" onload={real} />{#if flat && flat !== own}<img class="own land" src={flat} alt="" draggable="false" onload={real} />{/if}{:else}<img src={picture(key)} alt="" draggable="false" />{/if}{#if wide}<img class="wide" src={wide} alt="" draggable="false" />{/if}</span>
{:else}
  <img src={picture(key)} alt="" draggable="false" />
{/if}

<style>
  img, span { position: absolute; inset: 0; width: 100%; height: 100%; }
  img { object-fit: cover; filter: saturate(0.85) brightness(0.9); }
  span { container-type: size; overflow: hidden; }
  .blur { filter: blur(28px) brightness(0.55); scale: 1.2; }
  .wide, .land { display: none; }
  /* Somewhere wide it sits on the right. Where it doesn't reach across, its edge fades into its own colours. */
  @container (min-aspect-ratio: 5/4) {
    .own { --most: 100cqw; inset: 50% 0 auto auto; translate: 0 -50%; width: min(var(--most), var(--w, 640px)); height: min(100cqh, var(--h, 100cqh)); object-position: 50% 42%; --x: clamp(0px, max(100cqw - var(--most), 100cqw - var(--w, 640px)) * 999, 48%); --y: clamp(0px, (100cqh - var(--h, 100cqh)) * 999, 12%);
      mask: linear-gradient(90deg, transparent, #000 var(--x)) intersect, linear-gradient(transparent, #000 var(--y), #000 calc(100% - var(--y)), transparent); }
    .blur { filter: blur(60px) brightness(0.42) saturate(1.1); scale: 1.5; }
  }
  @container (min-aspect-ratio: 5/4) and (min-width: 621px) { .own { --most: min(64cqw, 760px); } }
  @container (min-aspect-ratio: 1/1) { .tall { display: none; } .land { display: block; } }
  @container (min-aspect-ratio: 8/5) { .wide { display: block; } }
</style>
