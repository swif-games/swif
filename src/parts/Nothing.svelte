<script lang="ts">
  // A library with nothing in it yet, in the group's own colour: what to do first, or your games from other groups to pick from.
  import { emblems } from "../lib/emblems";
  import { fit } from "../lib/fit";
  import { ground } from "../lib/edge";
  import { store } from "../lib/store.svelte";
  import Cover from "./Cover.svelte";
  import Emblem from "./Emblem.svelte";
  import Icon from "./Icon.svelte";
  let { high }: { high: number } = $props();
  const crew = $derived(store.crew), yours = $derived(store.bringUp && !store.items.length ? store.elsewhere : []), n = $derived(yours.length), only = $derived(n === 1 ? yours[0] : undefined);
  const drawing = $derived((emblems[crew.emblem] ?? emblems.hut)[1]);
  /** The drawing without the square and the light behind it. */
  const mark = $derived(drawing.replace(/^<rect[^>]*>\s*<circle[^>]*>/, ""));
  let from = $state({ icon: "", c: "", most: 0 });
  const color = $derived(crew.icon ? (from.icon === crew.icon ? from.c : "#17344c") : (/fill="(#[0-9a-f]{3,6})"/i.exec(drawing)?.[1] ?? "#17344c"));
  const seen = (e: Event) => { const i = e.currentTarget as HTMLImageElement; from = { icon: crew.icon!, c: ground(i), most: i.naturalWidth }; };
  /** Sent by your AI, and waiting for your yes. */
  const sent = $derived(store.items.length ? [] : store.sentIn(store.group));
  let picked = $state<string[]>([]), busy = $state(false);
  const on = $derived(picked.filter((id) => yours.some((x) => x.i.id === id))), asks = $derived(store.mustAsk && store.room.length > 0);
  const flip = (id: string) => (picked = on.includes(id) ? on.filter((x) => x !== id) : [...on, id]);
  async function add(ids: string[]) { busy = true; await store.addHere(ids); busy = false; }
  const label = (n: number) => (asks ? (n > 1 ? `Ask to add ${n}` : "Ask to add") : n > 1 ? `Add ${n} to ${store.groupName}` : `Add to ${store.groupName}`);
  const kind = $derived(store.callThem === "apps" ? "apps" : "games"), stays = $derived(store.callThem === "apps" ? "saves" : "scores");
  /** Once there are more than fit, the row slides. */
  let row = $state<HTMLElement>(), before = $state(false), after = $state(false);
  const look = () => { if (!row) return; before = row.scrollLeft > 4; after = row.scrollLeft + row.clientWidth < row.scrollWidth - 4; };
  $effect(() => { void n; if (!row) return; const o = new ResizeObserver(look); o.observe(row); return () => o.disconnect(); });
  const slide = (by: number) => row?.scrollBy({ left: by * row.clientWidth * 0.8, behavior: "smooth" });
</script>

