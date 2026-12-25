<script lang="ts">
  // What a chat shows when somebody pastes an invite. The server draws the same picture it will send.
  import { store } from "../lib/store.svelte";
  let { by, thing = "", all = false }: { by: string; /** What the link opens, if it isn't the whole library. */ thing?: string; /** It's the one link for everybody. */ all?: boolean } = $props();
  const app = $derived(thing ? store.find(thing) : undefined);
</script>

<div class="lc"><img src="/api/card?group={encodeURIComponent(store.group)}{app ? `&thing=${app.id}` : all ? "&all=1" : ""}" alt="" draggable="false" />
  <p>{#if app}<b>{by} invited you to {app.kind === "Game" ? "play" : "try"} {app.name}</b>It's in {store.groupName}, where friends share the games and apps they make. Join free and {app.kind === "Game" ? "play" : "use it"} in your browser.{:else}<b>Join {store.groupName} on swif</b>{by} invited you to a private library of games and apps. Free, nothing to install.{/if}</p></div>

<style>
  .lc { position: relative; overflow: hidden; border-radius: 12px; background: var(--bg); } .lc::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: 0 0 0 1px var(--line-strong) inset; pointer-events: none; }
  img { display: block; width: 100%; aspect-ratio: 1200 / 630; background: var(--rail); }
  p { padding: 12px 16px 14px; font-size: 13px; font-family: var(--body); color: var(--text-2); } b { display: block; margin-bottom: 2px; font: 600 15px/1.4 var(--body); color: var(--text); overflow-wrap: anywhere; }
</style>
