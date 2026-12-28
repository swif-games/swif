<script lang="ts">
  // One game night: saying which nights you can make, then how it narrows down, then the time it settled on.
  import { onMount, tick } from "svelte";
  import { fade } from "svelte/transition";
  import { people, type Who } from "../lib/data";
  import { land } from "../lib/focus";
  import { ms } from "../lib/motion";
  import { clock, day, ENOUGH, firstOf, hour, hours, HOURS, moment, nights as next, onDay, type Plan } from "../lib/plans";
  import { store } from "../lib/store.svelte";
  import Action from "./Action.svelte";
  import Avatar from "./Avatar.svelte";
  import Icon from "./Icon.svelte";
  import NightPic from "./NightPic.svelte";
  import NightTop from "./NightTop.svelte";
  let { p, more: on = false }: { p: Plan; /** It was opened from the sidebar, so there's a way on to planning another. */ more?: boolean } = $props();
  const game = $derived(store.find(p.app)!), own = $derived(p.by === store.me), test = $derived(game.by === p.by), asker = $derived(people[p.by]?.name);
  /** How far it is with you. The time is settled, you're answering, or you're waiting for the rest. */
  let changing = $state(false), busy = $state(false);
  const asking = $derived(!p.landed && !p.failed && (changing || p.ask.length > 0));
  const none = $derived(!!p.mine && !p.ask.length && (!!p.mine.no || !Object.values(p.mine.at).some((l) => l.length)));

  // ---- Answering
  let said = $state<Record<string, number[]>>({}), idea = $state<number | null>(null), ideaHours = $state([19, 20, 21]);
  /** The nights that were there when you began. One that's suggested in the meantime gets asked after, so nothing moves under your finger, and nothing is said for you. */
  let begun = $state<string[] | null>(null);
  const rows = $derived(p.evenings.filter((e) => (changing ? p.offer[e.id] : p.ask.includes(e.id)) && (!begun || begun.includes(e.id))));
  const say = (e: string, l: number[]) => { begun ??= rows.map((x) => x.id); said[e] = l; };
  let now = $state(Date.now());
  onMount(() => { const t = setInterval(() => (now = Date.now()), 20000); return () => clearInterval(t); });
  /** A night a friend suggested after you'd answered, or after you'd asked. */
  const late = $derived(!changing && !!p.mine && rows.length === 1 && rows[0].by ? rows[0] : undefined);
  const can = (e: string) => p.offer[e] ?? [], /** When none of the times you picked are left, you haven't answered. */ mine = (e: string) => { const l = said[e], now = l?.filter((t) => can(e).includes(t)); return l?.length && !now!.length ? undefined : now; };
  const any = $derived(rows.some((e) => mine(e.id)?.length)), allNo = $derived(rows.length > 0 && rows.every((e) => mine(e.id)?.length === 0));
  const first = $derived(!own && (!p.mine || changing));
  const mayIdea = $derived(!p.evenings.some((e) => e.by === store.me) && p.evenings.length < 7);
  const others = $derived(next(now).filter((n) => HOURS.some((h) => moment(n, h) > now) && !p.evenings.some((e) => e.times.some((t) => HOURS.some((h) => moment(n, h) === t)))));
  const ideaTimes = $derived(idea === null ? [] : ideaHours.map((h) => moment(idea!, h)).filter((t) => t > now));
  const flip = (l: number[], x: number) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]).sort((a, b) => a - b);
  /** One thing at a time, and the keyboard stays in here when the button that was pressed goes away. */
  async function ask(op: string, a: Record<string, unknown> = {}, words = "") { if (busy) return false; busy = true; const x = await store.do(op, { id: p.id, ...a }, words); busy = false; void tick().then(land); return x; }
  async function answer(a: Record<string, unknown>) {
    if (await ask("plan.answer", a)) { changing = false; said = {}; idea = null; begun = null; }
    void tick().then(land);
  }
  const all = () => Object.fromEntries(rows.map((e) => [e.id, mine(e.id) ?? []]));
  const change = () => { begun = null; said = Object.fromEntries(Object.entries(p.mine?.at ?? {}).filter(([, l]) => l.length)); changing = true; };

  // ---- Waiting for the rest
  let look = $state("");
  const shown = $derived(p.evenings.find((e) => e.id === look && !shutOut(e)) ?? p.evenings.find((e) => (p.landed ?? p.best) && e.times.includes((p.landed ?? p.best)!)) ?? p.evenings.find((e) => p.open[e.id]?.length) ?? p.evenings[0]);
  const most = (e: Plan["evenings"][number]) => Math.max(0, ...e.times.map((t) => p.times[t]?.length ?? 0));

  // ---- Locking it in, for whoever asked. Any time that was offered will do, as long as two can make it
  let want = $state<number | null>(null), shifting = $state(false);
  const moving = $derived(shifting && own && !!p.landed && !p.started);
  const fits = (t: number) => t > now && (p.times[t]?.length ?? 0) >= ENOUGH;
  const choosing = $derived(own && !p.failed && (p.landed ? moving : !asking && p.on)), may = $derived(p.evenings.flatMap((e) => e.times).filter(fits));
  const lock = $derived(!choosing ? undefined : want !== null && fits(want) ? want : p.landed ?? p.best);
  /** Another night picks the time most can make there. */
  const night = (e: Plan["evenings"][number]) => { look = e.id; const l = e.times.filter(fits); if (choosing && l.length) want = l.reduce((a, t) => (p.times[t].length > p.times[a].length ? t : a)); };
  const at = (t: number) => `${onDay(t)} at ${hour(t)}`, At = (t: number) => `${day(t)} at ${hour(t)}`;
  const shutOut = (e: Plan["evenings"][number]) => (choosing ? !e.times.some(fits) : !p.open[e.id]?.length);
  const all_ = $derived(p.wait?.filter((w) => w !== store.me).map((w) => people[w]?.name) ?? []);
  const waits = $derived(!all_.length ? "" : all_.length > 3 ? `${all_.slice(0, 2).join(", ")} and ${all_.length - 2} others haven't answered yet` : `${all_.length > 1 ? `${all_.slice(0, -1).join(", ")} and ${all_.at(-1)} haven't` : `${all_[0]} hasn't`} answered yet`);
  const tie = $derived(p.evenings.some((e) => e.times.some((t) => t !== p.best && t > now && p.best && p.times[t]?.length === p.times[p.best]?.length)));
  const settle = async () => { if (await ask("plan.settle", { t: lock })) { shifting = false; want = null; look = ""; } };
  const change_ = () => { want = null; look = ""; shifting = true; };

  // ---- Sending it on, to a chat where friends see it sooner
  let sent = $state(false), again: ReturnType<typeof setTimeout>;
  const send = async () => { if (await store.shareNight(p)) { sent = true; clearTimeout(again); again = setTimeout(() => (sent = false), 2500); } };
  /** One more at any of the times that are left is all it takes. */
  const near = $derived(Object.values(p.open).some((l) => l.some((t) => p.times[t]?.length === ENOUGH - 1)));
  const another = $derived(on && !asking && !moving && store.unplanned.length > 0);

  // ---- Settled
  /** The time it was on before it moved. Opening this is seeing it, so it's only said here once more. */
  let from = $state<number>();
  $effect(() => { if (p.landed && p.moved) { from = p.moved; if (!p.miss) void store.do("plan.heard", { id: p.id }); } });
  const coming = $derived(p.landed ? (p.times[p.landed] ?? []) : []), am = $derived(coming.includes(store.me)), it = $derived(p.evenings.find((e) => p.landed && e.times.includes(p.landed)));
  const come = (yes: boolean) => answer({ at: { [it!.id]: yes ? [...(p.mine?.at[it!.id] ?? []), p.landed] : [] } });

  // ---- What else to play, and stopping it
  let adding = $state(false), sure = $state(false), got = $state(false);
  const more = $derived(store.playable.filter((i) => !p.games.some((x) => x.app === i.id) && store.reaches(i, game)).sort((a, b) => Number(b.by === store.me) - Number(a.by === store.me)));
  async function off(again = false) {
    if (!sure && !again) return void (sure = true);
    const app = p.app; store.ending = p.id;
    if (await ask("plan.off", {}, again ? "" : "Called off")) store.sheet = again ? { kind: "plan", id: app } : null;
  }
