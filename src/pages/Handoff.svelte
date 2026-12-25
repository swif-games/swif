<script lang="ts">
  // The app sent somebody here to sign in. Their browser already knows them, so it passes that on.
  import Avatar from "../parts/Avatar.svelte";
  import Plain from "../parts/Plain.svelte";
  import { post } from "../lib/api";
  import { inApp, Opening } from "../lib/app.svelte";
  import { people } from "../lib/data";
  import { os, store } from "../lib/store.svelte";
  let sent = $state(false), bad = $state(""), busy = $state(false);
  /** So their next invite knows to open there first. */
  const opening = new Opening();
  async function go() {
    busy = true; bad = "";
    try { const { code } = await post<{ code: string }>("do", { op: "me.app", a: {} }); location.href = inApp("signin", code); opening.go(); sent = true; } catch (e) { bad = (e as Error).message; }
    busy = false;
  }
  const get = () => { history.pushState(null, "", "/download"); store.screen = "download"; };
</script>

<Plain head="Sign in to swif for {os || "your computer"}" body={sent ? "If your browser asks, let it open swif. Then you're done here." : ""}>
  <p class="as"><Avatar who={store.me} size={34} />{people[store.me].name}</p>
  {#if bad}<p class="err" role="alert">{bad}</p>{/if}
  <button class="btn lg" disabled={busy} onclick={go}>{sent ? "Open it again" : `Open swif${os && ` for ${os}`}`}</button>
  <button class="link" onclick={get}>I don't have it yet</button>
</Plain>

<style>.as { display: flex; align-items: center; gap: 12px; font-size: 16px; font-weight: 600; }</style>
