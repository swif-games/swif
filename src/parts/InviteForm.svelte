<script lang="ts">
  // One link each, or one link for a whole crowd.
  import LinkCard from "./LinkCard.svelte";
  import { people } from "../lib/data";
  import { nameList, twice } from "../lib/files";
  import { names, store } from "../lib/store.svelte";
  let { on }: { /** The app they came here from, so it's the first one to choose. */ on?: string } = $props();
  let many = $state(store.crew.open), who = $state(""), line = $state(""), empty = $state(false), busy = $state(false);
  /** What the invite can open on: anything the whole group has. It's to the group unless they pick one, wherever they came from. */
  const things = $derived(store.items.filter((i) => !i.only && !i.asking).sort((a, b) => Number(b.id === on) - Number(a.id === on)));
  let thing = $state("");
  const list = $derived(nameList(who));
  const both = $derived(twice(who));
  const already = $derived(list.filter((n) => store.crew.members.some((w) => people[w].name.toLowerCase() === n.toLowerCase())));
  const ok = $derived(list.length > 0 && !already.length);
  /** Nobody else can reach a swif on this kind of address. */
  const trial = /(^|\.)localhost$/.test(location.hostname);
  /** Ready to type in as soon as the window opens. */
  const here = (n: HTMLElement) => { setTimeout(() => n.focus()); };
  async function send(e: SubmitEvent) {
    e.preventDefault();
    if (many) {
      const was = store.crew.open, on = was || (await store.do("group.link", { group: store.group, on: true }));
      if (on && (await store.copy(`${location.protocol}//${store.groupLink()}`, "Copied. Paste it in the chat"))) { if (was) store.sheet = null; }
      return;
    }
    empty = !list.length;
    if (!ok) return void document.querySelector<HTMLElement>("#invite-who")?.focus();
    busy = true;
    const x = await store.do("group.invite", { group: store.group, who: list, line, thing: thing || undefined });
    busy = false;
    if (!x) return;
    const links = (x as unknown as { links: { name: string; code: string }[] }).links;
    if (links.length === 1 && (await store.copy(store.linkTo(links[0].code), `${links[0].name}'s link is copied. Paste it to them`))) store.sheet = null;
    else store.sheet = { kind: "links", links };
  }
</script>

<h2>Invite friends to {store.groupName}</h2>
{#if trial}<p class="soft trial">You're trying swif on your own computer, so these links only open here.</p>{/if}
<div class="sides">
<form onsubmit={send}>
  <div class="pick two" role="group" aria-label="Who it's for"><button type="button" class={[!many && "on"]} aria-pressed={!many} onclick={() => (many = false)}>For a friend</button><button type="button" class={[many && "on"]} aria-pressed={many} onclick={() => (many = true)}>For a group chat</button></div>
  <div class="ways"><div class="way chat" inert={!many}>
    {#if store.crew.open}
      <div class="name"><span id="chat-link">Your link</span><div class="url"><p aria-labelledby="chat-link" title={store.groupLink()}>{store.groupLink()}</p><button class="btn">Copy</button></div></div>
      <p class="soft">Anybody with this link can join.</p>
      <div class="off"><p><b>Finished with it?</b>Everyone who joined stays.</p><button type="button" class="btn sm quiet" onclick={() => void store.do("group.link", { group: store.group, on: false }, "That link doesn't work any more")}>Turn it off</button></div>
    {:else}
      <p class="lead">One link for the whole chat. Anybody who has it can join, until you turn it off.</p>
      <button class="btn lg">Create the link</button>
    {/if}
  </div><div class="way" inert={many}>
    <label class="name"><span>Your friend's name</span><textarea id="invite-who" class="field" rows="1" placeholder="For several: Rae, Sam, Theo" use:here bind:value={who} oninput={() => (empty = false)}></textarea></label>
    <input id="invite-line" class="field" maxlength="90" placeholder="Add a short message, if you like" aria-label="A message from you" bind:value={line} />
    {@render opens_()}
    {#if empty}<p class="err" role="alert">Add your friend's name first.</p>
    {:else if already.length}<p class="err" role="alert">{names(store.crew.members.filter((w) => already.some((n) => n.toLowerCase() === people[w].name.toLowerCase())))} {already.length > 1 ? "are" : "is"} already here. Add a last initial if this is somebody else.</p>
    {:else if both.length}<p class="soft" role="status">{both.join(" and ")} {both.length > 1 ? "are here twice, so they get one link each" : "is here twice, so that's one link"}. If they're two people, make the names different.</p>
    {:else}<p class="soft">{thing ? "They join the group either way. Each link lets one person in, and works for seven days." : "The name shows you who has joined. Each link lets one person in, and works for seven days."}</p>{/if}
    <button class="btn lg" disabled={busy}>{list.length > 1 ? `Make ${list.length} links` : `Copy link${ok ? ` for ${list[0]}` : ""}`}</button>
  </div></div>
</form>
<div class="get"><p class="label2">How it looks in the chat</p><LinkCard by={people[store.me].name} thing={many ? "" : thing} all={many} />{#if !many && line.trim()}<p class="soft">They see your message when they open the link.</p>{/if}</div>
</div>

{#snippet opens_()}{#if things.length}<label class="on"><span>Invite them to</span><select id="invite-thing" class="drop" bind:value={thing}><option value="">Join {store.groupName}</option>{#each things as i (i.id)}<option value={i.id}>{i.kind === "Game" ? "Play" : "Try"} {i.name}</option>{/each}</select></label>{/if}{/snippet}

<style>
  h2 { font-size: 40px; } .trial { margin-top: -6px; }
  .sides { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 32px; } @media (max-width: 760px) { .sides { grid-template-columns: minmax(0, 1fr); } }
  .get { display: grid; align-content: start; gap: 10px; } .label2 { font: 600 15px/1.4 var(--body); }
  form { display: grid; align-content: start; gap: 14px; }
  /* Both are always there, one over the other, so the window keeps its size. */
  .ways { display: grid; } .way { grid-area: 1 / 1; display: grid; align-content: start; gap: 14px; } .way[inert] { visibility: hidden; }
  .name { display: grid; gap: 8px; } .name span { font-weight: 600; }
  textarea { field-sizing: content; min-height: 48px; max-height: 190px; }
  /* One line, however long the link is. The button copies all of it. */
  .url { display: flex; align-items: center; gap: 12px; height: 52px; padding: 0 6px 0 16px; border-radius: 14px; background: var(--bg); box-shadow: 0 0 0 1px var(--line-strong) inset; } .url p { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; color: var(--cream); user-select: all; } .url .btn { flex: none; width: auto; min-width: 88px; height: 40px; margin: 0; box-shadow: none; }
  .two { display: grid; grid-template-columns: 1fr 1fr; } .two button { justify-content: center; min-height: 44px; }
  .lead { font-size: 16px; }
  .off { display: flex; margin-top: 10px; align-items: center; justify-content: space-between; gap: 16px; padding-top: 16px; border-top: 1px solid var(--line); } .off p { font-size: 14px; line-height: 1.45; font-family: var(--body); color: var(--text-2); } .off b { display: block; font: 600 15px/1.4 var(--body); color: var(--text); } .off .btn { flex: none; width: auto; margin: 0; }
  .btn { width: 100%; margin-top: 4px; }
  .on { display: flex; align-items: center; justify-content: space-between; gap: 14px; } .on span { font-weight: 600; } .on select { height: 42px; max-width: 260px; }
</style>
