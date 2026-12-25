<script lang="ts">
  import { onMount } from "svelte";
  import { fade, fly } from "svelte/transition";
  import { ms } from "./lib/motion";
  import { desktop, os, store } from "./lib/store.svelte";
  import { follow } from "./lib/focus";
  import Rail from "./parts/Rail.svelte";
  import Sheet from "./parts/Sheet.svelte";
  import Runner from "./parts/Runner.svelte";
  import Tell from "./parts/Tell.svelte";
  import Later from "./parts/Later.svelte";
  import Plain from "./parts/Plain.svelte";
  import Home from "./pages/Home.svelte";
  import ItemPage from "./pages/Item.svelte";
  import Share from "./pages/Share.svelte";
  import Yours from "./pages/Yours.svelte";
  import In from "./pages/In.svelte";
  import Invite from "./pages/Invite.svelte";
  import Start from "./pages/Start.svelte";
  import Web from "./pages/Web.svelte";
  import Door from "./pages/Door.svelte";
  import Friends from "./pages/Friends.svelte";
  import Host from "./pages/Host.svelte";
  import Handoff from "./pages/Handoff.svelte";
  import Agree from "./pages/Agree.svelte";
  import Back from "./pages/Back.svelte";
  import Download from "./pages/Download.svelte";

  /** Nobody sees a library they're not in. */
  const screen = $derived(store.screen !== "app" ? store.screen : !store.groups.length ? "start" : store.host?.friends === null ? "friends" : "app");
  const title = $derived(screen === "app" ? `${{ home: "Library", item: store.item?.name ?? "Library", share: "Share something", yours: "Made by you" }[store.view]}, ${store.groupName}` : { wait: "swif", lost: "swif", door: "swif", host: "swif", friends: "swif", handoff: "Sign in to swif", start: "Start a group", web: "Sign in to swif", back: "Sign in", agree: "Let your AI in", download: "Get swif", in: `You're in ${store.groupName}`, invite: store.link?.link === "ok" ? `Join ${store.link.group?.name}` : "swif" }[screen]);
  const go = (first = false) => { if (store.screen === "lost") store.screen = "wait"; store.route(first).catch(() => (store.screen = "lost")); };
  $effect(() => { if (store.screen === "app") store.holdDraft(); });
  onMount(() => {
    // The app says yes to this by itself, from 0.1.1 on.
    if (desktop && !/ SWIFDesktop\/0\.1\.0/.test(navigator.userAgent) && store.alerts === "ask") {
      // Linux only takes the question after a click, and forgets the answer when the app closes. So there it's asked every time, without a word.
      if (os === "Windows") void store.setAlerts(true); else addEventListener("click", () => void store.setAlerts(true, true), { once: true });
    }
    if (desktop) { void store.lookForApp(); setInterval(() => void store.lookForApp(), 20 * 6e4); }
    const stop = follow();
    go(true);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (store.telling) store.telling = null;
      // What's open keeps it, for a menu of its own. See Runner.
      else if (!store.running) { if (store.sheet) store.sheet = null; else store.later = null; }
    };
    const back = () => { store.running = null; store.telling = null; store.sheet = null; store.later = null; go(); };
    const left = () => store.leave(), again = (e: PageTransitionEvent) => { if (e.persisted) go(); };
    addEventListener("pagehide", left); addEventListener("pageshow", again);
    addEventListener("popstate", back);
    addEventListener("keydown", esc);
    return () => { stop(); removeEventListener("pagehide", left); removeEventListener("pageshow", again); removeEventListener("popstate", back); removeEventListener("keydown", esc); };
  });
</script>

<svelte:head><title>{store.calls.length ? `(${store.calls.length}) ` : ""}{title}</title></svelte:head>
<div class="screen">
  {#if screen === "app"}
    <div class={["app", store.groups.length > 1 && "many"]} inert={!!store.sheet || !!store.later || !!store.running || !!store.telling}>
      <Rail />
      <main class="content">
      {#key `${store.me}${store.group}${store.view}${store.view === "item" ? store.itemId : ""}`}
        <div in:fade={{ duration: ms(260) }}>
          {#if store.view === "item" && store.item}<ItemPage />{:else if store.view === "share"}<Share />{:else if store.view === "yours"}<Yours />{:else}<Home />{/if}
        </div>
      {/key}
      </main>
    </div>
  {:else if screen !== "wait"}<div class="content" inert={!!store.sheet}>
    {#if screen === "invite"}{#key store.code}<Invite />{/key}{:else if screen === "in"}<In />{:else if screen === "start"}<Start />{:else if screen === "web"}<Web />{:else if screen === "door"}<Door />{:else if screen === "host"}<Host />{:else if screen === "friends"}<Friends />{:else if screen === "agree"}<Agree />{:else if screen === "back"}<Back />{:else if screen === "handoff"}<Handoff />{:else if screen === "download"}<Download />
    {:else}<Plain head="Can't reach swif" body="It may be off for a moment. Check your internet too."><button class="btn lg" onclick={() => go()}>Try again</button></Plain>{/if}
  </div>{/if}
  {#if screen === "app"}<Later />{/if}
  <Sheet />
  <Runner />
  <Tell />
  {#if store.adrift && screen === "app"}<p class="adrift" role="status" in:fade={{ delay: ms(1500), duration: ms(200) }}>Lost swif for a moment. Trying again…</p>{/if}
  <p class="said" aria-live="polite">{store.toast ?? ""}</p>
  {#if store.toast}<div class={["toast", (store.sheet || store.later) && "over", store.view === "share" && "high"]} aria-hidden="true" in:fly={{ y: 14, duration: ms(220) }} out:fade={{ duration: ms(140) }}>{store.toast}</div>{/if}
</div>

<style>
  .screen { position: relative; height: 100%; overflow: hidden; }
  .adrift { position: absolute; z-index: 59; top: 12px; left: 50%; translate: -50%; padding: 7px 16px; border-radius: 20px; font-size: 13px; background: var(--bg-raised); box-shadow: 0 0 0 1px var(--line-strong) inset, 0 16px 40px -16px #000; }
  .content { height: 100%; overflow: auto; }
  .app { position: relative; isolation: isolate; height: 100%; display: grid; grid-template-columns: 248px minmax(0, 1fr); background: var(--rail); }
  .many { grid-template-columns: 308px minmax(0, 1fr); }
  .app .content { height: auto; min-height: 0; margin-top: 10px; border-radius: 18px 0 0 0; background: var(--bg); box-shadow: 0 0 0 1px var(--line-strong), -30px 0 60px -40px #000; }
  .app .content { scroll-padding-bottom: 20px; }
  .said { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .toast { position: absolute; z-index: 60; pointer-events: none; right: 20px; bottom: 20px; max-width: min(440px, calc(100% - 40px)); padding: 11px 20px; border-radius: 22px; font-size: 15px; font-weight: 500; background: rgba(11, 17, 27, 0.98); box-shadow: 0 0 0 1px var(--line-strong) inset, 0 24px 60px -16px #000; }
  @media (max-width: 820px) { .toast { left: 0; right: 0; bottom: 14px; width: fit-content; margin-inline: auto; } .toast.high { bottom: auto; top: 172px; } .toast.over { bottom: auto; top: 8px; } .app { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); } .app .content { margin-top: 0; border-radius: 0; } }
</style>
