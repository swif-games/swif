<script lang="ts">
  // The sidebar: your group, where to go, and who's around. What there is to open lives in the library.
  import { people } from "../lib/data";
  import { store } from "../lib/store.svelte";
  import { menu } from "../lib/menu";
  import { fit } from "../lib/fit";
  import Avatar from "./Avatar.svelte";
  import Emblem from "./Emblem.svelte";
  import GroupArt from "./GroupArt.svelte";
  import Logo from "./Logo.svelte";
  import Icon from "./Icon.svelte";
  let open = $state(false);
  let wide = $state(1280);
  let name = $state<HTMLButtonElement>();
  const shut = () => { open = false; name?.focus(); };
  const show = (kind: "friends" | "invite" | "settings" | "group") => { open = false; store.sheet = { kind }; };
  /** The group's picture heads the sidebar. In more than one group, each also gets a tile down the left, in the order you joined them. */
  const solo = $derived(store.groups.length < 2);
  const size = $derived(store.crew.members.length);
  const things = (n: number) => (n === 1 ? "1 thing needs you" : `${n} things need you`);
  /** With a lot of groups the strip scrolls, so keep the open one in sight. */
  function seen(node: HTMLElement, here: boolean) {
    const look = (h: boolean) => h && node.scrollIntoView({ block: "nearest", inline: "center" });
    look(here);
    return { update: look };
  }
  /** Somebody who came for a friend's thing: opening it is the bright button until they've shared something. */
  const visiting = $derived(store.came && !store.items.some((i) => i.by === store.me));
  /** Whoever is in something comes first. */
  const online = $derived(store.room.filter((w) => store.online(w)).sort((a, b) => Number(store.doing(a) === "Online") - Number(store.doing(b) === "Online")));
  /** An app's page belongs to wherever you opened it from. */
  const at = $derived(store.view === "item" ? store.from : store.view);
</script>

