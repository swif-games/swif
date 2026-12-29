<script lang="ts">
  // One thing in the library, on a card of any shape. Its picture is never drawn bigger than it is: where it doesn't reach, its own colours carry on.
  import { fly } from "svelte/transition";
  import { people, type Item } from "../lib/data";
  import { fit } from "../lib/fit";
  import { foot, side, tint } from "../lib/edge";
  import { ms } from "../lib/motion";
  import { howLong } from "../lib/played";
  import { lineOf } from "../lib/rules";
  import { store } from "../lib/store.svelte";
  import { sign, tag as says_, wrong } from "../lib/suits.svelte";
  import Action from "./Action.svelte";
  import Avatar from "./Avatar.svelte";
  import Called from "./Called.svelte";
  import { picture } from "./Cover.svelte";
  import Faces from "./Faces.svelte";
  import Icon from "./Icon.svelte";
  import NightButton from "./NightButton.svelte";
  let { item: i, tag = "", top = false, one = false, area = "", nth = 0 }: { item: Item; tag?: string; /** The newest: larger, with its button always there. */ top?: boolean; /** The only one. */ one?: boolean; area?: string; nth?: number } = $props();
  let w = $state(0), h = $state(0), img = $state<HTMLImageElement>();
  /** The picture that came last, and its size. New each time one loads, so what's worked out from it is worked out again. */
  let ready = $state.raw({ src: "", w: 0, h: 0 });
  const r = $derived(h ? w / h : 0.75), has = $derived(i.pic ?? i.land);
  /** How tall its banner really is. Only asked when the card is taller than the smallest one swif takes. */
  let deep = $state(0);
  $effect(() => { const src = i.wide; if (!src || h <= 320 || r <= 2.6) return; const x = new Image(); x.onload = () => (deep = x.naturalHeight); x.src = src; return () => (x.onload = null); });
  type Form = "strip" | "beside" | "low" | "on";
  const form = $derived<Form>(i.wide && r > 2.6 && (h <= 320 || deep >= h) ? "strip" : i.wide && !has && w > 900 && h > 460 ? "low" : (one && w > 620) || (w > 900 && h > 460) ? "beside" : "on");
  /** The landscape one on a card that's wider than it's tall, and the tall one anywhere else. */
  const flat = $derived(!!i.land && (!i.pic || (form === "on" && r > 1.1))), own = $derived(flat ? i.land : i.pic);
  const src = $derived(form === "strip" || form === "low" ? i.wide! : own ?? picture(i.drawn ?? i.name));
  /** How big the picture may be: its own pixels, and never past what swif asks for. A drawing is sharp at any size. */
  const real = $derived(ready.src === src && ready.w && !src.startsWith("data:") ? [ready.w, ready.h] : [1e4, 1e4]);
  const box = $derived.by(() => {
    if (form === "strip") return [Math.min(w, 1200, real[0]), h];
    if (form === "low") { const x = Math.min(w, 1200, real[0]); return [x, x / 3.75]; }
    if (form === "beside") return flat ? [Math.min(h * 1.333, w * 0.6, real[0]), Math.min(h, real[1])] : [Math.min(own || h > 460 ? h * 0.75 : Math.min(h * 1.333, w * 0.5), real[0]), Math.min(h, real[1])];
    if (flat) return [Math.min(w, real[0]), Math.min(h, real[1])];
    return [own ? Math.min(w, 480, r > 1.2 ? h * 0.96 : 480, real[0]) : Math.min(w, h * 1.34), Math.min(h, real[1])];
  });
  const full = $derived(w - box[0] < 1);
  /** It fades into the card wherever it stops short. */
  const mask = $derived.by(() => {
    const l: string[] = [];
    if (form !== "beside" && !full) l.push(form === "on" ? (r < 1.35 ? "linear-gradient(90deg, transparent, rgb(0 0 0 / 0.35) 12%, rgb(0 0 0 / 0.8) 26%, #000 42%)" : "linear-gradient(90deg, transparent, rgb(0 0 0 / 0.35) 8%, rgb(0 0 0 / 0.8) 18%, #000 30%)") : "linear-gradient(90deg, transparent, #000 34%)");
    if (form !== "low" && box[1] < h - 1) l.push("linear-gradient(0deg, transparent, #000 30%)");
    return l.join(", ");
  });
  const under = $derived.by(() => {
    if (ready.src !== src || !img?.naturalWidth || !w) return "";
    if (form === "on") return full && box[1] >= h - 1 ? "" : `background:${side(img, box[0], box[1])}`;
    return `--t:${form === "low" ? foot(img) : tint(img)}`;
  });
  const up = "linear-gradient(0deg, rgb(5 8 14 / 0.94), rgb(5 8 14 / 0.66) 30%, rgb(5 8 14 / 0) 72%)";
  const shade = $derived.by(() => {
    if (form === "beside") return "none";
    if (form === "strip") return "linear-gradient(90deg, rgb(5 8 14 / 0.86), rgb(5 8 14 / 0.5) 34%, rgb(5 8 14 / 0) 62%), linear-gradient(0deg, rgb(5 8 14 / 0.62), rgb(5 8 14 / 0) 60%)";
    if (form === "low") return `linear-gradient(0deg, var(--t) ${h - box[1]}px, color-mix(in srgb, var(--t) 0%, transparent) ${h - box[1] + 120}px)`;
    if (full) return up;
    const [a, b] = r < 1.35 ? [0.26, 0.16] : [0.8, 0.62];
    return `linear-gradient(90deg, rgb(5 8 14 / ${a}), rgb(5 8 14 / ${b}) ${((w - box[0]) / w) * 70}%, rgb(5 8 14 / 0) ${((w - box[0] * 0.5) / w) * 100}%)${r < 1.35 ? `, ${up}` : ""}`;
  });
  const roomy = $derived(w > 420), pad = $derived(one && form !== "on" ? 56 : top ? (roomy ? 30 : 22) : roomy ? 26 : w < 190 ? 13 : 18);
  /** Where the words go: under or beside the picture. */
  const words = $derived(form === "beside" ? `left:${box[0] + pad}px;right:${pad}px;top:0;bottom:0;align-content:center` : `left:${pad}px;bottom:${pad - 4}px;right:${form === "on" && !full && r > 1.35 ? Math.min(box[0] * 0.62, w * 0.4) : pad}px`);
  const size = $derived(one && form !== "on" ? (h < 560 ? 84 : 104) : top || (h > 460 && roomy) ? (h < 560 ? 58 : 66) : roomy ? 42 : w < 190 ? 24 : 30);
  const wide = $derived(one && form !== "on" ? 400 : top || (h > 460 && roomy) ? 300 : r > 1.35 ? 230 : roomy ? 270 : 999);
  const live = $derived(store.liveOf(i)), line = $derived(i.line ? lineOf(i) : "");
  /** With room for a line, what it is. What's new in it is on its own page. */
  const says = $derived(top || (roomy && (r > 1.35 || h > 460)) ? line : "");
  /** Right after an update, that it was one. */
  const ago = $derived(live.when === "Just now" && live.v !== i.versions.at(-1)?.v ? "just updated" : live.when.toLowerCase());
  /** Made for something other than what you're holding. With room for one, that goes first, unless the other needs you. */
  const off = $derived(wrong(i)), both = $derived(w > 330), needs = $derived(["Your turn", "Waiting for approval"].includes(tag));
  /** Something to play with friends has a button to find a time for it, always bottom right. On a small one that leaves room for who, not when. */
  const plans = $derived(store.mayPlan(i)), tight = $derived(plans && !top && w < 240);
  /** Its line stands for the game, so whoever made it says "By". */
  const maker = $derived(i.first ?? i.by), by = $derived(maker === store.me ? "you" : store.nick(maker));
  /** A small one has no room for the word beside a longer time, and the smallest none for the time. */
  const time = $derived(tight && w < 150 ? "" : howLong(i.played?.min ?? 0)), hours = $derived(time && `${time}${tight && time.length > (w < 170 ? 6 : 8) && w < 200 ? "" : " played"}`);
  const here = $derived(store.inNow(i)), inIt = $derived(`${here.length > 2 ? `${here.length} friends are` : `${here.map((x) => people[x].name).join(" and ")} ${here.length > 1 ? "are" : "is"}`} in it now`);
