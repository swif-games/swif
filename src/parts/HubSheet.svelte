<script lang="ts">
  // Bringing something in from GitHub: say what happens, then choose a project. GitHub's own page is where you say yes.
  import type { Project } from "../lib/hub";
  import { store } from "../lib/store.svelte";
  import { when } from "../lib/when";
  import HubMark from "./HubMark.svelte";
  import Icon from "./Icon.svelte";
  let { no = false }: { /** Came back without choosing anything. */ no?: boolean } = $props();
  let q = $state(""), all = $state<Project[] | null>(null), bad = $state(""), left = $state(false);
  const target = $derived(store.updating ? store.find(store.updating) : undefined);
  const found = $derived((all ?? []).filter((p) => p.repo.toLowerCase().includes(q.trim().toLowerCase())));
  /** Yours, and already in this group. Updating something, you can choose any of them. */
  const has = (p: Project) => (target ? undefined : store.items.find((i) => i.by === store.me && i.git?.id === p.id));
  const here = (n: HTMLElement) => { setTimeout(() => n.focus()); };
  async function look() { bad = ""; all = null; try { all = await store.projects(); } catch (e) { bad = (e as Error).message; if (/connect again/i.test(bad)) store.hub = ""; } }
  $effect(() => { if (store.hub) void look(); });
  async function go(more = false) { left = await store.goHub(more); }
</script>

{#if !store.hub}
  <h2>{target ? `Update ${target.name} from GitHub` : "Bring it from GitHub"}</h2>
  {#if left}<p role="status">Carry on in your browser. Come back here when you're done.</p>
    <div class="do"><button class="btn lg" onclick={() => void store.load()}>I'm done</button><button class="link" onclick={() => void go()}>Open it again</button></div>
  {:else if no}
    <p role="status">GitHub isn't connected, and nothing was shared.</p>
    <div class="do"><button class="btn lg" onclick={() => void go()}>Try again</button><button class="link" onclick={() => (store.sheet = null)}>Not now</button></div>
  {:else}
    <p>On GitHub's page, pick the projects swif can read. Private ones work too.</p>
    <p class="soft">swif can't change anything there, and nothing is shared until you say so.</p>
    <div class="do"><button class="btn lg" onclick={() => void go()}><HubMark />Go to GitHub</button><button class="link" onclick={() => (store.sheet = null)}>Not now</button></div>
  {/if}
{:else}
  <h2>Choose a project</h2>
  {#if (all?.length ?? 0) > 6}<input class="field" type="search" placeholder="Find a project" aria-label="Find a project" bind:value={q} use:here />{/if}
  <ul aria-busy={!all && !bad}>{#if bad}<li class="none"><p class="err" role="alert">{bad}</p><button class="link" onclick={look}>Try again</button></li>{:else if !all}<li class="soft none" role="status"><i class="px run"></i> Asking GitHub.</li>
    {:else}{#each found as p (p.id)}{@const old = has(p)}<li><button class="who" onclick={() => (old ? store.go("item", old.id) : void store.bring(p))}><span><b>{p.name}</b>{p.public ? "Public" : "Private"}{p.at ? `, changed ${when(p.at, Date.now()).toLowerCase()}` : ""}</span>{#if old}<small>Already in {store.groupName}</small>{/if}<Icon name="right" size={18} /></button></li>
    {:else}<li class="soft none">{all.length ? `Nothing here called “${q.trim()}”.` : "You haven't let swif read any projects yet."}</li>{/each}{/if}</ul>
  <p class="soft">Don't see it? <button class="link" onclick={() => void go(true)}>Allow another on GitHub</button></p>
{/if}

<style>
  h2 { font-size: 40px; padding-right: 34px; }
  .do { display: grid; gap: 10px; } .do .btn { width: 100%; gap: 10px; } .do .link { justify-self: center; }
  /* One height, so it doesn't jump about while you search. */
  ul { height: min(330px, 40vh); overflow: auto; margin: -8px 0; }
  .who { font-family: var(--body); display: flex; align-items: center; gap: 14px; width: 100%; padding: 13px 4px 13px 0; border-bottom: 1px solid var(--line); color: var(--text-2); }
  .who span { flex: 1; } .who:hover b { color: var(--cream); } small { font-size: 13px; font-family: var(--body); color: var(--text-2); }
  b { display: block; font: 600 15px/1.4 var(--body); color: var(--text); overflow-wrap: anywhere; }
  .none { padding: 16px 0; } p .link { display: inline; min-height: 0; color: var(--text); }
  .run { background: var(--cream); animation: b 0.8s steps(2) infinite; margin-right: 8px; } @keyframes b { 50% { opacity: 0.2; } }
</style>
