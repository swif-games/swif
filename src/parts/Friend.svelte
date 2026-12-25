<script lang="ts">
  // One person: what they're up to, what they've made for this group, and what they may do here.
  import { people, type Who } from "../lib/data";
  import { store, type Role } from "../lib/store.svelte";
  import Avatar from "./Avatar.svelte";
  import GroupArt from "./GroupArt.svelte";
  import { menu } from "../lib/menu";
  import Cover from "./Cover.svelte";
  import Icon from "./Icon.svelte";
  let { who }: { who: Who } = $props();
  let sure = $state(false);
  let hand = $state(false);
  /** A question takes the place of what was there, and the card stays the size it was. */
  let tall = $state(0);
  const ask = () => { tall = box?.offsetHeight ?? 0; open = ""; };
  const made = $derived(store.items.filter((i) => i.by === who));
  const hidden = $derived(store.hiddenBy(who));
  const name = $derived(people[who].name);
  const here = $derived(store.room.includes(who));
  /** From least to most. */
  const roles: [Role, string, string][] = [["none", "Only open things", "And that's all."], ["ask", "Ask to share", "You say yes before anybody else sees it."], ["share", "Share freely", "It goes straight to the group."], ["run", "Help run the group", "Invite and remove people, and say yes to new things."]];
  const at = $derived(roles.findIndex(([r]) => r === store.role(who)));
  /** What they're in right now, and the picture across the top. */
  const app = $derived(here ? store.items.find((i) => store.inNow(i).includes(who)) : undefined);
  const runs = $derived(here && store.runs), owner = $derived(who === store.crew.owner), owns = $derived(store.crew.owner === store.me);
  let open = $state<"" | "can" | "more">("");
  let box = $state<HTMLElement>();
  const low = (t: string) => t[0].toLowerCase() + t.slice(1);
  /** For somebody who joined with just a name, and lost the browser they joined in. */
  async function backIn() {
    shut();
    const x = await store.do("group.backin", { group: store.group, who });
    if (x) await store.copy(`${location.origin}/signin/${(x as unknown as { code: string }).code}`, `Copied. It signs ${name} in once, within a day. Send it only to them`);
  }
  function shut(back = true) {
    const was = open;
    open = "";
    if (back && was) box?.querySelector<HTMLElement>(`[data-open=${was}]`)?.focus();
  }
</script>

