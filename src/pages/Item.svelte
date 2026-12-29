<script lang="ts">
  import { people } from "../lib/data";
  import { howLong, since } from "../lib/played";
  import { names, store } from "../lib/store.svelte";
  import Action from "../parts/Action.svelte";
  import AppIcon from "../parts/AppIcon.svelte";
  import { join } from "../lib/files";
  import { fit } from "../lib/fit";
  import Called from "../parts/Called.svelte";
  import Cover from "../parts/Cover.svelte";
  import Faces from "../parts/Faces.svelte";
  import HubMark from "../parts/HubMark.svelte";
  import Icon from "../parts/Icon.svelte";
  import NightButton from "../parts/NightButton.svelte";
  import Avatar from "../parts/Avatar.svelte";
  import Emblem from "../parts/Emblem.svelte";
  import GetLink from "../parts/GetLink.svelte";
  import TellFriends from "../parts/TellFriends.svelte";
  import Label from "../parts/Label.svelte";
  import Manage from "../parts/Manage.svelte";
  import { before as earlier, jobWord } from "../lib/rules";
  import { hold, reachable, wrong } from "../lib/suits.svelte";
  let text = $state("");
  let sure = $state(false);
  const i = $derived(store.item);
  const place = $derived({ home: "Library", yours: "Made by you" }[store.from]);
  const mine = $derived(i.by === store.me);
  const now = $derived(store.verOf(i, store.me));
  const live = $derived(store.ver(i));
  /** The new version a few people are trying, if there is one. */
  const next = $derived(store.trialOf(i));
  /** One that wants something new, until you say yes. */
  const asks = $derived(store.asksOf(i, store.me));
  const offer = $derived(store.offer(i, store.me));
  const trying = $derived(next ? store.shared(i).filter((w) => w !== i.by && i.at?.[w] === next) : []);
  const before = $derived(earlier(i));
  const pinned = $derived(store.crew.pins.includes(i.id));
  let all = $state(false);
  /** Its maker's other groups. */
  let allIn = $state(false), addingTo = $state("");
  async function addIt(g: string, name: string, asks: boolean) { addingTo = g; const x = await store.addTo(g, [i.id]); addingTo = ""; if (x) store.say(asks ? `Asked. It's in ${name} once it's allowed` : `${i.name} is in ${name} too`); }
  /** A copy of it in another group doesn't get its updates. That's worth seeing first. */
  const split = $derived(mine && !i.asking && !(i.only && !i.only.length) && store.copies(i).length > 1);
  let older = $state(false);
  let managed = $state<Manage>();
  /** What its server part has to be told, in any version that could still go out. */
  const needs = $derived(mine ? [...new Set([i.back, ...i.versions.slice(0, 1).map((v) => v.build.back)].flatMap((b) => b?.secrets ?? []))] : []);
  const empty = $derived(needs.filter((n) => !i.filled?.includes(n)));
  /** One that's still waiting for a yes is only for whoever can give it. */
  const versions = $derived(i.versions.filter((v) => (!v.hold || mine) && (!v.asking || mine || store.runs)));
  const at = $derived(versions.findIndex((v) => v.v === live));
  /** Everyone who can open it, and anybody who isn't simply on the live version. */
  const has = $derived([i.by, ...store.shared(i)].filter((w) => !store.left(w)));
  const odd = $derived(has.filter((w) => { const x = store.standing(i, w); return x && x !== live; }));
  const here = $derived(i.host.on === "here");
  /** Its icon stands beside a typed name. A wordmark is enough by itself. */
  const beside = $derived(!!i.wide && !!i.icon && !i.mark);
  /** One version that says nothing is already said beside the buttons. */
  const past = $derived(versions.length > 1 || !!versions[0]?.hold || (!!versions[0]?.notes && ![i.line, "First version."].includes(versions[0].notes)));
  /** Once the picture has scrolled away, its back button goes in the bar that stays. */
  let gone = $state(false);
  function watch(n: HTMLElement) {
    const o = new IntersectionObserver(([e]) => (gone = !e.isIntersecting), { rootMargin: "-60px 0px 0px" });
    o.observe(n);
    return { destroy: () => o.disconnect() };
  }
  function post(e: SubmitEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const was = text.trim();
    text = "";
    void store.do("app.note", { app: i.id, text: was }).then((x) => { if (!x) text = was; });
  }
  /** What you told its maker, and what friends told you about yours. */
  let back = $state(""), word = $state("");
  const unread = $derived(store.toldMe.filter((t) => t.app === i.id && t.unread));
  $effect(() => { for (const t of store.answers) if (t.app === i.id && t.news) store.readTell(t); });
