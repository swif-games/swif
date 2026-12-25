<script lang="ts">
  // Copies of one thing that were shared one by one. Their maker picks the one to keep, and it's one from then on.
  import { get } from "../lib/api";
  import type { Item } from "../lib/data";
  import { join } from "../lib/files";
  import { store } from "../lib/store.svelte";
  import Cover from "./Cover.svelte";
  import Emblem from "./Emblem.svelte";
  import Icon from "./Icon.svelte";
  import { untrack } from "svelte";
  let { id }: { id: string } = $props();
  // What's on it stays as it was while it closes.
  const i = untrack(() => store.find(id)!), all = untrack(() => store.copies(i)), thing = i.kind === "Game" ? "game" : "app";
  let picked = $state(""), busy = $state(false), sizes = $state<Record<string, number>>({});
  const keep = $derived(all.find((x) => x.i.id === picked) ?? all[0]), rest = $derived(all.filter((x) => x !== keep));
  const where = untrack(() => new Map(all.map((x) => [x.i.id, store.inAll(x.i)]))), groups = (x: Item) => where.get(x.id)!, moves = $derived(rest.flatMap((x) => groups(x.i).map((g) => g.name)));
  get<{ apps: { id: string; size: number }[] }>("usage").then((u) => (sizes = Object.fromEntries(u.apps.map((a) => [a.id, a.size]))), () => {});
  const mb = (n?: number) => (n ? `${n >= 1e7 ? Math.round(n / 1e6) : Math.max(0.1, Math.round(n / 1e5) / 10)} MB` : "");
  async function go() {
    busy = true; const name = i.name, x = await store.makeOne(keep.i.id, rest.map((y) => y.i.id)); busy = false;
    if (!x) return;
    store.sheet = null;
    store.say(x.waits.length ? `${name} is one ${thing} now. ${join(x.waits)} gets this version once it's allowed` : `${name} is one ${thing} now, in ${join([...new Set([...groups(keep.i).map((g) => g.name), ...x.groups])])}`);
  }
</script>

<h2>Make them one {thing}</h2>
<p class="soft">Pick the one to keep. {moves.length > 1 ? "The other groups get" : `${moves[0] ?? "The other group"} gets`} it too, and your updates reach every group from now on.</p>
<ul role="radiogroup" aria-label="Which one to keep">{#each all as x, k (x.i.id)}{@const v = store.liveOf(x.i)}<li><button role="radio" aria-checked={x === keep} class={[x === keep && "on"]} onclick={() => (picked = x.i.id)}>
  <span class="art"><Cover id={x.i.id} /></span>
  <span class="in"><span class="g">{#each groups(x.i).slice(0, 1) as g (g.id)}<Emblem id={g.emblem} pic={g.icon} size={22} />{/each}<b>{join(groups(x.i).map((g) => g.name))}</b></span><span class="s">{[`Version ${v.v}`, v.when.replace(/^[A-Z](?=[a-z]+ (now|ago))/, (c) => c.toLowerCase()), mb(sizes[x.i.id])].filter(Boolean).join(", ")}</span>{#if !k}<span class="new">Newest</span>{/if}</span>
  <span class="dot"><Icon name="check" size={16} /></span></button></li>{/each}</ul>
<p class="soft">{i.kind === "Game" ? "Scores, saves" : "Saves"} and notes stay as they are in each group.</p>
<div class="two"><button class="btn lg quiet" onclick={() => (store.sheet = null)}>Not now</button><button class="btn lg" disabled={busy || !rest.length} onclick={go}>Make them one {thing}</button></div>

<style>
  h2 { padding-right: 40px; font-size: 34px; line-height: 1.1; color: var(--cream); } p { font-size: 15.5px; line-height: 1.5; text-wrap: pretty; } h2 + p { margin-top: -8px; }
  ul { display: grid; gap: 10px; }
  button[role="radio"] { position: relative; display: grid; grid-template-columns: 104px minmax(0, 1fr) 26px; align-items: center; gap: 18px; width: 100%; height: 104px; padding-right: 18px; overflow: hidden; border-radius: 14px; text-align: left; background: var(--bg-raised); box-shadow: 0 0 0 1px var(--line-strong) inset; transition: box-shadow 0.15s; }
  button[role="radio"]::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; box-shadow: 0 0 0 1px var(--line-strong) inset; } button[role="radio"]:hover::after { box-shadow: 0 0 0 1.5px rgba(143, 220, 240, 0.75) inset; } .on::after, button.on:hover::after { box-shadow: 0 0 0 2.5px var(--cream) inset !important; }
  .art { position: relative; height: 100%; overflow: hidden; }
  .in { display: grid; gap: 5px; } .g { display: flex; align-items: center; gap: 9px; min-width: 0; } .g b { overflow: hidden; text-overflow: ellipsis; font: 600 16px/1.3 var(--body); color: var(--text); white-space: nowrap; }
  .s { font: 14px/1.4 var(--body); color: var(--text-2); } .new { font: 600 13px/1.3 var(--body); color: var(--mint, #7eeabf); }
  .dot { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; color: transparent; box-shadow: 0 0 0 1.5px rgba(246, 241, 217, 0.5) inset; } .on .dot { color: var(--ink); background: var(--cream); box-shadow: none; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 2px; } .two .btn { min-width: 0; }
</style>
