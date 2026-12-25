<script lang="ts">
  // An app's icon, wherever its name is said and its cover isn't there. Without one: its first letter, on its own cover's colours.
  import { store } from "../lib/store.svelte";
  import { picture } from "./Cover.svelte";
  let { id, size = 20, name, icon, pic, land }: { id: string; size?: number; /** For something that isn't in the library yet. */ name?: string; icon?: string; pic?: string; land?: string } = $props();
  const i = $derived(store.find(id));
  const called = $derived(name ?? i?.name ?? id), own = $derived(icon ?? i?.icon);
  const letter = $derived([...called.trim().replace(/^(the|an?)\s+(?=\S)/i, "")][0]?.toUpperCase() ?? "");
</script>

<span class={["appicon", !own && "letter"]} style="--s:{size}px;--art:url(&quot;{own ?? pic ?? i?.pic ?? land ?? i?.land ?? picture(name ?? i?.drawn ?? called)}&quot;)" data-letter={own ? undefined : letter} aria-hidden="true"></span>

<style>
  /* Drawn with nothing inside it, so it never turns up in the words around it. */
  .appicon { position: relative; isolation: isolate; flex: none; display: inline-block; width: var(--s); height: var(--s); overflow: hidden; border-radius: calc(var(--s) * 0.24); background: var(--bg-raised) var(--art) center / cover; vertical-align: middle; }
  .appicon::after { content: ""; position: absolute; inset: 0; display: grid; place-items: center; border-radius: inherit; box-shadow: 0 0 0 1px rgba(240, 236, 220, 0.14) inset; }
  .letter { background-image: none; }
  .letter::before { content: ""; position: absolute; inset: -30%; background: var(--art) center / cover; filter: blur(calc(var(--s) * 0.16)) saturate(1.5) brightness(0.65); }
  .letter::after { content: attr(data-letter); font: 400 calc(var(--s) * 0.74)/1 var(--head); letter-spacing: 0; color: var(--cream); }
</style>
