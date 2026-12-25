<script lang="ts">
  // One friend's feedback, as a row in "Made by you". It opens in place.
  import { people } from "../lib/data";
  import { menu } from "../lib/menu";
  import { store } from "../lib/store.svelte";
  import { brief, type Tell } from "../lib/tell";
  import AppIcon from "./AppIcon.svelte";
  import Avatar from "./Avatar.svelte";
  import Icon from "./Icon.svelte";
  let { t, open, toggle }: { t: Tell; open: boolean; toggle: () => void } = $props();
  const i = $derived(store.find(t.app)!);
  const name = $derived(people[t.by].name), gone = $derived(store.left(t.by)), wrong = $derived(t.kind === "wrong"), says = $derived(t.kind === "say");
  /** A version went out since they wrote, so it may already be dealt with. */
  const since = $derived(!says && i.host.on === "here" && store.liveOf(i).at > t.at && t.v !== store.ver(i) && t.said.at(-1)?.who !== t.by ? store.ver(i) : "");
  const last = $derived(t.said.at(-1));
  const text = $derived(brief(t, i, store.ver(i)));
  /** What comes before the app's icon and name. */
  const title = $derived(t.again ? "It still happens in" : `${name}'s feedback on`);
  const status = $derived(last?.who === t.by ? `${name} wrote back` : last ? "You replied" : "");
  let more = $state(false), ask = $state<"" | "reply" | "no">(""), say = $state(""), big = $state(false);
  let row = $state<HTMLElement>(), dots = $state<HTMLElement>();
  const copy = () => store.copy(text, "Copied. Now paste it to your AI");
  const shut = () => { more = false; dots?.focus(); };
  function tell(e: Event) {
    e.preventDefault();
    if (ask === "reply" && !say.trim()) return;
    void store.answerTell(t, ask === "no" ? "no" : "reply", say);
    ask = ""; say = "";
    row?.focus();
  }
  const start = (n: HTMLElement) => { n.focus({ preventScroll: true }); };
</script>

<svelte:window onclick={(e) => { if (more && !(e.target as Element).closest?.(".dotwrap")) more = false; }} />
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<article onkeydown={(e) => { if (e.key !== "Escape" || !(big || more || ask)) return; e.stopPropagation(); if (big) big = false; else if (more) shut(); else ask = ""; }}>
  <button class="head" bind:this={row} aria-expanded={open} onclick={() => { store.readTell(t, { unread: false }); toggle(); }}><Avatar who={t.by} size={34} />
    <span class="txt"><b>{title} <AppIcon id={i.id} />{i.name}</b><small>{#if status}{status}{:else}{says ? "A message" : wrong ? "Something's wrong" : "An idea"}, {t.when.toLowerCase()}{#if !open}: “{t.text}”{:else if t.v}, on {t.v}{/if}{/if}</small></span>{#if t.unread}<i class="px new"></i>{/if}<Icon name="down" size={18} /></button>
  {#if open}<div class="body">
    <div class="talk"><p>“{t.text}”</p>{#each t.said as l, k (k)}<p class="soft">{l.who === store.me ? "You" : name}: “{l.text}”</p>{/each}</div>
    {#if t.error}<p class="soft">It hit an error: <code>{t.error}</code></p>{/if}
    {#if since}<p class="soft">{name} was on {t.v}. {since} is out now. Did it {wrong ? "fix this" : "add this"}?</p>{/if}
    {#if t.pic}<button class="pic" aria-label={big ? "Smaller" : `See what ${name} sent, bigger`} onclick={() => (big = !big)}><img class={[big && "big"]} src={t.pic} alt="From {name}" /></button>{/if}
    {#if ask}
      <form class="do" onsubmit={tell}>{#if ask === "no" && !gone}<p class="full">{name} gets told you won't be changing it.</p>{/if}
        <input class="field" use:start bind:value={say} maxlength="500" aria-label={ask === "no" ? "Why, if you like" : `Reply to ${name}`} placeholder={ask === "no" ? "Say why, if you like" : `Reply to ${name}`} />
        <button class="btn" disabled={ask === "reply" && !say.trim()}>{ask === "no" ? `Tell ${name}` : "Send"}</button><button type="button" class="link" onclick={() => { ask = ""; say = ""; row?.focus(); }}>{ask === "no" ? "Keep it" : "Cancel"}</button></form>
    {:else}
      <div class="do">
        {#if since}<button class="btn" onclick={() => store.answerTell(t, "done")}>{gone ? "Yes" : `Yes, tell ${name}`}</button>{/if}<button class={["btn", since && "quiet"]} onclick={copy}>Copy for my AI</button>
        {#if !gone}<button class="btn quiet" onclick={() => (ask = "reply")}>Reply</button>{/if}
        <span class="dotwrap"><button class="dots" bind:this={dots} aria-label="More" title="More" aria-haspopup="menu" aria-expanded={more} onclick={() => (more = !more)}><Icon name="more" size={22} /></button>
          {#if more}<div class="pop" role="menu" aria-label="More" use:menu={shut}>
            {#if says}<button role="menuitem" onclick={() => store.answerTell(t, "done")}>Put it away</button>{:else}<button role="menuitem" onclick={() => store.answerTell(t, "done")}>{wrong ? "I've fixed it" : "I've added it"}{#if !gone}<small>{name} gets told</small>{/if}</button>
            <button role="menuitem" onclick={() => { more = false; if (gone) store.answerTell(t, "no"); else ask = "no"; }}>I won't be changing it{#if !gone}<small>{name} gets told</small>{/if}</button>{/if}</div>{/if}</span>
      </div>
      {#if gone}<p class="soft">{name} has left, so you can't reply.</p>{/if}
      <details><summary>What gets copied</summary><pre>{text}</pre></details>
    {/if}
  </div>{/if}
</article>

<style>
  .txt :global(.appicon) { margin: -3px 7px 0 3px; }
  .talk { display: grid; gap: 8px; } .talk p { font-family: var(--body); overflow-wrap: anywhere; white-space: pre-line; } .talk p:first-child { font-size: 16px; } code { font: 12.5px var(--mono); overflow-wrap: anywhere; }
  .pic { justify-self: start; max-width: 100%; } .pic img { display: block; max-width: 100%; max-height: 120px; border-radius: 10px; box-shadow: 0 0 0 1px var(--line-strong); cursor: zoom-in; } .pic .big { max-height: 520px; cursor: zoom-out; }
  .do { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; min-height: 40px; } .do .link { min-height: 40px; padding: 0 8px; } .field { flex: 1 1 220px; width: auto; height: 40px; font-size: 14px; border-radius: 20px; } .full { flex: 1 0 100%; font-family: var(--body); color: var(--text-2); }
  @media (max-width: 1000px) { .do .btn { min-width: 0; } }
  .dots { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 11px; color: var(--text-2); } .dots:hover, .dots[aria-expanded="true"] { color: var(--text); background: rgba(128, 160, 180, 0.2); }
  .dotwrap { position: relative; } .pop { position: absolute; z-index: 5; top: calc(100% + 6px); left: 0; width: 232px; padding: 6px; border-radius: 16px; background: #101927; box-shadow: 0 0 0 1px var(--line-strong), 0 24px 60px -16px #000; }
  .pop button { display: block; width: 100%; min-height: 40px; padding: 8px 12px; border-radius: 11px; } .pop button:is(:hover, :focus-visible) { background: rgba(240, 236, 220, 0.07); outline: none; } .pop small { display: block; font-size: 13px; font-family: var(--body); color: var(--text-2); }
</style>
