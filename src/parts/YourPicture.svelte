<script lang="ts" module>
  /** A circle, never saved bigger than 512. Under 128 it's turned away, and zooming stops at 256, so it stays sharp at its biggest. */
  const least = 128, round = { ratio: 1, least: 256, most: 512, box: 250 };
</script>

<script lang="ts">
  // Your picture: one of your own, moved until it looks right, or one of the drawn ones. It takes over the page it's on.
  import { onMount, tick } from "svelte";
  import { people } from "../lib/data";
  import { face } from "../lib/faces";
  import { Frame, moves, openPicture } from "../lib/frame.svelte";
  import { store } from "../lib/store.svelte";
  let { from, done }: { /** One already dropped on your picture. */ from?: File; done: () => void } = $props();
  const me = store.me, was = { pic: people[me].pic, look: people[me].look };
  /** What you have now comes first, and stays there while you look round. "pic" is your own. */
  type Pick = number | "pic";
  const now: Pick = was.pic ? "pic" : was.look;
  let pick = $state<Pick>(now), many = $state(60);
  const all = $derived<Pick[]>([...(was.pic ? ["pic" as const] : []), was.look, ...Array.from({ length: many }, (_, n) => n).filter((n) => n !== was.look)]);
  let on = $state.raw<Frame | null>(null), bad = $state(""), over = $state(false), busy = $state(false);
  let root = $state<HTMLElement>(), picker = $state<HTMLInputElement>(), stage = $state(0);
  const at = async (sel: string) => { await tick(); root?.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true }); };
  onMount(() => { void at("h3"); if (from) void open(from); return () => on?.close(); });
  $effect(() => { if (on && stage) on.box = Math.max(120, Math.min(round.box, stage - 24)); });

  async function open(f: File) {
    bad = "";
    const o = await openPicture(f).catch((e: Error) => void (bad = e.message));
    if (!o || !root) return;
    if (Math.min(o.w, o.h) < least) { URL.revokeObjectURL(o.src); return void (bad = `That one is ${o.w} by ${o.h}, so it would look blurry. Use one at least ${least} each way.`); }
    on?.close(); on = new Frame(o, round); void at(".stage");
  }
  function back() { on?.close(); on = null; bad = ""; void at(".own"); }
  async function save() {
    if (busy || (!on && pick === now)) return;
    busy = true; bad = "";
    try {
      let to: { pic: string } | { look: number } = { look: +pick };
      if (on) {
        const f = await on.cut("image/webp"); if (!f) throw new Error("That didn't work. Try again.");
        to = { pic: await store.sendArt("you", f) };
        // Fetched first, so it changes everywhere at once instead of blinking.
        const i = new Image(); i.src = to.pic; await i.decode().catch(() => {});
      }
      if (await store.setFace(to)) done();
    } catch (e) { bad = (e as Error).message; } finally { busy = false; }
  }
  /** Arrow keys go round the drawn ones as they're laid out. */
  function keys(e: KeyboardEvent) {
    const each = [...(e.currentTarget as HTMLElement).children] as HTMLElement[], wide = each.filter((b) => b.offsetTop === each[0].offsetTop).length;
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide }[e.key];
    if (!by) return;
    e.preventDefault();
    const n = all.indexOf(pick) + by;
    if (all[n] === undefined) return;
    pick = all[n]; each[n].focus({ preventScroll: true }); each[n].scrollIntoView({ block: "nearest" });
  }
  const more = (e: Event) => { const b = e.currentTarget as HTMLElement; if (b.scrollHeight - b.scrollTop - b.clientHeight < 300) many = Math.min(many + 40, 1000); };
</script>

