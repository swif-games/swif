<script lang="ts">
  // Everything its maker can change about something they've shared. It's closed until they want it.
  import { tick, untrack } from "svelte";
  import type { Item } from "../lib/data";
  import { store } from "../lib/store.svelte";
  import Copies from "./Copies.svelte";
  import Fits from "./Fits.svelte";
  import Cover from "./Cover.svelte";
  import GetLink from "./GetLink.svelte";
  import HubMark from "./HubMark.svelte";
  import Icon from "./Icon.svelte";
  import Needs from "./Needs.svelte";
  let { i, needs, empty }: { i: Item; /** What its server part has to be told. */ needs: string[]; /** And what of that it hasn't been yet. */ empty: string[] } = $props();
  /** Only here, when it is in other groups too. */
  const elsewhere = $derived(i.kin && store.alsoIn(i).some((x) => x.there) ? ` in ${store.groupName}` : "");
  const here = $derived(i.host.on === "here");
  const linked = $derived(here && i.kind !== "Bot");
  const hub = $derived(store.follows(i));
  const others = $derived(store.shared(i).some((w) => w !== store.me));
  /** What's inside, said before it's opened. */
  const inside = $derived(["Name", "pictures", linked && "link", here && "updates", needs.length && "what it needs from you", i.together !== undefined && "saves", here && "what it works on"].filter(Boolean).join(", "));
  let manage = $state(false), sure = $state(false);
  /** It opens below the fold on most screens, so it comes up to meet you. */
  let managing = $state<HTMLElement>();
  let called = $state(""), about = $state(""), taken = $state("");
  const changed = $derived(!!called.trim() && (called.trim() !== i.name || about.trim() !== i.line));
  function fresh() { called = i.name; about = i.line; taken = ""; sure = false; }
  async function openManage() { manage = !manage; if (!manage) return; fresh(); await tick(); managing?.scrollIntoView({ block: "start", behavior: "smooth" }); }
  /** Opens at the first value it's still waiting for. */
  export async function fillIn() { if (!manage) fresh(); manage = true; await tick(); document.querySelector<HTMLElement>("#needs")?.scrollIntoView({ block: "center", behavior: "smooth" }); document.querySelector<HTMLElement>(`#need-${empty[0]}`)?.focus({ preventScroll: true }); }
  /** Going straight to another app's page starts it closed again. */
  const id = $derived(i.id);
  $effect(() => { void id; untrack(() => { manage = false; }); });
  function save(e: SubmitEvent) { e.preventDefault(); taken = ""; if (changed) void store.do("app.edit", { app: i.id, name: called, line: about }, "Saved", (no) => (taken = no)); }
</script>

