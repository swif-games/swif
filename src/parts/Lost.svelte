<script lang="ts">
  // "I can't get in": what to do about it, wherever they were signing in.
  import { post } from "../lib/api";
  import { store } from "../lib/store.svelte";
  let { mail, no }: { /** The email they've typed. */ mail: string; /** Says what's wrong, where the page says such things. */ no: (text: string) => void } = $props();
  let sent = $state(false), busy = $state(false);
  async function forgot() {
    if (!mail.trim()) return no("Add your email first.");
    no(""); busy = true;
    try { await post("forgot", { email: mail.trim() }); sent = true; } catch (x) { no((x as Error).message); }
    busy = false;
  }
</script>

{#if sent}<p class="soft" role="status">If there's a swif account with that email, a link is on its way. It works for an hour. Look in your spam too.</p>
{:else}<p class="soft" role="status">If you joined with just your name, whoever runs your group can send you a link.{store.mails ? "" : " Forgot your password? Ask whoever invited you to swif for help."}</p>{#if store.mails}<button type="button" class="btn quiet" disabled={busy} onclick={forgot}>Email me a new password link</button>{/if}{/if}