</script>

{#snippet faces(who: Who[], size = 26, max = 7)}<span class="faces" role="img" aria-label={who.map((w) => people[w]?.name).join(", ")}>{#each who.slice(0, max) as w (w)}<span in:fade={{ duration: ms(300) }}><Avatar who={w} {size} /></span>{/each}{#if who.length > max}<small>+{who.length - max}</small>{/if}</span>{/snippet}
{#snippet pills(from: number[], on: number[], pick: (t: number) => void, under: number)}<div class="from"><span>Times that work</span><div class="pick" style="--n:{Math.min(5, Math.max(3, from.length))}" role="group" aria-label="Times that work">{#each from as t (t)}<button class={[on.includes(t) && "on"]} aria-pressed={on.includes(t)} onclick={() => pick(t)}>{hour(t, under)}</button>{/each}</div></div>{/snippet}
{#snippet track(label: string, who: Who[] | undefined)}{#if who?.length}<p class="track"><span>{label}</span>{@render faces(who)}<small>{who.map((w) => people[w]?.name).join(", ")}</small></p>{/if}{/snippet}

{#snippet board()}{#if p.evenings.length}<div class="nights" role="group" aria-label="Nights" style="--n:{Math.min(4, p.evenings.length)}">{#each p.evenings as e (e.id)}{@const n = most(e)}{@const out = shutOut(e)}<button class={[(out || (!p.landed && !p.open[e.id]?.length)) && "out"]} aria-pressed={e === shown} disabled={out} onclick={() => night(e)}><b>{day(firstOf(e, p.open), true)}</b>{#if n}<small>{n} can come</small>{/if}</button>{/each}</div>
  <ul class="times">{#each shown.times as t (t)}{@const out = p.landed ? !fits(t) : !p.open[shown.id]?.includes(t)}{@const top = !p.landed && p.on && t === p.best}<li class={[out && "out", (choosing ? t === lock : top) && "best"]}>{#snippet inside()}<b>{hour(t, firstOf(shown, p.open))}</b>{@render faces(p.times[t] ?? [])}{#if top}<i>Winning</i>{:else if t === p.landed}<i>Now</i>{/if}{/snippet}
    {#if choosing && fits(t)}<button aria-pressed={t === lock} onclick={() => (want = t)}>{@render inside()}</button>{:else}<div>{@render inside()}</div>{/if}</li>{/each}</ul>{/if}{/snippet}

{#snippet share(quiet: boolean)}<button class={["btn lg share", quiet && "quiet"]} onclick={send}><Icon name={sent ? "check" : "link"} size={19} />Share</button>{/snippet}
{#snippet next_()}{#if another}<button class="link" onclick={() => store.planAnother()}>Plan another</button>{/if}{/snippet}

<NightTop id={p.app} tall={!!p.landed && !moving}>
  {#if p.landed && moving}Change the time
  {:else if p.landed}<span class="game">{game.name}</span><span class="day">{day(p.landed)}</span><span class="clock">{clock(p.landed)}</span>
  {:else if late}{late.by ? people[late.by]?.name : ""} suggests {onDay(firstOf(late, p.offer))}. Can you make it?
  {:else if asking && !own}When can you {test ? "try" : "play"} {game.name} with {asker}?
  {:else}{own ? `When should we ${test ? "try" : "play"} ${game.name}?` : `${game.name} with ${asker}`}{/if}
</NightTop>

{#if p.landed && moving}{@render board()}
{:else if p.landed}
  <div class="who">{@render faces(coming, 32)}<b>{coming.length === 1 ? "1 person is" : `${coming.length} people are`} coming</b></div>
  {#if from && from !== p.landed && am}<p class="soft">It was {at(from)}. Added it to your calendar? Change it there too.</p>{/if}
  {#if p.ask.length && it}{#if p.miss}<p class="soft">{from && from !== p.landed ? `It was ${at(from)}. The new time isn't` : "That's not"} one you picked.</p>{/if}<div class="ask"><div class="line"><b>Can you make it?</b><span class="yn"><button disabled={busy} onclick={() => come(false)}>No</button><button disabled={busy} onclick={() => come(true)}>Yes</button></span></div></div>
  {:else if !am}<p class="soft">{own ? "You said you can't make this one." : p.mine?.no ? "No problem. Catch the next one." : "You're not down for this one."} <button class="link" disabled={busy} onclick={() => come(true)}>Actually, I can come</button></p>
  {:else if !own}<p class="soft"><button class="link" disabled={busy} onclick={() => come(false)}>I can't come after all</button></p>{/if}
{:else if asking}
  {#if !late}<p class="hint">{own ? "Your friends suggested more nights." : "Say yes to any night you can make."}</p>{/if}
  <div class="rows">
    {#each rows as e (e.id)}{@const m = mine(e.id)}{@const at = firstOf(e, p.offer)}{@const yes = !!m?.length}{@const here = [...new Set(e.times.flatMap((t) => p.times[t] ?? []))].filter((w) => w !== store.me)}
      <div class={["ask", yes && "yes", m && !yes && "no"]}><div class="line"><span class="what"><b>{day(at)}</b>{#if !yes || can(e.id).length < 2}<small>{hours(can(e.id))}</small>{/if}</span>{@render faces(here, 24, 4)}
        <span class="yn"><button aria-label="No, {day(at)}" aria-pressed={!!m && !yes} onclick={() => say(e.id, [])}>No</button><button aria-label="Yes, {day(at)}" aria-pressed={yes} onclick={() => { if (!yes) say(e.id, [...can(e.id)]); }}>Yes</button></span></div>
        {#if yes && can(e.id).length > 1}{@render pills(can(e.id), m!, (t) => say(e.id, flip(m!, t)), at)}{/if}</div>
    {/each}
  </div>
  {#if first && allNo && mayIdea && others.length}<div class="group"><p class="label">Another night instead?</p><div class="pick four" role="group" aria-label="Another night instead?">{#each others as n (n)}<button class={[idea === n && "on"]} aria-pressed={idea === n} onclick={() => (idea = idea === n ? null : n)}>{day(moment(n, 20), true)}</button>{/each}</div>
    {#if idea !== null}{@render pills(HOURS.map((h) => moment(idea!, h)), ideaHours.map((h) => moment(idea!, h)), (t) => (ideaHours = flip(ideaHours, new Date(t).getHours())), moment(idea, 18))}{/if}</div>{/if}
{:else}
  <p class="say" aria-live="polite">{p.failed ? "No time suits enough people." : !p.on || !p.best ? (near ? "It just needs one more person" : "No time works for 2 of you yet") : tie ? `It's a tie, so the sooner time is winning: ${at(p.best)}` : `${At(p.best)} is winning`}</p>
  {@render board()}
  {#if !own}<p class="soft">{none ? "No problem. Catch the next one." : p.left ? `${p.left === 1 ? "1 person" : `${p.left} people`} still to answer` : ""}{#if !p.failed} <button class="link" onclick={change}>{none ? "Actually, I can come" : "Change your answer"}</button>{/if}</p>{/if}
{/if}

{#if own && !moving}
  <div class="tracks">{#if !lock}{@render track("Still to answer", p.wait?.filter((w) => w !== store.me))}{/if}{@render track(p.landed ? `Not at ${clock(p.landed)}` : "", p.cant)}{@render track("Not this time", p.no)}</div>
{/if}

{#if (!asking || own) && !moving}<section class="games">
  <h3>The lineup</h3>
  <div class="cards">{#each p.games as x (x.app)}<div class="card"><NightPic id={x.app} tall /><small>{x.by === store.me ? "Your pick" : `${people[x.by]?.name}'s pick`}</small>{#if x.app !== p.app && (x.by === store.me || own)}<button class="out-it" aria-label="Take out {store.find(x.app)?.name}" title="Take it out" onclick={() => store.do("plan.game", { id: p.id, app: x.app, off: true })}><Icon name="x" size={15} /></button>{/if}</div>{/each}
    {#if more.length && p.games.length < 12}<button class="card add" aria-expanded={adding} onclick={() => (adding = !adding)}><span><Icon name={adding ? "x" : "plus"} size={22} /></span><small>{adding ? "Never mind" : "Add another"}</small></button>{/if}</div>
  {#if adding && more.length}<p class="label">What else should we try?</p><div class="cards few">{#each more as i (i.id)}<button class="card" aria-label="Add {i.name}" onclick={() => { adding = false; void store.do("plan.game", { id: p.id, app: i.id }, `${i.name} is in`); }}><NightPic id={i.id} /></button>{/each}</div>{/if}
</section>{/if}

{#if p.mayEnd && !moving}<div class="ends">{#if own && p.landed && !p.started && may.some((t) => t !== p.landed)}<button class="link" onclick={change_}>Change the time</button>{/if}<button class={["link", sure && "sure"]} disabled={busy} onclick={() => off()}>{sure ? "Press again to call it off" : "Call it off"}</button></div>{/if}

{#if p.landed && moving}<div class="bar keep"><p>Everyone hears about it.</p><button class="btn lg quiet" onclick={() => (shifting = false)}>Keep it</button><button class="btn lg" disabled={busy || !lock || lock === p.landed} onclick={settle}>{lock && lock !== p.landed ? `Move to ${onDay(lock)} at ${hour(lock)}` : "Pick a time"}</button></div>
{:else if p.landed}{#if am || own || another}<div class="bar">{#if p.undo && !p.started}<p role="status">Locked in <button class="link" disabled={busy} onclick={() => ask("plan.undo")}>Undo</button></p>{/if}{#if !am && !own}{:else if p.started}<Action item={game} size="lg" />{:else}<div class="both">{@render share(true)}<a class="btn lg" href="/api/night/{p.id}.ics" download onclick={() => (got = true)}><Icon name={got ? "check" : "calendar"} size={19} />Add to calendar</a></div>{/if}{@render next_()}</div>{/if}
{:else if p.failed && own}<div class="bar"><button class="btn lg" disabled={busy} onclick={() => off(true)}>Try other nights</button>{@render next_()}</div>
{:else if asking}<div class={["bar", !(allNo && !first) && first && "two"]}>
  {#if first && allNo}<button class="btn lg quiet" disabled={busy} onclick={() => answer({ no: true })}>Not this time</button>{#if mayIdea && others.length}<button class="btn lg" disabled={busy || !ideaTimes.length} onclick={() => answer({ at: all(), idea: ideaTimes })}>Suggest it</button>{/if}
  {:else}{#if first}<button class="btn lg quiet" onclick={() => { for (const e of rows) say(e.id, []); }}>None of these</button>{/if}<button class="btn lg" disabled={busy || !(any || allNo)} onclick={() => answer({ at: all() })}>Send</button>{/if}
</div>
{:else if lock}<div class="bar">{#if waits}<p>{waits}</p>{/if}<div class="both">{@render share(true)}<button class="btn lg" disabled={busy} onclick={settle}>Lock in {at(lock)}</button></div>{@render next_()}</div>
{:else if another || (!p.failed && !none)}<div class="bar">{#if !p.failed && !none}{@render share(!own)}{/if}{@render next_()}</div>{/if}

<style>
  .game { display: block; font: 600 17px/1.5 var(--body); color: var(--text-1); } .day, .clock { display: block; } .day { font-size: 34px; line-height: 1.1; } .clock { font-size: 88px; line-height: 0.95; } @media (max-height: 700px) { .day { font-size: 26px; } .clock { font-size: 60px; } }
  .hint, .soft { font: 15px/1.5 var(--body); } .hint { color: var(--text-1); } .soft { display: flex; flex-wrap: wrap; align-items: center; gap: 0 14px; color: var(--text-2); } .soft:empty { display: none; }
  .link { font-size: 15px; color: var(--text); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 5px; } .sure { color: var(--error); }
  .faces { display: inline-flex; align-items: center; } .faces > span { display: block; border-radius: 50%; box-shadow: 0 0 0 2px var(--row, var(--bg-raised)); } .faces > span + span { margin-left: -6px; } .faces small { margin-left: 7px; color: var(--text-2); }
  .who { display: flex; align-items: center; gap: 14px; } .who > b { font: 600 16px/1.35 var(--body); }
  .rows, .group { display: grid; gap: 10px; }
  .ask { --row: #0d1420; padding: 12px 12px 12px 16px; border-radius: 16px; background: var(--row); box-shadow: 0 0 0 1px var(--line-strong) inset; transition: background 0.2s; } .ask.yes { --row: #171f2b; box-shadow: 0 0 0 1.5px rgba(246, 241, 217, 0.7) inset; } .ask.no .what { opacity: 0.5; }
  .line { display: flex; align-items: center; gap: 11px; } .line b { font: 600 18px/1.25 var(--body); white-space: nowrap; } @media (max-width: 440px) { .line { flex-wrap: wrap; } .line .faces { order: 1; flex: 1 0 100%; } .line .faces:empty { display: none; } } .what { display: grid; gap: 1px; min-width: 0; } .what small { font: 14px/1.3 var(--body); color: var(--text-2); }
  .yn { flex: none; display: flex; gap: 6px; margin-left: auto; } .yn button { width: 60px; min-height: 44px; border-radius: 99px; font: 600 15px/1 var(--body); text-align: center; box-shadow: 0 0 0 1px var(--line-strong) inset; } .yn button:hover { background: rgba(240, 236, 220, 0.07); } .yn [aria-pressed="true"] { color: var(--ink); background: var(--cream); } .yn button:first-child[aria-pressed="true"] { color: var(--cream); background: #2b3442; }
  .from { display: grid; gap: 7px; padding-top: 11px; } .group .from { padding-top: 0; } .from > span { font: 14px/1.3 var(--body); color: var(--text-2); }
  .pick { display: grid; grid-template-columns: repeat(var(--n, 5), minmax(0, 1fr)); gap: 6px; } .four { --n: 4; gap: 8px; } .pick button { justify-content: center; min-height: 44px; padding: 0 2px; white-space: nowrap; } .from .pick .on { color: var(--ink); background: var(--cream); box-shadow: none; }
  .say { display: flex; align-items: center; gap: 10px; font: 600 17px/1.35 var(--body); color: var(--cream); } .say::before { content: ""; flex: none; width: 8px; height: 8px; border-radius: 50%; box-shadow: 0 0 0 1.5px var(--text-3) inset; }
  .nights { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 8px; } .nights button { display: grid; align-content: center; justify-items: center; min-height: 52px; padding: 4px; border-radius: 14px; font-family: var(--body); color: var(--text-2); box-shadow: 0 0 0 1px var(--line-strong) inset; } .nights b { font: 600 16px/1.25 var(--body); } .nights small { font: 13px/1.25 var(--body); }
  .nights [aria-pressed="true"] { color: var(--cream); background: rgba(246, 241, 217, 0.1); box-shadow: 0 0 0 1.5px rgba(246, 241, 217, 0.7) inset; } .nights .out { opacity: 0.5; }
  .times li { border-radius: 14px; } .times li > * { display: flex; align-items: center; gap: 14px; width: 100%; min-height: 54px; padding: 0 16px; border-radius: inherit; text-align: left; } .times button:hover { background: rgba(240, 236, 220, 0.05); } .times b { flex: none; min-width: 74px; font: 600 17px/1.2 var(--body); font-variant-numeric: tabular-nums; } .times .out b { opacity: 0.45; font-weight: 500; }
  .times .best { --row: #171e27; background: var(--row); box-shadow: 0 0 0 2px var(--cream) inset; } .times i { flex: none; margin-left: auto; padding: 2px 9px; border-radius: 99px; font: 400 12.5px/16px var(--head); letter-spacing: 0.05em; color: var(--ink); background: var(--cream); }
  .tracks { display: grid; gap: 8px; } .tracks:not(:has(p)) { display: none; } .track { display: flex; align-items: center; gap: 10px; font: 14px/1.4 var(--body); color: var(--text-2); } .track > span:first-child { flex: none; width: 104px; } .track > small { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; color: var(--text); }
  h3 { margin-bottom: 12px; font-size: 25px; color: var(--cream); } .games { display: grid; } .games .label { margin: 16px 0 10px; }
  .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; } .few { max-height: 210px; margin: -3px; padding: 3px; overflow: auto; } .card { position: relative; display: grid; gap: 7px; align-content: start; min-width: 0; text-align: left; font-family: var(--body); } .card > small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 13px/1.35 var(--body); color: var(--text-2); } button.card:hover :global(.pic) { box-shadow: 0 0 0 1.5px rgba(143, 220, 240, 0.75); }
  .add > span { display: grid; place-items: center; height: 118px; border: 1.5px dashed rgba(246, 241, 217, 0.34); border-radius: 12px; color: var(--cream); } .add > small { color: var(--text); font-weight: 500; }
  .out-it { position: absolute; top: 6px; right: 6px; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; color: var(--cream); background: rgba(5, 8, 14, 0.75); }
  .ends { display: flex; flex-wrap: wrap; gap: 4px 22px; } .ends .link:not(.sure) { color: var(--text-2); }
  .bar { position: sticky; z-index: 3; bottom: calc(-1 * var(--pad)); display: grid; gap: 10px; margin-top: auto; margin-bottom: calc(-1 * var(--pad)); padding: 10px 0 var(--pad); background: var(--bg-raised); } .bar p { font: 15px/1.4 var(--body); color: var(--text-2); text-align: center; } .bar p .link { margin-left: 8px; } .keep { grid-template-columns: auto minmax(0, 1fr); } .keep p { grid-column: 1 / -1; } .keep .quiet { padding-inline: 26px; } .bar :global(.btn) { width: 100%; min-width: 0; padding-inline: 12px; } .bar > .link { justify-self: center; color: var(--text-2); }
  /* Side by side while they fit. Otherwise each has a line of its own. */
  .both { display: flex; flex-wrap: wrap; gap: 10px; } .both > :global(.btn) { flex: 999 0 auto; width: auto; max-width: 100%; } .both > .share { flex-grow: 1; padding-inline: 22px; }
  .two:has(.btn + .btn) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
</style>
