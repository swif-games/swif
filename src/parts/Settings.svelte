<script lang="ts">
  // Everything about you, a page at a time: who you are, and what you've let apps use.
  import { capName, people } from "../lib/data";
  import { appFile, desktop, os, store, type Moving, type Tab } from "../lib/store.svelte";
  import AppIcon from "./AppIcon.svelte";
  import Avatar from "./Avatar.svelte";
  import EmailForm from "./EmailForm.svelte";
  import { join } from "../lib/files";
  import Icon from "./Icon.svelte";
  import Moves from "./Moves.svelte";
  import Tabs from "./Tabs.svelte";
  import UpTo from "./UpTo.svelte";
  import Usage from "./Usage.svelte";
  import YourPicture from "./YourPicture.svelte";
  import { tick } from "svelte";
  /** Your own microphone, camera and so on, and what you've let use them. Most people have nothing here, so then it isn't shown. */
  const allowed = $derived(store.groups.flatMap((g) => store.itemsIn(g.id)).filter((i) => i.host.on !== "web").flatMap((i) => store.built(i).caps.filter((c) => c.k !== "net" && store.answered(i.id, c.k)).map((c) => ({ i, c }))));
  /** Signing out with no email would lose somebody their groups. */
  let sure = $state(false), cut = $state(false), change = $state(false), name = $state(people[store.me].name);
  /** Somebody who only plays takes up no room. */
  const shares = $derived(store.groups.flatMap((g) => store.itemsIn(g.id)).some((i) => i.by === store.me && i.host.on !== "web"));
  const tabs = $derived<{ id: Tab; name: string; icon: string }[]>([{ id: "you", name: "You", icon: "me" }, ...(shares ? [{ id: "use" as const, name: "Usage", icon: "use" }] : []), ...(store.host ? [{ id: "host" as const, name: "Host", icon: "home" }] : []), ...(store.ai ? [{ id: "ai" as const, name: "AI features", icon: "ai" }] : []), ...(allowed.length ? [{ id: "allow" as const, name: "Permissions", icon: "safety" }] : [])]);
  /** Everything of yours that updates from GitHub, in every group. */
  const hubbed = $derived(store.groups.flatMap((g) => store.itemsIn(g.id)).filter((i) => i.by === store.me && store.follows(i)).map((i) => i.name));
  const at = $derived.by<Tab>(() => { const want = store.sheet?.kind === "me" ? store.sheet.tab : "you"; return tabs.find((t) => t.id === want)?.id ?? "you"; });
  /** Changing your picture takes over the page. It may start with one dropped on the picture you have. */
  let facing = $state<{ from?: File } | null>(null), over = $state(false), pic = $state<HTMLElement>();
  async function faced() { facing = null; await tick(); pic?.focus({ preventScroll: true }); }
  /** They joined with just a name, and are signing in to the account they already had. Then what moves takes over the whole window. */
  let sign = $state(store.sheet?.kind === "me" && !!store.sheet.sign), moving = $state<Moving | null>(null);
  const kept = () => { if (store.sheet?.kind === "me" && store.sheet.mail) store.sheet = null; };
  const show = (tab: Tab) => { facing = null; sign = false; store.sheet = { kind: "me", tab }; };
  const toMail = () => { sure = false; const n = document.querySelector<HTMLElement>("#my-email"); n?.scrollIntoView({ block: "center", behavior: "smooth" }); n?.focus({ preventScroll: true }); };
  const show1 = (n: HTMLElement) => { n.closest(".line")?.scrollIntoView({ block: "end", behavior: "smooth" }); };
</script>

