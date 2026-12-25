<script lang="ts">
  // swif for your computer, for anybody with the address. The words that matter sit in the sky, and the small print lies on the lake.
  import Logo from "../parts/Logo.svelte";
  import Night from "../parts/Night.svelte";
  import { get } from "../lib/api";
  import { appFile, os, store, type Os } from "../lib/store.svelte";
  /** The computers there's an app for, once that's known. */
  let have = $state<Os[]>();
  void get<{ installer: Os[] }>("me").then((m) => (have = m.installer), () => (have = []));
  const ready = $derived(os && have?.includes(os) ? os : "");
  const first = { Windows: "For Windows 10 and 11.", Mac: "For macOS 11 and newer.", Linux: "For computers with an Intel or AMD processor." };
  const then = {
    Windows: "Open swif-setup when it's done. Windows doesn't know swif yet, so it may stop to ask. Choose “More info”, then “Run anyway”.",
    Mac: "Open it when it's done, and drag swif into Applications. Your Mac doesn't know swif yet, so it won't open it the first time. In System Settings, under Privacy & Security, choose “Open Anyway”.",
    Linux: "When it's done, right-click it, choose Properties and let it run as a program. Then open it.",
  };
  let got = $state(false), h = $state<HTMLElement>();
  /** The page starts at its heading, for the keyboard and for screen readers. */
  $effect(() => h?.focus({ preventScroll: true }));
  const browser = () => { history.pushState(null, "", "/"); store.screen = "wait"; void store.route().catch(() => (store.screen = "lost")); };
</script>

<div class="get">
  <div class="scene"><Night hut={false} /></div>
  <div class="brand"><Logo height={38} /></div>
  <div class="sky">
    <h1 class="unseen" bind:this={h} tabindex="-1">swif for {os || "your computer"}</h1>
    {#if os === "Windows"}<svg class="panes" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M0 0h9.500v9.500H0ZM10.500 0H20v9.500h-9.500ZM0 10.500h9.500V20H0ZM10.500 10.500H20V20h-9.500Z" /></svg>{/if}
    <p class="line">Software with friends</p>
    {#if ready}
      <a class="btn lg" href={appFile[ready]} download onclick={() => (got = true)}>Download</a>
    {:else if have}
      <p class="only">{have.length ? `This download is only for ${new Intl.ListFormat("en").format(have)}.` : "There's no download here yet."} You can use swif in your browser, with nothing to install.</p>
      <button class="btn lg" onclick={browser}>Use swif in your browser</button>
    {/if}
  </div>
  <div class="lake">
    {#if ready}
      <p class={["note", { got }]} role="status">{got ? then[ready] : first[ready]}</p>
      <button class="link" onclick={browser}>Use swif in your browser</button>
    {/if}
  </div>
</div>

<style>
  /* The scene is 1600 by 900, fills the window and stands on its bottom edge. --u is one of its units, so the far shore is always 232 of them up. */
  .get { --u: max(100vw / 1600, 100vh / 900); position: relative; display: grid; grid-template-rows: 1fr auto; min-height: 100%; overflow: hidden; text-align: center; color: var(--cream); }
  .scene { position: absolute; inset: 0; }
  .sky > .unseen { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .sky { position: relative; z-index: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 48px 20px 40px; }
  .brand { position: absolute; z-index: 1; top: 34px; left: 40px; }
  .panes { width: clamp(56px, 5vw, 84px); background: #0d2846; }
  .line { position: relative; margin: 38px 0 44px; font: 400 clamp(72px, 9vw, 136px) / 0.95 var(--head); letter-spacing: 0.002em; text-wrap: balance; }
  /* A little night behind the words, so stars don't show through the letters. */
  .line::before { content: ""; position: absolute; z-index: -1; inset: -90% -16%; background: radial-gradient(closest-side, rgba(12, 42, 74, 0.8), rgba(12, 42, 74, 0.62) 40%, rgba(12, 42, 74, 0.22) 75%, rgba(12, 42, 74, 0)); }
  .btn { min-width: 220px; }
  .only { max-width: 40ch; margin-bottom: 24px; font-size: 16px; text-wrap: balance; }
  .lake { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; min-height: calc(232 * var(--u)); padding: calc(24 * var(--u)) 20px 20px; font-size: clamp(15px, 0.9vw, 18px); }
  .note { display: grid; align-items: end; min-height: 4.5em; max-width: 46ch; line-height: 1.5; font-family: var(--body); color: var(--text-2); text-wrap: balance; }
  .note.got { color: var(--cream); animation: tell 0.5s var(--ease); }
  @keyframes tell { from { opacity: 0; } }
  @media (max-width: 760px) { .brand { top: 24px; left: 22px; } }
</style>
