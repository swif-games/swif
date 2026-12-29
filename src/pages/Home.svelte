<script lang="ts">
  import { people } from "../lib/data";
  import { appFile, desktop, names, os, store } from "../lib/store.svelte";
  import type { Tell } from "../lib/tell";
  import { join } from "../lib/files";
  import AppIcon from "../parts/AppIcon.svelte";
  import Avatar from "../parts/Avatar.svelte";
  import Empty from "../parts/Empty.svelte";
  import Fan from "../parts/Fan.svelte";
  import Icon from "../parts/Icon.svelte";
  import Nothing from "../parts/Nothing.svelte";
  import Tile from "../parts/Tile.svelte";
  import { hold } from "../lib/suits.svelte";
  import { askDays, clock, firstOf, onDay } from "../lib/plans";
  import { howLong, since } from "../lib/played";
  import { picture } from "../parts/Cover.svelte";
  let wide = $state(innerWidth);
  let wish = $state("");
  function ask(e: SubmitEvent) {
    e.preventDefault();
    if (!wish.trim()) return;
    const text = wish.trim();
    wish = "";
    void store.do("want.add", { group: store.group, text }).then((x) => { if (!x) wish = text; });
  }
  /** A few seconds on this page and you've seen what's new. */
  const fresh = $derived(Math.max(0, ...store.news.map((e) => e.n)));
  $effect(() => { if (!fresh) return; const t = setTimeout(() => { if (document.visibilityState === "visible") store.caught(); }, 4000); return () => clearTimeout(t); });
  /** What needs you, most serious first. */
  const told = $derived(store.toldIn(store.group));
  const from = $derived([...new Set(told.map((t) => t.by))]);
  const toldSays = $derived.by(() => {
    const [t] = told, who = t && people[t.by].name, app = t && store.find(t.app)?.name;
    if (told.length !== 1) return `${from.length > 3 ? `${from.length} friends` : names(from)} left feedback`;
    return t.again ? `${who} says ${app} still isn't right` : t.said.length ? `${who} wrote back about ${app}` : `${who} left feedback on ${app}`;
  });
  const answered = (t: Tell) => { const who = people[t.to].name, app = store.find(t.app)?.name; return t.state === "done" ? (t.kind === "wrong" ? `${who} fixed what you reported in ${app}` : `${who} added your idea to ${app}`) : `${who} replied to your feedback on ${app}`; };
  /** A game night on its way: what it asks, or when it is. On a phone the days are short, so they fit. */
  const nightly = $derived<Notice[]>(store.plans.filter((p) => p.group === store.group).flatMap((p): Notice[] => {
    const i = store.find(p.app), who = people[p.by]?.name; if (!i) return p.gone ? [{ px: "new", text: `${p.gone} was taken out, so its game night is off`, go: "Got it", calm: true, wraps: true, on: () => void store.do("plan.heard", { id: p.id }) }] : [];
    const say = (px: string, text: string, go: string, calm = false, on = () => void (store.sheet = { kind: "night", plan: p.id })) => [{ px, text, go, calm, on, app: i, wraps: true }];
    if (p.off) return say("new", `${who} called off ${i.name}`, "Got it", true, () => void store.do("plan.heard", { id: p.id }));
    if (p.landed && p.miss) return p.started ? [] : say("new", `${i.name} ${p.moved ? "moved to" : "is on,"} ${onDay(p.landed)} at ${clock(p.landed)}. That's not one of the times you picked.`, "Answer");
    if (p.landed && p.moved && !p.started) return say("new", `${i.name} moved to ${onDay(p.landed)} at ${clock(p.landed)}`, "See it");
    if (p.landed) return store.asksMe(p) ? say("new", `${i.name}, ${onDay(p.landed)} at ${clock(p.landed)}. Can you come?`, "Answer") : !store.coming(p) ? [] : p.started ? say("on", `${i.name} is on now`, "See it") : say("on", `${i.name}, ${onDay(p.landed)} at ${clock(p.landed)}`, "See it", true);
    if (p.failed) return p.by === store.me ? say("new", `No time suits enough people for ${i.name}`, "See it") : [];
    const asks = p.evenings.filter((e) => p.ask.includes(e.id)); if (!asks.length) return [];
    const idea = (p.mine || p.by === store.me) && asks.find((e) => e.by);
    return say("new", idea ? `${people[idea.by!]?.name} suggests ${onDay(firstOf(idea, p.offer))} for ${i.name}. Can you?` : `${i.by === p.by ? "Try " : ""}${i.name} with ${who}? ${askDays(asks.map((e) => firstOf(e, p.offer)), wide <= 640)}`, "Answer");
  }));
  type Notice = { px: string; text: string; go: string; on: () => void; /** Good to know, and nothing to do. */ calm?: boolean; /** On a phone it may take two lines. */ wraps?: boolean; /** The one app it's about. */ app?: { id: string; name?: string; icon?: string; pic?: string; land?: string } };
  const notices = $derived<Notice[]>([
    ...nightly,
    ...(store.nomail && !store.joined ? [{ px: "new", text: "Add your email, so you can get back in", go: "Add it", on: () => (store.sheet = { kind: "me", mail: true }) }] : []),
    ...store.crew.asked.filter((a) => !a.who || store.crew.members.includes(a.who)).map((a) => ({
      px: a.kind === "stolen" ? "warn" : "new",
      text: a.kind === "lost" ? `${people[a.who!].name} can't get back in` : a.kind === "old" ? `${a.name}'s link ran out` : a.kind === "other" ? `${people[a.who!].name} joined with ${a.name}'s link` : `${a.name} says somebody else used their invite`,
      go: a.kind === "old" ? "Renew it" : "Review",
      on: () => { if (a.kind === "old") return void store.do("group.renew", { group: store.group, name: a.name }, `${a.name}'s link works again`); void store.do("group.heard", { group: store.group, id: a.id }); store.sheet = a.who ? { kind: "friend", who: a.who } : { kind: "friends" }; },
    })),
    ...store.broken.map((i) => ({ px: "warn", text: i.broke!.gone ? `${i.name} is missing a file` : `${i.name} broke for ${i.broke!.who === store.me ? "you" : people[i.broke!.who].name}`, go: "See it", on: () => store.go("yours"), app: i })),
    ...store.sentIn(store.group).map((d) => ({ px: "new", text: `${d.name} is ready to look over`, go: "Look it over", on: () => store.carryOn(d), app: { id: d.of ?? d.id ?? "new", name: d.name, icon: d.icon, pic: d.pic, land: d.land } })),
    ...(told.length ? [{ px: "new", text: toldSays, go: "Read it", on: () => { store.toldOpen = told.length === 1 ? told[0].id : ""; store.go("yours"); }, app: told.length === 1 ? store.find(told[0].app) : undefined }] : []),
    ...store.holds.map((i) => ({ px: "new", text: `${i.name} ${i.versions[0].v} is waiting for you`, go: "Review", on: () => (store.sheet = { kind: "hold", id: i.id }), app: i })),
    ...store.waiting.map((i) => ({ px: "new", text: `${i.name} needs your approval`, go: "Review", on: () => (store.sheet = { kind: "approve", id: i.id }), app: i })),
    ...(store.draft?.phase === "ready" && !store.empty ? [{ px: "new", text: `${store.draft.name || "What you made"} isn't shared yet`, go: "Carry on", on: () => store.go("share"), app: { id: store.draft.of ?? store.draft.id ?? "new", name: store.draft.name, icon: store.draft.icon, pic: store.draft.pic, land: store.draft.land } }] : []),
    ...(hold() === "computer" ? store.wanted.flatMap((id) => store.find(id) ?? []) : []).map((i) => ({ px: "new", text: `You wanted to ${store.verb(i).toLowerCase()} ${i.name} here`, go: store.verb(i), on: () => void store.act(i), app: i })),
    ...store.offersIn(store.group).map((i) => ({ px: "new", text: `${i.name} has an update that needs your permission`, go: "Review", on: () => store.go("item", i.id), app: i })),
    ...store.items.filter((i) => i.word).map((i) => ({ px: i.word!.ok ? "on" : "new", text: i.word!.text, go: "See it", on: () => { void store.do("app.heard", { app: i.id }); store.go("item", i.id); }, calm: true, app: i })),
    ...store.answers.map((t) => ({ px: "on", text: answered(t), go: "See it", on: () => store.go("item", t.app), calm: true, app: store.find(t.app) })),
  ]);
  const needs = $derived(notices.filter((n) => !n.calm).length);
  const room = $derived(wide > 1220 ? 3 : wide > 1060 ? 2 : 1);
  let more = $state(false), allNews = $state(false);
  /** Days since. */
  const days = (at: number) => (Date.now() - at) / 864e5;
  type Thing = (typeof store.items)[number];
  const live = (i: Thing) => store.liveOf(i), pinned = (i: Thing) => Number(store.crew.pins.includes(i.id));
  /** Something only you, or only a few, can see never gets the big spot: other people look at your screen. */
  const open = $derived(store.items.filter((i) => !i.only && !i.asking));
  /** The wall: the newest has the big card. Beside it go what's pinned, then the newest again, and what isn't for everyone last. */
  const order = $derived.by(() => { const shut = (i: Thing) => Number(!!i.only || !!i.asking), by = (a: Thing, b: Thing) => days(live(a).at) - days(live(b).at), first = [...open].sort(by)[0]; return first ? [first, ...store.items.filter((i) => i.id !== first.id).sort((a, b) => shut(a) - shut(b) || pinned(b) - pinned(a) || by(a, b))] : []; });
  const wall = $derived(order.slice(0, 5));
  const spots = ["1 / 1 / 3 / 2", "1 / 2 / 2 / 3", "1 / 3 / 2 / 4", "2 / 2 / 3 / 3", "2 / 3 / 3 / 4"], half = ["1 / 2 / 2 / 4", "2 / 2 / 3 / 4"];
  const spot = (k: number) => (wall.length === 1 ? "1 / 1 / 3 / 4" : k === 0 || wall.length === 5 ? spots[k] : wall.length === 2 ? "1 / 2 / 3 / 4" : wall.length === 3 || k === 1 ? half[k - 1] : spots[k + 1]);
  /** Something to show, and nobody to show it to. */
  const alone = $derived(open.length > 0 && store.items.length < 3 && !store.room.length && store.runs);
  const just = $derived(store.added?.group === store.group ? store.added : null);
  /** Yours from other groups, brought up here once: over an empty page, or in a row on top. */
  const bringUp = $derived(store.bringUp && open.length > 0 && !just), yours = $derived(store.elsewhere), only = $derived(yours.length === 1 ? yours[0] : undefined), picking = $derived(store.bringUp && !store.items.length);
  let adding = $state(false), got = $state(false);
  /** After joining in a browser. One row on top is enough, and your own games come first. */
  const offer = $derived(store.getApp && os && store.installer.includes(os) && !store.app && !bringUp && !just);
  /** The first time, a computer that doesn't know swif needs talking round. */
  const first = {
    Windows: ["Open swif-setup when it's done", "If Windows stops it, choose “More info”, then “Run anyway”."],
    Mac: ["Open it when it's done, and drag swif into Applications", "If your Mac won't open it, choose “Open Anyway” in System Settings, under Privacy & Security."],
    Linux: ["Let it run as a program when it's done", "Right-click it and choose Properties. Then open it."],
  };
  const addOne = async () => { adding = true; await store.addHere([only!.i.id]); adding = false; };
  /** The wall is as tall as what's left of the window, and its big card is never past a whole cover. */
  let page = $state<HTMLElement>(), room_ = $state({ w: 0, h: 0, top: 0 });
  $effect(() => {
    void [notices.length, more, just, bringUp, offer, got, store.joined, store.nomail];
    const box = page?.closest<HTMLElement>(".content"); if (!page || !box) return;
    const look = () => { const r = page!.getBoundingClientRect(), g = parseFloat(getComputedStyle(page!).paddingLeft); room_ = { w: r.width - 2 * g, h: box.clientHeight, top: r.top - box.getBoundingClientRect().top + box.scrollTop + parseFloat(getComputedStyle(page!).paddingTop) }; };
    look(); const o = new ResizeObserver(look); o.observe(box); return () => o.disconnect();
  });
  const low = $derived(room_.h < 760), left = $derived(room_.h - room_.top), snug = $derived(low ? 16 : 24);
  /** With three or more, a tall window gets a taller wall. The cover keeps its size, and runs out into its own colours under the words. */
  const high = $derived(Math.round(Math.max(400, Math.min(wall.length > 2 ? 800 : 640, left - (low ? 82 : 102), room_.w * 0.6)))), blank = $derived(Math.round(Math.max(440, left - (picking ? (low ? 16 : 28) : low ? 82 : 102))));
  /** Anything the wall already says isn't said again underneath. */
  const news = $derived(store.news.filter((e) => !wall.some((i) => i.id === e.id && i.by === e.who && (i.versions.length > 1 ? "updated" : "shared") === e.what)));
  /** A handful of things doesn't need narrowing down. */
  const big = $derived(store.items.length > 5);
  const lib = $derived(store.lib);
  /** In a very small window the finer filters wait behind a button. */
  let finer = $state(false);
  const label = { Game: "Games", App: "Apps", Bot: "Bots" };
  const kinds = $derived((Object.keys(label) as (keyof typeof label)[]).filter((k) => store.items.some((i) => i.kind === k)));
  const makers = $derived([...new Set(store.items.map((i) => i.by))].sort((a, b) => Number(b === store.me) - Number(a === store.me) || people[a].name.localeCompare(people[b].name)));
  /** Everything that fits all the filters but the kind, so each kind can say how many it has. */
  const rest = $derived(!big ? store.items : store.items.filter((i) => (!lib.by || i.by === lib.by) && (!lib.now || store.inNow(i).length) && `${i.name} ${people[i.by].name} ${i.line}`.toLowerCase().includes(lib.q.trim().toLowerCase())));
  const found = $derived((big && lib.kind ? rest.filter((i) => i.kind === lib.kind) : [...rest]).sort((a, b) => pinned(b) - pinned(a) || (lib.sort === "name" ? a.name.localeCompare(b.name) : lib.sort === "maker" ? store.nick(a.by).localeCompare(store.nick(b.by)) : days(live(a).at) - days(live(b).at))));
  const narrowed = $derived(!!(lib.q.trim() || lib.kind || lib.by || lib.now));
  /** Under the wall comes everything, the newest too: "All" means all. A handful is on the wall already. */
  const under = $derived(big || !wall.length ? found : []);
  /** What you're looking for comes up to the top, with the wall just above it. */
  let shelf = $state<HTMLElement>();
  $effect(() => { void [lib.q, lib.kind, lib.by, lib.now]; if (!narrowed) return; const t = setTimeout(() => { if (shelf && Math.abs(shelf.getBoundingClientRect().top - shelf.closest(".content")!.getBoundingClientRect().top) > 20) shelf.scrollIntoView({ behavior: "smooth" }); }, 250); return () => clearTimeout(t); });
  /** A filter only shows when it would change something, or it's on. */
  const someIn = $derived(lib.now || store.items.some((i) => store.inNow(i).length));
  /** Games by how long the group has played them, once somebody has. */
  const most = $derived(store.items.filter((i) => i.played?.min).sort((a, b) => b.played!.min - a.played!.min || a.name.localeCompare(b.name)));
  let allMost = $state(false);
  const counted = $derived(most.find((i) => i.played!.since)?.played!.since);
  const tag = (i: Thing) => i.asking ? "Waiting for approval" : i.only && !i.only.length ? "Only you" : i.turn === store.me ? "Your turn" : i.only ? `${i.only.length + 1} people` : store.news.some((e) => e.id === i.id && e.what === "updated") ? "Updated" : store.crew.pins.includes(i.id) ? "Pinned" : i.fresh && i.by !== store.me && !store.seen.includes(i.id) ? "New" : "";
