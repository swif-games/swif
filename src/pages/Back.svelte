<script lang="ts">
  // A link that signs you back in. It says who it's for first, because anybody can send anybody a link.
  import { onMount } from "svelte";
  import Avatar from "../parts/Avatar.svelte";
  import Plain from "../parts/Plain.svelte";
  import { post } from "../lib/api";
  import { setPeople } from "../lib/people.svelte";
  import { store } from "../lib/store.svelte";
  type For = { id: string; name: string; look: number; now?: string; same?: boolean; /** They asked for a new password. */ reset?: boolean; /** They're signed in here with just a name, so they stay, and can bring that along. */ stay?: boolean };
  let who = $state<For>(), bad = $state(""), busy = $state(false), pass = $state(""), oops = $state("");
  onMount(async () => { try { who = await post<For>("signin/who", { code: store.code }); if (!store.me) setPeople({ [who.id]: { ...who, online: false, doing: "" } }); } catch (e) { bad = (e as Error).message; } });
  async function yes() {
    busy = true;
    try { await post("signin/link", { code: store.code }); location.replace(await store.afterBrowser()); } catch (e) { bad = (e as Error).message; busy = false; }
  }
  async function choose(e: SubmitEvent) {
    e.preventDefault(); oops = pass.length < 8 ? "Make it at least 8 characters." : ""; if (oops) return;
    busy = true;
    try { const x = await post<{ stay?: boolean }>("signin/link", { code: store.code, pass }); if (!x.stay) return void location.replace("/"); await store.load(); store.home(); store.sheet = { kind: "me", sign: true }; } catch (x) { oops = (x as Error).message; busy = false; }
  }
  const here = (n: HTMLElement) => { setTimeout(() => n.focus()); };
  const out = () => { if (store.me) store.home(); else { history.replaceState(null, "", "/signin"); store.screen = "web"; } };
</script>

{#if bad}<Plain head="That didn't work" body={bad}><button class="btn lg" onclick={out}>{store.me ? "Open swif" : "Sign in"}</button></Plain>
{:else if who?.reset}<Plain head="Choose a new password" body="For {who.name}. Everywhere else you're signed in gets signed out.">
  <form novalidate onsubmit={choose}><input use:here id="new-pass" class="field" type="password" autocomplete="new-password" placeholder="At least 8 characters" aria-label="Your new password" bind:value={pass} oninput={() => (oops = "")} />
    {#if oops}<p class="err" role="alert">{oops}</p>{/if}<button class="btn lg" disabled={busy}>{who.stay ? "Save" : "Save and sign in"}</button></form>
  <button class="link" onclick={out}>I didn't ask for this</button></Plain>
{:else if who}<Plain head="Sign in as {who.name}?" body={who.now && !who.same ? `You're signed in as ${who.now} now. This signs you out of that.` : ""}>
  {#if !store.me}<p class="as"><Avatar who={who.id} size={34} />{who.name}</p>{/if}
  <button class="btn lg" disabled={busy} onclick={yes}>Yes, that's me</button><button class="link" onclick={out}>No, that isn't me</button></Plain>{/if}

<style>.as { display: flex; align-items: center; gap: 12px; font-size: 16px; font-weight: 600; }</style>
