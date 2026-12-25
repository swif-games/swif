<script lang="ts">
  // The front door, for somebody who isn't signed in: in the swif app, or on a swif nobody has been in yet. Browsers get Web.svelte.
  import HaveLink from "../parts/HaveLink.svelte";
  import Plain from "../parts/Plain.svelte";
  import { store } from "../lib/store.svelte";
</script>

{#if store.fresh}<Plain head="Almost ready" body="Nobody has started using this swif yet. If you set it up, open the link you got at the end." />
{:else}<Plain head="Software with friends" body="Joined in your browser? Use it to sign in here too.">
  <button class="btn lg" onclick={() => store.viaBrowser()}>Sign in with your browser</button>
  <div class="new"><HaveLink label="New here? Paste your friend's invite link" /></div>
  <p class="soft">Or use your email. <button class="link" onclick={() => { history.pushState(null, "", "/signin"); store.screen = "web"; }}>Sign in</button></p>
</Plain>{/if}

<style>.new { width: 100%; margin: 14px 0 6px; padding-top: 24px; border-top: 1px solid var(--line-strong); } .link { display: inline; min-height: 0; margin-left: 4px; color: var(--text); }</style>
