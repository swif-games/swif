<script lang="ts">
  // The link that makes you the host. Somebody new starts their first group with it. Somebody swif knows only says yes.
  import { onMount } from "svelte";
  import Plain from "../parts/Plain.svelte";
  import { post } from "../lib/api";
  import { people } from "../lib/data";
  import { store } from "../lib/store.svelte";
  let ok = $state(false), bad = $state(""), busy = $state(false);
  onMount(async () => { try { await post("host", { code: store.code }); ok = true; if (!store.me) store.screen = "start"; } catch (e) { bad = (e as Error).message; } });
  const out = async () => { store.code = ""; history.replaceState(null, "", "/"); await store.route(); };
  async function yes() {
    busy = true;
    try { await post("host", { code: store.code, yes: true }); await store.load(); await out(); } catch (e) { bad = (e as Error).message; }
    busy = false;
  }
</script>

{#if bad}<Plain head="That didn't work" body={bad}><button class="btn lg" onclick={out}>Open swif</button></Plain>
{:else if ok && store.me}<Plain head="Are you the host?" body="The host runs this swif, and decides who can start groups. You're signed in as {people[store.me].name}.">
  <button class="btn lg" disabled={busy} onclick={yes}>Yes, I'm the host</button><button class="link" onclick={out}>Not now</button></Plain>{/if}
