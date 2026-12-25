<script lang="ts" module>
  export type Part = "cover" | "landscape" | "banner" | "icon" | "wordmark";
  /** Its shape, the fewest pixels that still look sharp, and the most that are any use. */
  const shapes = {
    cover: { is: "Cover", a: "a cover", ratio: 3 / 4, least: 480, most: 1200, box: [255, 340], where: "Leave the name off. swif adds it" },
    landscape: { is: "Landscape cover", a: "a landscape cover", ratio: 4 / 3, least: 960, most: 1600, box: [440, 330], where: "The same art, for wide cards" },
    banner: { is: "Banner", a: "a banner", ratio: 3, least: 1200, most: 2400, box: [636, 212], where: "Across the top of its page" },
    icon: { is: "Icon", a: "an icon", ratio: 1, least: 96, most: 512, box: [300, 300], where: "Beside its name" },
    wordmark: { is: "Wordmark", a: "a wordmark", ratio: 3, least: 400, most: 2400, box: [300, 100], where: "A see-through logo, instead of the typed name" },
  } as const;
  const parts = Object.keys(shapes) as Part[];
</script>

<script lang="ts">
  // The five pictures an app can have. Pick one of any shape, then move it until the right part is in the frame.
  import { Frame, moves, openPicture } from "../lib/frame.svelte";
  import { store } from "../lib/store.svelte";
  import Called from "./Called.svelte";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  let { id }: { /** Something in the library. Without one, it's what you're about to share. */ id?: string } = $props();
  const t = $derived(id ? store.find(id) : (store.draft ?? undefined));
  const now = $derived<Record<Part, string | undefined>>({ cover: t?.pic, landscape: t?.land, banner: t?.wide, icon: t?.icon, wordmark: t?.mark });
  let picker = $state<HTMLInputElement>(), into: Part = "cover";
  let bad = $state(""), over = $state<Part | "">(""), busy = $state(false);
  /** The one being moved about. */
  let on = $state.raw<{ part: Part; frame: Frame } | null>(null);
  const of = $derived(on ? shapes[on.part] : shapes.cover);

  function choose(p: Part) { into = p; bad = ""; picker?.click(); }
  /** A wordmark has nothing to move about: swif checks it and takes the empty edges off. */
  async function put(from: File) {
    if (busy) return;
    busy = true;
    try {
      let f: Blob = from;
      if (from.type !== "image/png") { const i = await createImageBitmap(from).catch(() => { throw new Error("swif can't open that picture. Use a PNG with a see-through background."); }), c = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height }); c.getContext("2d")!.drawImage(i, 0, 0); f = (await new Promise<Blob | null>((y) => c.toBlob(y, "image/png")))!; }
      await store.setArt(id, "wordmark", await store.sendArt("wordmark", f));
    } catch (e) { bad = (e as Error).message; } finally { busy = false; }
  }
  async function open(p: Part, from: File | string) {
    bad = "";
    if (p === "wordmark") { if (from instanceof File) await put(from); else choose(p); return; }
    const s = shapes[p], o = await openPicture(from).catch((e: Error) => void (bad = e.message));
    if (!o) return;
    // One already in use may have been cut to the smallest it can be, and rounding must not turn it away.
    if (Math.min(o.w, o.h * s.ratio) / s.least < 0.99) { if (o.file) URL.revokeObjectURL(o.src); return void (bad = `That one is ${o.w} by ${o.h}, so it would look blurry as ${s.a}. Use one at least ${s.least} by ${Math.round(s.least / s.ratio)}.`); }
    on?.frame.close(); on = { part: p, frame: new Frame(o, { ...s, box: s.box[0] }) };
  }
  function back() { on?.frame.close(); on = null; }
  async function save() {
    if (!on || busy) return;
    busy = true; bad = "";
    const { part: p, frame: f } = on;
    try {
      // One that fits as it is goes up as it is, so a moving picture keeps moving.
      const file = f.whole && f.file && f.file.size < 8e6 ? f.file : await f.cut("image/png", "image/webp");
      if (file && (await store.setArt(id, p, await store.sendArt(p, file)))) back();
    } catch (e) { bad = (e as Error).message; } finally { busy = false; }
  }
  function drop(e: DragEvent, p: Part) { over = ""; const f = e.dataTransfer?.files[0]; if (f) void open(p, f); }
</script>

