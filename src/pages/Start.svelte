<script lang="ts">
  // Starting your first group. It takes the link that makes you the host, or being the host already. It comes before the email, so the email saves something you've already made.
  import EmblemPick from "../parts/EmblemPick.svelte";
  import HaveLink from "../parts/HaveLink.svelte";
  import Logo from "../parts/Logo.svelte";
  import Night from "../parts/Night.svelte";
  import Plain from "../parts/Plain.svelte";
  import { post } from "../lib/api";
  import { banners, emblemFor } from "../lib/emblems";
  import { fit } from "../lib/fit";
  import { address, desktop, store } from "../lib/store.svelte";
  /** Somebody swif already knows, who isn't in a group. They only need the first step. */
  const known = $derived(!!store.me);
  /** In no group, and only here for a friend's link. */
  const waiting = $derived(known && !store.mayStart);
  let step = $state<"group" | "keep">("group");
  let name = $state(""), me = $state(""), mail = $state(""), pass = $state(""), bad = $state(""), picked = $state(""), busy = $state(false), sure = $state(false);
  const emblem = $derived(picked || emblemFor(name, []));
  const small = matchMedia("(max-width: 1000px), (max-height: 700px)").matches;
  const field = (id: string) => setTimeout(() => document.querySelector<HTMLElement>(id)?.focus());
  $effect(() => { void field(step === "group" ? "#group-name" : "#my-name"); });
  async function go(e: SubmitEvent) {
    e.preventDefault();
    bad = "";
    if (!name.trim()) { bad = "Give your group a name first."; return void field("#group-name"); }
    if (!known && step === "group") return void (step = "keep");
    if (!known) {
      bad = !me.trim() ? "Add your name first." : !mail.trim() ? "Add your email first." : !/^\S+@\S+\.\S+$/.test(mail.trim()) ? "That doesn't look like an email." : pass.length < 8 ? "Make the password at least 8 characters." : "";
      if (bad) return void field(/your name/.test(bad) ? "#my-name" : /email/.test(bad) ? "#sign-email" : "#sign-pass");
    }
    busy = true;
    try {
      if (known) await store.startGroup(name.trim(), [], emblem);
      else { await post("begin", { code: store.code, name: me, email: mail, pass, group: name.trim(), emblem }); history.replaceState(null, "", "/"); await store.signedIn(); store.say(`${name.trim()} is ready`); }
    } catch (x) { bad = (x as Error).message; }
    busy = false;
  }
  /** Signed in, they come back to the host link they opened. */
  const signIn = () => { store.screen = "web"; };
</script>

