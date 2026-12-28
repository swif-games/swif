<script lang="ts">
  // Signing in, for somebody coming back.
  import Plain from "../parts/Plain.svelte";
  import { post } from "../lib/api";
  import { address, desktop, store } from "../lib/store.svelte";
  import { setPeople } from "../lib/people.svelte";
  import { forgetYou, lastHere } from "../lib/you";
  import Lost from "../parts/Lost.svelte";
  import ThisYou from "../parts/ThisYou.svelte";
  /** Whoever signed out here last, if it was lately. */
  const last = lastHere(); if (last) setPeople({ [last.id]: { ...last, online: false, doing: "" } });
  let you = $state(last), mail = $state(last?.email ?? ""), pass = $state(""), bad = $state(""), lost = $state(false), busy = $state(false);
  async function go(e: SubmitEvent) {
    e.preventDefault();
    bad = !mail.trim() ? "Add your email first." : !pass ? "Add your password too." : "";
    if (bad) return;
    busy = true;
    try { await post("signin", { email: mail, pass }); await store.signedIn(); } catch (x) { bad = (x as Error).message; }
    busy = false;
  }
  const no = (t: string) => { bad = t; if (t) document.getElementById("sign-email")?.focus(); };
  function stranger() { forgetYou(); you = undefined; mail = pass = bad = ""; setTimeout(() => document.getElementById("sign-email")?.focus()); }
  /** The app sent them here, and this browser doesn't know them. Another one might, so the address is easy to take there. It's the same for everybody. */
  const sent = !desktop && location.pathname === "/desktop", there = `${location.origin}/desktop`;
  let copied = $state(false);
  async function copy() { try { await navigator.clipboard.writeText(there); copied = true; } catch { bad = "Your browser blocked the copy."; } }
  const here = (n: HTMLElement) => { setTimeout(() => n.focus()); };
</script>

<Plain head="Sign in to {address}" lines={2} body={sent ? "This browser isn't signed in. If you joined in another one, open this link there." : store.code && location.pathname.startsWith("/agent/") ? "Then you can let your AI in." : location.pathname.startsWith("/night/") ? "Then you'll see the game night. If you're not in the group yet, ask your friend for an invite." : location.pathname.startsWith("/a/") ? "This is in a private group. If you're not in it yet, ask your friend for an invite." : "Every swif has accounts of its own. If yours moved to a new address, the one you had still works."}>
  {#if sent}<div class="there"><span>{there.replace(/^https?:\/\//, "")}</span><button type="button" class="btn" onclick={copy}>{copied ? "Copied" : "Copy link"}</button></div><p class="soft or">Or sign in with your email.</p>{/if}
  <form novalidate onsubmit={go}>
    {#if you}<ThisYou {you} />{:else}<input use:here id="sign-email" class="field" type="email" autocomplete="username" placeholder="you@example.com" aria-label="Your email" bind:value={mail} oninput={() => (bad = "")} />{/if}
    <input id="sign-pass" class="field" type="password" autocomplete="current-password" placeholder="Password" aria-label="Your password" bind:value={pass} oninput={() => (bad = "")} />
    {#if bad}<p class="err" role="alert">{bad}</p>{/if}
    <button class="btn lg" disabled={busy}>Sign in</button>
  </form>
  {#if desktop}<button class="btn quiet" onclick={() => store.viaBrowser()}>Sign in with your browser</button>{/if}
  {#if you}<button class="link" onclick={stranger}>That's not me</button>{/if}
  {#if lost}<Lost {mail} {no} />
  {:else}<button class="link" onclick={() => (lost = true)}>I can't get in</button>{/if}
  {#if sent}<p class="soft">New here? Paste your friend's invite link in the swif app.</p>{:else if !store.code}<p class="soft">New here? You need an invite from a friend who uses this swif.</p>{/if}
</Plain>

<style>
  .there { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 6px 6px 6px 18px; border-radius: 999px; background: rgba(5, 8, 14, 0.7); box-shadow: 0 0 0 1px var(--line-strong) inset; } .there span { min-width: 0; overflow-wrap: anywhere; text-align: left; }
  .or { margin-top: 8px; }
</style>