{#snippet other()}<button class="btn lg quiet" onclick={() => store.openShare()}>Share something new</button><button class="link" onclick={() => store.putAway()}>Not now</button>{/snippet}
{#snippet tile({ i, g }: (typeof yours)[number])}<Cover id={i.id} /><span class="foot"><b>{i.name}</b><span class="gem"><Emblem id={g.emblem} pic={g.icon} size={18} /><span>{g.name}</span></span></span>{/snippet}

<section class={["blank", !n ? "plain" : only ? "just1" : n < 4 ? "some" : "many"]} style="--c:{color};{high && `--high:${high}px`}">
  <div class="sky"><i></i><i></i><i></i></div>
  {#if crew.icon}<img class="mark own" src={crew.icon} alt="" draggable="false" onload={seen} style="--most:{from.most || 96}px" />{:else}<svg class="mark" viewBox="0 0 40 40" aria-hidden="true">{@html mark}</svg>{/if}
  <div class="words">
    <h2 class="hi" use:fit={{ max: n > 1 && n < 4 ? 72 : n ? (high < 660 ? 72 : 88) : 96, min: 40, lines: 2, lh: 0.92, text: store.groupName }}>{store.groupName}</h2>
    {#if n}<h3>{only ? `Share ${only.i.name} here too?` : `Share your ${kind}?`}</h3>
      <p>Nothing to open here yet{only ? "" : `, and you have ${n} in other groups`}. Your updates reach {only ? "both groups" : "every group"}, and {only ? (only.i.kind === "Game" ? "scores" : "saves") : stays} stay separate.</p>
      {#if only}<div class="acts"><button class="btn lg" disabled={busy} onclick={() => add([only.i.id])}>{label(1)}</button>{@render other()}</div>{/if}
    {:else}
      <p>{sent.length ? `${sent.length > 1 ? `${sent.length} apps are` : `${sent[0].name} is`} ready to look over. Nobody else can open ${sent.length > 1 ? "them" : "it"} yet.` : store.items.length ? "Nothing is shared with everyone yet." : `Nothing to open yet${store.runs && !store.room.length ? ", and it's just you so far" : ""}. ${store.mayShare ? "Have your AI add a game or an app, or paste a link to one." : "Add something you'd like to the wish list below."}`}</p>
      <div class="acts">{#if sent.length}<button class="btn lg" onclick={() => store.carryOn(sent[0])}>Look it over</button>{/if}{#if store.runs && !store.room.length}<button class={["btn lg", sent.length > 0 && "quiet"]} onclick={() => (store.sheet = { kind: "invite" })}>Invite friends</button>{/if}{#if store.mayShare && !sent.length}<button class="btn lg quiet" onclick={() => store.openShare()}>{store.items.length ? "Share something" : "Share the first one"}</button>{/if}</div>
    {/if}
  </div>
  {#if only}<div class="tile big">{@render tile(only)}</div>
  {:else if n}<div class="picks">
    <div class="wrap"><div class={["slide", before && "before", after && "after"]} bind:this={row} onscroll={look}>{#each yours as x (x.i.id)}<button class={["tile", on.includes(x.i.id) && "on"]} aria-pressed={on.includes(x.i.id)} aria-label={x.i.name} onclick={() => flip(x.i.id)}>{@render tile(x)}<span class="dot"><Icon name="check" size={16} /></span></button>{/each}</div>
      {#if before}<button class="more back" aria-label="Earlier ones" onclick={() => slide(-1)}><Icon name="right" size={20} /></button>{/if}{#if after}<button class="more" aria-label="More of them" onclick={() => slide(1)}><Icon name="right" size={20} /></button>{/if}</div>
    <div class="acts">{@render other()}<span class="gap"></span><button class="link all" onclick={() => (picked = on.length ? [] : yours.map((x) => x.i.id))}>{on.length ? "Clear" : `Pick all ${n}`}</button><button class="btn lg go" disabled={!on.length || busy} onclick={() => add(on)}>{label(on.length)}</button></div>
  </div>{/if}
</section>

<style>
  .blank { --p: 40px; --deep: color-mix(in srgb, var(--c) 14%, var(--bg)); position: relative; display: grid; align-content: end; gap: 22px 44px; min-height: var(--high, 560px); padding: var(--p); overflow: hidden; border-radius: 18px; background: linear-gradient(180deg, color-mix(in srgb, var(--c) 66%, var(--bg)), color-mix(in srgb, var(--c) 54%, var(--bg)) 50%, var(--deep)); transition: background 0.3s; }
  .blank::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: 0 0 0 1px var(--line-strong) inset; pointer-events: none; }
  /* Where the group's icon sits, how big it is, and the light round it. */
  .plain { --s: min(calc(var(--high, 560px) * 0.46), 340px); --x: calc(100% - min(26%, 300px)); --y: 46%; } .just1 { --s: min(calc(var(--high, 560px) * 0.25), 210px); --x: calc(40px + var(--s) * 0.6); --y: 27%; }
  .some { --s: min(calc(var(--high, 560px) * 0.25), 210px); --x: calc(100% - min(30%, 322px)); --y: 23.5%; } .many { --s: min(calc(var(--high, 560px) * 0.27), 210px); --x: calc(100% - 190px); --y: 24%; }
  .sky { position: absolute; inset: 0; background: linear-gradient(180deg, transparent 30%, var(--deep)), radial-gradient(circle 760px at var(--x) var(--y), color-mix(in srgb, var(--c) 84%, #fff), color-mix(in srgb, var(--c) 50%, transparent) 45%, transparent); }
  .sky i { position: absolute; left: var(--x); top: var(--y); width: calc(var(--s) * var(--k)); aspect-ratio: 1; border-radius: 50%; translate: -50% -50%; background: rgba(255, 255, 255, 0.035); } .sky i:nth-child(1) { --k: 2.67; } .sky i:nth-child(2) { --k: 2.01; } .sky i:nth-child(3) { --k: 1.46; }
  .sky { z-index: 0; } .blank > :not(.sky, .mark) { position: relative; z-index: 1; }
  .mark { position: absolute; left: var(--x); top: var(--y); width: calc(var(--s) * 1.24); height: calc(var(--s) * 1.24); translate: -50% -50%; } .own { width: min(var(--s), var(--most)); height: auto; aspect-ratio: 1; object-fit: cover; border-radius: 24%; }
  .hi { line-height: 0.92; color: var(--cream); } h3 { margin-top: 24px; font-size: 33px; line-height: 1.05; color: var(--cream); } p { max-width: 44ch; margin-top: 14px; font-size: 17px; line-height: 1.45; color: var(--text-1); text-wrap: balance; } h3 + p { margin-top: 8px; }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; margin-top: 26px; } .link { white-space: nowrap; color: var(--text-1); } .gap { flex: 1; } .all { min-width: 74px; text-align: right; } .go { min-width: 214px; font-variant-numeric: tabular-nums; }
  .plain .words { max-width: 560px; } .many p { max-width: none; }
  .tile { position: relative; flex: none; overflow: hidden; width: var(--w); aspect-ratio: 3 / 4; border-radius: 14px; background: var(--bg-raised); } .tile::after { content: ""; position: absolute; z-index: 2; inset: 0; border-radius: inherit; box-shadow: 0 0 0 1px var(--line-strong) inset; pointer-events: none; transition: box-shadow 0.15s; }
  button.tile:hover::after { box-shadow: 0 0 0 1.5px rgba(143, 220, 240, 0.75) inset; } .tile.on::after, button.tile.on:hover::after { box-shadow: 0 0 0 2.5px var(--cream) inset; } .tile:focus-visible { outline-offset: -4px; }
  .foot { position: absolute; z-index: 1; inset: auto 0 0; display: grid; justify-items: start; padding: 64px 12px 12px 14px; background: linear-gradient(0deg, rgba(5, 8, 14, 0.94), rgba(5, 8, 14, 0.62) 55%, rgba(5, 8, 14, 0)); } .foot b { display: -webkit-box; max-width: 100%; margin-bottom: 5px; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; font: 400 24px/1.05 var(--head); color: var(--cream); }
  .gem { display: inline-flex; align-items: center; gap: 7px; max-width: 100%; white-space: nowrap; font: 13px/1.4 var(--body); color: var(--text-1); } .gem span { overflow: hidden; text-overflow: ellipsis; }
  .dot { position: absolute; z-index: 3; top: 10px; right: 10px; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; color: transparent; background: rgba(5, 8, 14, 0.6); box-shadow: 0 0 0 1.5px rgba(246, 241, 217, 0.7) inset; } .on .dot { color: var(--ink); background: var(--cream); }
  .wrap { position: relative; } .slide { display: flex; gap: 12px; overflow-x: auto; scrollbar-width: none; border-radius: 14px; --l: 0px; --r: 0px; } .before { --l: 70px; } .after { --r: 70px; } .before, .after { mask-image: linear-gradient(90deg, rgba(0, 0, 0, 0.12), #000 var(--l), #000 calc(100% - var(--r)), rgba(0, 0, 0, 0.12)); }
  .after:not(.before) { mask-image: linear-gradient(90deg, #000 calc(100% - var(--r)), rgba(0, 0, 0, 0.12)); } .before:not(.after) { mask-image: linear-gradient(90deg, rgba(0, 0, 0, 0.12), #000 var(--l)); }
  .more { position: absolute; z-index: 4; right: -14px; top: 50%; translate: 0 -50%; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; color: var(--cream); background: var(--bg-hover); box-shadow: 0 0 0 1px var(--line-strong) inset, 0 10px 30px -8px #000; } .back { right: auto; left: -14px; rotate: 180deg; }
  .many { --w: 186px; } .many .picks .acts { margin-top: 24px; }
  .some { --w: clamp(130px, 13vw, 190px); grid-template-columns: minmax(0, 1fr) auto; align-items: end; } .some .picks { display: contents; } .some .picks > * { position: relative; z-index: 1; } .some .picks .acts { grid-column: 1 / -1; margin-top: 4px; }
  .just1 { --w: min(390px, 21vw, calc((var(--high, 560px) - 80px) * 0.51)); grid-template-columns: minmax(0, 1fr) auto; align-items: end; }
  .just1 .btn { min-width: 0; padding: 0 24px; }
  @media (max-height: 760px) { .blank { --p: 32px; } .many { --w: 156px; gap: 18px; } h3 { margin-top: 18px; } .many .picks .acts { margin-top: 18px; } }
  @media (max-width: 1020px) { .some { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 760px) { .blank { --p: 22px; --s: 120px; --x: calc(100% - 92px); --y: 96px; min-height: 420px; padding-top: 200px; } .just1 { grid-template-columns: minmax(0, 1fr); } .just1 .big { display: none; } .some, .many { --w: 138px; } h3 { font-size: 28px; } .gap { display: none; } .acts .btn { flex: 1 0 100%; } .more { display: none; } }
</style>