{#if moving}<Moves m={moving} back={() => (store.sheet = null)} />{:else}
<Tabs title="Settings" {tabs} {at} {show} whole={!!facing}>
  {#if at === "you" && facing}<YourPicture from={facing.from} done={faced} />
  {:else if at === "you"}
  <h3 tabindex="-1">{tabs.length > 1 ? "You" : "Settings"}</h3>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="row me" ondragover={(e) => { e.preventDefault(); e.stopPropagation(); over = true; }} ondragleave={() => (over = false)} ondrop={(e) => { e.preventDefault(); e.stopPropagation(); over = false; const from = e.dataTransfer?.files[0]; if (from) facing = { from }; }}>
    <button class={["pic", over && "over"]} aria-label="Change your picture" title="Change your picture" bind:this={pic} onclick={() => (facing = {})}><Avatar who={store.me} size={84} /><i><Icon name="cam" size={16} /></i></button>
    <form class="name" onsubmit={(e) => { e.preventDefault(); if (name.trim() && name.trim() !== people[store.me].name) void store.do("me.edit", { name }, `You're ${name.trim()} now`); }}><input class="field" maxlength="24" aria-label="Your name" autocomplete="off" bind:value={name} />{#if name.trim() && name.trim() !== people[store.me].name}<button class="btn sm">Save</button>{/if}</form></div>
  {#if store.nomail}<section aria-label="Email"><EmailForm bind:sign done={kept} found={(m) => (moving = m)} /></section>{/if}
  {#if !(sign && store.nomail)}
  <section aria-label="Notifications"><div class="line"><div><b>Notifications</b><p>{store.alerts === "no" ? desktop && os === "Mac" ? "The Mac app can't show them yet. swif in your browser can." : "Your browser is blocking them. Allow notifications for this site in its settings, then reload." : "When a friend shares something, leaves you feedback or needs an answer. Only while swif is open."}</p></div>{#if store.alerts !== "no"}<button class="switch" role="switch" aria-checked={store.alerts === "on"} aria-label="Notifications" onclick={() => store.setAlerts(store.alerts !== "on")}><i></i></button>{/if}</div></section>
  <section aria-label="Games"><div class="line"><div><b>Show FPS in games</b><p>In the top right corner, with the longest pause in the last 5 seconds. Only {desktop ? "on this computer" : "in this browser"}.</p></div><button class="switch" role="switch" aria-checked={store.fps} aria-label="Show FPS in games" onclick={() => store.showFps(!store.fps)}><i></i></button></div></section>
  <section aria-label="Signed in"><h4>Signed in</h4>
  {#if store.email}<div class="line"><div><b>Email and password</b><p>{store.email}</p></div><button class="btn sm quiet" aria-expanded={change} onclick={() => (change = !change)}>{change ? "Cancel" : "Change"}</button></div>{#if change}<EmailForm done={() => (change = false)} />{/if}{/if}
  <div class="line"><div><b>{desktop ? "This computer" : "This browser"}</b>{#if sure}<p role="alert" use:show1>You couldn't get back in without an email. <button class="link add" onclick={toMail}>Add your email first</button></p>{/if}</div><button class="btn sm quiet" onclick={() => (store.nomail && !sure ? (sure = true) : store.signOut())}>{sure ? "Sign out anyway" : "Sign out"}</button></div>
  <div class="line"><div><b>Everywhere else</b><p>Other browsers and computers you've used.</p></div><button class="btn sm quiet" onclick={() => store.do("me.out", {}, "Signed out everywhere but here")}>Sign out</button></div>
  {#if store.agents}<div class="line"><div><b>Your AI</b><p>It can share things and send updates as you.</p></div><button class="btn sm quiet" aria-label="Sign out your AI" onclick={() => store.do("me.out", { kind: "agent" }, "Your AI is signed out. It asks you to sign in next time")}>Sign out</button></div>{/if}
  {#if store.hub !== null && store.groups.length}<div class="line"><div><b>GitHub</b><p role="status">{!store.hub ? "Bring in a project, and it updates when you push." : cut ? `${hubbed.length ? `${join(hubbed)} ${hubbed.length > 1 ? "stay" : "stays"} as ${hubbed.length > 1 ? "they are" : "it is"}, but pushing won't update ${hubbed.length > 1 ? "them" : "it"}.` : "swif won't be able to read your projects any more."}` : `Connected as ${store.hub}. swif can read the projects you chose, and can't change them.`}</p></div>{#if !store.hub}<button class="btn sm quiet" onclick={() => store.openHub()}>Connect</button>{:else if cut}<button class="btn sm quiet danger" onclick={() => { cut = false; void store.cutHub(); }}>Disconnect</button><button class="link" onclick={() => (cut = false)}>Keep it</button>{:else}<button class="btn sm quiet" aria-label="Disconnect GitHub" onclick={() => (cut = true)}>Disconnect</button>{/if}</div>{/if}
  </section>
  {#if os && store.installer.includes(os) && !desktop}<section aria-label="swif for {os}"><div class="line"><div><b>swif for {os}</b><p>The same library, in its own window instead of a browser tab.</p></div><a class="btn sm quiet" href={appFile[os]} download>Download</a></div></section>{/if}
  {/if}
  {:else if at === "use"}<Usage />
  {:else if at === "host" && store.host}{@const n = store.host.friends ?? 0}
  <h3>Host</h3>
  <p class="soft">You run this swif. Only you see this page.</p>
  <section aria-label="Who can start groups">
    <div class="line"><div><b>Can people you invite start their own groups?</b><p>They'd run on your server. People they invite can't.</p></div><button class="switch" role="switch" aria-checked={n > 0} aria-label="People you invite can start their own groups" onclick={() => store.do("host.friends", { n: n ? 0 : 3 })}><i></i></button></div>
    <div class={["line upto", !n && "off"]} inert={!n}><div><b>How many each</b><p>If you lower this, the groups they already have stay.</p></div><UpTo n={n || 3} pick={(n) => store.do("host.friends", { n })} /></div>
  </section>
  {:else if at === "ai" && store.ai}
  <div class="line top"><h3>AI features</h3><button class="switch" role="switch" aria-checked={store.ai.on} aria-label="AI features" onclick={() => store.aiSwitch(!store.ai?.on)}><i></i></button></div>
  {#if !store.ai.on}<p class="soft">Off. Nothing you share is read by AI.</p>
  {:else if store.ai.used >= 100}<p role="status"><b>This month's AI is used up</b><span class="soft">It's back on the 1st.</span></p>
  {:else}<div><div class="bar" role="img" aria-label="{store.ai.used} percent of this month used"><i style="width:{Math.max(1, store.ai.used)}%"></i></div><p class="soft">{store.ai.used}% used this month.</p></div>{/if}
  <ul class="jobs">
    <li><b>Descriptions and patch notes</b>Writes the line about your app, and what changed in each update.</li>
    <li><b>Covers</b>Draws one from what your app is about.</li>
    <li><b>Security review</b>Reads new apps and updates, and points out anything that looks wrong. It can miss things. An update your AI or GitHub sends waits for you if it finds something bad. If it can't run, the update goes out without it.</li>
  </ul>
  <p class="soft">What it reads goes to {store.ai.by}, whose AI this is. Passwords swif finds in your code are taken out first.</p>
  {:else}
  <h3>Permissions</h3>
  <p class="soft">What apps have asked you for. Switch anything on or off whenever you like.</p>
  <div>
  {#each allowed as { i, c } (i.id + c.k)}{@const on = !store.isOff(i.id, c.k)}<div class="line perm"><AppIcon id={i.id} size={36} /><div><b>{i.name}</b><p>{capName[c.k]}</p></div><button class="switch" role="switch" aria-checked={on} aria-label="{i.name}: {capName[c.k]}" onclick={() => store.toggle(i.id, c.k)}><i></i></button></div>{/each}
  </div>
  {/if}
</Tabs>{/if}

<style>
  .add { min-height: 0; color: var(--text); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
  h3:focus { outline: none; }
  h3 { font: 400 34px/1.1 var(--head); color: var(--cream); padding-right: 40px; } h4 { margin: 0; font: 600 15px/1.4 var(--body); color: var(--text-2); }
  .me { gap: 20px; } .me form { flex: 1; }
  .pic { position: relative; flex: none; border-radius: 50%; } .pic :global(.avatar) { display: block; pointer-events: none; }
  .pic::after { content: ""; position: absolute; inset: 0; border-radius: 50%; transition: box-shadow 0.2s var(--ease); } .pic:is(:hover, .over)::after { box-shadow: 0 0 0 3px var(--bg-raised), 0 0 0 5px var(--cyan); }
  .pic i { position: absolute; z-index: 1; right: -4px; bottom: -4px; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; color: var(--ink); background: var(--cream); box-shadow: 0 0 0 3px var(--bg-raised); }
  b { display: block; font: 600 15px/1.4 var(--body); color: var(--text); }
  section { display: grid; gap: 14px; padding-top: 20px; border-top: 1px solid var(--line); }
  .perm { min-height: 62px; border-bottom: 1px solid var(--line); }
  .line { font-family: var(--body); display: flex; align-items: center; justify-content: space-between; gap: 18px; color: var(--text-2); } .line > div { flex: 1; } .line .btn { flex: none; }
  .switch { flex: none; position: relative; width: 46px; height: 28px; border-radius: 20px; background: rgba(240, 236, 220, 0.18); transition: background 0.18s; } .switch::before { content: ""; position: absolute; inset: -8px; } .switch i { position: absolute; top: 4px; left: 4px; width: 20px; height: 20px; border-radius: 50%; background: var(--text); transition: translate 0.18s; } .switch[aria-checked="true"] { background: var(--cyan); } .switch[aria-checked="true"] i { translate: 18px; background: var(--ink); }
  .upto { transition: opacity 0.18s; } .upto.off { opacity: 0.4; }
  .top { justify-content: flex-start; } .top h3 { padding-right: 0; }
  .bar { height: 8px; margin-bottom: 10px; border-radius: 6px; background: rgba(240, 236, 220, 0.12); overflow: hidden; } .bar i { display: block; height: 100%; border-radius: 6px; background: var(--cyan); }
  .jobs { display: grid; gap: 14px; padding-top: 20px; border-top: 1px solid var(--line); font-family: var(--body); color: var(--text-2); }
  .name { display: flex; gap: 10px; align-items: center; } .name .field { max-width: 240px; } a.btn { text-decoration: none; }
</style>
