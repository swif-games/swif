<script lang="ts">
  // The window something opens in: the app itself, on an address of its own, plus a strip saying what it may use.
  import { untrack } from "svelte";
  import { fade, scale } from "svelte/transition";
  import { ms } from "../lib/motion";
  import { capName, people, type Item } from "../lib/data";
  import { allHosts } from "../lib/rules";
  import { store } from "../lib/store.svelte";
  import AppIcon from "./AppIcon.svelte";
  import Icon from "./Icon.svelte";
  import { focusIn } from "../lib/focus";
  import { hold, reachable, tall as slim } from "../lib/suits.svelte";
  import Code from "./Code.svelte";
  import Cover from "./Cover.svelte";
  /** What you made, before anybody else has it. */
  const draft = $derived.by(() => {
    const d = store.running === "draft" ? store.draft : null;
    return d ? ({ id: "draft", name: d.name || "Untitled", kind: d.kind, by: store.me, line: "", about: "", addr: "", host: { on: "here" }, suits: d.fits ?? d.suits, caps: [...(allHosts(d).length ? [{ k: "net" as const, text: "" }] : []), ...d.caps], hosts: allHosts(d), pic: d.pic ?? (d.of ? store.find(d.of)?.pic : undefined), icon: d.icon ?? (d.of ? store.find(d.of)?.icon : undefined), versions: [], notes: [], made: 0 } as Item) : undefined;
  });
  const i = $derived(draft ?? (store.running ? store.find(store.running) : undefined));
  /** Made for a phone, so it keeps that shape, with a way to get it on one beside it. */
  const tall = $derived(slim(i)), scan = $derived(tall && hold() === "computer" && reachable && !store.nomail && !store.tryV && i!.id !== "draft");
  const caps = $derived(!i ? [] : i.id === "draft" ? i.caps : store.built(i).caps);
  let frame = $state<HTMLIFrameElement>();
  /** How smoothly it runs, when that's shown. */
  let pace = $state<{ fps: number; wait: number } | null>(null);
  $effect(() => { void store.frame?.url; pace = null; });
  function hear(e: MessageEvent) {
    if (!i || !frame || e.source !== frame.contentWindow) return;
    const { broke, here, fps, wait } = e.data ?? {};
    // A page of the game's just started. It only counts when it's asked to.
    if (here === true && i.kind === "Game" && store.fps) { pace = null; frame.contentWindow!.postMessage({ swif: "fps" }, e.origin); }
    if (store.fps && Number.isFinite(fps) && Number.isFinite(wait)) pace = { fps: Math.min(999, Math.max(0, Math.round(fps))), wait: Math.max(0, Math.round(wait)) };
    if (typeof broke === "string" && store.mayTell(i)) error = broke.slice(0, 140);
  }
  // ---- Full screen
  let win = $state<HTMLElement>(), full = $state(false), peek = $state(false), off = $state(false), ready = $state("");
  const can = document.fullscreenEnabled, KEY = "swif:full";
  /** The ones you mostly play that way, so they open that way next time. */
  const liked = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };
  const like = (id: string, on: boolean) => { const l = liked().filter((x) => x !== id); try { localStorage.setItem(KEY, JSON.stringify(on ? [...l, id].slice(-100) : l)); } catch { /* It just won't be remembered. */ } };
  /** A game keeps Escape for a menu of its own, even in full screen, where the browser lets it. Holding it down still leaves. */
  const keys = (navigator as Navigator & { keyboard?: { lock?: (k: string[]) => Promise<void>; unlock: () => void } }).keyboard;
  const holds = $derived(i?.kind === "Game" && !!keys?.lock);
  function mine(e: KeyboardEvent) {
    if (e.key !== "Escape" || !i || store.telling) return;
    if (document.fullscreenElement) void shrink(); else frame?.focus();
  }
  let t = 0, big = 0, all = 0;
  const count = () => { const now = Date.now(); if (t) { all += now - t; if (full) big += now - t; } t = now; };
  async function grow() { try { await win?.requestFullscreen(); if (i && i.id !== "draft") like(i.id, true); } catch { /* It stays in the window. */ } frame?.focus(); }
  const shrink = async () => { if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); };
  function changed() { count(); if (!document.fullscreenElement) keys?.unlock?.(); else if (holds) keys?.lock?.(["Escape"]).catch(() => { /* Then Escape leaves full screen, and the game stays open. */ }); full = !!win && document.fullscreenElement === win; peek = false; if (!full) frame?.focus(); }
  $effect(() => {
    const id = store.running; if (!id || !win) return;
    t = Date.now(); big = all = 0;
    untrack(() => { if (can && id !== "draft" && liked().includes(id) && !wants.length && navigator.userActivation?.isActive) void grow(); });
    return () => { count(); t = 0; if (id !== "draft" && all > 15_000) like(id, big > all / 2); void shrink(); };
  });
  let soon: ReturnType<typeof setTimeout>;
  /** The bar comes back when the mouse rests at the very top. */
  const show = (on: boolean) => { clearTimeout(soon); off = !on; if (full && on !== peek) soon = setTimeout(() => (peek = on), on ? 250 : 500); };
  /** It just broke in front of somebody who can tell its maker. */
  let error = $state("");
  $effect(() => { void store.running; error = ""; });
  const live = $derived(i ? caps.filter((c) => !store.isOff(i.id, c.k) && (i.id === "draft" || store.answered(i.id, c.k))) : []);
  /** Where it can go online, by name. */
  const hosts = $derived(!i || !live.some((c) => c.k === "net") ? [] : i.id === "draft" ? i.hosts ?? [] : allHosts(store.built(i)));
  const can_ = $derived.by(() => {
    const l = live.filter((c) => c.k !== "net").map((c) => capName[c.k].toLowerCase()), to = hosts.length > 2 ? `${hosts.length} addresses` : list(hosts);
    return [l.length && `use ${l.join(", ")}`, hosts.length ? `only connect to ${to}` : live.some((c) => c.k === "net") && "use the internet"].filter(Boolean).join(", and ");
  });
  /** What it wants and you haven't been asked about yet. */
  const wants = $derived(i && i.id !== "draft" ? caps.filter((c) => !store.answered(i.id, c.k)) : []);
  const list = (a: string[]) => new Intl.ListFormat("en").format(a).replace(", and ", " and ");
