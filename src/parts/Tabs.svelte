<script lang="ts" generics="T extends string">
  // A window with its pages down the side: your settings, and a group's.
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  let { title, tabs, at, show, whole = false, children }: { title: string; tabs: { id: T; name: string; icon: string }[]; at: T; show: (id: T) => void; /** What's on the page fills it, edge to edge. */ whole?: boolean; children: Snippet } = $props();
  /** Arrow keys move between the pages, like any set of tabs. */
  function keys(e: KeyboardEvent) {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const n = (tabs.findIndex((t) => t.id === at) + by + tabs.length) % tabs.length;
    show(tabs[n].id);
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[role=tab]")[n]?.focus();
  }
</script>

<div class={["set", tabs.length < 2 && "only"]}>
  {#if tabs.length > 1}<div class="side"><h2 tabindex="-1">{title}</h2>
    <div role="tablist" tabindex="-1" aria-orientation="vertical" aria-label={title} onkeydown={keys}>{#each tabs as t (t.id)}<button role="tab" id="tab-{t.id}" aria-selected={at === t.id} aria-controls="set-page" tabindex={at === t.id ? 0 : -1} onclick={() => show(t.id)}><Icon name={t.icon} size={18} />{t.name}</button>{/each}</div></div>{/if}
  {#key at}<div class={["page", whole && "whole"]} role={tabs.length > 1 ? "tabpanel" : undefined} id="set-page" aria-labelledby={tabs.length > 1 ? `tab-${at}` : undefined}>{@render children()}</div>{/key}
</div>

<style>
  .set { display: grid; grid-template-columns: 208px minmax(0, 1fr); height: 100%; }
  /* One page needs no list of pages. */
  .only { grid-template: minmax(0, 1fr) / minmax(0, 1fr); } .only .page:not(.whole) { padding-inline: max(34px, calc(50% - 290px)); }
  .side { display: flex; flex-direction: column; gap: 18px; padding: 28px 14px; background: var(--rail); border-right: 1px solid var(--line); }
  h2 { padding: 0 12px; font-size: 30px; white-space: nowrap; color: var(--cream); } h2:focus { outline: none; }
  [role="tablist"] { display: grid; gap: 4px; }
  [role="tab"] { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; padding: 0 12px; border-radius: 10px; font-size: 16px; font-weight: 500; color: var(--text-2); transition: background 0.15s, color 0.15s; } [role="tab"]:hover { color: var(--text); background: rgba(240, 236, 220, 0.05); }
  [role="tab"][aria-selected="true"] { color: var(--cream); background: rgba(240, 236, 220, 0.1); }
  .page { display: flex; flex-direction: column; gap: 20px; padding: 28px 34px; overflow: auto; } .page > :global(*) { flex-shrink: 0; }
  .page.whole { padding: 0; overflow: hidden; } .page.whole > :global(*) { flex: 1; min-height: 0; }
  @media (max-width: 640px) { .set { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); } .side { gap: 8px; padding: 16px; } [role="tablist"] { grid-auto-flow: column; justify-content: start; overflow: auto; } [role="tab"] :global(svg) { display: none; } .page, .only .page:not(.whole) { padding: 20px; } .page.whole { padding: 0; } }
</style>
