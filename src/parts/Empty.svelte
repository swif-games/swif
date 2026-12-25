<script lang="ts">
  // A small drawing for a place with nothing in it yet: a box waiting for something you make, or a shelf where nothing matched.
  let { of }: { of: "box" | "shelf" } = $props();
</script>

<div><svg viewBox="0 0 220 132" width="220" height="132" aria-hidden="true">
  <ellipse cx="110" cy="66" rx="104" ry="62" fill="#17344c" opacity=".55" />
  <g fill="#f6f1d9"><circle cx="34" cy="40" r="1.6" opacity=".6" /><circle cx="186" cy="30" r="1.8" opacity=".7" /><circle cx="58" cy="18" r="1.3" opacity=".5" /><circle cx="198" cy="66" r="1.3" opacity=".5" /><circle cx="22" cy="74" r="1.2" opacity=".45" /></g>
  {#if of === "box"}
    <ellipse cx="110" cy="119" rx="62" ry="6" fill="#05080e" opacity=".45" />
    <path fill="#ffd98a" opacity=".16" d="M72 72 50 6h120l-22 66Z" />
    <path fill="#6d4128" d="M66 70h88v12H66Z" />
    <g transform="rotate(-14 84 40)"><rect x="73" y="29" width="22" height="22" rx="5" fill="#8fdcf0" /><rect x="73" y="45" width="22" height="6" rx="3" fill="#5fb4cc" /><g fill="#0d1b2b"><circle cx="79" cy="35" r="1.9" /><circle cx="89" cy="35" r="1.9" /><circle cx="84" cy="40" r="1.9" /><circle cx="79" cy="45" r="1.9" /><circle cx="89" cy="45" r="1.9" /></g></g>
    <path fill="#ffd98a" d="m113 12 4.2 8.9 9.8 1.3-7.2 6.8 1.8 9.7-8.6-4.8-8.6 4.8 1.8-9.7-7.2-6.8 9.8-1.3Z" />
    <path fill="#f0917a" d="M143 60c-9-6-12-10-12-14.2a6.3 6.3 0 0 1 12-2.3 6.3 6.3 0 0 1 12 2.3c0 4.2-3 8.2-12 14.2Z" />
    <path fill="#b87043" d="M66 76h88l-5 39a4 4 0 0 1-4 3.5H75a4 4 0 0 1-4-3.5Z" /><path fill="#96562f" d="M126 76h28l-5 39a4 4 0 0 1-4 3.5h-22Z" /><path fill="#8a4d2b" d="M66 76h88l-.8 6H66.8Z" />
    <path fill="#d08a58" d="M66 75 44 88l9 8 22-17Z" /><path fill="#a9623a" d="m154 75 22 13-9 8-22-17Z" /><path fill="#f6f1d9" opacity=".85" d="M84 98h24v9H84Z" /><path stroke="#b87043" stroke-width="1.6" d="M88 101h16M88 104h10" />
  {:else}
    <path fill="#8a5636" d="M30 100h160v9H30Z" /><path fill="#5f3824" d="M30 106h160v3H30ZM46 109h8v12l-8-7ZM166 109h8v5l-8 7Z" />
    <g fill="none" stroke="#5d7f93" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round"><rect x="46" y="56" width="32" height="43" rx="6" /><rect x="142" y="56" width="32" height="43" rx="6" /></g>
    <path fill="#e08a4a" d="M88 100c-4-13 6-23 21-23 14 0 24 8 23 18 6 0 9-3 9-7 0-3 5-3 5 0 0 8-6 12-14 12Z" /><path fill="#f0a868" d="M96 84c4-4 9-5 14-5 9 0 16 4 19 9-9-5-22-7-33-4Z" />
    <path fill="#e08a4a" d="M80 82l3-12 8 5h7l8-5 2 12c1 10-6 16-14 16s-15-6-14-16Z" /><path fill="none" stroke="#3b2430" stroke-width="1.7" stroke-linecap="round" d="M85 85q2.5 2.3 5 0M98 85q2.5 2.3 5 0" /><path fill="#8a3f36" d="M92.5 89h3l-1.5 1.8Z" />
    <g fill="none" stroke="#f6f1d9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M116 60h6l-6 7h6" opacity=".9" /><path d="M128 44h8l-8 9h8" opacity=".7" /><path d="M144 24h10l-10 12h10" opacity=".5" /></g>
  {/if}
</svg></div>

<style>div { margin-bottom: 14px; } svg { display: block; max-width: 100%; }</style>
