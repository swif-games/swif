<script lang="ts">
  // Starting another group: what it's called and who's in it. Your first one has a page of its own, Start.svelte.
  import HaveLink from "./HaveLink.svelte";
  import { emblemFor } from "../lib/emblems";
  import { nameList, twice } from "../lib/files";
  import { store } from "../lib/store.svelte";
  import EmblemPick from "./EmblemPick.svelte";
  let name = $state("");
  let who = $state("");
  let bad = $state(false), busy = $state(false);
  /** Guessed from the name until you pick one. */
  let picked = $state("");
  const emblem = $derived(picked || emblemFor(name, store.groups.map((g) => g.emblem)));
  const list = $derived(nameList(who).slice(0, 200));
  const taken = $derived(store.groups.some((g) => g.name.toLowerCase() === name.trim().toLowerCase()));
  const ready = $derived(!!name.trim() && !taken);
  function go(e: SubmitEvent) {
    e.preventDefault();
    bad = !name.trim();
    if (!ready) return void document.querySelector<HTMLElement>("#group-name")?.focus();
    busy = true;
    void store.startGroup(name.trim(), list, emblem).catch((e) => store.no(e)).finally(() => (busy = false));
  }
</script>

{#if !store.mayStart}<div class="join"><h2>Join another group</h2><HaveLink /></div>
{:else}<form novalidate onsubmit={go}>
    <h2>Start a group</h2>
    <label><span>Group name</span><input id="group-name" class="field" maxlength="48" autocomplete="off" bind:value={name} oninput={() => (bad = false)} /></label>
    {#if name.length >= 48}<p class="soft" role="status">That's as long as a name can be.</p>{/if}
    {#if taken}<p class="err" role="alert">You already have a {name.trim()}.</p>{/if}
    <div class="ic"><span>Icon</span><EmblemPick value={emblem} onpick={(id) => (picked = id)} /></div>
    <label><span>Friends to invite</span><textarea id="group-who" class="field" rows="3" placeholder="Rae, Dan, Mo. Or paste a list" bind:value={who}></textarea></label>
      <p class="soft">{list.length ? `${list.length === 1 ? "They get" : `${list.length} people, and each gets`} their own link to join.${twice(who).length ? ` ${twice(who).join(" and ")} ${twice(who).length > 1 ? "are in there twice, and get one link each" : "is in there twice, and gets one link"}.` : ""}` : "You can invite people later."}</p>
    {#if bad}<p class="err" role="alert">Give your group a name first.</p>{/if}
    <button class="btn lg" disabled={busy}>{name.trim() ? `Start ${name.trim()}` : "Start the group"}</button>
    <HaveLink ask="I have an invite link" />
</form>{/if}

<style>
  h2 { font-size: 40px; padding-right: 34px; }
  form, .join { display: grid; gap: 16px; }
  label, .ic { display: grid; gap: 8px; } .ic > span { font-weight: 600; }
  label span { font-weight: 600; }
  .btn { width: 100%; margin-top: 6px; }
</style>