<svelte:window bind:innerWidth={wide} onkeydown={(e) => { if (e.key === "Escape" && open) shut(); }} />
<nav aria-label="swif" class={[solo ? "solo" : "many", store.groupName.length > 22 && "long"]}>
  <div class="art" aria-hidden="true"><div class={["pic", store.crew.wide && "own"]}><GroupArt wide={store.crew.wide} sky={store.crew.sky ?? store.crew.emblem} /></div></div>
  {#if !solo}
    <div class="groups" role="group" aria-label="Your groups">
      {#each store.groups as g (g.id)}
        {@const n = store.needsIn(g.id)}
        {@const here = g.id === store.group}
        <button class="tile" use:seen={here} aria-current={here ? "true" : undefined} aria-label={n && !here ? `${g.name}, ${things(n)}` : g.name} title={n && !here ? `${g.name}: ${things(n)}` : g.name} onclick={() => (here ? store.go("home") : store.switchGroup(g.id))}><Emblem id={g.emblem} pic={g.icon} size={wide > 820 ? 40 : 30} />{#if n && !here}<i class="px {store.worstIn([g.id])}"></i>{/if}</button>
      {/each}
      {#if store.mayStart}<button class="tile line" aria-label="Start a group" title="Start a group" onclick={() => show("group")}><Icon name="plus" size={16} /></button>{/if}
    </div>
  {/if}
  <button class="brand" aria-label="swif" onclick={() => store.go("home")}><Logo height={28} /></button>
  <div class="title">
    <button class="pickname" bind:this={name} aria-haspopup="menu" aria-expanded={open} title="Group menu" onclick={() => (open = !open)}>
      <span class="called" use:fit={{ max: 42, min: wide > 820 ? (store.groupName.length > 22 ? 24 : 30) : 24, lines: store.groupName.length > 22 ? 3 : 1, lh: 1.1, text: store.groupName }}>{store.groupName}</span>
      <span class="sub">{size > 1 ? `${size} people` : "Just you"}<Icon name="down" size={14} /></span>
    </button>
    <button class="tool pals" aria-label="People" title="People" onclick={() => show("friends")}><Icon name="people" /></button>
    {#if open}
      <button class="catch" tabindex="-1" aria-label="Close the menu" onclick={() => (open = false)}></button>
      <div class="menu" role="menu" aria-label={store.groupName} use:menu={shut}>
        <button role="menuitem" onclick={() => show("friends")}><Icon name="people" size={18} />People</button>
        {#if store.runs}
          <button role="menuitem" onclick={() => show("invite")}><Icon name="invite" size={18} />Invite friends</button>
          <button role="menuitem" onclick={() => show("settings")}><Icon name="tune" size={18} />Group settings</button>
        {/if}
        {#if store.mayLeave}<button role="menuitem" onclick={() => { open = false; store.sheet = { kind: "friends", leave: true }; }}><Icon name="left" size={18} />Leave {store.groupName}</button>{:else if store.mayClose}<button role="menuitem" onclick={() => { open = false; store.sheet = { kind: "friends", leave: true }; }}><Icon name="x" size={18} />Delete {store.groupName}</button>{/if}
        {#if wide <= 820}<button role="menuitem" onclick={() => { open = false; store.sheet = { kind: "me" }; }}><Icon name="tune" size={18} />Your settings</button>{/if}
        <hr />
        <button role="menuitem" onclick={() => show("group")}><Icon name={store.mayStart ? "plus" : "link"} size={18} />{store.mayStart ? "Start a group" : "Join another group"}</button>
      </div>
    {/if}
  </div>
  <button class={["btn share", visiting && "quiet"]} aria-label="Share something" disabled={!store.mayShare} title={store.mayShare ? "" : "Whoever runs this group shares things here"} onclick={() => store.shareMore()}><Icon name="plus" size={17} /><span>Share<i>&nbsp;something</i></span></button>
  <div class="nav">
    <button class={[at === "home" && "on"]} aria-current={at !== "home" ? undefined : store.view === "item" ? "true" : "page"} onclick={() => store.go("home")}><Icon name="home" size={18} />Library</button>
    <button class={[at === "yours" && "on"]} aria-current={at !== "yours" ? undefined : store.view === "item" ? "true" : "page"} onclick={() => store.go("yours")}><Icon name="yours" size={18} />Made by you{#if store.broken.length}<i class="px warn"></i>{:else if store.toldIn(store.group).length || store.sentIn(store.group).length}<i class="px new"></i>{/if}</button>
  </div>
  <section class="friends" aria-label="People">
    <div class="who">
      <button class="crew" aria-label="People, {online.length} online" onclick={() => (store.sheet = { kind: "friends" })}>{!store.room.length ? (store.crew.invited.length ? `${store.crew.invited.length} invited` : "Just you so far") : online.length ? `${online.length} online` : "Nobody online"}<Icon name="right" size={14} /></button>
      {#if store.runs && store.room.length}<button class="tool" aria-label="Invite friends" title="Invite friends" onclick={() => (store.sheet = { kind: "invite" })}><Icon name="invite" /></button>{/if}
    </div>
    <ul>{#each online as w (w)}<li><button onclick={() => (store.sheet = { kind: "friend", who: w })}><Avatar who={w} size={30} dot /><span>{people[w].name}{#if store.doing(w) !== "Online"}<small>{store.doing(w)}</small>{/if}</span></button></li>{/each}</ul>
    {#if store.crew.voice}<a class="link voice" href="https://{store.crew.voice}" target="_blank" rel="noopener noreferrer">Open Discord</a>{/if}
    {#if store.runs && !store.room.length}<button class="btn sm quiet" onclick={() => (store.sheet = { kind: "invite" })}>Invite friends</button>{/if}
  </section>
  {#if store.newApp}<div class="fresh" role="status"><p><b>There's a new swif</b>{#if !store.restarts}Close this window and open swif again.{/if}</p>{#if store.restarts}<button class="btn sm quiet" disabled={store.newApp === "going"} onclick={() => store.updateApp()}>{store.newApp === "going" ? "Updating…" : "Restart to update"}</button>{/if}</div>{/if}
  <div class="me"><button class="you" aria-label="You, {people[store.me].name}" onclick={() => (store.sheet = { kind: "me" })}><Avatar who={store.me} size={30} /><span>{people[store.me].name}</span></button>
    <button class="tool" aria-label="Settings" title="Settings" onclick={() => (store.sheet = { kind: "me" })}><Icon name="tune" size={18} /></button></div>
</nav>

<style>
  nav { position: relative; display: flex; flex-direction: column; gap: 12px; padding: 14px 14px 14px; min-height: 0; }
  .brand { align-self: start; justify-self: start; padding: 4px 8px 6px; color: var(--cream); }
  .brand:hover { opacity: 0.8; }
  /* More than one group: a strip of them down the far left, and the rest of the sidebar beside it. */
  .many { padding-left: 76px; padding-right: 12px; }
  .groups { position: absolute; inset: 0 auto 0 0; display: flex; flex-direction: column; align-items: center; gap: 12px; width: 64px; padding: 16px 0; overflow: hidden auto; scrollbar-width: none; background: #08131f; }
  .tile { position: relative; flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; color: var(--cream); transition: filter 0.2s; }
  .tile::before { content: ""; position: absolute; inset: -5px; }
  .tile::after { content: ""; position: absolute; left: -12px; width: 4px; height: 0; border-radius: 0 4px 4px 0; background: var(--cream); transition: height 0.25s var(--ease); }
  .tile:not(.line):hover::after { height: 12px; } .tile[aria-current]::after, .tile[aria-current]:hover::after { height: 26px; }
  .tile:hover { filter: brightness(1.15); }
  .tile .px { position: absolute; top: -3px; right: -3px; width: 10px; height: 10px; box-shadow: 0 0 0 2.5px #08131f; }
  .line { color: var(--text-2); box-shadow: 0 0 0 1px var(--line-strong) inset; } .line:hover { color: var(--cream); }
  /* The group's picture, behind the logo and the name. It runs on under the page's rounded corner. */
  .art { position: absolute; z-index: -1; top: 0; left: 0; width: 320px; height: 192px; overflow: hidden; mask-image: linear-gradient(90deg, #000 250px, transparent); }
  .pic { position: relative; isolation: isolate; width: 320px; height: 192px; } .pic.own { width: 282px; height: 188px; mask-image: linear-gradient(90deg, #000 244px, transparent); } .pic :global(svg) { width: 248px; height: 176px; overflow: visible; }
  .art::after { content: ""; position: absolute; inset: 0; background: radial-gradient(150px 74px at 34px 20px, rgba(13, 27, 43, 0.6), transparent), linear-gradient(0deg, var(--rail), rgba(13, 27, 43, 0.78) 34%, rgba(13, 27, 43, 0) 74%); }
  .many .art { left: 64px; } .long .pic:not(.own) :global(svg) { opacity: 0.4; } .long .own { opacity: 0.6; }
  .title { position: relative; display: flex; align-items: center; gap: 2px; }
  .title { min-height: 124px; align-items: end; }
  .pickname { flex: 1; min-width: 0; padding: 4px 8px; border-radius: 12px; }
  .called { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; font: 400 42px/1.1 var(--head); letter-spacing: 0.002em; color: var(--cream); overflow-wrap: anywhere; }
  .sub { display: flex; align-items: center; gap: 5px; font: 14px/1.5 var(--body); color: var(--text); } .pickname:hover .sub { color: var(--cream); }
  .tool { flex: none; display: grid; place-items: center; width: 36px; height: 38px; border-radius: 10px; color: var(--text-2); } .tool:hover { color: var(--cream); background: rgba(5, 8, 14, 0.4); }
  .pals { display: none; }
  .share i { font-style: normal; }
  .catch { position: fixed; inset: 0; z-index: 24; }
  .menu { position: absolute; z-index: 25; top: calc(100% + 4px); left: 0; width: 220px; padding: 6px; border-radius: 16px; background: var(--bg-raised); border: 1px solid var(--line-strong); box-shadow: 0 24px 60px -16px #000; }
  .menu button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 42px; padding: 0 12px; border-radius: 11px; font-size: 15px; font-weight: 500; } .menu hr { margin: 6px 12px; border: 0; border-top: 1px solid var(--line-strong); }
  .menu button:hover { background: var(--bg-hover); }
  .menu :global(svg) { color: var(--text-2); }
  small { display: block; font-size: 13px; font-weight: 400; line-height: 1.35; font-family: var(--body); color: var(--text-2); }
  .share { width: 100%; }
  .nav button { display: flex; align-items: center; gap: 11px; width: 100%; min-height: 38px; padding: 0 12px; border-radius: 10px; color: var(--text-2); transition: background 0.2s, color 0.2s; }
  .nav button { font-size: 16px; font-weight: 500; }
  .nav .px { margin-left: auto; }
  .nav button:hover { color: var(--text); background: rgba(5, 8, 14, 0.4); }
  .nav .on { color: var(--cream); background: rgba(5, 8, 14, 0.66); }
  .friends { display: flex; flex-direction: column; flex: 1; gap: 4px; min-height: 0; padding-top: 10px; border-top: 1px solid var(--line-strong); }
  .who { display: flex; align-items: center; justify-content: space-between; }
  .crew { display: flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 8px 0 12px; border-radius: 10px; font-weight: 500; white-space: nowrap; color: var(--text-2); }
  .crew:hover { color: var(--text); background: rgba(5, 8, 14, 0.4); }
  ul { flex: 0 1 auto; min-height: 0; overflow: auto; }
  li button { display: flex; align-items: center; gap: 11px; width: 100%; min-height: 46px; padding: 4px 12px; border-radius: 10px; font-size: 15px; font-weight: 500; line-height: 1.4; }
  li button:hover { color: var(--cream); background: rgba(5, 8, 14, 0.4); }
  .me { flex: none; display: flex; align-items: center; gap: 2px; margin-bottom: -4px; } .me .tool { width: 48px; height: 44px; }
  .you { flex: 1; min-width: 0; display: flex; align-items: center; gap: 11px; min-height: 48px; padding: 8px 12px; border-radius: 12px; font-size: 15px; font-weight: 500; line-height: 1.4; } .you:hover { background: rgba(5, 8, 14, 0.4); } .you span:last-child { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }  .voice { align-self: start; padding: 0 12px; }
  .fresh { flex: none; display: grid; gap: 10px; padding: 14px; border-radius: 14px; background: rgba(5, 8, 14, 0.5); } .fresh p { font-size: 13px; line-height: 1.4; font-family: var(--body); color: var(--text-2); } .fresh b { font-family: var(--body); display: block; font-size: 15px; font-weight: 600; color: var(--cream); } .fresh .btn { width: 100%; }
  @media (max-width: 820px) {
    nav { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 10px; padding: 10px 14px 8px; align-items: center; }
    .brand { grid-row: 1; grid-column: 1; padding: 0 2px; } .brand :global(svg) { width: auto; height: 22px; }
    .solo .brand { grid-column: 1 / -1; }
    /* The groups run along the top, well clear of the logo, and slide sideways if there are a lot. */
    .many { padding-inline: 14px; grid-template-columns: auto minmax(0, 1fr) auto; }
    .many .brand { margin-right: 14px; } .many .title { grid-column: 1 / 3; }
    .groups { position: static; grid-row: 1; grid-column: 2 / -1; justify-self: end; flex-direction: row; gap: 13px; width: auto; max-width: 100%; padding: 6px 5px; overflow: auto hidden; background: none; }
    .tile { width: 30px; height: 30px; border-radius: 9px; } .tile::after { display: none; } .tile[aria-current] { box-shadow: 0 0 0 2px var(--rail), 0 0 0 4px var(--cream); } .tile .px { box-shadow: 0 0 0 2.5px var(--rail); }
    .art { width: 100%; height: 132px; mask-image: none; } .art .pic { position: absolute; inset: 0; width: auto; height: auto; mask-image: none; } .pic :global(:is(svg, img)) { position: absolute; top: -8px; right: 0; width: 248px; height: 176px; mask-image: linear-gradient(90deg, transparent, #000 45%); }
    .many .art { display: none; }
    .title { min-height: 0; align-items: center; } .pickname { flex: 0 1 auto; padding: 2px; } .called { font-size: 40px; } .pals { display: grid; }
    .friends, .me, .fresh { display: none; }
    .share { width: auto; min-width: 0; padding: 0 16px; }
    .nav { grid-column: 1 / -1; display: flex; margin: 0 -8px; }
    .nav button { flex: 1 1 auto; justify-content: center; min-height: 42px; padding: 0 6px; gap: 7px; font-size: 13px; white-space: nowrap; }
    .nav .px { margin-left: 0; }
    @media (max-width: 520px) { .share i { display: none; } }
    @media (max-width: 380px) { .nav { margin: 0 -10px; } .nav button { padding: 0 4px; } .nav button :global(svg) { display: none; } }
  }
</style>