<!-- A picture let go beside its place mustn't open in the window, or count as something to share. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="pictures" ondragover={(e) => { e.preventDefault(); e.stopPropagation(); }} ondrop={(e) => { e.preventDefault(); e.stopPropagation(); }}>
  <input id="art-file" bind:this={picker} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onchange={() => { const f = picker?.files?.[0]; if (f) void open(into, f); if (picker) picker.value = ""; }} />
  {#if on}
    {@const f = on.frame}
    <h2>{of.is}</h2>
    <p class="soft">Drag it until it looks right.</p>
    <div class="stage">
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class={["frame", on.part]} style="width:{of.box[0]}px;height:{of.box[1]}px" role="group" aria-label="{of.is}. Drag or use the arrow keys to move it" tabindex="0" use:moves={f}>
        <img src={f.src} alt="" draggable="false" style="width:{f.w * f.scale}px;height:{f.h * f.scale}px;translate:{-f.crop.x * f.scale}px {-f.crop.y * f.scale}px" />
        {#if on.part !== "icon"}<b aria-hidden="true"><Called name={t?.name ?? ""} mark={t?.mark} /></b>{/if}
      </div>
    </div>
    <label class={["zoom", f.most <= 1.01 && "off"]}><span>Zoom</span><input type="range" min="1" max={f.most} step="0.01" disabled={f.most <= 1.01} value={f.zoom} oninput={(e) => f.zoomTo(+e.currentTarget.value)} /></label>
    <p class="err" role="alert">{bad}</p>
    <div class="do"><button class="btn" disabled={busy} onclick={save}>{busy ? "Saving" : "Save"}</button><button class="btn quiet" onclick={() => choose(on!.part)}>Pick another</button><button class="link" onclick={back}>Back</button></div>
  {:else}
    <h2>Pictures</h2>
    <p class="soft">What friends see for {t?.name || "this"}. Click one, or drop a picture on it.</p>
    <div class="all">
      {#each parts as p (p)}{@const s = shapes[p]}{@const has = now[p]}
        <div class={["one", p]}>
          <button class={["tile", over === p && "over", !has && p !== "cover" && "none"]} aria-label={has ? (p === "wordmark" ? "Replace the wordmark" : `Adjust the ${s.is.toLowerCase()}`) : `Add ${s.a}`} onclick={() => (has ? open(p, has) : choose(p))}
            ondragover={(e) => { e.preventDefault(); over = p; }} ondragleave={() => (over = "")} ondrop={(e) => { e.preventDefault(); drop(e, p); }}>
            {#if has}<img src={has} alt="" draggable="false" />{:else if p === "cover"}<Cover id={t?.id ?? ""} land={t?.land} name={t?.name} />{:else}<Icon name="plus" size={22} />{/if}
          </button>
          <div class="say"><b>{s.is}</b><small>{!has && p === "cover" ? (now.landscape ? "Cut from the landscape one" : "swif drew this one") : s.where}</small>
            <p>{#if has}<button class="link" onclick={() => choose(p)}>Replace</button>{#if p !== "wordmark"}<button class="link" onclick={() => open(p, has)}>Adjust</button>{/if}<button class="link" onclick={() => { bad = ""; void store.setArt(id, p, null); }}>Remove</button>{:else}<button class="link" onclick={() => choose(p)}>{p === "cover" ? "Use your own" : "Add one"}</button>{/if}</p></div>
        </div>
      {/each}
    </div>
    <p class="err" role="alert">{bad}</p>
  {/if}
</div>

<style>
  .pictures { display: flex; flex-direction: column; height: 100%; padding: 32px 34px 28px; }
  h2 { font-size: 40px; } .soft { margin-top: 8px; }
  .err { min-height: 22px; margin-top: 12px; }
  .all { flex: 1; display: grid; grid-template: "cover landscape wordmark wordmark" auto "cover banner banner icon" 1fr / 262px 180px 94px minmax(0, 1fr); gap: 20px 26px; margin-top: 24px; }
  .one.cover { grid-area: cover; } .one.landscape { grid-area: landscape; } .one.banner { grid-area: banner; } .one.icon { grid-area: icon; } .one.wordmark { grid-area: wordmark; }
  .say { margin-top: 12px; }
  .tile { position: relative; display: grid; place-items: center; width: 100%; overflow: hidden; border-radius: 14px; color: var(--text-2); background: var(--bg); transition: box-shadow 0.2s var(--ease); }
  .tile::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: 0 0 0 1px var(--line-strong) inset; }
  .tile:is(:hover, .over, :focus-visible)::after { box-shadow: 0 0 0 2px var(--cyan) inset; } .tile.none:hover { color: var(--cream); }
  .cover .tile { aspect-ratio: 3 / 4; } .landscape .tile { aspect-ratio: 4 / 3; } .banner .tile { aspect-ratio: 3; } .icon .tile { width: 104px; aspect-ratio: 1; border-radius: 22px; } .wordmark .tile { height: 104px; } .wordmark .tile > img { inset: 16px 20px; width: calc(100% - 40px); height: calc(100% - 32px); object-fit: contain; }
  .tile > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .say b { display: block; font: 600 15px/1.4 var(--body); } .say small { display: block; font-size: 13px; font-family: var(--body); color: var(--text-2); } .say p { display: flex; gap: 16px; margin-top: 2px; } .say .link { font-size: 14px; }
  .stage { flex: 1; display: grid; place-items: center; min-height: 0; margin: 18px 0 16px; }
  .frame { position: relative; overflow: hidden; border-radius: 14px; cursor: grab; touch-action: none; user-select: none; background: var(--bg); } .frame.icon { border-radius: 60px; } .frame:active { cursor: grabbing; }
  .frame::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; box-shadow: 0 0 0 1px var(--line-strong) inset; } .frame:focus-visible { outline: 2px solid var(--cyan); outline-offset: 4px; }
  .frame:not(.icon)::before { content: ""; position: absolute; z-index: 1; inset: 0; pointer-events: none; background: linear-gradient(0deg, rgba(5, 8, 14, 0.85), rgba(5, 8, 14, 0) 55%); }
  .frame img { position: absolute; top: 0; left: 0; max-width: none; pointer-events: none; }
  .frame b { position: absolute; z-index: 2; left: 18px; right: 16px; bottom: 15px; overflow: hidden; text-overflow: ellipsis; font: 400 32px/1 var(--head); letter-spacing: 0.002em; color: var(--cream); pointer-events: none; }
  .zoom { display: flex; align-items: center; justify-content: center; gap: 14px; color: var(--text-2); } .zoom input { width: 260px; accent-color: var(--cream); } .zoom.off { visibility: hidden; }
  .do { display: flex; align-items: center; gap: 12px; }
  @media (max-width: 720px) { .pictures { height: auto; padding: 24px 22px; } .all { display: flex; flex-direction: column; } .cover .tile { width: 200px; } .landscape .tile { width: 266px; } .frame { zoom: 0.5; } .frame:not(.banner) { zoom: 0.85; } }
</style>