</script>

<header use:watch>
  <Cover id={i.id} />
  <button class="back" aria-label="Back to {place}" onclick={() => store.leaveItem()}><Icon name="left" size={17} />{place}</button>
  {#if mine}<button class="back pics" onclick={() => (store.sheet = { kind: "art", id: i.id })}><Icon name="pic" size={17} />Change pictures</button>{/if}
  <div class={["id", beside && "with"]}>{#if beside}<AppIcon id={i.id} size={116} />{/if}<div>{#if i.mark}<h1 class="marked"><Called name={i.name} mark={i.mark} /></h1>{:else}<h1 use:fit={{ max: (innerWidth <= 640 ? 60 : 88) * (beside ? 0.66 : 1), min: 30, lines: 2, lh: 1, text: i.name }}>{i.name}</h1>{/if}{#if i.line}<p class="line">{i.line}</p>{/if}<p class="made"><Avatar who={i.first ?? i.by} size={22} /><span>{i.first ? `Made by ${people[i.first].name}, looked after by ` : "Made by "}{#if mine}you{:else}<button onclick={() => (store.sheet = { kind: "friend", who: i.by })}>{people[i.by].name}</button>{/if}</span></p></div></div>
</header>
<div class="row wrap actions">
  {#if gone}<button class="up" aria-label="Back to {place}" title="Back to {place}" onclick={() => store.leaveItem()}><Icon name="left" size={17} /></button>{/if}
  {#if wrong(i) === "computer"}<button class="btn lg" aria-haspopup="dialog" onclick={() => (store.later = i.id)}>{store.verb(i)} on your computer</button><button class="btn lg quiet here" onclick={() => store.actHere(i)}>{store.verb(i)} it here</button>
  {:else}<Action item={i} size="lg" />{#if wrong(i) === "phone" && reachable}<button class="btn lg quiet" aria-haspopup="dialog" onclick={() => (store.sheet = { kind: "scan", id: i.id })}>{store.verb(i)} on your phone</button>{/if}{/if}
  {#if mine && store.mayShare}<button class="btn lg quiet" onclick={() => store.openShare(i.id)}>{here ? "Share a new version" : "Change the address"}</button>{/if}
  {#if store.mayPlan(i)}<NightButton item={i} words />{/if}
  {#if store.mayTell(i)}<button class="btn lg quiet tell" aria-haspopup="dialog" aria-label="Give feedback on {i.name}" onclick={() => store.openTell(i.id)}>Give feedback</button>{/if}
  {#if gone}<span class="now"><AppIcon id={i.id} size={32} /><b>{i.name}</b></span>{/if}
  <span class="mono dim">Version {now}{#if mine && store.follows(i)}, from GitHub{/if}</span>
  {#if i.git && (mine || i.git.public)}<a class="link hub" href="https://github.com/{i.git.repo}" target="_blank" rel="noopener noreferrer"><HubMark size={16} />View on GitHub</a>{/if}
  {#if store.runs && !i.only && !i.asking}<button class="link pin" onclick={() => store.do("group.edit", { group: store.group, pin: i.id })}>{pinned ? "Unpin" : "Pin to the top"}</button>{/if}
</div>
<div class="grid">
  <div class="col top">
    <div class="heads">
{#each store.tells.filter((t) => t.app === i.id && t.by === store.me && t.note) as t (t.id)}
  {@const maker = people[t.to].name}{@const reply = t.said.filter((l) => l.who === t.to).at(-1)?.text}
  <div class="notice held told"><i class="px {t.state === "done" ? "on" : "new"}"></i><span><b>{t.state === "done" ? (t.kind === "wrong" ? `${maker} says it's fixed.` : `${maker} added your idea.`) : t.state === "no" ? `${maker} won't be changing this.` : `${maker} replied to your feedback.`}</b>{#if t.state === "done"}{t.out ? ` It's in ${t.out}${t.out === now ? "" : ", which asks you for something new first"}.` : ""}{:else if reply}{` “${reply}”`}{/if}
    <small>You said: “{t.text}”</small>
    {#if back === t.id}<form onsubmit={(e) => { e.preventDefault(); if (!word.trim()) return; void store.tellMore(t, word); back = word = ""; }}><input class="field" bind:value={word} maxlength="500" aria-label="Write back to {maker}" placeholder="Write back" /><button class="btn sm" disabled={!word.trim()}>Send</button></form>{/if}</span>
    {#if t.state === "done" && t.kind === "wrong" && store.mayTell(i)}<button class="go" onclick={() => store.tellMore(t, "", true)}>It still happens</button>{:else if t.state === "new" && back !== t.id && store.mayTell(i)}<button class="go" onclick={() => (back = t.id)}>Write back</button>{/if}<button class="away" aria-label="Put this away" title="Put away" onclick={() => store.readTell(t, { note: false })}><Icon name="x" size={16} /></button></div>
{/each}
{#if mine && unread.length}<button class="notice held" onclick={() => { store.toldOpen = unread[0].id; store.go("yours"); }}><i class="px new"></i><span><b>{unread.length > 1 ? `${new Set(unread.map((t) => t.by)).size > 1 ? names([...new Set(unread.map((t) => t.by))]) : people[unread[0].by].name} left feedback.` : `${people[unread[0].by].name} left feedback.`}</b></span><span class="go">Read {unread.length > 1 ? "them" : "it"}</span></button>{/if}
{#if store.mayTake(i)}<div class="notice held"><i class="px new"></i><span><b>{people[i.by].name} has left.</b> Nobody can update this until somebody looks after it.</span><button class="go" onclick={() => store.do("app.take", { app: i.id }, `You look after ${i.name} now`)}>Look after it</button></div>{/if}
{#if i.wider}<div class="notice held"><i class="px new"></i><span><b>{mine ? "Waiting for approval" : `${people[i.by].name} wants to share this`}.</b> For {names(i.wider.filter((w) => !store.shared(i).includes(w)))}.</span>{#if store.runs && !mine}<button class="go" onclick={() => (store.sheet = { kind: "approve", id: i.id })}>Review</button>{/if}</div>{/if}
{#if asks}<div class="notice held"><i class="px new"></i><span><b>Version {offer} needs your permission.</b> {asks}.</span><button class="go" onclick={() => store.do("app.allow", { app: i.id, look: i.versions.find((v) => v.v === offer)?.look })}>Allow and update</button></div>{/if}
{#if mine && i.versions[0].hold}<div class="notice held"><i class="px new"></i><span><b>{i.versions[0].v} is waiting for you.</b> {i.versions[0].hold}. Everyone stays on {live}.</span><button class="go" onclick={() => (store.sheet = { kind: "hold", id: i.id })}>Review</button></div>{/if}
{#if mine && i.git?.bad && !i.git.off}<div class="notice held"><i class="px warn"></i><span><b>The last update from GitHub didn't go out.</b> {i.git.bad}</span>{#if /connect again/.test(i.git.bad)}<button class="go" onclick={() => store.openHub()}>Connect GitHub</button>{/if}</div>{/if}
{#if i.asking}<div class="notice held"><i class="px new"></i><span><b>{mine ? "Waiting for approval." : `${people[i.by].name} wants to share this.`}</b> {mine ? "Nobody else can open it until somebody who runs the group says yes." : "Nobody can open it until you say so."}</span>{#if !mine}<button class="go" onclick={() => (store.sheet = { kind: "approve", id: i.id })}>Review</button>{/if}</div>
{:else if i.versions[0].asking}<div class="notice held"><i class="px new"></i><span><b>{i.versions[0].v} is waiting for approval.</b> Everyone stays on {live} until then.</span>{#if store.runs && !mine}<button class="go" onclick={() => (store.sheet = { kind: "approve", id: i.id })}>Review</button>{/if}</div>{/if}
{#if empty.length}<div class="notice held"><i class="px new"></i><span><b>{i.name} needs {join(empty)} from you.</b> Not sure what to put? Ask your AI.</span><button class="go" onclick={() => managed?.fillIn()}>Fill it in</button></div>{/if}
{#if i.broke && mine}<div class="notice held"><i class="px warn"></i><span><b>{i.broke.gone ? `${i.broke.v} is missing a file.` : `${i.broke.v} hit an error for ${i.broke.who === store.me ? "you" : people[i.broke.who].name}.`}</b> {i.broke.text}</span>{#if before && !i.broke.gone && i.broke.v === live}<button class="go" onclick={() => store.do("app.version", { app: i.id, v: before })}>Put everyone back on {before}</button>{/if}</div>{/if}
{#if i.old && mine}<div class="notice held"><i class="px new"></i><span>{#if i.old.used}<b>What was saved in {i.old.v} is back.</b> Undo brings back what's been added since.{:else}<b>You're back on {i.old.v},</b> with everything people added since.{/if}</span><button class="go" onclick={() => store.do("app.oldsaves", { app: i.id })}>{i.old.used ? "Undo" : `Bring back what was saved in ${i.old.v}`}</button></div>{/if}
{#if next && mine}<div class="notice held"><i class="px new"></i><span><b>{next} is with {trying.length ? names(trying) : "you"}.</b> Everyone else is on {live}.</span><button class="go" onclick={() => store.do("app.version", { app: i.id, v: next })}>Send {next} to everyone</button></div>{/if}
    </div>
    <div class="words">
{#if i.about && i.about !== i.line}<p class="about">{i.about}</p>{/if}
{#if i.together && i.touched}<p class="row wrap last"><span class="soft">Last {i.kind === "Game" ? "played" : "used"} by {i.touched === store.me ? "you" : people[i.touched].name}.</span>{#if (mine || store.runs) && i.before}<button class="link" onclick={() => store.do("app.undo", { app: i.id }, "Put back how it was")}>Undo what {i.touched === store.me ? "you" : people[i.touched].name} did</button>{/if}</p>{/if}
    </div>
  </div>
  <div class="col side">
    {@render hours()}{#if split}{@render groups()}{/if}{@render who()}{#if !split}{@render groups()}{/if}{@render uses()}{#if !here}{@render running()}{/if}
  </div>
  <div class="col rest">
    <section>
      <h2 class="section-h">Notes</h2>
      <form onsubmit={post}><input id="note" class="field" placeholder="Say something to the group" bind:value={text} aria-label="Your note" maxlength="240" /><button class="btn quiet" disabled={!text.trim()}>Post</button></form>
      <ul>{#each i.notes as n (n.id)}<li class="note"><Avatar who={n.by} size={26} /><p>{n.text}<small>{store.nick(n.by)}, {n.when.toLowerCase()}{n.v ? `, on version ${n.v}` : ""}</small></p>{#if n.by === store.me}<button class="link" aria-label="Delete your note" onclick={() => store.do("app.unnote", { app: i.id, note: n.id })}>Delete</button>{/if}</li>{/each}</ul>
    </section>
    {#if past}<section>
      <h2 class="section-h">Versions</h2>
      <ul>{#each older ? versions : versions.slice(0, at + 1) as v, n (v.v)}<li class="ver"><div><span class="mono">{v.v}</span><small>{v.when}</small>{#if v.v === live && (older || at > 0)}<span class="tag">Live</span>{/if}{#if v.hold}<span class="tag">Waiting for you</span>{/if}{#if mine && v.v !== live && !v.asking && !v.hold && !v.gone}<button class="btn sm quiet" onclick={() => store.do("app.version", { app: i.id, v: v.v })}>{n > at ? "Go back to" : "Go to"} {v.v}</button>{/if}</div><p>{v.notes || "No note."}{#if mine && v.missed}{" "}<span class="soft">The AI review couldn't run on this one.</span>{/if}</p></li>{/each}</ul>
      {#if versions.length > at + 1}<button class="link more" aria-expanded={older} onclick={() => (older = !older)}>{older ? "Hide older versions" : "Older versions"}</button>{/if}
    </section>{/if}
    {#if mine}
      <Manage bind:this={managed} {i} {needs} {empty} />
    {:else if store.mayPull(i)}<section>{@render out()}</section>{/if}
  </div>
</div>

{#snippet hours()}{#if i.played}
    <section class="hours">
      <h2 class="section-h">Hours played</h2>
      {#if howLong(i.played.min)}<b>{howLong(i.played.min)}</b><p>Played by {i.played.by === 1 ? "1 person" : `${i.played.by} people`}</p>{#if i.played.since}<p>{since(i.played.since)}</p>{/if}
      {:else}<p>Nothing counted yet</p>{/if}
    </section>{/if}
{/snippet}
{#snippet who()}
    <section class="has">
      <h2 class="section-h">Who can open it</h2>
      <p class="on"><Faces who={has} size={26} /><span>{i.asking ? "Only you and whoever runs the group" : i.only?.length ? `You, ${names([i.by, ...i.only].filter((w) => w !== store.me))}` : i.only ? "Only you, for now" : store.room.length ? `Everyone in ${store.groupName}` : "Whoever you invite"}</span>{#if mine}<button class="link" aria-label="Change who can open it" onclick={() => (store.sheet = { kind: "people", id: i.id })}>Change</button>{/if}</p>
      {#if mine && here && !i.asking && store.shared(i).some((w) => w !== store.me)}<TellFriends {i} />{/if}
      {#if !mine && here && i.kind !== "Bot"}{#key i.id}<div class="addr"><GetLink to={store.address(i)} said="Copied. It only opens for people it's shared with">Link to it</GetLink></div>{/key}{/if}
      {#if mine && odd.length}<ul>{#each all ? odd : odd.slice(0, 8) as w (w)}<li class="who"><Avatar who={w} size={26} />{store.nick(w)}<small>{store.standing(i, w)}</small></li>{/each}</ul>
        {#if odd.length > 8}<button class="link more" onclick={() => (all = !all)}>{all ? "Show fewer" : `Show all ${odd.length}`}</button>{/if}{/if}
    </section>
{/snippet}
{#snippet groups()}{#if mine && !i.asking && !(i.only && !i.only.length)}{@const list = store.alsoIn(i).filter((x) => x.there || x.copy || x.may)}{@const apart = list.filter((x) => x.copy && !x.there)}{#if list.length}
    <section class="also">
      <h2 class="section-h">Your other groups</h2>
      <ul>{#each allIn ? list : list.slice(0, 5) as { g, there, taken, copy, asks } (g.id)}<li><Emblem id={g.emblem} pic={g.icon} size={30} /><span>{g.name}</span>{#if there}<button class="link" onclick={() => { store.switchGroup(g.id); store.go("item", there.id); }}>{there.asking ? "Waiting for approval" : "It's there too"}</button>{:else if copy}<small>Separate copy</small>{:else if taken}<small>Has its own {i.name}</small>{:else}<button class="btn sm quiet" disabled={!!addingTo} aria-label="{asks ? "Ask to add" : "Add"} it to {g.name}" onclick={() => addIt(g.id, g.name, asks)}>{asks ? "Ask to add" : "Add it"}</button>{/if}</li>{/each}</ul>
      {#if list.length > 5}<button class="link more" onclick={() => (allIn = !allIn)}>{allIn ? "Show fewer" : `Show all ${list.length}`}</button>{/if}
      {#if apart.length}<div class="apart"><p>{apart.length > 1 ? `${apart.length} groups have` : `${apart[0].g.name} has`} a separate copy, so your updates here don't reach it.</p><button class="btn quiet" onclick={() => (store.sheet = { kind: "same", id: i.id })}>Make them one {i.kind === "Game" ? "game" : "app"}</button></div>
      {:else}<p class="soft">Your updates reach every group. {i.kind === "Game" ? "Scores, saves" : "Saves"} and notes stay separate.</p>{/if}
    </section>{/if}{/if}
{/snippet}
{#snippet uses()}
    <section class="uses">
      <h2 class="section-h">It can use</h2>
      <Label item={store.built(i)}>{#if here}
        {#if i.back}<li><Icon name="term" /><p><b>Server part</b>Starts when somebody opens it</p></li>{/if}
        {#if i.back?.jobs.length}<li><Icon name="clock" /><p><b>On a schedule</b>{[...new Set(i.back.jobs.map(jobWord))].join(", ")}</p></li>{/if}
        {#if i.together !== undefined || i.back}<li><Icon name="keep" /><p><b>Saves</b>{i.together === undefined ? "Whatever its server part keeps" : i.together ? "What you change, everyone sees" : "You have your own. Nobody else sees it"}</p></li>{/if}
      {/if}</Label>
    </section>
{/snippet}
{#snippet running()}
    <section class="site">
      <h2 class="section-h">Where it runs</h2>
      <ul class="caps">
        <li><Icon name="net" /><p><b>{mine ? "Your" : `${people[i.by].name}'s`} own site</b>swif only keeps the link. Anyone with the address can open it.</p></li>
      </ul>
      {#if i.kind !== "Bot"}<div class="addr"><span class="mono">{store.address(i)}</span><button class="link" aria-label="Copy its address" onclick={() => store.copy(`https://${store.address(i)}`, "Copied")}>Copy</button></div>{/if}
    </section>
{/snippet}
{#snippet out()}
  {#if sure}<div class="row wrap"><p data-ask>{i.host.on === "web" ? "It leaves everyone's library. The address still works." : "It leaves everyone's library and stops opening."}</p><button class="btn sm quiet danger" onclick={() => store.do("app.stop", { app: i.id }, `${i.name} is out of ${store.groupName}`).then((x) => x && store.go(store.from))}>{mine ? "Stop sharing" : "Take it out"}</button><button class="link" onclick={() => (sure = false)}>Keep it</button></div>
  {:else}<button class="link" onclick={() => (sure = true)}>{mine ? `Stop sharing ${i.name}` : `Take ${i.name} out of ${store.groupName}`}</button>{/if}
{/snippet}

<style>
  .notice + .notice { margin-top: -12px; }
  .notice .go { text-align: right; }
  .pin { margin-left: auto; } .hub { display: inline-flex; align-items: center; gap: 8px; text-decoration: none; }
  @media (max-width: 760px) { .pin { margin-left: auto; } .actions > :global(.btn) { flex: 1 1 auto; min-width: 0; padding: 0 14px; } .actions .mono { flex: 1 0 60%; } .actions .here ~ .tell { flex: none; padding: 0 24px; } .actions .here ~ .mono { flex: 1 0 auto; margin-left: 8px; white-space: nowrap; } }
  .also li { display: flex; align-items: center; gap: 12px; min-height: 54px; border-bottom: 1px solid var(--line); } .also li > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 500 15px/1.4 var(--body); } .also li .link { font-size: 14px; } .also small { font: 13px/1.4 var(--body); color: var(--text-2); } .also > p { margin-top: 14px; font-size: 14px; }
  .apart { display: grid; gap: 14px; justify-items: start; margin-top: 16px; } .apart p { font-size: 14.5px; line-height: 1.5; text-wrap: pretty; }
  .col > div:not(:has(*)) { display: none; }
  .more { margin-top: 10px; }
  .hours p { font: 14px/1.5 var(--body); color: var(--text-2); } .hours h2 { margin-bottom: 16px; } .hours b { display: block; margin-bottom: 8px; font: 400 60px/1 var(--head); letter-spacing: 0.002em; color: var(--cream); }
  .ver { align-items: center; }
  .made button { text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
  .made button:hover { color: var(--cream); }
  header { position: relative; height: clamp(290px, 42vh, 400px); overflow: hidden; }
  header::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, var(--bg), rgba(5, 8, 14, 0.45) 45%, rgba(5, 8, 14, 0) 80%), linear-gradient(90deg, rgba(5, 8, 14, 0.6), rgba(5, 8, 14, 0) 60%); }
  /* One block: its icon is as tall as what's said beside it. */
  .id { position: absolute; z-index: 1; left: var(--gutter); right: var(--gutter); bottom: 24px; }
  .with { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 24px; } .with > :global(.appicon) { box-shadow: 0 18px 36px -12px rgba(0, 0, 0, 0.7); }
  .line { max-width: 56ch; margin-top: 8px; font: 17px/1.38 var(--body); color: var(--text-1); } .with .line { margin-top: 5px; }
  .back { position: absolute; z-index: 2; top: 18px; left: calc(var(--gutter) - 4px); display: flex; align-items: center; gap: 6px; height: 40px; padding: 0 17px 0 11px; border-radius: 999px; font-size: 15px; font-weight: 600; letter-spacing: 0.01em; color: var(--cream); background: rgba(5, 8, 14, 0.72); box-shadow: 0 0 0 1px var(--line-strong) inset; transition: background 0.2s; }
  .up { display: grid; place-items: center; width: 40px; height: 40px; margin-left: -8px; border-radius: 50%; color: var(--text-2); } .up:hover { color: var(--cream); background: var(--bg-hover); }
  .pics { left: auto; right: max(var(--gutter), calc(100% - 1216px + var(--gutter))); padding: 0 17px 0 13px; gap: 9px; }
  .back:hover { background: rgba(5, 8, 14, 0.94); }
  /* It only ever takes room that's left over, so the bar stays one row. */
  .now { flex: 1 1 0; display: flex; align-items: center; gap: 11px; max-width: max-content; margin-left: 8px; } .now b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 400 25px/1.2 var(--head); letter-spacing: 0.002em; color: var(--cream); }
  @media (max-width: 960px) { .now { display: none; } }
  h1 { color: var(--cream); letter-spacing: 0.002em; } .marked { --tall: 150px; max-width: min(520px, 62%); }
  .made { display: flex; align-items: center; gap: 10px; margin-top: 10px; font-family: var(--body); color: var(--text-2); }
  .held { margin-bottom: 22px; }
  .told { font-family: var(--body); align-items: flex-start; } .told .px { margin-top: 7px; } .told .go { line-height: 22px; } .told small { display: block; margin-top: 3px; } .told form { display: flex; gap: 10px; margin-top: 12px; } .told form .field { height: 36px; font-size: 14px; border-radius: 18px; } .told > span { flex: 1; } .away { flex: none; display: grid; place-items: center; width: 24px; height: 22px; font-family: var(--body); color: var(--text-3); } .away:hover { color: var(--text); }
  .actions .mono { margin-left: 8px; }
  .actions { position: sticky; z-index: 2; top: 0; padding: 12px max(var(--gutter), calc(100% - 1216px + var(--gutter))) 12px var(--gutter); background: var(--bg); border-bottom: 1px solid var(--line); gap: 10px 12px; }
  .about { max-width: 64ch; font-size: 16px; font-family: var(--body); color: var(--text-2); }
  .grid { display: grid; grid-template: "top side" auto "rest side" 1fr / minmax(0, 1fr) 320px; column-gap: 56px; max-width: 1216px; padding: 32px var(--gutter) 64px; }
  .top { grid-area: top; padding-bottom: 40px; } .side { grid-area: side; } .rest { grid-area: rest; }
  .col.top:not(:has(> * > *)) { display: none; }
  .heads:has(*) + .words { margin-top: -18px; } .heads .held:last-child { margin-bottom: 0; }
  .on:not(button, .px) { font-family: var(--body); display: flex; align-items: center; gap: 12px; padding: 12px 0; color: var(--text-2); }
  .last { margin-top: 14px; }
  .on .link { flex: none; margin-left: auto; min-height: 28px; white-space: nowrap; } .addr .link { flex: none; white-space: nowrap; }
  .col { display: grid; gap: 40px; align-content: start; }
  .who, .note { display: flex; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--line); }
  .ver { padding: 14px 0; border-bottom: 1px solid var(--line); } .ver div { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-height: 24px; } .ver .btn { margin-left: auto; }
  .who { align-items: center; }
  .ver p { margin-top: 4px; font: 15px/1.5 var(--body); color: var(--text-1); overflow-wrap: anywhere; }
  .caps p { font-family: var(--body); color: var(--text-2); }
  small { font-size: 13px; font-family: var(--body); color: var(--text-3); }
  .who small { margin-left: auto; text-align: right; font-family: var(--body); color: var(--text-2); }
  .note small { display: block; } .note p { flex: 1; font: 15px/1.45 var(--body); } .note .link { min-height: 0; }
  form { display: flex; gap: 8px; padding: 14px 0 4px; }
  form .btn { min-width: 0; height: 46px; }
  @media (max-width: 1080px) { .grid { column-gap: 40px; grid-template-columns: minmax(0, 1fr) 280px; } }
  /* One column: what needs you, what it is, what it can use, who has it. */
  @media (max-width: 960px) {
    header { height: 290px; }
    .grid { display: flex; flex-direction: column; gap: 34px; padding-top: 26px; }
    .top, .side { display: contents; }
    .words, .hours { order: 1; margin: 0 !important; } .uses { order: 2; } .has { order: 3; } .site { order: 4; } .rest { order: 5; }
  }
  @media (max-width: 960px) { .actions .mono { margin-left: 0; } }
  @media (max-width: 640px) { .marked { --tall: 92px; } .with { gap: 16px; } .with > :global(.appicon) { --s: 84px !important; } .line { font-size: 15px; } header { height: 232px; } .back { top: 12px; } }
  .addr { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding-top: 12px; } .addr .mono { font-size: 13px; font-family: var(--body); color: var(--text-2); overflow-wrap: anywhere; }
</style>
