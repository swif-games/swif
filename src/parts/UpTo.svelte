<script lang="ts">
  // A small number, one at a time.
  let { n, pick, most = 20 }: { n: number; pick: (n: number) => void; most?: number } = $props();
</script>

<div class="upto" role="group" aria-label="Groups each"><button type="button" aria-label="One fewer" disabled={n <= 1} onclick={() => pick(n - 1)}>−</button><output aria-live="polite">{n}</output><button type="button" aria-label="One more" disabled={n >= most} onclick={() => pick(n + 1)}>+</button></div>

<style>
  .upto { flex: none; display: flex; align-items: center; border-radius: 10px; background: rgba(240, 236, 220, 0.08); }
  button { display: grid; place-items: center; padding: 0; width: 38px; height: 38px; border-radius: 10px; font: 500 20px/1 var(--body); color: var(--text); } button:hover:not(:disabled) { background: rgba(240, 236, 220, 0.1); } button:disabled { opacity: 0.35; }
  output { min-width: 24px; text-align: center; font: 600 16px/1 var(--body); font-variant-numeric: tabular-nums; color: var(--text); }
</style>
