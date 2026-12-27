<script lang="ts">
  // How you get back in: an email and a password. Somebody who joined with just their name adds both here, or signs in to the account they already have. Anybody can change them.
  import { post } from "../lib/api";
  import { groupsSaid, store, type Moving } from "../lib/store.svelte";
  import Lost from "./Lost.svelte";
  let { done, sign = $bindable(false), found }: { done?: () => void; /** Signing in to another account, rather than adding an email to this one. */ sign?: boolean; /** It's theirs, and this is what would move. */ found?: (m: Moving) => void } = $props();
  const had = store.email;
  let mail = $state(had ?? ""), now = $state(""), pass = $state(""), bad = $state(""), busy = $state(false);
  /** The email they typed turned out to have an account. */
  let taken = $state(false), lost = $state(false);
  const all = $derived(groupsSaid(store.groups).replace(/^Your/, "your"));
  const to = (sel: string) => setTimeout(() => document.querySelector<HTMLElement>(sel)?.focus());
  // Opened from something that said to add an email, so that's where they start.
  if (!had && store.sheet?.kind === "me" && store.sheet.mail) to("#my-email");
  const mailBad = () => (!mail.trim() ? "Add your email first." : !/^\S+@\S+\.\S+$/.test(mail.trim()) ? "That doesn't look like an email." : "");
  async function save(e: SubmitEvent) {
    e.preventDefault();
    if (sign) return void (await signIn());
    bad = mailBad() || (had && !now ? "Add your current password, so we know it's you." : pass.length < 8 ? `Make the ${had ? "new " : ""}password at least 8 characters.` : "");
    if (bad) return;
    busy = true;
    const no = (t: string, status: number) => { if (status !== 409 || had || !found) return void (bad = t); taken = sign = true; pass = ""; to("#my-pass"); };
    if (await store.do("me.keep", { email: mail.trim(), pass, now }, had ? "Saved. You're signed out everywhere else" : `${mail.trim()} gets you back in`, no)) done?.();
    busy = false;
  }
  async function signIn() {
    if (lost) return;
    bad = mailBad() || (!pass ? "Add that account's password." : "");
    if (bad) return;
    busy = true;
    try { found?.(await post<Moving>("fold/look", { email: mail.trim(), pass })); } catch (x) { bad = (x as Error).message; }
    busy = false;
  }
  const start = () => { sign = true; taken = false; bad = pass = ""; to("#my-email"); };
  function back() {
    if (lost) { lost = false; bad = ""; return void to("#my-pass"); }
    sign = false; bad = pass = ""; if (taken) mail = ""; taken = false; to("#my-email");
  }
</script>

<form novalidate onsubmit={save}>
  {#if sign}<p class="two">{taken ? "That email already has an account." : "Sign in to the account you already have."}<br />{taken ? `If it's yours, sign in and bring ${all} with you.` : `You can bring ${all} with you.`}</p>
  {:else if !had}<p class="two">Add your email and a password, so you can sign in anywhere. We only use them to sign you in.{#if found}{" "}<span>Already have an account? <button type="button" class="link" onclick={start}>Sign in to it</button></span>{/if}</p>{/if}
  <input id="my-email" class="field" type="email" autocomplete="username" placeholder="you@example.com" aria-label="Your email" bind:value={mail} oninput={() => (bad = "")} />
  {#if had}<input class="field" type="password" autocomplete="current-password" placeholder="Current password" aria-label="Current password" bind:value={now} oninput={() => (bad = "")} />{/if}
  {#if sign && lost}{#if bad}<p class="err" role="alert">{bad}</p>{/if}<Lost {mail} no={(t) => (bad = t)} /><p class="ends"><button type="button" class="link" onclick={back}>Back</button></p>
  {:else}
  {#key sign}<input id="my-pass" class="field" type="password" autocomplete={sign ? "current-password" : "new-password"} placeholder={sign ? "That account's password" : had ? "New password" : "A password, at least 8 characters"} aria-label={sign ? "That account's password" : had ? "New password" : "A password"} bind:value={pass} oninput={() => (bad = "")} />{/key}
  {#if bad}<p class="err" role="alert">{bad}</p>{/if}
  <button class="btn lg" disabled={busy}>{sign ? "Sign in" : "Save"}</button>
  {#if sign}<p class="ends"><button type="button" class="link" onclick={back}>{taken ? "Use another email" : "Back"}</button><button type="button" class="link" onclick={() => { lost = true; bad = ""; to("#my-email"); }}>I can't get in</button></p>{/if}
  {/if}
</form>

<style>
  form { display: grid; gap: 12px; } p { color: var(--text); } .err { color: var(--error); } .btn { width: 100%; }
  .two { min-height: 42px; text-wrap: pretty; } .two span { white-space: nowrap; color: var(--text-2); } .two .link { min-height: 0; color: var(--text); font-weight: 600; }
  .ends { display: flex; justify-content: space-between; }
</style>