</script>

<li class={[form, plans && "plans", top && "top", says && "says", one && "one"]} style={area && `grid-area:${area}`} bind:clientWidth={w} bind:clientHeight={h} in:fly={{ y: 14, duration: ms(480), delay: ms(Math.min(nth, 12) * 35), opacity: 0 }}>
  <button class="name" aria-label={i.name} onclick={() => store.go("item", i.id)}></button>
  <div class={["cover", here.length && "busy"]} style={under}>
    <img class="pic" {src} alt="" draggable="false" bind:this={img} onload={(e) => { const x = e.currentTarget as HTMLImageElement; ready = { src, w: x.naturalWidth, h: x.naturalHeight }; }} style="width:{w ? `${box[0]}px` : "100%"};height:{h ? `${box[1]}px` : "100%"};{form === "beside" ? "left:0" : "right:0"};{mask && `mask:${mask};mask-composite:intersect`}" />
    <span class="shade" style:background={shade}></span>
    {#if tag || off}<div class="tags">{#if tag && (!off || both || needs)}<span class="tag">{tag}</span>{/if}{#if off && (both || !needs)}<span class="tag for" title={says_[off]}><Icon name={sign[off]} size={14} /><span>{says_[off]}</span></span>{/if}</div>{/if}
    {#if here.length}<em title={inIt}><Faces who={here} size={26} max={2} /></em>{/if}
    {#if !says && line}<small class="sub"><span class={[line.length > 70 && "long"]}>{line}</span></small>{/if}
    <div class="in" style="{words};--l:{top ? 18 : 15}px">
      <div class="nm" style="max-width:{wide}px;--tall:{one ? 190 : top ? 130 : 84}px">{#if i.mark}<b><Called name={i.name} mark={i.mark} /></b>{:else}<b class="typed" use:fit={{ max: size, min: Math.min(size, top ? 34 : 21), lines: 2, lh: 0.98, text: `${i.name}${size}` }}>{i.name}</b>{/if}</div>
      {#if says}<p class="line">{says}</p>{/if}
      <p class="who"><Avatar who={maker} size={22} /><span title={people[maker].name}>{#if tight}{#if store.needsUpdate(i)}<i>update</i>{:else}By <b>{by}</b>{/if}{:else if plans && !top && w < 300 && store.needsUpdate(i)}<i>update waiting</i>{:else}By <b>{by}</b>, {#if store.needsUpdate(i)}<i>update waiting</i>{:else}{ago}{/if}{/if}</span>{#if hours}<span class="hours">{hours}</span>{/if}</p>
      {#if top || form === "beside"}<div class={top ? "act" : "act quick"}><Action item={i} size="lg" />{#if top && plans}<NightButton item={i} corner big wide={w > 430} />{/if}</div>{/if}
    </div>
  </div>
  {#if !top && form !== "beside"}<div class="quick at" style="left:{pad}px;right:{plans ? pad + 52 : pad}px;bottom:{pad - 2}px"><Action item={i} size="sm" /></div>{/if}
  {#if plans && !top}<div class="cal" style="right:{pad}px;bottom:{pad - 2}px"><NightButton item={i} corner /></div>{/if}
</li>

<style>
  li { position: relative; container-type: size; border-radius: 14px; } .top { border-radius: 18px; }
  .name { position: absolute; inset: 0; width: 100%; border-radius: inherit; outline: none; }
  .cover { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; --t: #0b111b; background: linear-gradient(100deg, var(--t) 30%, color-mix(in srgb, var(--t) 45%, #0b111b)); transition: transform 0.4s var(--ease), box-shadow 0.4s var(--ease); }
  .cover::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: 0 0 0 1px var(--line-strong) inset; }
  .pic { position: absolute; top: 0; object-fit: cover; object-position: 50% 40%; filter: saturate(0.88) brightness(0.92); } .strip .pic, .low .pic { object-position: 50% 50%; }
  .shade { position: absolute; inset: 0; }
  .in { position: absolute; display: grid; justify-items: start; transition: transform 0.35s var(--ease); }
  .nm { width: 100%; } .nm b { display: block; font: 400 30px/0.98 var(--head); letter-spacing: 0.002em; color: var(--cream); text-wrap: balance; } .typed { max-width: none; }
  .nm:has(.typed) { max-width: none !important; } .nm :global(img) { max-width: 100%; }
  .line { display: -webkit-box; max-width: 46ch; margin-top: 10px; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; font-size: var(--l); line-height: 1.42; color: var(--text-1); text-wrap: balance; } li:not(.top) .line { -webkit-line-clamp: 2; line-clamp: 2; }
  .who { display: flex; align-items: center; gap: 8px; max-width: 100%; margin-top: 10px; font-size: 14px; line-height: 1.4; color: var(--text-1); white-space: nowrap; } .who span { overflow: hidden; text-overflow: ellipsis; } .who b { font-weight: 600; color: var(--text); } .who i { font-style: normal; color: var(--cream); }
  /* On a line of its own from the edge, because it's the game's and not the maker's. */
  .who:has(.hours) { flex-wrap: wrap; align-content: center; row-gap: 2px; } .who:has(.hours) span:not(.hours) { flex: 1; min-width: 0; } .hours { flex: 0 0 100%; line-height: 18px; }
  .act { margin-top: 22px; pointer-events: auto; } .beside .in { grid-template-columns: minmax(0, 1fr); } .act.quick { position: absolute; top: 100%; }
  .beside:not(.top) .in { top: auto !important; bottom: 50% !important; translate: 0 50%; }
  .tags { position: absolute; z-index: 1; top: 12px; left: 12px; display: flex; gap: 6px; } .tag { background: rgba(5, 8, 14, 0.75); transition: opacity 0.14s; }
  .for { gap: 6px; padding-left: 7px; } @container (max-width: 210px) { .busy .for { padding: 0 6px; } .busy .for span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
  em { position: absolute; z-index: 2; top: 10px; right: 10px; padding: 3px; border-radius: 999px; background: rgba(5, 8, 14, 0.75); pointer-events: auto; } em :global(.faces) { display: flex; }
  .cal { position: absolute; z-index: 3; }
  .plans:not(.top, .beside) .who { box-sizing: border-box; min-height: 40px; margin-top: 4px; padding-right: 50px; } @media (max-width: 640px) { .plans:not(.top, .beside) .who { min-height: 44px; } }
  /* The hours under the name, and whoever made it level with the button, clear of the one that comes up under the mouse. */
  .plans:not(.top, .beside) .who:has(.hours) { row-gap: 8px; margin-top: 8px; padding-bottom: 9px; } .plans:not(.top, .beside) .hours { order: -1; } @media (max-width: 640px) { .plans:not(.top, .beside) .who:has(.hours) { padding-bottom: 11px; } }
  .plans .at :global(.btn) { height: 40px; }
  .top .act { display: flex; align-items: center; gap: 10px; }
  .quick { opacity: 0; pointer-events: none; transition: opacity 0.2s; } .at { position: absolute; display: flex; } .at :global(.btn) { flex: 1; max-width: 240px; } .says .at :global(.btn) { flex: none; min-width: 128px; }
  /* What it is, on a shade as deep as the words, while the mouse is on it. The cover is only the picture until then. */
  .sub { position: absolute; z-index: 1; inset: 0 0 auto; padding: 13px 12px 72px 16px; opacity: 0; background: linear-gradient(180deg, rgba(5, 8, 14, 0.9), rgba(5, 8, 14, 0.76) calc(100% - 92px), rgba(5, 8, 14, 0.42) calc(100% - 52px), rgba(5, 8, 14, 0)); transition: opacity 0.14s; }
  .sub span { display: -webkit-box; max-width: 250px; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; font: 400 16px/1.38 var(--body); color: var(--text-1); text-wrap: balance; transform: translateY(-4px); transition: transform 0.22s var(--ease); }
  .sub .long { font-size: 13.5px; -webkit-line-clamp: 4; line-clamp: 4; }
  .busy .sub { padding-top: 46px; } .busy .sub span { -webkit-line-clamp: 2; line-clamp: 2; } .busy .sub .long { -webkit-line-clamp: 3; line-clamp: 3; }
  @container (min-width: 230px) and (min-height: 300px) { .sub { padding: 16px 18px 92px 16px; } .sub span { font-size: 18px; } .sub .long { font-size: 15px; } .busy .sub { padding: 16px 80px 92px 16px; } .busy .sub span { -webkit-line-clamp: 3; line-clamp: 3; } }
  @container (max-height: 260px) { .sub span { font-size: 14px; -webkit-line-clamp: 2; line-clamp: 2; } .sub .long { font-size: 13px; -webkit-line-clamp: 3; line-clamp: 3; } }
  li:hover .cover, .name:focus-visible + .cover { transform: translateY(-3px); box-shadow: 0 0 0 1.5px rgba(143, 220, 240, 0.75), 0 0 34px -6px rgba(143, 220, 240, 0.4); }
  .name:focus-visible + .cover { box-shadow: 0 0 0 3px var(--bg), 0 0 0 5px var(--cyan); }
  /* A short wait, so a mouse on its way somewhere else sets nothing off. */
  @media (hover: hover) {
    li:is(:hover, :has(:focus-visible)) { --wait: 90ms; }
    li:is(:hover, :has(:focus-visible)) :is(.quick, .sub) { opacity: 1; } li:is(:hover, :has(:focus-visible)) .sub { transition-duration: 0.22s; } li:is(:hover, :has(:focus-visible)) .sub span { transform: none; }
    li:is(:hover, :has(:focus-visible)) .cover:has(.sub) .tag { opacity: 0; } li:not(.top, .beside):is(:hover, :has(:focus-visible)) .in { transform: translateY(-46px); }
    li.plans:not(.top, .beside):is(:hover, :has(:focus-visible)) .in { transform: translateY(-36px); }
    li:is(:hover, :has(:focus-visible)) .quick { pointer-events: auto; }
    .quick, .sub, .sub span, .tag, .in { transition-delay: var(--wait, 0s); }
  }
  @media (hover: none) { .quick, .sub { display: none; } }
</style>
