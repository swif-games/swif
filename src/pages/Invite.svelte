<script lang="ts">
  // The invite link: who you are, and you're in what your friend made. Nothing is filled in before you've said, or one press could make you twice.
  import { tick, untrack } from "svelte";
  import Avatar from "../parts/Avatar.svelte";
  import Called from "../parts/Called.svelte";
  import Cover from "../parts/Cover.svelte";
  import Emblem from "../parts/Emblem.svelte";
  import Faces from "../parts/Faces.svelte";
  import Logo from "../parts/Logo.svelte";
  import Night from "../parts/Night.svelte";
  import Lost from "../parts/Lost.svelte";
  import Plain from "../parts/Plain.svelte";
  import ThisYou from "../parts/ThisYou.svelte";
  import { get, No, post } from "../lib/api";
  import { people } from "../lib/data";
  import { fit } from "../lib/fit";
  import { setPeople } from "../lib/people.svelte";
  import { inApp, opened, Opening } from "../lib/app.svelte";
  import { address, desktop, os, store, type Link } from "../lib/store.svelte";
  import { wrong } from "../lib/suits.svelte";
  import { forgetYou, lastHere } from "../lib/you";
  /** Kept while you're on your way in, so the page doesn't change under you. */
  const l = untrack(() => store.link) as Link;
  const g = l.group ?? { id: "", name: "", emblem: "hut", members: [] };
  const maker = l.link === "ok" ? l.by! : "", by = l.link === "ok" ? people[maker].name : (l.by ?? "");
  const open = l.items ?? [], thing = open.find((i) => i.id === l.thing), rest = open.filter((i) => i !== thing);
  /** Somebody signed in here, or else whoever signed out here last. */
  const last = l.known ? undefined : lastHere();
  let known = $state(l.known), you = $state(last);
  const meet = (p: { id: string; name: string; look: number; pic?: string }) => setPeople({ ...Object.fromEntries(Object.keys(people).map((k) => [k, people[k]])), [p.id]: { ...p, online: false, doing: "" } });
  if (last) meet(last);
  /** In the app, as whoever's signed in, asking, as somebody new, or signing in: with an email, or as the one who was here before. */
  type Step = "app" | "as" | "ask" | "new" | "mine" | "you";
  const app = !desktop && !!os && !!l.installer?.includes(os), here: Step = l.known ? "as" : last ? "you" : "ask";
  /** The app goes first for somebody who has it, as far as anybody can tell. */
  let step = $state<Step>(app && (l.known?.app || opened()) ? "app" : here), lost = $state(false);
  let name = $state(l.name ?? ""), mail = $state(""), pass = $state(""), bad = $state(""), told = $state(""), busy = $state(false);
  /** The name they gave is somebody's here already, which is often their own from another browser. `sent` is once the app has opened their browser. */
  let taken = $state(false), was = $state(false), sent = $state(false);
  let box = $state<HTMLElement>(), head = $state<HTMLElement>(), cols = $state<HTMLElement>(), top = $state(18), first = 0;
  /** The logo stays at the top, and the rest sits in the middle of what's under it, going by the step it opened on. Later steps only grow downwards, so nothing above them moves. */
  $effect(() => {
    if (!head || !cols || !box) return;
    const at = untrack(() => step), look = () => {
      if (!head || !cols || !box) return; // The fonts can arrive after somebody has moved on.
      if (innerWidth <= 640) return void (top = 0);
      const now = box!.offsetHeight; if (!first || (step === at && !lost && !bad && !opening.how)) first = now;
      const text = cols!.firstElementChild as HTMLElement, tall = Math.max(text.offsetHeight - now + first, ...[...cols!.children].slice(1).map((c) => (c as HTMLElement).offsetHeight + (thing ? 0 : 28))) + (thing || open.length ? 0 : 47), pad = parseFloat(getComputedStyle(head!).paddingTop);
      top = Math.max(18, Math.round((parseFloat(getComputedStyle(head!).minHeight) - 2 * pad - (head!.querySelector(".brand") as HTMLElement).offsetHeight - tall) / 2));
    };
    look(); void document.fonts.ready.then(look); addEventListener("resize", look); return () => removeEventListener("resize", look);
  });
  /** Only what's below the group changes, and the keyboard goes to the first thing in it. */
  async function to(s: Step) { step = s; lost = taken = was = sent = false; opening.clear(); bad = pass = ""; await tick(); box?.querySelector<HTMLElement>("input:not([hidden]), button")?.focus({ preventScroll: true }); }
  function notMe() { forgetYou(); you = undefined; void to("ask"); }
  const opening = new Opening();
  const small = innerWidth <= 640;
  /** On a phone, for something that needs a computer. It doesn't open once they're in. */
  const pc = wrong(thing) === "computer";
  const joins = !thing || pc ? `Join ${g.name}` : thing.name.length > 24 ? "Join and open it" : `Join and open ${thing.name}`;
  let h = $state<HTMLElement>();
  $effect(() => h?.focus({ preventScroll: true }));
  async function join(e?: SubmitEvent) {
    e?.preventDefault();
    if (step === "new" && !name.trim()) return void (bad = "Add your name first.");
    busy = true;
    // Only "I'm new here" can make somebody new.
    try { await store.join(step === "new" ? name : "", step === "new"); } catch (x) { bad = (x as Error).message; taken = x instanceof No && x.status === 409; }
    busy = false;
  }
  /** The app has no way of knowing who's in their browser, so it goes there to ask. */
  function viaBrowser() { sent = true; store.viaBrowser(); }
  /** It proves nothing by itself: they still have to sign in, or be signed in to their browser. */
  async function thatsMe() { if (desktop) return viaBrowser(); await to("mine"); was = true; }
  async function signIn(e: SubmitEvent) {
    e.preventDefault(); if (lost) return;
    const email = step === "you" ? you!.email : mail;
    opening.clear(); bad = !email.trim() ? "Add your email first." : !pass ? "Add your password too." : "";
    if (bad) return;
    busy = true;
    try {
      await post("signin", { email, pass }); forgetYou();
      // They're in as themselves now. If the group won't have them, that's said there, and nothing asks for the password again.
      try { await store.join("", false); } catch (x) { const { known: now } = await get<Link>(`link/${store.code}`); if (now) { meet(now); known = now; you = undefined; await to("as"); } bad = (x as Error).message; }
    } catch (x) { bad = (x as Error).message; }
    busy = false;
  }
  async function ask(stolen: boolean) {
    try { await post("askabout", { code: store.code, stolen }); told = stolen ? `${by}'s been told, and can send you a link of your own.` : `${by}'s been asked. If ${by} says yes, this same link works again.`; } catch (x) { told = (x as Error).message; }
  }
  async function openIt() {
    const id = l.thing; store.group = g.id; store.home(); await store.load();
    const i = id ? store.find(id) : undefined; if (i) { history.pushState(null, "", "/"); void store.act(i); }
  }
  /** A link that goes nowhere still leaves a way on: your library, or the front door. */
  const onward = () => { if (store.me) store.home(); else location.assign("/"); };
  const signInPage = () => { history.pushState(null, "", "/signin"); store.screen = "web"; };
  /** They have an account, and joined with just a name as well. If that's who's here, it can be put right from here. */
  async function fix() { store.home(); await store.load(); store.sheet = { kind: "me", sign: true }; }
  let mine = $state(false);
  const wasMe = () => (l.known?.just ? void fix() : l.as ? (mine = true) : signInPage());
  async function askBack() { try { await post("askabout", { code: store.code, lost: true }); told = `${by}'s been asked for a link that signs you back in as ${l.as}. Open it here, then add your email, or sign in to the account you had.`; } catch (x) { told = (x as Error).message; } }
