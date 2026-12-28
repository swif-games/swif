<script lang="ts" module>
  /** What each page last said, so opening it again shows that while it asks. */
  const last: Record<string, unknown> = {};
</script>

<script lang="ts">
  // What your apps take up, or a group's for its owner: one bar for all of them, and what's big inside each.
  import { tick, untrack } from "svelte";
  import { get } from "../lib/api";
  import { people, type Who } from "../lib/data";
  import { store } from "../lib/store.svelte";
  import AppIcon from "./AppIcon.svelte";
  import Avatar from "./Avatar.svelte";
  import Icon from "./Icon.svelte";
  /** Without one, it's everything of yours. Room belongs to each person, so a group has no limit to show. */
  let { group }: { group?: string } = $props();
  type App = { id: string; size: number; saved: number; kinds: Record<string, number>; big: [path: string, size: number][]; heavy: string[] };
  type Use = { apps: App[]; size: number; saved: number; room?: { apps: number; saved: number; keep: number } };
  const COLORS = ["#9b7bff", "#ff8a6b", "#7eeabf", "#f2c14e", "#8fdcf0"], REST = "#6a7180";
  const called: Record<string, string> = { sound: "Music and sound", pic: "Pictures", video: "Video", model: "3D models", code: "Code" };
  const how: Record<string, string> = { sound: "sounds saved as MP3 or Ogg", pic: "pictures as WebP", video: "video as WebM or MP4" };
  const key = untrack(() => `${store.me} ${group ?? ""}`);
  let use = $state(last[key] as Use | undefined), bad = $state(""), open = $state<string>(), top = $state<HTMLElement>(), list = $state<HTMLElement>();
  const load = () => { bad = ""; get<Use>(group ? `usage?group=${group}` : "usage").then((x) => (last[key] = use = x), (e) => (bad = e.message)); };
  load();
  const mb = (n: number) => (n >= 1e7 ? `${Math.round(n / 1e6)} MB` : n >= 1e5 ? `${(n / 1e6).toFixed(1).replace(".0", "")} MB` : n ? "Under 0.1 MB" : "0 MB");
  const left = $derived(use?.room ? Math.max(0, use.room.apps - use.size) : 0), tight = $derived(!!use?.room && left < use.room.apps * 0.1);
  const color = (k: number) => COLORS[k] ?? REST;
  /** With too many to tell apart, the small ones share the last piece of the bar. */
  const bar = $derived(use ? [...use.apps.slice(0, 5).map((a, k) => ({ n: a.size, c: color(k) })), { n: use.apps.slice(5).reduce((s, a) => s + a.size, 0), c: REST }].filter((x) => x.n) : []);
  const one = $derived(use?.apps.find((a) => a.id === open)), name = $derived(open ? store.find(open)?.name ?? "" : "");
  const by = (id: string) => store.find(id)?.by ?? "", who = (w: Who) => (w === store.me ? "You" : people[w]?.name ?? "");
  /** Only worth saying when it isn't the list all over again. */
  const makers = $derived.by(() => { const n: Record<Who, number> = {}; for (const a of group && use ? use.apps : []) n[by(a.id)] = (n[by(a.id)] ?? 0) + a.size; const all = Object.entries(n).filter(([w]) => w).sort((a, b) => b[1] - a[1]); return all.length > 1 && use!.apps.length > all.length ? all : []; });
  const inside = (one?: App) => { if (!one) return []; const all = Object.entries(one.kinds).filter(([k]) => k !== "rest").sort((a, b) => b[1] - a[1]), big = all.filter(([, n]) => n >= one.size * 0.04).slice(0, 3), rest = one.size - big.reduce((s, [, n]) => s + n, 0); return [...big.map(([k, n], x) => ({ t: called[k], n, c: ["#9b7bff", "#8fdcf0", "#f2c14e"][x] })), ...(rest > 0 ? [{ t: big.length ? "Everything else" : "All of it", n: rest, c: REST }] : [])]; };
  const parts = $derived(inside(one)), lone = $derived(group && use?.apps.length === 1 ? inside(use.apps[0]) : []);
  const ways = $derived(one?.heavy.map((k) => how[k]).filter(Boolean) ?? []), joined = $derived(ways.length > 1 ? `${ways.slice(0, -1).join(", ")} and ${ways.at(-1)}` : ways[0] ?? "");
  /** What your AI gets: what's big, what to do about it, and what to leave alone. */
  const ask = (a: App) => [`${name} takes up ${mb(a.size)} on swif, and I'd like it smaller. The biggest files are:`, ...a.big.map(([p, n]) => `- ${p} (${mb(n)})`), "", `Make them smaller without anybody noticing: ${joined}. Leave out anything the app never loads. Don't delete my originals, only change what gets sent.`, "Check that everything still shows and plays, tell me how big it is now, and then send the update to swif."].join("\n");
  const go = async (id: string) => { open = id; await tick(); top?.focus({ preventScroll: true }); top?.closest(".page")?.scrollTo(0, 0); };
  const shut = async () => { const was = open; open = undefined; await tick(); list?.querySelector<HTMLElement>(`[data-id="${was}"]`)?.focus(); };
