<script lang="ts" module>
  type Part = "icon" | "banner";
  /** Its shape, the fewest pixels that still look sharp, and the most that are any use. */
  const shapes = {
    icon: { is: "Icon", ratio: 1, least: 96, zoomed: 192, most: 512, box: 250 },
    banner: { is: "Banner", ratio: 3 / 2, least: 600, zoomed: 600, most: 1800, box: 414 },
  } as const;
</script>

<script lang="ts">
  // The group's own window, for whoever runs it: how it looks, who's in it, and for its owner, what it takes up.
  import { onMount, tick } from "svelte";
  import { emblems } from "../lib/emblems";
  import { people } from "../lib/data";
  import { fit } from "../lib/fit";
  import { Frame, moves, openPicture } from "../lib/frame.svelte";
  import { names, store, type GroupTab, type Role } from "../lib/store.svelte";
  import Avatar from "./Avatar.svelte";
  import Emblem from "./Emblem.svelte";
  import GroupArt from "./GroupArt.svelte";
  import Icon from "./Icon.svelte";
  import Tabs from "./Tabs.svelte";
  import Usage from "./Usage.svelte";
  const g = $derived(store.crew), size = $derived(g.members.length), size1 = $derived(size > 1 ? `${size} people` : "Just you");
  const tabs = $derived<{ id: GroupTab; name: string; icon: string }[]>([{ id: "look", name: "Look", icon: "pic" }, { id: "people", name: "People", icon: "people" }, ...(g.owner === store.me ? [{ id: "use" as const, name: "Usage", icon: "use" }] : [])]);
  const page = $derived.by<GroupTab>(() => { const want = store.sheet?.kind === "settings" ? store.sheet.tab : "look"; return tabs.find((t) => t.id === want)?.id ?? "look"; });
  const show = (tab: GroupTab) => { on?.close(); on = null; bad = ""; part = ""; store.sheet = { kind: "settings", tab }; };
  let title = $state(store.groupName), voice = $state(store.crew.voice ?? "");
  const now = $derived(title.trim());
  const taken = $derived(store.groups.some((x) => x.id !== g.id && x.name.toLowerCase() === now.toLowerCase()));
  const talks = $derived(!voice.trim() || /^(https:\/\/)?(www\.)?(discord\.gg|discord\.com)\/\S+$/.test(voice.trim()));
  const can: [Role, string, string][] = [["none", "Only open things", "They can open what's here, but not add to it."], ["ask", "Ask to share", "You say yes before anybody else sees it."], ["share", "Share freely", "What they share goes straight to the group."]];

  /** Which picture is being changed, and what's picked for it: "own", or the name of a drawn one. */
  let part = $state<Part | "">(""), pick = $state(""), on = $state.raw<Frame | null>(null);
  let bad = $state(""), over = $state<Part | "stage" | "">(""), busy = $state(false), stage = $state(0);
  let root = $state<HTMLElement>(), picker = $state<HTMLInputElement>();
  const own = $derived({ icon: g.icon, banner: g.wide }), drawn = $derived({ icon: g.emblem, banner: g.sky ?? g.emblem });
  const had = $derived(part ? (own[part] ? "own" : drawn[part]) : "");
  const shown = (p: Part) => (part === p ? { pic: pick === "own" ? own[p] : undefined, id: pick === "own" ? drawn[p] : pick } : { pic: own[p], id: p === "banner" && part === "icon" && pick !== "own" && !g.sky ? pick : drawn[p] });
  const icon = $derived(shown("icon")), banner = $derived(shown("banner"));
  const at = async (sel: string) => { await tick(); root?.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true }); };
  onMount(() => () => on?.close());
  $effect(() => { if (!on || !part || !stage) return; const s = shapes[part]; on.box = Math.max(120, Math.min(s.box, (stage - 24) * s.ratio)); });

  function change(p: Part) { on?.close(); on = null; bad = ""; part = p; pick = own[p] ? "own" : drawn[p]; void at("h3").then(() => root?.querySelector(".drawn [aria-checked=true]")?.scrollIntoView({ block: "nearest" })); }
  function out() { const was = part; on?.close(); on = null; bad = ""; part = ""; void at(`[data-part=${was}]`); }
  function back() { on?.close(); on = null; bad = ""; void at(".own"); }
  async function open(p: Part, from: File | string) {
    if (part !== p) change(p);
    bad = "";
    const s = shapes[p], o = await openPicture(from).catch((e: Error) => void (bad = e.message));
    if (!o || !root) return;
    const high = Math.round(s.least / s.ratio);
    // One already in use may have been cut to the smallest it can be, and rounding must not turn it away.
    if (Math.min(o.w, o.h * s.ratio) / s.least < 0.99) { if (o.file) URL.revokeObjectURL(o.src); return void (bad = `That one is ${o.w} by ${o.h}, so it would look blurry. Use one at least ${s.least} by ${high}.`); }
    on?.close(); on = new Frame(o, { ...s, least: s.zoomed }); void at(".stage");
  }
  async function save() {
    if (!part || busy || (!on && pick === had)) return;
    busy = true; bad = "";
    const p = part, k = p === "icon" ? "icon" : "wide";
    try {
      let to: Record<string, unknown> = p === "icon" ? { emblem: pick, icon: null } : { sky: pick, wide: null };
      if (on) {
        const f = await on.cut("image/png", "image/webp"); // The chat pictures can't read a WebP.
        if (!f) throw new Error("That didn't work. Try again.");
        to = { [k]: await store.sendArt(p === "icon" ? "icon" : "top", f) };
        // Fetched first, so it changes everywhere at once instead of blinking.
        const i = new Image(); i.src = to[k] as string; await i.decode().catch(() => {});
      }
      if (await store.do("group.edit", { group: g.id, ...to })) out();
    } catch (e) { bad = (e as Error).message; } finally { busy = false; }
  }
  function drop(e: DragEvent, p: Part) { e.preventDefault(); e.stopPropagation(); over = ""; const f = e.dataTransfer?.files[0]; if (f) void open(p, f); }
  const choices = $derived(part ? [...(own[part] ? ["own"] : []), ...Object.keys(emblems)] : []);
  /** Arrow keys go round the drawn ones as they're laid out. */
  function keys(e: KeyboardEvent) {
    const each = [...(e.currentTarget as HTMLElement).children] as HTMLElement[], wide = each.filter((b) => b.offsetTop === each[0].offsetTop).length;
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -wide, ArrowDown: wide }[e.key];
    if (!by) return;
    e.preventDefault();
    const n = choices.indexOf(pick) + by;
    if (choices[n] === undefined) return;
    pick = choices[n]; each[n].focus({ preventScroll: true }); each[n].scrollIntoView({ block: "nearest" });
  }
