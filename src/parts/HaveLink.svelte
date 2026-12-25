<script lang="ts">
  // Somewhere to put an invite link. The swif app has no address bar, and the link opens in a browser.
  import { store } from "../lib/store.svelte";
  let { ask = "", label = "Your friend's invite link" }: { /** Starts as a button that says this. */ ask?: string; label?: string } = $props();
  let shown = $state(false), text = $state(""), bad = $state(""), busy = $state(false);
  const id = $props.id(), open = $derived(!ask || shown);
  async function go(quietly = false) {
    if (busy) return;
    busy = true; const no = await store.openInvite(text); busy = false;
    if (no && !quietly) bad = no;
  }
  /** Pasting one is all it takes. The invite still asks before you join. */
  const pasted = () => setTimeout(() => void go(true));
  const here = (n: HTMLElement) => { if (ask) n.focus(); };
</script>

{#if open}
  <div class="have"><label for="invite-link-{id}">{label}</label>
    <div><input use:here id="invite-link-{id}" class="field paste" autocomplete="off" spellcheck="false" placeholder="{location.host}/j/…" aria-invalid={!!bad} aria-describedby={bad ? `bad-link-${id}` : undefined} bind:value={text} oninput={() => (bad = "")} onpaste={pasted} onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); void go(); } }} /><button type="button" class="btn quiet" disabled={busy} onclick={() => go()}>Open</button></div>
    {#if bad}<p class="err" id="bad-link-{id}" role="alert">{bad}</p>{/if}</div>
{:else}<button type="button" class="link" onclick={() => (shown = true)}>{ask}</button>{/if}

<style>
  .have { display: grid; gap: 8px; width: 100%; text-align: left; } label { font-weight: 600; font-family: var(--body); }
  .have > div { position: relative; } .field { height: 50px; padding-right: 98px; } .have .btn { position: absolute; right: 6px; top: 6px; width: auto; min-width: 80px; height: 38px; margin: 0; padding: 0 16px; font-size: 14px; }
  .err { justify-self: start; padding: 5px 11px; border-radius: 9px; background: rgba(5, 8, 14, 0.72); }
  .link { color: var(--text); }
</style>
