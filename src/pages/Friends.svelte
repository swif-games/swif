<script lang="ts">
  // Asked once, after the host's first group. Later it's in Settings.
  import Plain from "../parts/Plain.svelte";
  import UpTo from "../parts/UpTo.svelte";
  import { store } from "../lib/store.svelte";
  let may = $state(false), n = $state(3), busy = $state(false);
  async function done() { busy = true; await store.do("host.friends", { n: may ? n : 0 }); busy = false; }
</script>

<Plain head="Can people you invite start their own groups?" body="They'd run on your server. People they invite can't.">
  <div class="two" role="radiogroup" aria-label="Can people you invite start their own groups?">
    <label class={[!may && "on"]}><input type="radio" name="may" checked={!may} onchange={() => (may = false)} /><b>No</b></label>
    <div class={["yes", may && "on"]}><label><input type="radio" name="may" checked={may} onchange={() => (may = true)} /><b>Yes, up to {n} each</b></label><UpTo {n} pick={(x) => { n = x; may = true; }} /></div>
  </div>
  <button class="btn lg" disabled={busy} onclick={done}>Continue</button>
  <p class="soft">You can change this in Settings.</p>
</Plain>

<style>
  .two { display: grid; gap: 10px; width: 100%; margin: 6px 0; text-align: left; }
  .two > * { display: flex; align-items: center; min-height: 64px; padding: 0 18px; border-radius: 14px; background: rgba(5, 8, 14, 0.7); box-shadow: inset 0 0 0 1px var(--line-strong); transition: box-shadow 0.18s; }
  .two > .on { box-shadow: inset 0 0 0 2px var(--cyan); }
  label { display: flex; align-items: center; gap: 14px; flex: 1; min-height: 64px; cursor: pointer; } input { flex: none; width: 18px; height: 18px; margin: 0; accent-color: var(--cyan); }
  b { font: 600 16px/1.3 var(--body); color: var(--text); }
</style>