</script>

{#snippet moved(f: Frame, w: number)}{@const k = w / f.crop.w}<img class="moved" src={f.src} alt="" draggable="false" style="width:{f.w * k}px;height:{f.h * k}px;translate:{-f.crop.x * k}px {-f.crop.y * k}px" />{/snippet}

{#snippet top(size: number)}<span class="pic"><GroupArt wide={banner.pic} sky={banner.id} high={165} /></span>
  <span class="called"><b use:fit={{ max: size, min: 20, lines: 3, lh: 1.05, text: now || store.groupName }}>{now || store.groupName}</b>{size1}</span>{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="group" bind:this={root} onkeydown={(e) => { if (e.key !== "Escape" || !part) return; e.stopPropagation(); if (on) back(); else out(); }}
  ondragover={(e) => { e.preventDefault(); e.stopPropagation(); if (part) over = "stage"; }} ondragleave={(e) => { if (!root?.contains(e.relatedTarget as Node | null)) over = ""; }}
  ondrop={(e) => { if (part) return drop(e, part); e.preventDefault(); e.stopPropagation(); over = ""; }}>
  <input id="group-file" bind:this={picker} type="file" accept="image/*" hidden onchange={() => { const f = picker?.files?.[0]; if (f && part) void open(part, f); if (picker) picker.value = ""; }} />
  <Tabs title="Group settings" {tabs} at={page} {show} whole={!!part}>
    {#if page === "use"}<Usage group={g.id} />
    {:else if page === "people"}
      <h3 tabindex="-1">People</h3>
      <div class="crew"><span class="pile">{#each g.members.slice(0, 3) as w (w)}<Avatar who={w} size={44} />{/each}</span><p><b>{size1}</b>{size > 3 ? `${g.members.slice(0, 2).map((w) => people[w].name).join(", ")} and ${size - 2} others` : size > 1 ? names(g.members) : "Nobody else is here yet"}</p>
        {#if size > 1}<button class="btn sm quiet" onclick={() => (store.sheet = { kind: "friends" })}>See everyone</button>{/if}<button class="btn sm" onclick={() => (store.sheet = { kind: "invite" })}>Invite friends</button></div>
      <section><h4 id="new-can">New people can</h4><div class="pick big three" role="group" aria-labelledby="new-can">{#each can as [r, label, says] (r)}<button class={[g.start === r && "on"]} aria-pressed={g.start === r} onclick={() => void store.do("group.edit", { group: g.id, start: r })}><b>{label}</b>{says}</button>{/each}</div>{#if size > 1}<p class="soft">People already here stay as they are.</p>{/if}</section>
      <section><form onsubmit={(e) => { e.preventDefault(); if (talks) void store.do("group.edit", { group: g.id, voice: voice.trim() }, voice.trim() ? "Everyone can see the Discord link now" : "The Discord link is gone"); }}>
        <label for="voice">Discord invite link</label><div class="row"><input id="voice" class="field" placeholder="discord.gg/your-invite" autocomplete="off" bind:value={voice} />{#if voice.trim() !== (g.voice ?? "")}<button class="btn" disabled={!talks}>{voice.trim() ? "Save" : "Remove"}</button>{/if}</div>
        <p class="soft">Adds Open Discord to everyone's side menu.</p></form></section>
    {:else if !part}
      <h3 tabindex="-1">Look</h3>
      <form onsubmit={(e) => { e.preventDefault(); if (now && !taken && now !== g.name) void store.do("group.edit", { group: g.id, name: now }, `It's ${now} now`); }}>
        <label for="group-title">Name</label><div class="row"><input id="group-title" class="field" maxlength="48" autocomplete="off" bind:value={title} />{#if now !== g.name}<button class="btn" disabled={!now || taken}>Save</button>{/if}</div>
        {#if taken}<p class="soft" role="status">You already have a group called {now}.</p>{:else if title.length >= 48}<p class="soft" role="status">That's as long as a name can be.</p>{/if}</form>
      <div class="pics">
        <div><button class={["top", over === "banner" && "over"]} data-part="banner" aria-label="Change the banner" title="Change the banner" onclick={() => change("banner")}
          ondragover={(e) => { e.preventDefault(); e.stopPropagation(); over = "banner"; }} ondrop={(e) => drop(e, "banner")}>{@render top(42)}<i><Icon name="cam" size={16} /></i></button><p><b>Banner</b>Across the top of everyone's side menu</p></div>
        <div><button class={["tile", over === "icon" && "over"]} data-part="icon" aria-label="Change the icon" title="Change the icon" onclick={() => change("icon")}
          ondragover={(e) => { e.preventDefault(); e.stopPropagation(); over = "icon"; }} ondrop={(e) => drop(e, "icon")}><Emblem id={icon.id} pic={icon.pic} size={120} /><i><Icon name="cam" size={16} /></i></button><p><b>Icon</b>On invites, and beside your other groups</p></div>
      </div>
    {:else}
      <div class="your"><h3 tabindex="-1">{shapes[part].is}</h3>
      {#if on}
        {@const f = on}
        <p class="soft">Drag it until it looks right.</p>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class={["stage", part, over === "stage" && "over"]} bind:clientHeight={stage} role="group" aria-label="{shapes[part].is}. Drag or use the arrow keys to move it" tabindex="0" use:moves={f}>
          <div class="hole" style="width:{f.box}px;height:{f.box / shapes[part].ratio}px">{@render moved(f, f.box)}</div></div>
        <label class={["zoom", f.most <= 1.01 && "off"]}><span>Zoom</span><input type="range" min="1" max={f.most} step="0.01" disabled={f.most <= 1.01} value={f.zoom} oninput={(e) => f.zoomTo(+e.currentTarget.value)} /></label>
        <p class="err" role="alert">{bad}</p>
        <div class="do"><button class="btn" onclick={save}>{busy ? "Saving" : "Save"}</button><button class="btn quiet" onclick={() => picker?.click()}>Pick another</button><button class="link" onclick={back}>Back</button></div>
      {:else}
        <div class={["duo", part]}>
          <div class="mine">{#if part === "banner"}<div class={["top", over === "stage" && "over"]}>{@render top(34)}</div>{:else}<div class={["tile", over === "stage" && "over"]}><Emblem id={icon.id} pic={icon.pic} size={180} /></div>{/if}
            <div class="ways"><button class="btn quiet own" onclick={() => picker?.click()}>Use your own</button>{#if bad}<p class="err" role="alert">{bad}</p>{:else if pick === "own" && own[part]}<button class="link" onclick={() => open(part as Part, own[part as Part]!)}>Adjust this one</button>{:else}<p class="soft drops">You can drop it here too.</p>{/if}</div></div>
          <div class="drawn"><p class="soft" id="drawn-ones">Or pick one of these</p>
            <div class="set" role="radiogroup" tabindex="-1" aria-labelledby="drawn-ones" onkeydown={keys}>
              {#each choices as c (c)}<button role="radio" aria-checked={pick === c} aria-label="{c === 'own' ? 'Your own' : emblems[c][0]}{c === had ? ', the one you have now' : ''}" class={[c === had && "had"]} tabindex={pick === c ? 0 : -1} onclick={() => { pick = c; bad = ""; }}>{#if part === "icon"}<Emblem id={c} pic={c === "own" ? own.icon : undefined} size={64} />{:else}<span class="pic"><GroupArt wide={c === "own" ? own.banner : undefined} sky={c} high={165} /></span>{/if}</button>{/each}
            </div></div>
          <div class="do"><button class="btn" disabled={pick === had} onclick={save}>{busy ? "Saving" : "Save"}</button><button class="link" onclick={out}>Back</button></div>
        </div>
      {/if}</div>
    {/if}
  </Tabs>
</div>

<style>
  .group { height: 100%; }
  h3 { font: 400 34px/1.1 var(--head); color: var(--cream); padding-right: 40px; } h3:focus { outline: none; } h4 { margin: 0; font: 600 15px/1.4 var(--body); color: var(--text); }
  form { display: grid; gap: 8px; } label:not(.zoom) { font: 600 15px/1.4 var(--body); color: var(--text); } .row { gap: 8px; } .row .btn { min-width: 0; height: 46px; }
  section { display: grid; gap: 10px; padding-top: 20px; border-top: 1px solid var(--line); }
  .pic { position: relative; isolation: isolate; display: block; width: 100%; height: 100%; overflow: hidden; }
  .moved { position: absolute; top: 0; left: 0; max-width: none; pointer-events: none; }
  .pics { display: grid; grid-template-columns: 360px 120px; gap: 24px; } .pics p { margin-top: 10px; font: 13px/1.4 var(--body); color: var(--text-2); } .pics p b { display: block; font: 600 15px/1.4 var(--body); color: var(--text); }
  /* The banner, with the shade and the name that the side menu puts over it. */
  .top { position: relative; display: block; width: 100%; aspect-ratio: 3 / 2; overflow: hidden; border-radius: 14px; background: var(--rail); }
  .top::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(0deg, var(--rail), rgba(13, 27, 43, 0.78) 26%, rgba(13, 27, 43, 0) 68%); box-shadow: 0 0 0 1px var(--line-strong) inset; transition: box-shadow 0.2s var(--ease); pointer-events: none; }
  .top:is(.over, button:hover, :focus-visible)::after { box-shadow: 0 0 0 2px var(--cyan) inset; } .top:focus-visible { outline: none; }
  .called { position: absolute; z-index: 1; left: 22px; right: 58px; bottom: 16px; font-size: 13px; } .called b { display: block; margin-bottom: 4px; font: 400 42px/1.05 var(--head); letter-spacing: 0.002em; color: var(--cream); overflow-wrap: anywhere; } .mine .called { left: 18px; right: 18px; bottom: 14px; }
  .tile { position: relative; display: block; width: fit-content; border-radius: 30%; transition: box-shadow 0.2s var(--ease); } .tile:is(.over, button:hover, :focus-visible) { outline: none; box-shadow: 0 0 0 3px var(--bg-raised), 0 0 0 5px var(--cyan); }
  .pics i { position: absolute; z-index: 2; right: 12px; bottom: 12px; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; color: var(--ink); background: var(--cream); transition: scale 0.2s var(--ease); } .pics button:hover i { scale: 1.1; } .tile i { right: -6px; bottom: -6px; box-shadow: 0 0 0 3px var(--bg-raised); }
  .crew { display: flex; align-items: center; gap: 10px; } .crew p { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--body); color: var(--text-2); } .crew b { display: block; font: 600 15px/1.4 var(--body); color: var(--text); } .crew .btn { flex: none; }
  .pile { display: flex; margin-right: 6px; } .pile :global(.avatar) { border-radius: 50%; box-shadow: 0 0 0 3px var(--bg-raised); } .pile :global(.avatar + .avatar) { margin-left: -12px; }
  .three { grid-template-columns: repeat(3, 1fr); } .three button { padding: 13px 14px 15px; font: 13px/1.4 var(--body); } .three b { margin-bottom: 4px; font: 600 15px/1.4 var(--body); white-space: nowrap; } section .soft { font-size: 13px; }
  .your { display: flex; flex-direction: column; padding: 28px 34px; } h3 + .soft { margin-top: 8px; }
  .duo { flex: 1; display: grid; grid-template: "mine drawn" minmax(0, 1fr) "do drawn" auto / 180px minmax(0, 1fr); gap: 0 30px; min-height: 0; margin-top: 20px; } .duo.banner { grid-template-columns: 240px minmax(0, 1fr); }
  .mine { grid-area: mine; display: grid; align-content: start; gap: 18px; } .ways { display: grid; gap: 8px; justify-items: center; text-align: center; } .own { width: 100%; } .duo .do { grid-area: do; }
  .drawn { grid-area: drawn; display: flex; flex-direction: column; margin: 0 -34px -28px 0; }
  /* It runs off the bottom, so it's plain there are more. */
  .set { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(4, 1fr); align-content: start; gap: 14px; margin: 6px 0 0 -6px; padding: 8px 26px 34px 6px; overflow-y: auto; mask: linear-gradient(transparent, #000 3px, #000 calc(100% - 44px), transparent); scroll-padding: 12px 0 44px; } .banner .set { grid-template-columns: 1fr 1fr; }
  .set button { position: relative; aspect-ratio: 1; border-radius: 30%; transition: scale 0.2s var(--ease); } .set button > :global(:is(svg, img)) { width: 100%; height: 100%; } .banner .set button { aspect-ratio: 3 / 2; border-radius: 12px; } .set .pic { border-radius: 12px; } .set button:hover { scale: 1.04; }
  .set button::before { content: ""; position: absolute; z-index: 1; inset: -5px; border-radius: 34%; } .banner .set button::before { border-radius: 16px; } .set .had::before { box-shadow: 0 0 0 2px rgba(246, 241, 217, 0.3) inset; } .set [aria-checked="true"]::before { box-shadow: 0 0 0 2.5px var(--cream) inset; } .set button:focus-visible { outline: none; } .set button:focus-visible::before { box-shadow: 0 0 0 2.5px var(--cyan) inset; }
  .stage { position: relative; flex: 1; display: grid; place-items: center; min-height: 0; margin: 14px 0 16px; overflow: hidden; border-radius: 14px; cursor: grab; touch-action: none; user-select: none; background: var(--bg); } .stage:active { cursor: grabbing; } .stage:focus-visible { outline: none; }
  .hole { position: relative; } /* What's inside is kept. The rest of the picture stays in sight, dimmed. */
  .hole::after { content: ""; position: absolute; inset: 0; border-radius: 12px; pointer-events: none; box-shadow: 0 0 0 2px var(--cream), 0 0 0 999px rgba(5, 8, 14, 0.72); } .icon .hole::after { border-radius: 30%; } .stage:is(:focus-visible, .over) .hole::after { box-shadow: 0 0 0 3px var(--cyan), 0 0 0 999px rgba(5, 8, 14, 0.72); }
  .zoom { display: flex; align-items: center; justify-content: center; gap: 14px; color: var(--text-2); } .zoom input { width: 260px; accent-color: var(--cream); } .zoom.off { visibility: hidden; } .stage ~ .err { min-height: 21px; margin: 6px 0; }
  .do { display: flex; align-items: center; gap: 14px; }
  @media (hover: none), (max-width: 640px) { .drops { display: none; } }
  @media (max-width: 640px) {
    .pics { grid-template-columns: minmax(0, 1fr); gap: 20px; } .pics > div:last-child { display: flex; align-items: center; gap: 22px; } .crew { flex-wrap: wrap; } .crew p { flex: 1 0 60%; } .crew .btn { flex: 1; } .three { grid-template-columns: minmax(0, 1fr); }
    .your { padding: 20px; } .duo, .duo.banner { grid-template: "mine" auto "drawn" minmax(0, 1fr) "do" auto / minmax(0, 1fr); gap: 12px; margin-top: 12px; } .mine { grid-template-columns: 110px minmax(0, 1fr); align-items: center; } .mine .tile > :global(:is(svg, img)) { width: 84px; height: 84px; } .mine .called { display: none; } .ways { justify-items: start; text-align: left; } .own { width: auto; } .drawn { margin: 0 -20px 0 0; }
  }
</style>