</script>

{#if l.link === "old"}
  <Plain head="This link has run out" body={told || "Links work for seven days."}>{#if !told}<button class="btn lg" onclick={() => ask(false)}>Ask {by} for a new one</button>{:else}{@render on()}{/if}</Plain>
{:else if l.link === "used" && mine}
  <Plain head="You joined as {l.as}" body={told || (desktop ? "If you did that in your browser, it can sign you in here." : "Open swif in the browser where you did that, and add your email in Settings. If you already had an account, choose “Sign in to it” there instead.")}>{#if !told}{#if desktop}{@render browser("btn lg")}{/if}<button class={["btn", desktop ? "quiet" : "lg"]} onclick={askBack}>I can't open it there. Ask {by}</button><button class="link" onclick={signInPage}>Sign in</button>{:else}{@render on()}{/if}</Plain>
{:else if l.link === "used"}
  <Plain head="This link has been used" body={told || "Each one lets one person in."}>{#if !told}<button class="btn lg" onclick={wasMe}>That was me</button><button class="link" onclick={() => ask(true)}>It wasn't me. Tell {by}</button>{:else}{@render on()}{/if}</Plain>
{:else if l.link === "off"}
  <Plain head="This link is off" body="Ask whoever sent it to you.">{@render on()}</Plain>
{:else if l.link === "bad"}
  <Plain head="This link doesn't work" body="Check you copied all of it, or ask for a new one.">{@render on()}</Plain>
{:else if l.link === "in"}
  <Plain head="You're already in {g.name}"><button class="btn lg" onclick={openIt}>{l.thing ? "Open it" : "Open the library"}</button>{#if l.known?.just}<p class="soft">You joined as {l.known.name}. Already have an account? <button class="link" onclick={fix}>Sign in to it</button></p>{/if}</Plain>
{:else}
<div class="page">
  <header bind:this={head} class={[!rest.length && "full"]}><div class="sky"><Night hut={!thing && g.emblem === "hut" && !g.icon} /></div>
    <div class={["brand", !thing && "mid"]}><Logo height={40} /></div>
    <div class={["cols", !thing && "one"]} bind:this={cols} style:margin-top="{top}px">
      <div class="text">
        <p class="from">{#if thing}<Avatar who={maker} size={34} />{:else}<Emblem id={g.emblem} pic={g.icon} size={88} />{/if}{by} invited you to</p>
        <h1 bind:this={h} tabindex="-1" use:fit={{ max: small ? 58 : 92, min: small ? 34 : 40, lines: 2, lh: 0.9, text: g.name }}>{g.name}</h1>
        <p class="in"><Faces who={g.members} max={8} size={34} />{g.members.length} {g.members.length === 1 ? "member" : "members"}</p>
        {#if l.line}<p class="say">“{l.line}”</p>{/if}
        <div class="step" bind:this={box}>
        {#if step === "app"}{@render into("btn lg")}<button class="btn lg quiet other" onclick={() => to(here)}>Carry on in the browser</button>
          <p class={["soft", opening.how && "told"]} role="status">{opening.how === "nothing" ? "Nothing opened? It isn't on this computer. Carry on in the browser instead." : opening.how === "open" ? "It's in swif now. You can close this page." : "Your browser may ask if it can open swif."}</p>
        {:else if step === "as" && known}<p class="as"><Avatar who={known.id} size={34} /><span>Joining as {known.name}</span><button class="link" onclick={() => to("ask")}>Not you?</button></p>{#if bad}<p class="err" role="alert">{bad}</p>{/if}
          <button class="btn lg" disabled={busy} onclick={() => join()}>{joins}</button>
          <p class="soft">It's where they share the games and apps they make. Free, with nothing to install. They'll see your name and when you're online.</p>{#if app}{@render into("link")}{/if}
          {@render nothing("Join from here instead.")}
        {:else if step === "new"}<form onsubmit={join} novalidate><label class="ask" for="invite-name">Your name</label><input id="invite-name" class="field" maxlength="24" autocomplete="off" bind:value={name} oninput={() => { bad = ""; taken = sent = false; }} />
          {#if bad}<p class="err" role="alert">{bad}</p>{:else if name.trim() && l.name && name.trim().toLowerCase() !== l.name.toLowerCase()}<p class="soft made">This link was made for {l.name}. {by} will see that you used it.</p>{/if}
          {#if taken}<button type="button" class="btn lg" onclick={thatsMe}>That's me</button>{/if}<button class={["btn lg", taken && "quiet other"]} disabled={busy}>{joins}</button>{#if sent}{@render gone()}{:else}<button type="button" class="link" onclick={() => to("mine")}>I have an account on {address}</button><p class="soft">They'll see your name and when you're online.</p>{/if}</form>
        {:else if step === "ask" && desktop}<p class="ask" id="before">Already joined in your browser?</p>{@render browser("btn lg")}<button class="btn lg quiet other" onclick={() => to("new")}>I'm new here</button>
          {#if sent}{@render gone()}{:else}<button class="link" onclick={() => to("mine")}>Sign in with your email</button>{/if}
        {:else if step === "ask"}<p class="ask" id="before">Have an account on {address}?</p><button class="btn lg" onclick={() => to("new")}>I'm new here</button>{#if app}{@render into("btn lg quiet other")}<button class="link" onclick={() => to("mine")}>Yes, sign in</button>{:else}<button class="btn lg quiet other" onclick={() => to("mine")}>Yes, sign in</button>{/if}
          {#if opening.how === "nothing"}{@render nothing("Pick one of the others instead.")}{:else}<p class="soft">It's where they share the games and apps they make. Free, with nothing to install.</p>{/if}
        {:else}<form onsubmit={signIn} novalidate>{#if was}<p class="soft made">Joined with just a name? Open swif in the browser where you did. It's still signed in there.</p>{/if}
          {#if step === "you" && you}<ThisYou {you} />{:else}<input id="join-email" class="field" type="email" autocomplete="username" placeholder="you@example.com" aria-label="Your email" bind:value={mail} oninput={() => (bad = "")} />{/if}
          {#if lost}{#if bad}<p class="err" role="alert">{bad}</p>{/if}<Lost mail={step === "you" && you ? you.email : mail} no={(t) => (bad = t)} /><button type="button" class="link" onclick={() => to(step)}>Back</button>
          {:else}<input id="join-pass" class="field" type="password" autocomplete="current-password" placeholder="Password" aria-label="Your password" bind:value={pass} oninput={() => (bad = "")} />
          {#if bad}<p class="err" role="alert">{bad}</p>{/if}
          <button class="btn lg" disabled={busy}>Sign in and join</button>
          {#if app}{@render into("btn lg quiet")}{@render nothing("Sign in above instead.")}{:else if desktop}{@render browser("btn lg quiet other")}{#if sent}{@render gone()}{/if}{/if}
          <p class="ends">{#if step === "you"}<button type="button" class="link" onclick={notMe}>That's not me</button>{:else}<button type="button" class="link" onclick={() => to("new")}>I'm new here</button>{/if}<button type="button" class="link" onclick={() => { lost = true; bad = ""; opening.clear(); }}>I can't get in</button></p>{/if}</form>{/if}
        </div>
      </div>
      {#if thing}<div class="thing"><span class="cover big"><Cover id={thing.id} pic={thing.pic} land={thing.land} name={thing.drawn ?? thing.name} /><b><Called name={thing.name} mark={thing.mark} /></b></span><p class={[pc && "pc"]}>{people[thing.by].name} made this. {pc ? `Join here, then ${store.verb(thing).toLowerCase()} it on a computer.` : "It opens right here."}</p></div>{/if}
      {#if !open.length}<p class="what">Nothing here yet. You'd be one of the first.</p>{/if}
    </div>
  </header>
  {#if rest.length}<section><h2 class="section-h">{thing ? "Also in the library" : "In the library"}</h2>
    <ul>{#each rest as i (i.id)}<li><span class="cover"><Cover id={i.id} pic={i.pic} land={i.land} name={i.drawn ?? i.name} /><b><Called name={i.name} mark={i.mark} /></b></span><p>{people[i.by].name} made this</p></li>{/each}</ul></section>{/if}
</div>
{/if}

{#snippet browser(as: string)}<button type="button" class={as} onclick={viaBrowser}>Sign in with your browser</button>{/snippet}
{#snippet gone()}<p class="soft made told" role="status">Finish in your browser. It brings you back here.</p>{/snippet}
{#snippet into(as: string)}<a class={as} href={inApp("join", store.code)} onclick={() => { bad = ""; opening.go(); }}>Open in swif for {os}</a>{/snippet}
{#snippet nothing(then: string)}{#if opening.how === "nothing"}<p class="soft made told" role="status">Nothing opened? It isn't on this computer. {then}</p>{/if}{/snippet}
{#snippet on()}<button class="btn lg" onclick={onward}>Go to swif</button>{/snippet}

<style>
  .page { padding-bottom: 60px; }
  header { position: relative; display: flex; flex-direction: column; min-height: min(746px, 100vh); overflow: hidden; padding: 30px var(--gutter); }
  header::after { content: ""; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(5, 8, 14, 0.1) 72%, var(--bg)), linear-gradient(90deg, rgba(5, 8, 14, 0.5), rgba(5, 8, 14, 0.05)); }
  .full { min-height: 100vh; box-sizing: border-box; } .sky { position: absolute; inset: 0; }
  .cols { position: relative; z-index: 1; display: grid; grid-template-columns: minmax(0, 1fr) 300px; align-items: center; gap: 72px; width: min(900px, 100%); margin: 0 auto; }
  .text { display: grid; justify-items: start; gap: 16px; }
  .one { grid-template-columns: minmax(0, 440px); justify-content: center; gap: 28px; } .one .text { justify-items: center; text-align: center; } .one .from { flex-direction: column; gap: 14px; } .one > .what { text-align: center; }
  .brand { position: relative; z-index: 1; width: min(900px, 100%); margin: 0 auto; color: var(--cream); } .brand :global(svg) { display: block; } .mid { display: grid; justify-items: center; }
  h1 { line-height: 0.9; color: var(--cream); }
  .from { display: flex; align-items: center; gap: 12px; font-size: 16px; }
  .say { font: 400 27px/1.2 var(--head); color: var(--cream); max-width: 22ch; }
  .step { width: 320px; max-width: 100%; margin-top: 12px; } .step, form { display: grid; align-content: start; gap: 10px; }
  .step .btn { width: 100%; } .step .btn.quiet { background: rgba(5, 8, 14, 0.5); } .step .other { box-shadow: 0 0 0 1px rgba(246, 241, 217, 0.5) inset; } form .field { background: rgba(5, 8, 14, 0.7); }
  .ask { font-size: 16px; font-weight: 600; text-align: left; overflow-wrap: anywhere; text-wrap: balance; } form .link { overflow-wrap: anywhere; } p.ask { margin-bottom: 4px; } .one p.ask { text-align: center; }
  .step .link { text-decoration: none; justify-self: start; color: var(--text); } .one .step .link { justify-self: center; } .step .soft { margin-top: 8px; max-width: none; text-wrap: balance; } .step :is(.link + .soft, .made) { margin-top: 0; } .step .told { color: var(--text); } .step .err { text-wrap: balance; }
  .ends { display: flex; justify-content: space-between; padding: 0 4px; } .step :global(.you) { justify-content: flex-start; } .one .step :global(.you) { justify-content: center; }
  .in { display: flex; align-items: center; gap: 11px; color: var(--text-2); font-size: 16px; }
  .as { display: flex; align-items: center; gap: 12px; font-size: 16px; } .one .as { justify-content: center; } .as span { font-weight: 600; }
  .what { font-size: 16px; } .soft { max-width: 44ch; } .soft .link { display: inline; min-height: 0; margin-left: 4px; color: var(--text); }
  .thing p { margin-top: 12px; font-family: var(--body); color: var(--text-2); }
  .thing p.pc { position: relative; font-size: 15.5px; color: var(--text); }
  section { width: min(900px, 100% - 2 * var(--gutter)); margin: 0 auto; padding: 34px 0 0; }
  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 22px 16px; padding-top: 20px; }
  li p { margin-top: 9px; font-family: var(--body); color: var(--text-2); }
  .cover { position: relative; display: block; aspect-ratio: 3 / 4; overflow: hidden; border-radius: 14px; box-shadow: 0 0 0 1px var(--line-strong); }
  .cover::after { content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(5, 8, 14, 0.92), rgba(5, 8, 14, 0) 52%); }
  .cover b { position: absolute; z-index: 1; left: 15px; right: 10px; bottom: 13px; font: 400 27px/0.95 var(--head); color: var(--cream); }
  .big { border-radius: 18px; box-shadow: 0 0 0 1px var(--line-strong), 0 40px 90px -30px #000; } .big b { left: 22px; bottom: 20px; font-size: 40px; }
  @media (max-width: 1000px), (max-height: 760px) { .cols { grid-template-columns: minmax(0, 1fr) 210px; gap: 40px; } .one { grid-template-columns: minmax(0, 1fr); gap: 18px; } .text { gap: 11px; } .brand :global(svg) { height: 30px; width: auto; } .say { font-size: 19px; } .big b { font-size: 27px; } h1 { max-height: 118px; } header { padding-block: 16px; } }
  /* On a phone it's one column: what they were sent, then the way in. */
  @media (max-width: 640px) { .cols { grid-template-columns: minmax(0, 1fr); gap: 18px; } .thing { order: -1; } .thing p { margin-top: 8px; font-size: 14px; } .thing .cover { aspect-ratio: 12 / 5; } .soft .link { padding-block: 10px; margin-block: -10px; } .big b { left: 16px; bottom: 14px; } .step { width: 100%; } h1 { max-height: none; } .brand { margin-bottom: 18px; } header { min-height: 0; padding-block: 20px 34px; } }
</style>