{#if waiting}<Plain head="You're not in a group right now"><div class="link-in"><HaveLink label="Invited by a friend? Paste their link" /></div>{@render out()}</Plain>
{:else}<div class="start">
  <div class="sky"><Night hut={false} /></div>
  <div class="brand"><Logo height={40} />{#if !known && !store.fresh && step === "group"}<button type="button" class="btn quiet" onclick={signIn}>Sign in</button>{/if}</div>
  <div class="mid">
    <form novalidate onsubmit={go}>
      {#if step === "group"}
        {#if known}<div class="invited"><p class="ok">You're not in a group right now.</p><HaveLink label="Invited by a friend? Paste their link" /></div>{/if}
        <h1>Start a group</h1><p class="lead">A private library for the games and apps you and your friends make. Free, and only you can see it until you invite somebody.</p>
        <label><span>Group name</span><input id="group-name" class="field" maxlength="48" autocomplete="off" placeholder="Thursday Table" bind:value={name} oninput={() => (bad = "")} /></label>
        {#if name.length >= 48}<p class="soft" role="status">That's as long as a name can be.</p>{/if}
        <EmblemPick value={emblem} onpick={(id) => (picked = id)} />
        {#if bad}<p class="err" role="alert">{bad}</p>{/if}
        <button class="btn lg" disabled={busy}>{!name.trim() ? "Start your group" : name.trim().length > 28 ? "Start your group" : `Start ${name.trim()}`}</button>
        {#if known}{@render out()}
        {:else if !store.fresh}<p class="under">Have an account on {address}? {#if desktop}<button type="button" class="link" onclick={() => store.viaBrowser()}>Sign in with your browser</button>{:else}<button type="button" class="link" onclick={signIn}>Sign in</button>{/if}</p>{/if}
      {:else}
        <h1 use:fit={{ max: small ? 40 : 64, min: small ? 28 : 40, lines: 2, lh: 1, text: "Create your account" }}>Create your account</h1><p class="lead">You'll use it to get back into {name.trim()}.</p>
        <label><span>Your name</span><input id="my-name" class="field" maxlength="24" autocomplete="given-name" bind:value={me} oninput={() => (bad = "")} /></label>
        <label><span>Your email</span><input id="sign-email" class="field" type="email" autocomplete="username" placeholder="you@example.com" bind:value={mail} oninput={() => (bad = "")} /></label>
        <label><span>Password</span><input id="sign-pass" class="field" type="password" autocomplete="new-password" placeholder="At least 8 characters" bind:value={pass} oninput={() => (bad = "")} /></label>
        {#if bad}<p class="err" role="alert">{bad}</p>{/if}
        <button class="btn lg" disabled={busy}>Create account</button>
        <p class="under">We only use your email to sign you in. <button type="button" class="link" onclick={() => { bad = ""; step = "group"; }}>Back</button></p>
      {/if}
    </form>
    <div class="art" style="background-color:{banners[emblem][0]}" aria-hidden="true"><svg viewBox="0 0 248 176" preserveAspectRatio="xMidYMin slice">{@html banners[emblem][1]}</svg><b>{name.trim() || "Your group"}</b></div>
  </div>
</div>{/if}

{#snippet out()}<p class="under"><button type="button" class="link" onclick={() => (store.nomail && !sure ? (sure = true) : store.signOut())}>{sure ? "Sign out anyway" : "Sign out"}</button></p>{#if sure}<p class="soft" role="alert">You never added an email, so you couldn't get back in.</p>{/if}{/snippet}

<style>
  .link-in { width: 100%; }
  .start { position: relative; display: flex; flex-direction: column; min-height: 100%; padding: 30px max(var(--gutter), calc(50vw - 572px)) 44px; overflow: hidden; isolation: isolate; }
  .sky { position: absolute; z-index: -1; inset: 0; } .sky::after { content: ""; position: absolute; inset: 0; background: rgba(5, 8, 14, 0.5); }
  .brand { display: flex; align-items: center; justify-content: space-between; min-height: 44px; color: var(--cream); }
  .mid { display: flex; align-items: center; justify-content: center; gap: 84px; flex: 1; padding: 20px 0; }
  /* The form's height is held, so the card beside it doesn't move from step to step. */
  form { display: grid; align-content: start; gap: 16px; width: min(440px, 100%); min-height: 500px; }
  h1 { font-size: 64px; line-height: 1; color: var(--cream); overflow-wrap: anywhere; } .lead { font-size: 16px; }
  .invited { display: grid; gap: 14px; margin-bottom: 14px; padding-bottom: 26px; border-bottom: 1px solid var(--line-strong); }
  label { display: grid; gap: 8px; } label span { font-weight: 600; }
  .field { background: rgba(5, 8, 14, 0.7); }
  .btn.lg { width: 100%; margin-top: 6px; } .under { font-family: var(--body); color: var(--text-2); overflow-wrap: anywhere; } .under .link { display: inline; min-height: 0; margin-left: 4px; color: var(--text); }
  .art { position: relative; flex: none; width: 360px; height: 440px; overflow: hidden; border-radius: 22px; box-shadow: 0 0 0 1px var(--line-strong), 0 40px 90px -30px #000; }
  .art svg { position: absolute; inset: 0; width: 100%; height: 290px; } .art::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, var(--rail) 36%, rgba(13, 27, 43, 0) 74%); }
  .art b { position: absolute; z-index: 1; left: 26px; right: 20px; bottom: 26px; font: 400 40px/1 var(--head); letter-spacing: 0.002em; color: var(--cream); overflow-wrap: anywhere; }
  @media (max-width: 1000px) { .art { display: none; } }
  @media (max-width: 1000px), (max-height: 700px) { .start { padding-block: 20px 26px; } .mid { padding: 6px 0; } form { gap: 12px; min-height: 466px; } h1 { font-size: 40px; } }
</style>
