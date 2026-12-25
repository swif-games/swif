<script lang="ts">
  // Somebody's coding AI wants to send things as them. They opened this from the link it printed.
  import { onMount } from "svelte";
  import Avatar from "../parts/Avatar.svelte";
  import Plain from "../parts/Plain.svelte";
  import { get, post } from "../lib/api";
  import { people } from "../lib/data";
  import { store } from "../lib/store.svelte";
  let label = $state(""), code = $state(""), oops = $state(""), bad = $state(""), done = $state(false), busy = $state(false);
  onMount(async () => { try { label = (await get<{ label: string }>(`ask/${store.code}`)).label; } catch (e) { bad = (e as Error).message; } });
  /** Their AI shows six letters, and a link from anybody else doesn't. */
  async function yes(e: Event) {
    e.preventDefault(); if (busy) return;
    if (!code.trim()) return void (oops = "Type the six letters your AI gave you.");
    busy = true; oops = "";
    try { const x = await post<{ ok?: boolean; again?: string }>("agree", { code: store.code, word: code }); if (x.again) oops = x.again; else done = true; } catch (e) { bad = (e as Error).message; }
    busy = false;
  }
  const home = () => { store.home(); };
</script>

{#if done}<Plain head="{label} is signed in" body="It can carry on now. If it stopped to wait, tell it you said yes. You look over each new app before friends can open it."><button class="btn lg" onclick={home}>Open swif</button></Plain>
{:else if bad}<Plain head="That didn't work" body={bad}><button class="btn lg" onclick={home}>Open swif</button></Plain>
{:else if label}<Plain head="Let {label} send things as you?" body="It can share what you make, send updates and see what broke. Say yes only if you just asked it to, on your own computer.">
  <p class="as"><Avatar who={store.me} size={34} />{people[store.me].name}</p>
  <form onsubmit={yes} novalidate><label for="word">The code your AI gave you</label><input id="word" class="field" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC DEF" aria-describedby={oops ? "oops" : undefined} aria-invalid={!!oops} bind:value={code} oninput={() => (oops = "")} />{#if oops}<p id="oops" class="err" role="alert">{oops}</p>{/if}<button class="btn lg" disabled={busy}>Yes, let it in</button></form><button class="link" onclick={home}>No, I didn't ask for this</button></Plain>{/if}

<style>.as { display: flex; align-items: center; gap: 12px; font-size: 16px; font-weight: 600; } .field { width: 260px; text-align: center; text-transform: uppercase; letter-spacing: 0.12em; font-size: 20px; }</style>
