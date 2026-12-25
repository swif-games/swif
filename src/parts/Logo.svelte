<script lang="ts">
  // The swif wordmark, drawn by hand in brand/draw.mjs. Each dot is a head: two friends in the w, one on the i.
  // Below about 40px tall the dots are drawn a little bigger, or they disappear.
  let { height = 28 }: { height?: number } = $props();
  const r = $derived(height < 40 ? 16.5 : 14);
</script>

<svg viewBox="0 -54 324 156" {height} width={(height * 324) / 156} role="img" aria-label="swif">
  <g fill="none" stroke="currentColor" stroke-width="23"><path d="M68 25C62 14 53 11 41 11C27 11 18 17 18 28C18 40 29 44 42 48C58 52 70 57 70 71C70 83 58 89 42 89C28 89 17 84 11 72" /><path d="M99 0V58C99 78 109 89 125 89C141 89 151 78 151 58V0M151 58C151 78 161 89 177 89C193 89 203 78 203 58V0" /><path d="M237 0V100" /><path d="M280 100V-8C280 -30 291 -41 312 -41H320M258 11H318" /></g>
  <circle cx="125" cy="-23" {r} fill="#8fdcf0" /><circle cx="177" cy="-23" {r} fill="#ffb48a" /><circle cx="237" cy="-23" {r} fill="#f2c14e" />
</svg>

<style>
  svg { display: block; }
</style>