{#snippet shown(p: Pick)}{#if p === "pic"}<img src={was.pic} alt="" draggable="false" />{:else}<svg viewBox="8 5 48 48" aria-hidden="true">{@html face(me, p)}</svg>{/if}{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="your" bind:this={root} onkeydown={(e) => { if (e.key !== "Escape") return; e.stopPropagation(); if (on) back(); else done(); }}
  ondragover={(e) => { e.preventDefault(); e.stopPropagation(); over = true; }} ondragleave={(e) => { if (!root?.contains(e.relatedTarget as Node | null)) over = false; }}
  ondrop={(e) => { e.preventDefault(); e.stopPropagation(); over = false; const f = e.dataTransfer?.files[0]; if (f) void open(f); }}>
  <input id="face-file" bind:this={picker} type="file" accept="image/*" hidden onchange={() => { const f = picker?.files?.[0]; if (f) void open(f); if (picker) picker.value = ""; }} />
  <h3 tabindex="-1">Your picture</h3>
  {#if on}
    {@const f = on}
    <p class="soft">Drag it until it looks right.</p>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class={["stage", over && "over"]} bind:clientHeight={stage} role="group" aria-label="Your picture. Drag or use the arrow keys to move it" tabindex="0" use:moves={f}>
      <div class="hole" style="width:{f.box}px;height:{f.box}px"><img src={f.src} alt="" draggable="false" style="width:{f.w * f.scale}px;height:{f.h * f.scale}px;translate:{-f.crop.x * f.scale}px {-f.crop.y * f.scale}px" /></div>
    </div>
    <label class={["zoom", f.most <= 1.01 && "off"]}><span>Zoom</span><input type="range" min="1" max={f.most} step="0.01" disabled={f.most <= 1.01} value={f.zoom} oninput={(e) => f.zoomTo(+e.currentTarget.value)} /></label>
    <p class="err" role="alert">{bad}</p>
    <div class="do"><button class="btn" onclick={save}>{busy ? "Saving" : "Save"}</button><button class="btn quiet" onclick={() => picker?.click()}>Pick another</button><button class="link" onclick={back}>Back</button></div>
  {:else}
    <div class="two">
      <div class="mine">
        <div class={["big", over && "over"]}>{#key pick}<span>{@render shown(pick)}</span>{/key}</div>
        <div class="ways"><button class="btn quiet own" onclick={() => picker?.click()}>Use your own</button>
        {#if bad}<p class="err" role="alert">{bad}</p>{:else}<p class="soft">You can drop it here too.</p>{/if}</div>
      </div>
      <div class="drawn"><p class="soft" id="drawn">Or pick one of these</p>
        <div class="set" role="radiogroup" tabindex="-1" aria-labelledby="drawn" onkeydown={keys} onscroll={more}>{#each all as p, n (p)}<button role="radio" aria-checked={pick === p} aria-label="{p === 'pic' ? 'Your own picture' : `Picture ${n + (was.pic ? 0 : 1)}`}{p === now ? ', the one you have now' : ''}" class={[p === now && "now"]} tabindex={pick === p ? 0 : -1} onclick={() => { pick = p; bad = ""; }}>{@render shown(p)}</button>{/each}</div></div>
      <div class="do"><button class="btn" disabled={pick === now} onclick={save}>{busy ? "Saving" : "Save"}</button><button class="link" onclick={done}>Back</button></div>
    </div>
  {/if}
</div>

<style>
  .your { display: flex; flex-direction: column; height: 100%; padding: 28px 34px; }
  h3 { font: 400 34px/1.1 var(--head); color: var(--cream); padding-right: 40px; } h3:focus { outline: none; }
  img, svg { display: block; }
  .two { flex: 1; display: grid; grid-template: "mine drawn" minmax(0, 1fr) "do drawn" auto / 180px minmax(0, 1fr); gap: 0 30px; min-height: 0; margin-top: 20px; }
  .mine { grid-area: mine; display: grid; align-content: start; gap: 18px; } .two .do { grid-area: do; }
  .big { position: relative; width: 180px; aspect-ratio: 1; border-radius: 50%; background: var(--bg); } .big span { display: block; height: 100%; animation: in 0.28s var(--ease); }
  .big :is(img, svg) { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
  .big::after { content: ""; position: absolute; inset: 0; border-radius: 50%; box-shadow: 0 0 0 1px var(--line-strong) inset; transition: box-shadow 0.2s var(--ease); } .big.over::after { box-shadow: 0 0 0 4px var(--bg-raised), 0 0 0 6px var(--cyan); }
  @keyframes in { from { opacity: 0.3; scale: 0.96; } }
  .ways { display: grid; gap: 8px; justify-items: center; text-align: center; } .own { width: 100%; }
  .drawn { grid-area: drawn; display: flex; flex-direction: column; margin: 0 -34px -28px 0; }
  /* It runs off the bottom of the window, so it's plain there are more. */
  .set { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(4, 1fr); align-content: start; gap: 14px; margin: 6px 0 0 -6px; padding: 8px 26px 34px 6px; overflow-y: auto; mask: linear-gradient(transparent, #000 3px, #000 calc(100% - 64px), transparent); scroll-padding: 12px 0 64px; }
  .set button { position: relative; aspect-ratio: 1; border-radius: 50%; transition: scale 0.2s var(--ease); } .set button :is(img, svg) { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
  .set button:hover { scale: 1.06; } .set button:active { scale: 0.98; }
  .set button::before { content: ""; position: absolute; inset: -5px; border-radius: 50%; } .set .now::before { box-shadow: 0 0 0 2px rgba(246, 241, 217, 0.3) inset; } .set [aria-checked="true"]::before { box-shadow: 0 0 0 2.5px var(--cream) inset; }
  .set button:focus-visible { outline: none; } .set button:focus-visible::before { box-shadow: 0 0 0 2.5px var(--cyan) inset; }
  h3 + .soft { margin-top: 8px; }
  .stage { position: relative; flex: 1; display: grid; place-items: center; min-height: 0; margin: 14px 0 16px; overflow: hidden; border-radius: 14px; cursor: grab; touch-action: none; user-select: none; background: var(--bg); } .stage:active { cursor: grabbing; } .stage:focus-visible { outline: none; }
  .hole { position: relative; } .hole img { position: absolute; top: 0; left: 0; max-width: none; pointer-events: none; }
  /* The circle is what's kept. The rest of the picture stays in sight, dimmed. */
  .hole::after { content: ""; position: absolute; inset: 0; border-radius: 50%; pointer-events: none; box-shadow: 0 0 0 2px var(--cream), 0 0 0 999px rgba(5, 8, 14, 0.72); } .stage:is(:focus-visible, .over) .hole::after { box-shadow: 0 0 0 3px var(--cyan), 0 0 0 999px rgba(5, 8, 14, 0.72); }
  .zoom { display: flex; align-items: center; justify-content: center; gap: 14px; color: var(--text-2); } .zoom input { width: 260px; accent-color: var(--cream); } .zoom.off { visibility: hidden; }
  .stage ~ .err { min-height: 21px; margin: 6px 0; }
  .do { display: flex; align-items: center; gap: 14px; }
  /* Nobody drops a file with a finger. */
  @media (hover: none), (max-width: 640px) { .ways .soft { display: none; } }
  @media (max-width: 640px) {
    .your { padding: 20px; } h3 { font-size: 28px; }
    .two { grid-template: "mine" auto "drawn" minmax(0, 1fr) "do" auto / minmax(0, 1fr); gap: 12px; margin-top: 12px; }
    .mine { grid-template-columns: 84px minmax(0, 1fr); align-items: center; } .big { width: 84px; } .ways { justify-items: start; text-align: left; gap: 4px; } .own { width: auto; }
    .drawn { margin: 0 -20px 0 0; } .set { grid-template-columns: repeat(5, 1fr); gap: 12px; padding-right: 20px; }
  }
</style>
