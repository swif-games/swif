<script lang="ts">
  // What a server part has to be told by its maker, like the password to a weather service. It goes in and is never shown again.
  let { names, filled, save }: { names: string[]; filled: string[]; save: (name: string, v: string) => Promise<boolean> } = $props();
  let text = $state<Record<string, string>>({}), again = $state<string | null>(null), busy = $state(false);
  async function send(e: SubmitEvent, n: string) {
    e.preventDefault();
    if (!text[n]?.trim() || busy) return;
    busy = true;
    if (await save(n, text[n].trim())) { text[n] = ""; if (again === n) again = null; }
    busy = false;
  }
</script>

<ul>
  {#each names as n (n)}
    <li>{#if filled.includes(n) && again !== n}<span class="mono">{n}</span><span class="soft">Saved</span><button type="button" class="link" aria-label="Change {n}" onclick={() => (again = n)}>Change</button>
      {:else}<form onsubmit={(e) => send(e, n)}><label class="mono" for="need-{n}">{n}</label><input id="need-{n}" class="field" type="password" autocomplete="new-password" maxlength="8000" bind:value={text[n]} /><button class="btn sm" disabled={!text[n]?.trim() || busy}>Save</button></form>{/if}</li>
  {/each}
</ul>

<style>
  ul { width: 100%; list-style: none; border-top: 1px solid var(--line); }
  li { display: flex; align-items: center; gap: 14px; min-height: 58px; border-bottom: 1px solid var(--line); }
  li > .mono { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  form { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr) auto; align-items: center; gap: 14px; width: 100%; padding: 8px 0; }
  label { overflow-wrap: anywhere; }
  @media (max-width: 760px) { form { grid-template-columns: minmax(0, 1fr) auto; } label { grid-column: 1 / -1; } }
</style>
