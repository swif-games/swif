<script lang="ts">
  // The backdrop for the invite and landing pages: a hut under a shrub, by a lake at night. Drawn, so it's sharp on any screen.
  import { night } from "../lib/night";
  let { hut = true, shift = 0, box = "0 0 1600 900" }: { hut?: boolean; /** Which part of the scene shows. */ box?: string; /** Slides the hut along, clear of a long headline. */ shift?: number } = $props();
  /** A few stars that come and go, and fireflies over the grass. On their own, so the scene under them is only drawn once. */
  const stars = [[300, 150, 2], [610, 96, 1.6], [820, 210, 2.2], [1010, 60, 1.8], [1180, 236, 1.8], [160, 230, 1.7], [1470, 90, 2], [480, 330, 1.5]];
  const flies = [[250, 800], [410, 846], [690, 838], [930, 822], [1010, 868], [1420, 838]];
</script>

<svg class="night" viewBox={box} preserveAspectRatio="xMidYMax slice" aria-hidden="true">{@html night(hut, shift)}</svg>
<svg class="night glints" viewBox={box} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  {#each stars as [x, y, r], i}<circle class="star" cx={x} cy={y} {r} style="animation-delay:{-i * 1.7}s" />{/each}
  {#each flies as [x, y], i}<circle class="fly" cx={x} cy={y} r="2.6" style="animation-delay:{-i * 2.3}s" />{/each}
</svg>

<style>
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .glints { pointer-events: none; }
  .star { fill: #f6f1d9; opacity: 0.75; animation: shine 6s ease-in-out infinite; }
  .fly { fill: #ffdf9c; opacity: 0.7; animation: drift 11s ease-in-out infinite; }
  @keyframes shine { 50% { opacity: 0.15; } }
  @keyframes drift { 0%, 100% { opacity: 0; } 25% { opacity: 0.8; transform: translate(10px, -8px); } 50% { opacity: 0.15; transform: translate(20px, 0); } 75% { opacity: 0.75; transform: translate(8px, 7px); } }
  @media (prefers-reduced-motion: reduce) { .star, .fly { animation: none; } }
</style>