</script>

<svelte:window bind:innerWidth={wide} />
<h1 class="quietly">{store.groupName}</h1>
{#if store.joined && store.nomail}<section class="need yours" aria-label="Your account"><Avatar who={store.me} size={22} /><span class="in">You're in as {people[store.me].name}. {#if os && !desktop}The swif app can sign in from this browser. To use swif anywhere else, add your email.{:else}To use swif anywhere else, add your email.{/if}</span><button onclick={() => (store.sheet = { kind: "me", mail: true })}><b>Add your email</b></button><button onclick={() => (store.sheet = { kind: "me", sign: true })}><b>I have an account</b></button><button class="shut" aria-label="Close" onclick={() => (store.joined = false)}><Icon name="x" size={16} /></button></section>{/if}
{#if notices.length}
  <section class={["need", more && "all"]} aria-label="Needs you">
    {#if needs > 1}<h2>{needs} things need you</h2>{/if}
    {#each more ? notices : notices.slice(0, room) as n, k (`${n.text} ${notices.slice(0, k).filter((x) => x.text === n.text).length}`)}<button class={[n.wraps && "wraps"]} onclick={n.on}>{#if n.app}<AppIcon {...n.app} />{:else}<i class="px {n.px}"></i>{/if}<span>{n.text}</span>{#if notices.length === 1}<b>{n.go}</b>{/if}</button>{/each}
    {#if notices.length > room}<button class="rest" aria-expanded={more} onclick={() => (more = !more)}>{more ? "Show fewer" : `${notices.length - room} more`}</button>{/if}
  </section>
{/if}
{#if just}<p class="just" role="status"><i class="px on"></i><span><b>{join(just.names)} {just.names.length > 1 ? "are" : "is"} {just.asked ? "waiting for approval" : "in"}.</b> {just.asked ? "Somebody who runs the group looks first." : `${store.room.length ? `Everyone in ${store.groupName}` : "Whoever you invite"} can open ${just.names.length > 1 ? "them" : "it"}.`}</span><button class="link" onclick={() => store.unadd()}>Undo</button></p>{/if}
{#if offer && os}<div class="bringup">{#if os === "Windows"}<svg class="panes" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M0 0h9.500v9.500H0ZM10.500 0H20v9.500h-9.500ZM0 10.500h9.500V20H0ZM10.500 10.500H20V20h-9.500Z" /></svg>{/if}<p role="status">{#if got}<b>{first[os][0]}</b><span>{first[os][1]} In swif, choose “Sign in with your browser”.</span>{:else}<b>Get swif for {os}</b><span>{store.groupName} in a window of its own, and you're already in</span>{/if}</p>
  <a class={["btn sm", got && "quiet"]} href={appFile[os]} download onclick={() => (got = true)}>{got ? "Download it again" : "Download"}</a><button class="shut-it" aria-label="Don't offer swif for {os} again" title="Don't show again" onclick={() => store.offerApp(false)}><Icon name="x" size={17} /></button></div>{/if}
{#if bringUp}<div class="bringup"><span class="fan"><Fan ids={yours.slice(0, 3).map((x) => x.i.id)} /></span><p><b>{only ? `Share ${only.i.name} here too?` : `Share your ${store.callThem === "apps" ? "apps" : "games"} here?`}</b><span>{only ? `It's in ${only.g.name}` : `You have ${yours.length} in other groups`}</span></p>
  {#if only}<button class="btn sm" disabled={adding} onclick={addOne}>{store.mustAsk && store.room.length ? "Ask to add" : "Add it"}</button>{:else}<button class="btn sm" onclick={() => store.openShare()}>Pick some</button>{/if}<button class="shut-it" aria-label="Don't ask in {store.groupName} again" title="Don't ask again" onclick={() => store.putAway()}><Icon name="x" size={17} /></button></div>{/if}

<div class="pad" bind:this={page} style="--h:{high}px;--gap:{snug}px;--foot:{low ? 16 : 28}px">
  {#if !open.length}<Nothing high={room_.h ? blank : 0} />
  {:else}<ul class={["shelf", "wall", `w${wall.length}`]} aria-label="Newest">{#each wall as i, k (i.id)}<Tile item={i} tag={tag(i)} top={!k} one={wall.length === 1} area={spot(k)} nth={k} />{/each}</ul>{/if}

  {#if store.items.length && (big || !open.length)}<section class="lib" bind:this={shelf} style:min-height={narrowed ? `${room_.h}px` : null}>
    <h2 class="quietly">Library</h2>
    {#if big}<div class="bar">
      <div class="tabs" role="group" aria-label="Kind"><button class={[!lib.kind && "on"]} aria-pressed={!lib.kind} onclick={() => (lib.kind = "")}>All<small>{rest.length}</small></button>{#each kinds as k (k)}{@const n = rest.filter((i) => i.kind === k).length}<button class={[lib.kind === k && "on", !n && "none"]} aria-pressed={lib.kind === k} onclick={() => (lib.kind = lib.kind === k ? "" : k)}>{label[k]}<small>{n}</small></button>{/each}</div>
      <div class={["by-what", !finer && "shut"]}>
        {#if someIn}<button class={["chip", lib.now && "on"]} aria-pressed={lib.now} onclick={() => (lib.now = !lib.now)}>{store.items.every((i) => i.kind === "Game" || !store.inNow(i).length) ? "Playing now" : "In use now"}</button>{/if}
        <select class={["drop", "chip", lib.by && "on"]} aria-label="Made by" bind:value={lib.by}><option value="">By anyone</option>{#each makers as w (w)}<option value={w}>By {w === store.me ? "you" : people[w].name}</option>{/each}</select>
        {#if narrowed}<button class="link" onclick={() => store.widen()}>Clear</button>{/if}
        <select class="drop chip sort" aria-label="Sort by" bind:value={lib.sort}><option value="recent">Newest</option><option value="name">A to Z</option><option value="maker">By maker</option></select>
      </div>
      <label class="search"><Icon name="search" size={17} /><input id="find" type="search" placeholder="Search" aria-label="Search the library" bind:value={lib.q} /></label>
      <button class={["finer", (lib.by || lib.now) && "on"]} aria-label="Filters" aria-expanded={finer} onclick={() => (finer = !finer)}><Icon name="tune" /></button>
    </div>{/if}
    {#if under.length}<ul class="shelf others">{#each under as i, k (i.id)}<Tile item={i} tag={tag(i)} nth={k} />{/each}</ul>{/if}
    {#if big && !found.length}<div class="nothing"><Empty of="shelf" />Nothing like that here. <button class="link" onclick={() => store.widen()}>Show everything</button></div>{/if}
  </section>{/if}

  {#if news.length}<section class="since">
    <h2 class="section-h">Since you were last here</h2>
    <ul>{#each allNews ? news : news.slice(0, news.length > 3 ? 2 : 3) as e (e.n)}<li><button class="news" onclick={() => store.go("item", e.id)}><Avatar who={e.who} size={26} /><span><b>{people[e.who].name}</b> {e.what === "used" && store.find(e.id)?.kind === "Game" ? "played" : e.what} <AppIcon id={e.id} /><b>{store.find(e.id)?.name}</b></span></button></li>{/each}</ul>
    {#if news.length > 3}<button class="link" aria-expanded={allNews} onclick={() => (allNews = !allNews)}>{allNews ? "Show fewer" : `${news.length - 2} more`}</button>{/if}
  </section>{/if}

  {#if most.length}<section class="most">
    <div><h2>Most played</h2>{#if counted}<span>{since(counted)}</span>{/if}</div>
    <ul>{#each allMost ? most : most.slice(0, 5) as i (i.id)}<li><button onclick={() => store.go("item", i.id)}><img src={i.land ?? i.pic ?? picture(i.drawn ?? i.name)} alt="" /><b>{i.name}</b><span>{howLong(i.played!.min)}</span></button></li>{/each}</ul>
    {#if most.length > 5}<button class="link" aria-expanded={allMost} onclick={() => (allMost = !allMost)}>{allMost ? "Show fewer" : `Show all ${most.length}`}</button>{/if}
  </section>{/if}

  {#if alone}<section class="bring"><h2>Just you so far</h2><p class="soft">Send a link and they can open it, with nothing to install.</p><button class="btn" onclick={() => (store.sheet = { kind: "invite" })}>Invite friends</button></section>{/if}
  {#if store.asks.length || (!alone && !picking)}<section class="wishes">
      <h2>Wish list</h2>
      <form onsubmit={ask}><input id="ask" class="field" maxlength="120" placeholder="An app or game you'd like somebody to make" aria-label="An app or game you'd like somebody to make" bind:value={wish} /><button class="btn quiet" disabled={!wish.trim()}>Add</button></form>
      {#if store.asks.length}<div class="wants">
      {#each store.asks as w (w.id)}
        <div class="want"><Avatar who={w.by} size={30} /><p>{w.text}<small>{store.nick(w.by)}, {w.when.toLowerCase()}</small></p>
          {#if w.taken}<span class="mono ok">{w.taken === store.me ? "You're" : `${people[w.taken].name} is`} making it</span>{/if}
          {#if w.by === store.me}<button class="link" onclick={() => store.do("want.take", { id: w.id, back: true })}>Nah, nevermind</button>{:else if w.taken === store.me}<button class="btn sm quiet" onclick={() => store.do("want.take", { id: w.id, done: true })}>It's made</button><button class="link" onclick={() => store.do("want.take", { id: w.id, back: true })}>I can't after all</button>{:else if !w.taken && store.mayShare}<button class="btn sm quiet" onclick={() => (store.sheet = { kind: "want", id: w.id })}>I'll make it</button>{/if}</div>
      {/each}
      </div>{/if}
    </section>{/if}
</div>

<style>
  /* Stays in reach as you scroll. */
  .bar { position: sticky; z-index: 5; top: 0; display: flex; align-items: center; gap: 10px 12px; margin: -12px calc(var(--gutter) * -1) 0; padding: 12px var(--gutter); background: var(--bg); }
  .tabs { display: flex; flex: none; gap: 4px; margin-left: -12px; }
  .tabs button { flex: none; display: flex; align-items: baseline; gap: 7px; height: 38px; padding: 0 12px; border-radius: 10px; font-size: 16px; line-height: 38px; font-weight: 500; white-space: nowrap; color: var(--text-2); transition: background 0.2s, color 0.2s; }
  .tabs button:hover { color: var(--text); background: var(--bg-raised); }
  .tabs .on { color: var(--cream); background: var(--bg-hover); }
  .tabs small { font: 500 13px var(--body); color: var(--text-3); } .tabs .none { opacity: 0.45; }
  .search { display: flex; align-items: center; gap: 9px; flex: 0 1 230px; min-width: 122px; height: 38px; padding: 0 14px; border-radius: 999px; color: var(--text-2); box-shadow: 0 0 0 1px var(--edge) inset; } .search:focus-within { color: var(--cyan); box-shadow: 0 0 0 1.5px var(--cyan) inset; }
  .search input { width: 100%; min-width: 0; padding: 0; border: 0; outline: none; font: inherit; font-size: 15px; color: var(--text); background: none; } .search input::placeholder { color: var(--text-2); }
  .by-what { display: flex; flex: 1 0 auto; align-items: center; gap: 8px; }
  .chip { flex: none; height: 38px; padding: 0 14px; border: 0; border-radius: 999px; font: 500 14px var(--body); white-space: nowrap; color: var(--text-2); background-color: transparent; box-shadow: 0 0 0 1px var(--line-strong) inset; } .chip:hover { color: var(--text); }
  select.chip { max-width: 170px; padding: 0 34px 0 14px; text-overflow: ellipsis; }
  .chip.on { color: var(--cream); background-color: rgba(246, 241, 217, 0.08); box-shadow: 0 0 0 1px rgba(246, 241, 217, 0.6) inset; }
  .sort { margin-left: auto; }
  .finer { display: none; }
  /* Not enough room for it all: the filters wait behind the button. */
  @media (max-width: 1200px) { .bar { flex-wrap: wrap; } .search { flex: 1 1 116px; min-width: 116px; max-width: 230px; } .tabs { margin-right: auto; } .by-what { order: 2; flex: 1 0 100%; } .shut { display: none; } .finer { flex: none; display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; font-family: var(--body); color: var(--text-2); box-shadow: 0 0 0 1px var(--line-strong) inset; } .finer[aria-expanded="true"], .finer.on { color: var(--cream); box-shadow: 0 0 0 1px rgba(246, 241, 217, 0.6) inset; } }
  @media (min-width: 761px) and (max-width: 940px) { .bar { column-gap: 8px; } .tabs { gap: 2px; margin-left: -8px; } .tabs button { gap: 5px; padding: 0 8px; font-size: 15px; } }
  .nothing { padding: 26px 0 40px; font-family: var(--body); color: var(--text-2); }
  .quietly { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media (max-width: 760px) {
    .bar { position: static; } .tabs, .by-what { flex: 1 0 100%; flex-wrap: nowrap; margin-inline: calc(var(--gutter) * -1); padding-inline: var(--gutter); overflow-x: auto; scrollbar-width: none; } .tabs { order: 1; padding-inline: 6px; } .by-what { order: 2; }
    .search { flex: 1 1 0; height: 44px; } .finer { width: 44px; height: 44px; } .search input { font-size: 16px; } .chip { height: 40px; } .tabs button { height: 42px; line-height: 42px; }
  }
  #ask { text-overflow: ellipsis; }
  .just { display: flex; align-items: center; gap: 14px; min-height: 54px; margin: 24px var(--gutter) 0; padding: 4px 18px; border-radius: 12px; background: var(--bg-raised); box-shadow: 0 0 0 1px var(--line) inset; font: 15px/1.4 var(--body); color: var(--text-2); } .just b { font-weight: 600; color: var(--text); } .just span { flex: 1; } .just .px { flex: none; } .just .link { color: var(--cream); font-weight: 600; }
  /* An offer, not something to open: dashed, and it can be put away. */
  .bringup { position: relative; display: flex; align-items: center; gap: 18px; min-height: 76px; margin: 20px var(--gutter) 0; padding: 6px 14px 6px 18px; border: 1.5px dashed rgba(246, 241, 217, 0.34); border-radius: 14px; } .bringup p { flex: 1; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 14px; } .bringup b { font: 400 25px/1.1 var(--head); letter-spacing: 0.002em; color: var(--cream); } .bringup p span { font-size: 15px; color: var(--text-2); }
  .panes { flex: none; width: 28px; margin: 0 4px; color: var(--cream); }
  .fan { position: relative; flex: none; width: 84px; aspect-ratio: 4 / 3; } .shut-it { flex: none; display: grid; place-items: center; width: 36px; height: 36px; margin-left: -8px; border-radius: 50%; color: var(--text-2); } .shut-it:hover { color: var(--cream); background: var(--bg-hover); }
  .pad { display: grid; gap: var(--gap); padding: 24px var(--gutter) var(--foot); } .since { margin-top: 10px; }
  :is(.need, .just, .bringup) + .pad { padding-top: 14px; }
  /* The newest is one whole cover, and the rest share what's left of the wall. */
  .wall { display: grid; gap: 16px; height: var(--h); grid-template: repeat(2, minmax(0, 1fr)) / min(480px, calc(var(--h) * 0.75)) repeat(2, minmax(0, 1fr)); }
  .lib { margin-top: -10px; scroll-margin-top: 0; } .lib:not(:has(.bar)) { margin-top: 0; } .others { display: grid; grid-template-columns: repeat(auto-fill, minmax(max(200px, calc((100% - 48px) / 4)), 1fr)); gap: 16px; padding-top: 12px; } .others > :global(li) { aspect-ratio: 3 / 4; }
  @media (min-width: 2200px) { .others { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
  /* One line under the wall, as wide as it. */
  .wishes, .bring { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0 32px; align-items: center; } .wishes h2, .bring h2 { font-size: 27px; line-height: 1.05; } .wants { grid-column: 2; padding-top: 8px; }
  form { position: relative; } #ask { height: 50px; padding-right: 100px; border-color: rgba(138, 148, 168, 0.5); } #ask:focus { border-color: var(--cyan); } form .btn { position: absolute; right: 6px; top: 6px; height: 38px; min-width: 76px; padding: 0 16px; font-size: 14px; }
  .bring { grid-template-columns: auto minmax(0, 1fr) auto; min-height: 50px; } .bring p { font-size: 16px; }
  /* One thin line above everything, and only when there's something in it. */
  .need { display: flex; align-items: center; gap: 4px 22px; min-height: 40px; margin: 20px var(--gutter) 0; padding: 0 16px; border-radius: 10px; font-size: 14px; background: var(--bg-raised); }
  .need h2 { flex: none; margin: 0; font: 600 14px/1.4 var(--body); letter-spacing: 0; color: var(--text); }
  .need button { display: flex; align-items: center; gap: 9px; min-width: 0; height: 40px; white-space: nowrap; color: var(--text-2); transition: color 0.2s; } .need button:hover { color: var(--cream); }
  .need span { overflow: hidden; text-overflow: ellipsis; } .need .px { flex: none; } .need b { flex: none; margin-left: 8px; font-weight: 600; color: var(--cream); }
  .yours { gap: 0; } .yours span { margin-left: 11px; color: var(--text); } .yours button { flex: none; } .yours b { margin-left: 14px; } .yours .shut { justify-content: center; width: 40px; margin: 0 -12px 0 auto; }
  /* Where it won't fit on one line, the buttons go under what it says. */
  @media (max-width: 1240px) { .yours { flex-wrap: wrap; padding-block: 10px 4px; } .yours .in { flex: 1 1 calc(100% - 78px); white-space: normal; } .yours .shut { order: 1; margin-left: 4px; } .yours button:not(.shut) { order: 2; } .yours .in + button { margin-left: 33px; } .yours .in + button b { margin-left: 0; } }
  @media (max-width: 640px) { .need:not(.all):has(.wraps) h2 { display: none; } .need .wraps { height: auto; min-height: 44px; padding: 8px 0; text-align: left; } .need .wraps span:not(:global(.appicon)) { white-space: normal; text-wrap: balance; } }
  .need .rest { flex: none; margin-left: auto; color: var(--text); }
  .all { flex-wrap: wrap; padding-block: 4px; } .all button { height: 32px; }
  .most { margin-top: 10px; } .most > div { display: flex; align-items: baseline; gap: 16px; padding-bottom: 12px; border-bottom: 1px solid var(--line); } .most h2 { flex: 1; font-size: 27px; } .most > div span { font: 14px/1.4 var(--body); color: var(--text-2); }
  .most li { border-bottom: 1px solid var(--line); } .most li button { display: flex; align-items: center; gap: 16px; width: 100%; padding: 10px 0; text-align: left; font: 16px/1.25 var(--body); color: var(--text); } .most b { flex: 1; min-width: 0; font-weight: 600; } .most li button:hover b { color: var(--cream); } .most li span { flex: none; } .most .link { margin-top: 10px; }
  .most img { flex: none; width: 72px; height: 54px; object-fit: cover; object-position: 50% 40%; border-radius: 12px; box-shadow: 0 0 0 1px var(--line-strong); }
  .news { display: flex; align-items: center; gap: 12px; width: 100%; padding: 11px 0; border-bottom: 1px solid var(--line); font-family: var(--body); color: var(--text-2); }
  .news :global(.appicon) { margin: -3px 7px 0 3px; }
  .news b { font-weight: 600; color: var(--text); } .news:hover b { color: var(--cream); }
  .want { display: flex; align-items: center; gap: 14px; padding: 14px 0; border-bottom: 1px solid var(--line); }
  .want p { flex: 1; min-width: 0; font: 15px/1.45 var(--body); } .want > :not(p) { flex: none; }
  small { display: block; font-size: 13px; font-family: var(--body); color: var(--text-2); }
  @media (max-width: 760px) {
    .pad { padding-top: 16px; } .wall { height: auto; grid-template: none / 1fr 1fr; gap: 12px; } .wall > :global(li) { grid-area: auto !important; aspect-ratio: 3 / 4; } .wall > :global(li:first-child) { grid-column: 1 / -1 !important; aspect-ratio: 4 / 5; } .wall.w2 > :global(li:last-child) { grid-column: 1 / -1 !important; aspect-ratio: 3 / 2; } .others { grid-template-columns: 1fr 1fr; gap: 12px; }
    .wishes { grid-template-columns: minmax(0, 1fr); gap: 12px; } .wants { grid-column: auto; } .bring { grid-template-columns: minmax(0, 1fr); gap: 10px; justify-items: start; } .bringup { flex-wrap: wrap; padding: 12px 14px; } .bringup p { flex-basis: 55%; }
  }
</style>
