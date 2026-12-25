<script lang="ts">
  // Somebody who joined with just a name has signed in to the account they already had. This is what moves, before it does.
  import { people } from "../lib/data";
  import { join } from "../lib/files";
  import { setPeople } from "../lib/people.svelte";
  import { groupsSaid, store, type Moving } from "../lib/store.svelte";
  import Avatar from "./Avatar.svelte";
  import Emblem from "./Emblem.svelte";
  import { untrack } from "svelte";
  let { m, back }: { m: Moving; back: () => void } = $props();
  let bad = $state(""), busy = $state(false);
  /** The account isn't somebody they share a group with, so its face is kept here while this is open. */
  $effect.pre(() => { if (!(m.account.id in people)) untrack(() => setPeople({ ...Object.fromEntries(Object.keys(people).map((k) => [k, people[k]])), [m.account.id]: { ...m.account, online: false, doing: "" } })); });
  const s = (n: number, one: string, more = `${one}s`) => (n ? [`${n} ${n === 1 ? one : more}`] : []);
  /** "Your 2 apps, 3 notes and what you saved" */
  function what(g: Moving["groups"][number]) {
    const all = [...s(g.apps, "app"), ...s(g.notes, "note"), ...s(g.wishes, "wish", "wishes"), ...(g.tells ? ["feedback"] : []), ...(g.saved ? ["what you saved"] : [])];
    const said = all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : (all[0] ?? "");
    return !said ? "" : said === "what you saved" ? "What you saved" : `Your ${said}`;
  }
  const rest = $derived(m.others.filter((o) => !m.groups.some((g) => g.id === o.id)));
  async function yes() {
    busy = true; bad = "";
    try { await store.bringOver(m); } catch (e) { bad = (e as Error).message; busy = false; }
  }
  const here = (n: HTMLElement) => { n.focus({ preventScroll: true }); };
</script>

<div class="moves">
  <h2 tabindex="-1" use:here>Bring {groupsSaid(m.groups).replace(/^Your/, "your") || "it all"} with you?</h2>
  <div class="ba">
    <section aria-label="Now"><h4>Now</h4>
      <div class="p"><Avatar who={m.name.id} size={40} /><p><b>{m.name.name}</b>Just a name</p></div>
      <ul>{#each m.groups as g (g.id)}<li><Emblem id={g.emblem} pic={g.icon} size={28} /><b>{g.name}</b></li>{/each}</ul><hr />
      <div class="p"><Avatar who={m.account.id} size={40} /><p><b>{m.account.name}</b>{m.account.email}</p></div>
      <ul>{#each m.others as g (g.id)}<li><Emblem id={g.emblem} pic={g.icon} size={28} /><b>{g.name}</b></li>{/each}</ul></section>
    <span class="to"><svg viewBox="0 0 20 20" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10h13M11.5 5l5 5-5 5" /></svg></span>
    <section class="after" aria-label="After"><h4>After</h4>
      <div class="p"><Avatar who={m.account.id} size={40} /><p><b>{m.account.name}</b>{m.account.email}</p></div>
      <ul>{#each m.groups as g (g.id)}<li><Emblem id={g.emblem} pic={g.icon} size={28} /><span><b>{g.name}</b>{what(g)}</span></li>{/each}{#each rest as g (g.id)}<li><Emblem id={g.emblem} pic={g.icon} size={28} /><b>{g.name}</b></li>{/each}</ul></section>
  </div>
  <div class="small">
    {#if bad}<p class="err" role="alert">{bad}</p>{/if}
    <p>The extra {m.name.name} goes away, and you can't undo that.{#if m.out}{" "}Anywhere else it's signed in, it gets signed out.{/if}</p>
    {#if m.twice.length}<p>You're in {join(m.twice)} twice. Your account stays, with its own name and picture.</p>{/if}
    {#if m.saves.length}<p>You saved in {join(m.saves)} as both. What your account saved stays, and the other goes.</p>{/if}
    {#if m.scores.length}<p>{join(m.scores)} {m.scores.length > 1 ? "keep their" : "keeps its"} own scores, and those can't move. The ones on your account stay.</p>{/if}
    {#if m.git.length}<p>{join(m.git)} {m.git.length > 1 ? "stop" : "stops"} updating from GitHub.</p>{/if}
  </div>
  <div class="two"><button class="btn lg quiet" disabled={busy} onclick={back}>Not now</button><button class="btn lg" disabled={busy} onclick={yes}>Bring it over</button></div>
</div>

<style>
  .moves { display: flex; flex-direction: column; height: 100%; padding: 30px 34px 34px; overflow: auto; }
  h2 { flex: none; padding-right: 40px; font-size: 34px; line-height: 1.1; color: var(--cream); } h2:focus { outline: none; }
  .ba { flex: 0 1 auto; min-height: 150px; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr) 22px minmax(0, 1fr); gap: 18px; margin-top: 18px; } .to svg { display: block; } .to { align-self: center; color: var(--text-2); }
  section { overflow: auto; padding: 16px 20px 18px; border-radius: 14px; background: var(--bg); box-shadow: 0 0 0 1px var(--line-strong) inset; } .after { box-shadow: 0 0 0 1px rgba(246, 241, 217, 0.45) inset; }
  h4 { margin: 0 0 10px; font: 600 14px/1.4 var(--body); color: var(--text-2); }
  .p { display: flex; align-items: center; gap: 12px; font-size: 14px; line-height: 1.35; color: var(--text-2); }
  b { display: block; font: 600 15px/1.35 var(--body); color: var(--text); }
  ul { display: grid; gap: 8px; margin: 10px 0 0; } li { display: flex; align-items: center; gap: 18px; padding-left: 6px; font-size: 14px; color: var(--text-2); } li b { font-weight: 500; }
  .after ul { gap: 20px; margin-top: 18px; }
  hr { height: 1px; margin: 12px 0; border: 0; background: var(--line); }
  .small { flex: none; display: grid; gap: 2px; margin-block: 16px; color: var(--text-2); } .small .err { color: var(--error); }
  .two { flex: none; display: grid; grid-template-columns: 1fr 1fr; gap: 58px; margin-top: auto; }
  @media (max-width: 640px) { .moves { padding: 22px 20px 20px; } h2 { font-size: 28px; } .ba { flex: none; grid-template: none / minmax(0, 1fr); gap: 10px; } .to { justify-self: center; rotate: 90deg; } .two { gap: 10px; } .two .btn { min-width: 0; padding: 0 10px; } }
</style>