<svelte:window onclick={(e) => { if (open && !(e.target as Element).closest?.(".may")) shut(false); }} />

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="card" class:asking={sure || hand} class:short={!made.length && !(runs && !owner)} class:bare={!made.length} style:height={(sure || hand) && made.length && tall ? `${tall}px` : undefined} bind:this={box} onkeydown={(e) => { if (e.key === "Escape" && (open || sure || hand)) { e.stopPropagation(); if (open) shut(); else sure = hand = false; } }}>
  <div class="art">{#if app}<Cover id={app.id} />{:else}<GroupArt wide={store.crew.wide} sky={store.crew.sky ?? store.crew.emblem} high={156} />{/if}</div>
  <div class="top"><span class="face"><Avatar {who} size={108} dot /></span><div><h2>{name}</h2>
    {#if app}<button class="at in" onclick={() => store.go("item", app.id)}>{store.doing(who)}<Icon name="right" size={15} /></button>
    {:else}<p class="at">{here ? `${owner ? "Owner. " : ""}${store.doing(who)}` : `Not in ${store.groupName} any more`}</p>{/if}</div></div>
  {#if made.length || (!sure && !hand)}
    <div class="body" inert={sure || hand}>
      {#if made.length}<p class="label">Made for {store.groupName}</p>
        <div class={["shelf", `n${Math.min(made.length, 3)}`]}>{#each made as i (i.id)}<button class="made" onclick={() => store.go("item", i.id)}><span class="pic"><Cover id={i.id} /></span><span><b>{i.name}</b>{i.line}</span></button>{/each}</div>
      {:else}<p class="soft">{hidden && store.runs ? "Nothing you can open." : `Nothing made for ${store.groupName} yet.`}</p>{/if}
    </div>
    {#if runs && !owner && !sure && !hand}
      <div class="may">
        <p><span class="can">{name} can <button class="drop" data-open="can" aria-haspopup="menu" aria-expanded={open === "can"} onclick={() => (open === "can" ? shut() : (open = "can"))}>{@render steps(at)}{low(roles[at][1])}<Icon name="down" size={15} /></button></span><small>{roles[at][2]}</small></p>
        <button class="dots" data-open="more" aria-label="More for {name}" title="More" aria-haspopup="menu" aria-expanded={open === "more"} onclick={() => (open === "more" ? shut() : (open = "more"))}><Icon name="more" size={22} /></button>
        {#if open === "can"}<div class="pop all" role="menu" aria-label="{name} can" use:menu={shut}>{#each roles as [r, label, says], k (r)}<button role="menuitemradio" aria-checked={k === at} onclick={() => { shut(); void store.do("group.role", { group: store.group, who, role: r }); }}>{@render steps(k)}<span><b>{label}</b>{says}</span>{#if k === at}<i class="tick"><Icon name="check" size={18} /></i>{/if}</button>{/each}</div>
        {:else if open === "more"}<div class="pop else" role="menu" aria-label="More for {name}" use:menu={shut}>
          {#if owns}<button role="menuitem" onclick={() => { ask(); hand = true; }}>Make {name} the owner</button><hr />{/if}
          <button role="menuitem" onclick={() => { ask(); sure = true; }}>Remove from {store.groupName}</button>{#if store.crew.nomail.includes(who)}<button role="menuitem" onclick={backIn}>Copy a link to sign {name} back in</button>{/if}</div>{/if}
      </div>
    {/if}
  {/if}
  {#if hand}
    <div class="gone"><h3>Make {name} the owner?</h3><p data-ask>{name} will own {store.groupName}. You'll still help run it, but only {name} can hand it back.</p>
      <div class="row wrap"><button class="btn quiet danger" onclick={() => { hand = false; void store.do("group.owner", { group: store.group, who }, `${name} owns ${store.groupName} now`); }}>Make {name} the owner</button><button class="btn quiet" onclick={() => (hand = false)}>Keep it</button></div></div>
  {/if}
  {#if sure}
    <div class="gone"><h3>Remove {name}?</h3><p data-ask>{name} loses this library right away, and what's in it stops opening.{made.some((i) => i.host.on === "here") ? " What they made stays here, and you can look after it or take it out." : ""}{made.some((i) => i.host.on === "web") ? ` ${made.filter((i) => i.host.on === "web").map((i) => i.name).join(" and ")} is on their own site, so it still opens there.` : ""}{hidden ? ` ${hidden === 1 ? "One thing" : `${hidden} things`} they shared with only a few people stays with those people.` : ""}{store.crew.open ? " The group link gets turned off, so they can't use it to come back." : ""}</p>
      <div class="row wrap"><button class="btn quiet danger" onclick={async () => { if (await store.do("group.remove", { group: store.group, who }, `${name} is out of ${store.groupName}`)) store.sheet = null; }}>Remove {name}</button><button class="btn quiet" onclick={() => (sure = false)}>Keep {name}</button></div></div>
  {/if}
</div>

{#snippet steps(n: number)}<span class="steps" aria-hidden="true">{#each roles as [r], k (r)}<i class={[k <= n && "on"]}></i>{/each}</span>{/snippet}

<style>
  .card { display: flex; flex-direction: column; min-height: 436px; }
  /* With nothing made there's little to say. Where a question can take its place, the card is that tall from the start. */
  .short { min-height: 0; } .bare .body { flex: 1; align-content: center; } .short .body { padding-bottom: 38px; } .may, .gone { margin-top: auto !important; }
  .asking .body { flex: 0 1 auto; min-height: 0; overflow: hidden; opacity: 0.45; mask-image: linear-gradient(#000 60%, transparent); } .asking > :not(.body) { flex: none; }
  .art { position: relative; height: 156px; overflow: hidden; border-radius: 22px 22px 0 0; } .art :global(svg) { position: absolute; inset: 0; width: 100%; height: 100%; } .art::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, var(--bg-raised), rgba(11, 17, 27, 0.55) 38%, rgba(11, 17, 27, 0) 80%); }
  .top { position: relative; display: flex; align-items: flex-end; gap: 20px; margin-top: -58px; padding: 0 34px; }
  .face { flex: none; height: 108px; border-radius: 50%; box-shadow: 0 0 0 5px var(--bg-raised); } .face :global(.avatar > i) { right: 6px; bottom: 6px; width: 16px; height: 16px; box-shadow: 0 0 0 4px var(--bg-raised); }
  h2 { font-size: 46px; line-height: 1; overflow-wrap: anywhere; }
  .at { display: flex; align-items: center; gap: 4px; min-height: 26px; font-family: var(--body); color: var(--text-2); } .in { color: var(--cyan); } .in:hover { text-decoration: underline; text-underline-offset: 4px; }
  .body { display: grid; justify-items: start; gap: 12px; max-height: max(150px, calc(100vh - 400px)); padding: 26px 34px 30px; overflow: auto; }
  .shelf { display: grid; gap: 18px 14px; width: 100%; } .n2 { grid-template-columns: 1fr 1fr; } .n3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .made { align-self: start; font-size: 13px; line-height: 1.4; font-family: var(--body); color: var(--text-2); } .pic { position: relative; display: block; overflow: hidden; border-radius: 12px; aspect-ratio: 4 / 5; } .n2 .pic { aspect-ratio: 5 / 4; }
  .pic::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: 0 0 0 1px var(--line-strong) inset; }
  .made b { display: block; margin: 9px 0 2px; font: 400 23px/1.05 var(--head); color: var(--text); overflow-wrap: anywhere; } .made:hover b { color: var(--cream); }
  .n1 .made { display: flex; align-items: center; gap: 18px; } .n1 .pic { flex: none; width: 150px; aspect-ratio: 5 / 4; } .n1 b { margin: 0 0 4px; font-size: 27px; }
  .may, .gone { border-top: 1px solid var(--line-strong); border-radius: 0 0 22px 22px; background: var(--bg); }
  .may { position: relative; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 16px 20px 18px 34px; } .may p { display: grid; gap: 8px; } .may small { font-size: 13px; font-family: var(--body); color: var(--text-2); }
  .can { display: flex; align-items: center; gap: 12px; font-size: 15px; font-weight: 600; } .drop { display: flex; align-items: center; gap: 10px; height: 40px; padding: 0 12px 0 14px; border-radius: 11px; font-size: 15px; font-weight: 500; background: rgba(128, 160, 180, 0.2); } .drop:hover { background: rgba(128, 160, 180, 0.28); }
  .dots { flex: none; display: grid; place-items: center; width: 42px; height: 42px; border-radius: 11px; color: var(--text-2); } .dots:hover, .dots[aria-expanded="true"] { color: var(--text); background: rgba(128, 160, 180, 0.2); }
  .steps { flex: none; display: inline-flex; align-items: flex-end; gap: 2.5px; height: 15px; } .steps i { width: 3.5px; height: 5px; border-radius: 2px; background: rgba(240, 236, 220, 0.24); } .steps i:nth-child(2) { height: 8px; } .steps i:nth-child(3) { height: 11.5px; } .steps i:nth-child(4) { height: 15px; } .steps .on { background: var(--cyan); }
  .pop { position: absolute; z-index: 5; bottom: calc(100% - 8px); padding: 6px; border-radius: 16px; background: #101927; box-shadow: 0 0 0 1px var(--line-strong), 0 24px 60px -16px #000; } .pop button { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 40px; padding: 0 12px; border-radius: 11px; } .pop button:is(:hover, :focus-visible) { background: rgba(240, 236, 220, 0.07); outline: none; }
  .all { left: 22px; width: min(392px, calc(100% - 44px)); } .all button { min-height: 58px; } .all button > span:not(.steps) { flex: 1; font-size: 13px; font-family: var(--body); color: var(--text-2); } .all b { display: block; font: 600 15px/1.4 var(--body); color: var(--text); } .tick { display: flex; color: var(--cyan); }
  .else { right: 20px; width: 262px; } hr { margin: 6px 12px; border: 0; border-top: 1px solid var(--line-strong); }
  .gone { display: grid; gap: 12px; margin-top: 28px; padding: 24px 34px 30px; font-family: var(--body); color: var(--text-2); } .gone h3 { font-size: 30px; color: var(--text); } .gone .row { gap: 10px; margin-top: 8px; }
  @media (max-height: 700px) { .art { height: 110px; } }
</style>