</script>

{#if one}
  <button class="back" onclick={shut}><Icon name="left" size={16} />Usage</button>
  <div class="head"><AppIcon id={one.id} size={52} /><div><h3 tabindex="-1" bind:this={top}>{name}</h3><p class="soft">{#if use?.room}{mb(one.size)} of your {mb(use.room.apps)}{:else}{mb(one.size)}, made by {who(by(one.id)) === "You" ? "you" : who(by(one.id))}{one.saved ? `. ${mb(one.saved)} of saved data.` : ""}{/if}</p></div></div>
  <div class="bar" aria-hidden="true">{#each parts as p (p.t)}<i style="flex:{p.n};background:{p.c}"></i>{/each}</div>
  <ul class="kinds">{#each parts as p (p.t)}<li><em style="background:{p.c}"></em>{p.t}<span>{mb(p.n)}</span></li>{/each}</ul>
  {#if one.big.length}<section aria-label="Biggest files"><h4>Biggest files</h4><ul class="files">{#each one.big as [p, n] (p)}<li><code title={p}><bdi>{p}</bdi></code><span>{mb(n)}</span></li>{/each}</ul></section>{/if}
  {#if ways.length && by(one.id) !== store.me}{#if store.crew.members.includes(by(one.id))}<div class="tip"><div><b>{who(by(one.id))} can shrink this</b><p>It's in their Settings, under Usage, with a message for their AI.</p></div></div>{/if}
  {:else if ways.length}<div class="tip"><div><b>Your AI can shrink this</b><p>{joined[0].toUpperCase()}{joined.slice(1)} take far less room.</p></div><button class="btn sm" onclick={() => store.copy(ask(one), "Copied. Paste it to your AI")}>Copy a message for it</button></div>{/if}
{:else}
  <h3 tabindex="-1">Usage</h3>
  {#if bad}<p class="soft" role="alert">{bad}</p><button class="btn sm quiet again" onclick={load}>Try again</button>
  {:else if use && !use.apps.length && group}<p class="soft">Nothing here takes up any room yet.</p>{#if store.mayShare}<button class="btn sm quiet again" onclick={() => { store.sheet = null; store.openShare(); }}>Share something</button>{/if}
  {:else if use}
    <div class="all"><div class="tot"><p class="big">{mb(use.size)} <small>{use.room ? `of ${mb(use.room.apps)}` : `in ${use.apps.length === 1 ? "1 app" : `${use.apps.length} apps`}`}</small></p>{#if use.room}<p class={[tight && "tight"]}>{mb(left)} free</p>{/if}</div>
    <div class="bar" role="img" aria-label={use.room ? `${mb(use.size)} of ${mb(use.room.apps)} used` : `${mb(use.size)} used`}>{#if lone.length}{#each lone as p (p.t)}<i style="flex:{p.n};background:{p.c}"></i>{/each}{:else}{#each bar as b (b.c)}<i style="flex:{b.n};background:{b.c}"></i>{/each}{/if}{#if left}<i style="flex:{left}"></i>{/if}</div></div>
    {#if lone.length}<ul class="kinds">{#each lone as p (p.t)}<li><em style="background:{p.c}"></em>{p.t}<span>{mb(p.n)}</span></li>{/each}</ul>{/if}
    {#if tight}<div class="tip"><div><b>{left ? "Almost full" : "Full"}</b><p>Everything keeps working. A new app or a bigger update {left ? "may not" : "won't"} fit.</p></div><button class="btn sm" onclick={() => go(use!.apps[0].id)}>See the biggest</button></div>{/if}
    <ul class={["apps", group && "tall", lone.length && "one"]} bind:this={list}>{#each use.apps as a, k (a.id)}<li><button data-id={a.id} onclick={() => go(a.id)}>{#if !lone.length}<em style="background:{color(k)}"></em>{/if}<AppIcon id={a.id} size={group ? 40 : 28} /><b>{store.find(a.id)?.name}{#if group}<small>{who(by(a.id))}</small>{/if}</b><span>{mb(a.size)}</span><Icon name="right" size={16} /></button></li>{/each}</ul>
    <p class="soft small">{#if use.room}Old versions don't count. swif keeps the last {use.room.keep}.{:else}A group has no limit. Old versions don't count, or anything you can't open.{/if}</p>
    {#if makers.length}<section><h4>By person</h4><ul class="folk">{#each makers as [w, n] (w)}<li><Avatar who={w} size={24} />{who(w)}<span>{mb(n)}</span></li>{/each}</ul></section>{/if}
    {#if !use.room}<section class="last"><h4>Saved data</h4><p>{use.saved ? `${mb(use.saved)}, from people using ${use.apps.length > 1 ? "these apps" : "this app"}.` : "Nobody has saved anything yet."}</p></section>
    {:else}<section class={["two", !store.ai && "lone"]}>
      {#if store.ai}<div><h4>AI features</h4>{#if store.ai.on}<div class="thin"><i style="width:{store.ai.used}%"></i></div><p>{store.ai.used >= 100 ? "Used up. It's back on the 1st." : `${store.ai.used}% used this month. It starts over on the 1st.`}</p>{:else}<p>Off</p>{/if}</div>{/if}
      <div><h4>Saved data</h4><div class="thin"><i style="width:{Math.min(100, (use.saved / use.room.saved) * 100)}%"></i></div><p>{mb(use.saved)} of {mb(use.room.saved)}, from people using your apps.</p></div>
    </section>{/if}
  {:else}<div class="wait" role="status" aria-label="Adding it up"><i class="big"></i><div class="bar"><i style="flex:1"></i></div>{#each { length: 3 } as _, k (k)}<i class="line"></i>{/each}</div>
  {/if}
{/if}

<style>
  h3 { font: 400 34px/1.1 var(--head); color: var(--cream); padding-right: 40px; } h3:focus { outline: none; } h4 { margin: 0 0 8px; font: 600 15px/1.4 var(--body); color: var(--text); }
  p { font-family: var(--body); color: var(--text-2); } b { font: 600 15px/1.4 var(--body); color: var(--text); } span { font-variant-numeric: tabular-nums; font-family: var(--body); color: var(--text-2); } .small { font-size: 13px; margin-top: -6px; } .again { align-self: start; }
  .all { display: grid; gap: 12px; margin-top: -4px; } .tot { display: flex; justify-content: space-between; align-items: baseline; gap: 20px; } .big { font: 400 27px/1.1 var(--head); color: var(--cream); } .big small { font: 14px/1.4 var(--body); color: var(--text-2); } .tight { color: var(--warn); }
  .bar { display: flex; gap: 2px; height: 14px; border-radius: 7px; overflow: hidden; } .bar i { min-width: 3px; background: rgba(240, 236, 220, 0.1); }
  em { flex: none; width: 8px; height: 8px; border-radius: 50%; }
  .apps { margin: -8px -10px; } .apps li + li { border-top: 1px solid var(--line); } .apps button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 42px; padding: 0 10px; border-radius: 10px; transition: background 0.15s; } .apps button:hover { background: rgba(240, 236, 220, 0.05); } .apps button:focus-visible { outline-offset: -2px; }
  .apps b { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .apps :global(svg) { flex: none; color: var(--text-3); }
  /* Only when it takes long enough to notice. */
  .wait { display: grid; gap: 16px; animation: show 0.25s 0.15s backwards; } .wait > i { display: block; border-radius: 8px; background: rgba(240, 236, 220, 0.07); } .wait > .big { width: 150px; height: 28px; } .wait .line { height: 44px; } @keyframes show { from { opacity: 0; } }
  section { padding-top: 18px; border-top: 1px solid var(--line); } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-top: auto; } .lone { grid-template-columns: 1fr; } .two p { margin-top: 8px; font-size: 13px; line-height: 1.45; }
  /* A group's, with who made each one. */
  .tall button { min-height: 62px; } .tall small { display: block; overflow: hidden; text-overflow: ellipsis; font: 13px/1.35 var(--body); color: var(--text-2); } .apps.one { margin: 0; padding-top: 8px; border-top: 1px solid var(--line); } .one button { padding: 0; }
  .folk { display: flex; flex-wrap: wrap; gap: 10px 28px; } .folk li { display: flex; align-items: center; gap: 10px; } .last { margin-top: auto; }
  .thin { height: 6px; border-radius: 4px; background: rgba(240, 236, 220, 0.12); overflow: hidden; } .thin i { display: block; height: 100%; border-radius: 4px; background: var(--cyan); }
  .back { display: flex; align-items: center; gap: 6px; align-self: start; min-height: 32px; margin: -8px 0 -6px -6px; padding: 0 8px 0 2px; border-radius: 8px; color: var(--text-2); } .back:hover { color: var(--text); }
  .head { display: flex; align-items: center; gap: 16px; } .kinds { display: flex; flex-wrap: wrap; gap: 6px 24px; margin-top: -6px; font-size: 13px; } .kinds li { display: flex; align-items: center; gap: 8px; }
  .files li { display: flex; justify-content: space-between; gap: 20px; padding: 6px 0; } .files span { flex: none; }
  /* A long path loses its start, not the file's name. */
  code { overflow: hidden; direction: rtl; text-align: left; text-overflow: ellipsis; white-space: nowrap; font: 13px/1.6 var(--mono); }
  .tip { display: flex; align-items: center; gap: 20px; padding: 14px 16px 14px 18px; border-radius: 14px; background: rgba(240, 236, 220, 0.06); } .tip > div { flex: 1; } .tip b { display: block; } .tip p { font-size: 13px; line-height: 1.45; } .tip .btn { flex: none; }
  @media (max-width: 640px) { .two { grid-template-columns: 1fr; gap: 18px; } .tip { flex-direction: column; align-items: stretch; } }
</style>
