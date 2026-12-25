<script lang="ts">
  // Something you made, on your own shelf: who has it, which version they're on, and the last thing said about it.
  import { people, type Item } from "../lib/data";
  import { names, store } from "../lib/store.svelte";
  import Called from "./Called.svelte";
  import Cover from "./Cover.svelte";
  import Faces from "./Faces.svelte";
  let { i }: { i: Item } = $props();
  const here = $derived(store.inNow(i)), last = $derived(i.notes.find((n) => n.by !== store.me)), trial = $derived(store.trialOf(i));
  const tag = $derived(i.broke?.gone ? "Missing a file" : i.broke ? `Broke for ${i.broke.who === store.me ? "you" : people[i.broke.who].name}` : i.versions[0].hold ? "Waiting for you" : i.asking || i.wider || i.versions[0].asking ? "Waiting for approval" : "");
  const who = $derived(i.only?.length ? names(i.only) : i.only ? "Only you" : store.room.length ? "Everyone" : "Just you so far");
</script>

<li>
  <button class="name" onclick={() => store.go("item", i.id)}>
    <span class="cover"><Cover id={i.id} />{#if tag}<span class={["tag", i.broke && "warn"]}>{tag}</span>{/if}{#if here.length}<em title="{names(here)} {here.length > 1 ? 'are' : 'is'} in it now"><Faces who={here} size={26} max={2} /></em>{/if}<b><Called name={i.name} mark={i.mark} /></b></span>
    <span class="say">{#if i.git?.bad && !i.git.off}<i class="px warn"></i>The last update from GitHub didn't go out{:else if i.asking}Nobody else can open it until somebody who runs the group says yes{:else if i.versions[0].asking}{i.versions[0].v} is waiting for approval{:else if trial}{@const t = (i.testers ?? []).filter((w) => w !== store.me)}Only {names(t) || "you"} {t.length === 1 ? "has" : "have"} {trial} so far{:else if last}{people[last.by].name}: “{last.text}”{:else}{i.line}{/if}</span>
    <span class="foot"><span class="has">{#if !i.asking}{#if store.shared(i).length}<Faces who={store.shared(i)} max={3} />{/if}<span>{who}</span>{/if}</span><span class="mono">{store.ver(i)}, {store.liveOf(i).when.toLowerCase()}</span></span>
  </button>
  {#if store.mayShare && i.host.on === "here"}<div class="quick"><button class="btn sm" aria-label="Share a new version of {i.name}" onclick={() => store.openShare(i.id)}>Share a new version</button></div>{/if}
</li>

<style>
  li { position: relative; }
  .name { display: flex; flex-direction: column; width: 100%; height: 100%; } .name:focus-visible { outline: none; }
  .cover { position: relative; display: block; width: 100%; aspect-ratio: 3 / 2; overflow: hidden; border-radius: 16px; box-shadow: 0 0 0 1px var(--line-strong), 0 20px 40px -26px #000; transition: transform 0.4s var(--ease), box-shadow 0.4s var(--ease); }
  .cover::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(0deg, rgba(5, 8, 14, 0.9), rgba(5, 8, 14, 0) 60%); box-shadow: 0 0 0 1px var(--line-strong) inset; }
  li:hover .cover, .name:focus-visible .cover { transform: translateY(-4px); box-shadow: 0 0 0 1.5px rgba(143, 220, 240, 0.75), 0 0 34px -6px rgba(143, 220, 240, 0.4); }
  .name:focus-visible .cover { box-shadow: 0 0 0 3px var(--bg), 0 0 0 5px var(--cyan); }
  .cover b { position: absolute; z-index: 1; left: 18px; right: 16px; bottom: 15px; font: 400 32px/0.95 var(--head); letter-spacing: 0.002em; color: var(--cream); transition: transform 0.35s var(--ease); }
  .tag { position: absolute; z-index: 1; top: 13px; left: 13px; background: rgba(5, 8, 14, 0.78); }
  em { position: absolute; z-index: 1; top: 10px; right: 10px; padding: 3px; border-radius: 999px; background: rgba(5, 8, 14, 0.75); } em :global(.faces) { display: flex; }
  .say { font-family: var(--body); color: var(--text-2); display: -webkit-box; margin: 13px 2px 12px; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; line-height: 1.45; overflow-wrap: anywhere; } .say:empty { display: none; } .say .px { margin: 0 9px 1px 0; }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: 14px; width: 100%; margin-top: auto; padding: 0 2px; font-size: 13px; font-family: var(--body); color: var(--text-2); } .say:empty + .foot { margin-top: 13px; }
  .has { display: flex; align-items: center; gap: 9px; } .has > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .foot .mono { flex: none; }
  .quick { position: absolute; left: 0; right: 0; top: -4px; aspect-ratio: 3 / 2; display: flex; align-items: end; padding: 16px; opacity: 0; pointer-events: none; transition: opacity 0.2s; }
  @media (hover: hover) { li:hover .quick, li:focus-within .quick { opacity: 1; } li:hover .quick .btn, li:focus-within .quick .btn { pointer-events: auto; } li:has(.quick):is(:hover, :focus-within) .cover b { transform: translateY(-46px); } }
  @media (hover: none) { .quick { display: none; } }
</style>