<section class="manage" bind:this={managing}>
<button class="fold" aria-expanded={manage} onclick={openManage}><span><h2>Manage {i.name}</h2><small>{inside}</small></span><Icon name="down" size={20} /></button>
{#if manage}<div class="panel">
  <div class="part">
    <h3>What friends see</h3>
    <form onsubmit={save}>
      <label class="name"><span>Name{#if taken}<em class="err" role="alert">{taken}</em>{/if}</span><input id="called" class="field" maxlength="40" autocomplete="off" aria-invalid={!!taken} oninput={() => (taken = "")} bind:value={called} />{#if i.mark}<small class="soft">Friends see the wordmark where there is one, so change that picture too.</small>{/if}</label>
      <label><span>One line about it</span><input id="about" class="field" maxlength="140" autocomplete="off" bind:value={about} /></label>
      <button class={["btn", !changed && "quiet"]} disabled={!changed}>Save</button>
    </form>
    <button class="pics" aria-label="Change pictures" onclick={() => (store.sheet = { kind: "art", id: i.id })}>
      <span class="pic cover"><i><Cover id={i.id} /></i>Cover</span>
      {#if i.land}<span class="pic land"><i><img src={i.land} alt="" draggable="false" /></i>Landscape</span>{/if}
      <span class="pic wide"><i class={[!i.wide && "none"]}>{#if i.wide}<img src={i.wide} alt="" draggable="false" />{:else}<Icon name="plus" size={16} />{/if}</i>Banner</span>
      <span class="pic icon"><i class={[!i.icon && "none"]}>{#if i.icon}<img src={i.icon} alt="" draggable="false" />{:else}<Icon name="plus" size={16} />{/if}</i>Icon</span>
      {#if i.mark}<span class="pic mark"><i><img src={i.mark} alt="" draggable="false" /></i>Wordmark</span>{/if}
      <span class="btn sm quiet">Change pictures</span>
    </button>
  </div>

  {#if linked}<div class="part">
    <h3>Link</h3>
    <div class="line">{#key i.id}<GetLink to={store.address(i)} said="Copied. It only opens for people it's shared with">It only opens for people it's shared with.</GetLink>{/key}</div>
  </div>{/if}

  {#if here}<div class="part">
    <h3>Updates</h3>
    <div class="line"><span id="sends">{hub ? "When GitHub sends one" : "When your AI sends one"}</span>{#if !hub}<button class="link" onclick={() => (store.sheet = { kind: "guide" })}>Set up your AI</button>{/if}</div>
    <div class="pick two" role="group" aria-labelledby="sends">
      <button disabled={store.asksIn(i)} class={[!i.askMe && !store.asksIn(i) && "on"]} aria-pressed={!i.askMe && !store.asksIn(i)} onclick={() => store.do("app.edit", { app: i.id, askMe: false })}>Send it to everyone</button>
      <button class={[i.askMe && "on"]} aria-pressed={!!i.askMe} onclick={() => store.do("app.edit", { app: i.id, askMe: true })}>Ask me first</button>
    </div>
    {#if store.asksIn(i)}<p class="soft">Somebody who runs {store.groupOf(i.id).name} has to say yes to each one.</p>
    {:else if !i.askMe}<p class="soft">{#if hub}Anything pushed to {i.git?.main} goes out, whoever pushes it.{" "}{/if}If it wants something new, like the camera, you're asked first.</p>{/if}
    {#if hub}<div class="line hub"><HubMark size={16} /><span>{i.git?.repo}</span><button class="link" onclick={() => store.do("app.git", { app: i.id, on: false }, "Pushing won't update it any more")}>Stop updating from GitHub</button></div>
    {:else if i.git?.id && i.git.off}<div class="line hub"><HubMark size={16} /><span>Pushing to GitHub doesn't update it any more.</span><button class="link" onclick={() => (store.hub ? store.do("app.git", { app: i.id, on: true }, `${i.name} updates from GitHub again`) : store.openHub())}>Connect it again</button></div>{/if}
    {#if i.out?.length}<div class="line"><span title={i.out.join("\n")}>{i.out.length === 1 ? "A file you left out stays" : `${i.out.length} files you left out stay`} out of every update.</span><button class="link" onclick={() => store.do("app.ins", { app: i.id }, "The next update asks you again")}>Ask me again</button></div>{/if}
  </div>{/if}

  {#if needs.length}<div class="part" id="needs">
    <h3>What it needs from you</h3>
    <p class="soft">Your friends can't see this. Not sure what to put? Ask your AI.</p>
    <Needs names={needs} filled={i.filled ?? []} save={async (n, v) => !!(await store.do("app.value", { app: i.id, name: n, v }))} />
  </div>{/if}

  {#if i.together !== undefined}<div class="part">
    <h3>Saves</h3>
    <Copies together={i.together} pick={(t) => store.do("app.together", { app: i.id, on: t })} />
    {#if others}<p class="soft">{i.together ? "If you switch, everyone gets a copy, or the save they had before." : "If you switch, everyone shares your save. Theirs are kept, in case you switch back."}</p>{/if}
  </div>{/if}

  {#if i.kind !== "Bot"}<div class="part">
    <h3>Listed in</h3>
    <div class="pick" role="group" aria-label="Listed in">{#each [["Game", "Games"], ["App", "Apps"]] as const as [k, t] (k)}<button class={[i.kind === k && "on"]} aria-pressed={i.kind === k} onclick={() => i.kind !== k && store.do("app.edit", { app: i.id, kind: k })}>{t}</button>{/each}</div>
    <p class="soft">Friends can plan a game night for anything in Games.</p>
  </div>{/if}

  {#if here}<div class="part">
    <h3>Works on</h3>
    <Fits on={i.suits} pick={(k) => store.do("app.edit", { app: i.id, suits: k })} />
  </div>{/if}

  <div class="part">
    <h3>Stop sharing</h3>
    <div class="stop">{#if sure}<p data-ask>{@render leaves()}</p><button class="btn sm quiet danger" onclick={() => store.do("app.stop", { app: i.id }, `${i.name} is out of ${store.groupName}`).then((x) => x && store.go(store.from))}>Stop sharing</button><button class="btn sm quiet" onclick={() => (sure = false)}>Keep it</button>
    {:else}<p class="soft">{@render leaves()}</p><button class="btn sm quiet" aria-label="Stop sharing {i.name}" onclick={() => (sure = true)}>Stop sharing</button>{/if}</div>
  </div>
</div>{/if}
</section>

{#snippet leaves()}{here ? `It leaves everyone's library${elsewhere} and stops opening.` : `It leaves everyone's library${elsewhere}. The address still works.`}{elsewhere ? " Your other groups keep it." : ""}{/snippet}

<style>
  .manage { scroll-margin-top: 84px; container-type: inline-size; }
  .fold { display: flex; align-items: center; justify-content: space-between; gap: 20px; width: 100%; padding-bottom: 14px; border-bottom: 1px solid var(--line); color: var(--text-2); }
  .fold:hover { color: var(--cream); } .fold h2 { font-size: 27px; } .fold small { font-family: var(--body); display: block; margin-top: 7px; font-size: 13px; color: var(--text-3); }
  .fold > :global(svg) { flex: none; transition: transform 0.25s var(--ease); } .fold[aria-expanded="true"] > :global(svg) { transform: rotate(180deg); }
  .panel { margin-top: 20px; border-radius: 16px; background: var(--bg-raised); box-shadow: 0 0 0 1px var(--line-strong) inset; }
  .part { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 24px; } .part + .part { border-top: 1px solid var(--line); }
  h3 { font-size: 22px; line-height: 1.1; color: var(--cream); }
  p { font-size: 13px; }
  form { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 14px 10px; } .name { grid-column: 1 / -1; }
  label { display: grid; gap: 7px; } label > span { display: flex; justify-content: space-between; gap: 14px; font: 600 15px/1.4 var(--body); color: var(--text); } em { font: 13px/1.6 var(--body); color: var(--text-2); text-align: right; }
  form .btn { min-width: 88px; height: 46px; }
  /* The three pictures as they are now. One button, wherever you press it. */
  .pics { display: flex; align-items: flex-end; gap: 12px; width: 100%; margin-top: 6px; }
  .pic { font-size: 12px; font-family: var(--body); color: var(--text-3); } .pic i { position: relative; display: grid; place-items: center; height: 84px; margin-bottom: 7px; overflow: hidden; border-radius: 10px; color: var(--text-3); }
  .pic i:not(.none)::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: 0 0 0 1px var(--line-strong) inset; transition: box-shadow 0.2s; } .pics:hover .pic i:not(.none)::after { box-shadow: 0 0 0 1.5px rgba(143, 220, 240, 0.75) inset; }
  .pic i.none { border: 1px dashed var(--edge); } .pics:hover .none { color: var(--cream); border-color: var(--text-2); }
  .pic img { width: 100%; height: 100%; object-fit: cover; }
  .cover i { width: 63px; } .land i { width: 112px; } .wide { flex: 0 1 190px; } .mark { flex: 0 1 104px; } .mark i { height: 56px; border-radius: 13px; } .mark img { object-fit: contain !important; padding: 8px; } .icon i { width: 56px; height: 56px; border-radius: 13px; }
  .pics .btn { margin: 0 0 25px auto; } .pics:hover .btn { background: rgba(240, 236, 220, 0.14); }
  .two { display: grid; grid-template-columns: 1fr 1fr; } .two button { justify-content: center; padding: 0 8px; min-height: 44px; font-weight: 500; } .two button:disabled { color: var(--text-3); opacity: 0.6; }
  .line { font-family: var(--body); display: flex; align-items: center; gap: 10px; min-height: 28px; font-size: 13px; color: var(--text-2); } .line > :global(svg) { flex: none; } .line span { flex: 1; overflow-wrap: anywhere; } .line .link { flex: none; min-height: 28px; color: var(--cyan); }
  .line > :global(.link) { flex: none; min-height: 28px; color: var(--cyan); } .line > :global(span) { flex: 1; }
  #needs > :global(ul) { border-top: 0; } #needs > :global(ul > li:last-child) { border-bottom: 0; margin-bottom: -10px; }
  .stop { display: flex; align-items: center; gap: 10px; min-height: 34px; } .stop p { flex: 1; margin-right: 10px; }
  /* With room for it, the names run down the left edge, so there's one line to look along. */
  @container (min-width: 680px) { .part { position: relative; padding: 28px 28px 28px 200px; } h3 { position: absolute; top: 28px; left: 28px; width: 148px; } }
  @container (max-width: 440px) { .part { padding: 20px 18px; } .pics { flex-wrap: wrap; } .wide { flex: 1 1 0; } .pics .btn { width: 100%; margin: 4px 0 0; } .stop { flex-wrap: wrap; } .stop p { flex: 1 0 100%; } .hub { flex-wrap: wrap; } .hub .link { margin-left: 26px; } }
</style>