</script>

<svelte:window onmessage={hear} onkeydown={mine} />
<svelte:document onfullscreenchange={changed} />
{#if i}
  {@const game = i.kind === "Game"}
  <div class={["back", game && "game"]} transition:fade={{ duration: ms(140) }}>
    <div class={["win", full && "full", peek && "peek"]} bind:this={win} role="dialog" aria-modal="true" aria-label={i.name} use:focusIn in:scale={{ start: game ? 1 : 0.96, duration: ms(180) }}>
      {#if full}<div class="edge" role="presentation" onmouseenter={() => show(true)} onmouseleave={() => show(false)}></div>{/if}
      <!-- The mouse isn't always seen leaving the bar for the game's frame, so it crosses this on the way. -->
      {#if peek && !off}<div class="under" role="presentation" onmouseenter={() => show(false)}></div>{/if}
      <header role="presentation" onmouseenter={() => show(true)} onmouseleave={() => show(false)}>
        <AppIcon id={i.id} size={24} name={i.name} icon={i.icon} pic={i.pic} /><h3>{i.name}{store.tryV ? ` ${store.tryV}` : ""}</h3>
        <span><Icon name="safety" size={16} /><em title={hosts.length > 2 ? hosts.join(", ") : undefined}>{#if live.length}Can {can_}<i>. It isn't allowed anything else</i>{:else if wants.length}You haven't allowed anything yet{:else}Nothing private allowed<i>: no internet, microphone, camera or location</i>{/if}</em></span>
        {#if store.mayTell(i)}<button class="tell" aria-haspopup="dialog" aria-expanded={!!store.telling} aria-label="Give feedback on {i.name}" onclick={async () => { await shrink(); store.openTell(i!.id, error || undefined); }}><Icon name="tell" size={18} /><b>Give feedback</b></button>{/if}
        {#if can}<button class="tell" aria-label={full ? "Leave full screen" : "Full screen"} title={full ? `Or ${holds ? "hold" : "press"} Esc` : holds ? "Hold Esc to come back" : "Esc brings you back"} onclick={() => (full ? shrink() : grow())}><Icon name={full ? "shrink" : "grow"} size={18} /><b>{full ? "Leave full screen" : "Full screen"}</b></button>{/if}
        <button class="x" aria-label="Close {i.name}" title="Close" onclick={() => (store.running = null)}><Icon name="x" /></button>
      </header>
      {#if i && wants.length}<div class="wants" role="group" aria-label="What {i.name} wants"><Icon name={wants[0].k} /><p><b>{i.name} wants to {list(wants.map((c) => (c.k === "ping" ? "send you notifications" : `use your ${capName[c.k].toLowerCase()}`)))}.</b> {wants.map((c) => c.text).filter(Boolean).join(". ")}</p>
        <button class="btn sm quiet" onclick={() => store.answer(i!.id, wants.map((c) => c.k), false)}>Not now</button><button class="btn sm" onclick={() => store.answer(i!.id, wants.map((c) => c.k), true)}>Allow</button></div>{/if}
      {#if error && !full}<div class="wants" role="status"><p><b>{i.name} hit an error.</b> {people[i.by].name} can see that it did.</p><button class="btn sm" onclick={() => store.openTell(i!.id, error)}>Say what happened</button><button class="hide" aria-label="Hide this" title="Hide" onclick={() => (error = "")}><Icon name="x" size={17} /></button></div>{/if}
      <div class={["stage", tall && "tall"]}>
        {#if tall}<div class="glow" aria-hidden="true"><Cover id={i.id} pic={i.pic} land={i.land} name={i.drawn ?? i.name} /></div>{/if}
        {#if store.frame}{#key store.frame.url}<iframe class:dark={game && ready !== store.frame.url} bind:this={frame} title={i.name} src={store.frame.url} referrerpolicy="origin" allow={["fullscreen", "gamepad", "autoplay", ...store.frame.allow].join("; ")} onload={() => { ready = store.frame?.url ?? ""; frame?.focus(); }} sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-pointer-lock allow-downloads"></iframe>{/key}
        {:else}<p class="stub" role="status" in:fade={{ delay: 400 }}>Opening {i.name}…</p>{/if}
        {#if game && store.fps && pace}<p class="pace" aria-hidden="true"><b>{pace.fps} fps</b><span>{pace.wait < 1000 ? `${pace.wait} ms` : `${(pace.wait / 1000).toFixed(1)} s`}</span></p>{/if}
        {#if scan}<aside><h4>{store.verb(i)} on your phone</h4><Code {i} /><p>Point its camera here.</p></aside>{/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .back { position: absolute; inset: 0; z-index: 50; display: grid; place-items: center; padding: 18px; background: rgba(3, 5, 9, 0.75); }
  .win { width: min(1180px, 100%); height: min(900px, 100%); display: flex; flex-direction: column; overflow: hidden; border-radius: 14px; background: var(--bg-raised); box-shadow: 0 0 0 1px var(--line-strong), 0 40px 120px -20px #000; }
  /* A game gets the whole of swif. An app keeps a window of its own. */
  .game { padding: 0; } .game .win { width: 100%; height: 100%; border-radius: 0; box-shadow: none; }
  header { flex: none; display: flex; align-items: center; height: 48px; padding-left: 16px; border-bottom: 1px solid var(--line-strong); background: var(--bg-raised); }
  .wants { display: flex; align-items: center; gap: 10px; padding: 10px 14px 10px 18px; background: var(--bg-hover); border-bottom: 1px solid var(--line-strong); min-height: 56px; box-sizing: border-box; } .wants p { flex: 1; } .wants b { color: var(--cream); }
  h3 { margin: 0 18px 0 10px; font-size: 23px; white-space: nowrap; }
  header span { flex: 1; min-width: 0; display: flex; gap: 7px; align-items: center; font-size: 13px; font-family: var(--body); color: var(--text-2); } header em { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  header button { flex: none; color: var(--text-1, var(--text)); }
  .tell { display: flex; align-items: center; gap: 8px; height: 36px; margin-left: 4px; padding: 0 12px; border-radius: 10px; font-size: 14px; white-space: nowrap; } .tell b { font-weight: 600; } .tell:hover { background: rgba(240, 236, 220, 0.1); }
  .x { display: grid; place-items: center; width: 48px; height: 47px; margin-left: 8px; border-left: 1px solid var(--line-strong); } .x:hover { background: rgba(240, 236, 220, 0.1); }
  /* Full screen is only the game. The bar slides over it from the top. */
  .full { border-radius: 0; } .full header { position: absolute; z-index: 3; inset: 0 0 auto; translate: 0 -100%; visibility: hidden; transition: translate 0.18s ease-out, visibility 0.18s; } .full.peek header { translate: 0; visibility: visible; box-shadow: 0 16px 40px -12px #000; } .edge { position: absolute; z-index: 2; inset: 0 0 auto; height: 4px; } .under { position: absolute; z-index: 1; inset: 48px 0 0; }
  @media (prefers-reduced-motion: reduce) { .full header { transition: none; } }
  .hide { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 9px; font-family: var(--body); color: var(--text-2); } .hide:hover { color: var(--text); }
  i, em { font-style: normal; }
  @media (max-width: 900px) { .tell b { display: none; } }
  /* On a phone the bar stays one row: the name, feedback and the way out. */
  @media (max-width: 640px) { i, header em { display: none; } .back:not(.game) { padding: 8px; } header { padding-left: 12px; } header h3 { flex: 0 1 auto; min-width: 0; margin-right: 10px; overflow: hidden; text-overflow: ellipsis; } .tell { height: 42px; } .wants { flex-wrap: wrap; } .wants p { flex: 1 1 200px; } }
  .win:focus { outline: none; }
  iframe { display: block; width: 100%; height: 100%; border: 0; background: #fff; } .dark { background: var(--bg); }
  .stage { position: relative; flex: 1; overflow: hidden; }
  /* Clicks go through it to the game. */
  .pace { position: absolute; z-index: 1; top: 8px; right: 8px; display: flex; gap: 8px; margin: 0; padding: 3px 8px; border-radius: 7px; font: 500 12px/1.4 var(--body); font-variant-numeric: tabular-nums; color: rgba(255, 255, 255, 0.75); background: rgba(3, 5, 9, 0.6); pointer-events: none; } .pace b { font-weight: 600; color: #fff; }
  .tall { container-type: size; display: grid; place-items: center; background: var(--bg); } .tall iframe { position: relative; width: 420px; height: calc(100% - 40px); max-height: 940px; border-radius: 26px; box-shadow: 0 0 0 1px var(--line-strong), 0 40px 100px -20px #000; }
  .glow { position: absolute; inset: -90px; filter: blur(60px) brightness(0.5); opacity: 0.8; }
  aside { position: absolute; left: calc(50% + 266px); top: 50%; translate: 0 -50%; display: grid; gap: 16px; justify-items: start; } h4 { margin: 0; font: 400 30px/1 var(--head); letter-spacing: 0.002em; color: var(--cream); } aside p { font-size: 15px; color: var(--text-1); }
  @container (max-width: 940px), (max-height: 330px) { aside { display: none; } } @container (max-width: 520px) { .tall iframe { width: 100%; height: 100%; max-height: none; border-radius: 0; } }
  .stub { position: absolute; inset: 0; display: grid; place-items: center; color: var(--text-2); }
</style>
