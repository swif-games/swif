<script lang="ts">
  import type { Snippet } from "svelte";
  import { fade, slide } from "svelte/transition";
  import { untrack } from "svelte";
  import { ms } from "../lib/motion";
  import { capName, people, type Kind } from "../lib/data";
  import { join } from "../lib/files";
  import { allHosts, before, jobWord } from "../lib/rules";
  import { guide, message } from "../lib/guide";
  import { names, store, type Check, type Find, type Inside } from "../lib/store.svelte";
  import { flawed } from "../lib/tell";
  import Cover from "../parts/Cover.svelte";
  import Elsewhere from "../parts/Elsewhere.svelte";
  import AppIcon from "../parts/AppIcon.svelte";
  import AiBtn from "../parts/AiBtn.svelte";
  import Copies from "../parts/Copies.svelte";
  import { named } from "../lib/suits.svelte";
  import Fits from "../parts/Fits.svelte";
  import TellFriends from "../parts/TellFriends.svelte";
  import Needs from "../parts/Needs.svelte";
  import Feature from "../parts/Feature.svelte";
  import HubMark from "../parts/HubMark.svelte";
  import Night from "../parts/Night.svelte";
  import Avatar from "../parts/Avatar.svelte";
  import Faces from "../parts/Faces.svelte";
  import Finds from "../parts/Finds.svelte";
  let link = $state("");
  const d = $derived(store.draft);
  const kinds: Kind[] = ["Game", "App"];
  const target = $derived(store.updating ? store.find(store.updating) : undefined);
  const live = $derived(store.replaces ? store.find(store.replaces) : undefined);
  const goes = $derived(live ? store.shared(live).filter((w) => w !== store.me) : []);
  /** Your other groups that have it get the same update. */
  const also = $derived(live?.kin ? store.alsoIn(live).filter((x) => x.there).map((x) => x.g.name) : []);
  const asks = $derived(store.mustAsk && (live ? store.shared(live).length > 0 : !!d?.to.length));
  const made = $derived(d?.app ? store.find(d.app) : undefined);
  /** Whoever runs the group may answer while you're still looking at this. */
  const held = $derived(asks && !(made && !(made.asking || made.wider || made.versions[0].asking))), refused = $derived(asks && !!made?.word && !made.word.ok);
  const theirs = $derived(store.clash && store.clash.by !== store.me ? store.clash : undefined);
  /** The same thing in another of your groups, and whether this is kept the same as that. */
  const twin = $derived(d?.phase === "ready" ? store.twin : undefined), like = $derived(twin && store.linked), twins = $derived(twin ? store.inAll(twin.i) : []), n = $derived(twins.length + 1);
  const web = $derived(d?.host.on === "web");
  const on = $derived(d?.fits ?? d?.suits);
  /** Which line is open for changing, and whether the passed checks are showing. */
  let edit = $state("");
  let checks = $state(false);
  let rename = $state(false);
  let sure = $state(false);
  $effect(() => { if (d) copied = false; if (!d || d.phase === "reading") { edit = ""; checks = rename = sure = false; } });
  /** What AI wrote last, and what you had before it. */
  let wrote = $state(""), yours = $state(""), drew = $state("");
  $effect(() => { if (!d || d.phase === "reading") wrote = yours = drew = ""; });
  /** What came with it, if swif wrote the line before you got here. */
  $effect(() => { if (d?.phase === "ready" && d.wrote && d.wrote === d.note) untrack(() => (wrote ||= d.wrote!)); });
  async function write() { if (!d) return; const mine = d.note, id = d.id, not = wrote && wrote === mine ? mine : undefined, t = await store.aiWords(not); if (store.draft?.id !== id) return; if (!not) yours = mine.trim(); store.draft.note = wrote = t; }
  $effect(() => { if (d?.phase === "ready" && store.aiLeft && !d.leaks.length) untrack(() => void store.aiReview()); });
  const read = $derived(d?.phase === "ready" && !store.empty ? d.checks.find((c) => c.id === "review" && c.state === "ok")?.result : "");
  const reading = $derived(d?.phase === "reading" || d?.phase === "ready");
  const first = $derived(!!d && d.phase === "ready" && !d.of && !store.empty);
  const naming = $derived((rename && !like) || !!theirs || !d?.name.trim());
  const what = $derived(d?.checks.find((c) => c.id === "what"));
  const guess = $derived(!sure && /looks like/i.test(what?.result ?? ""));
  const shelves: Record<Kind, string> = { Game: "Games", App: "Apps", Bot: "Bots" };
  /** Anything short of a plain pass stays in view. */
  const flagged = (c: Check) => c.state !== "ok" || (c.id === "keys" && !/^None/.test(c.result ?? ""));
  /** Something has to be put right before it can go out. That comes first, and nothing cheerful sits above it. */
  const stuck = $derived(d?.phase === "ready" ? d.checks.find((c) => c.state === "bad") : undefined);
  const fine = $derived(d?.phase !== "ready" || store.empty ? "" : d.checks.filter((c) => !flagged(c) && !["what", "review", "gone"].includes(c.id)).map((c) => (c.id === "keys" ? "swif didn't spot any passwords." : c.id === "run" ? (/^None found$/.test(c.result ?? "") ? "No missing files found." : "") : c.id === "left" ? `${c.n === 1 ? "A file" : `${c.n} files`} it doesn't seem to use ${c.n === 1 ? "was" : "were"} left out.` : c.id === "said" ? `${c.n === 1 ? "A file was" : `${c.n} files were`} left out because your project says so.` : `${c.result}.`)).filter(Boolean).join(" "));

  /** Before anything's chosen, or when what was chosen won't do. */
  const open = $derived((!d || (d.phase === "ready" && store.empty)) && target?.host.on !== "web");
  /** Yours from other groups come first, while nothing else is going on. */
  const more = $derived(!d && !target && store.elsewhere.length > 0);
  /** The words for your AI. */
  const say = $derived(message(store.groupName, target?.name));
  let copied = $state(false);
  async function copy() { copied = await store.copy(`${say}\n\n${guide(store.groupName, store.crew.slug, location.origin, store.box)}`, "Copied. Now paste it to your AI"); }
  const gitLink = $derived(/(^|\/\/)(www\.)?github\.com\//i.test(link.trim()));
  async function paste(e: SubmitEvent) {
    e.preventDefault();
    const url = link.trim();
    link = (await store.takeLink(url)) ? "" : url;
  }
  /** The version before the one you just sent, if it went to everybody. */
  const undoTo = $derived(d?.phase === "done" && d.of && !d.first && !asks && made && store.ver(made) === made.versions[0].v ? before(made) ?? "" : "");
  /** The cover takes the empty spot as soon as there is one, and stays there to the end. */
  const face = $derived(!d || store.empty ? null : d.of ? { id: d.of } : d.phase === "reading" ? null : { id: made ? made.id : "new", pic: d.pic ?? like?.i.pic, land: d.land ?? like?.i.land, name: d.name });
  const uses = $derived(!d ? "" : [...(allHosts(d).length ? [`The internet, but only ${join(allHosts(d))}`] : []), ...(d.caps?.length ? [`${join(d.caps.map((c) => capName[c.k]))}, if they allow it`] : [])].join(". ") || "Nothing private");
  /** What its server part asks for and hasn't been told before. */
  const needs = $derived((d?.back?.secrets ?? []).filter((n) => !(live ?? like?.i)?.filled?.includes(n)));
  /** Nobody else is in the group yet, so the first friend gets asked right here. It stays put once they've joined. */
  /** The first thing in a group with nobody else in it yet. It stays that page while friends arrive. */
  let first1 = $state(false);
  $effect(() => { if (d?.phase !== "done") first1 = false; else if (!d.of && !d.mine && !d.to.length && !store.room.length && store.runs) first1 = true; });
  const came = $derived(store.room), sent = $derived(store.crew.invited.filter((x) => x.thing === made?.id).map((x) => x.name));
  /** It's out. The whole page is given to it. */
  const done = $derived(d?.phase === "done");
  const headline = $derived(!d ? "" : held ? `${d.name} is waiting for approval` : refused ? `${d.name} is still just yours` : d.of ? (d.first ? (d.first.length ? `${d.name} is updated for a few friends` : `${d.name} is updated, just for you`) : `${d.name} is updated`) : d.to.length ? `${d.name} is live` : d.mine ? `${d.name} is ready, just for you` : `${d.name} is live`);
  /** Still waiting for somebody to say yes. */
  const still = $derived(asks && !!made && !!(made.asking || made.wider || made.versions[0].asking));
  const has = $derived(still || !made ? [] : store.shared(made).filter((w) => w !== store.me));
  const stands = (w: string) => { if (d?.of && made && store.behind(made, w)) return "Gets it when they reopen it"; const late = made && d?.of ? store.standing(made, w) : ""; return !d?.of ? "Can open it" : made && store.asksOf(made, w) ? "Has to allow it first" : late && late !== made?.versions[0].v ? "Gets it when they reopen it" : "Has the new version"; };
  /** Everybody's in the same place, so one line says it. */
  const same = $derived(has.length > 0 && !d?.first && has.every((w) => stands(w) === stands(has[0])));
  const low = (t: string) => t[0].toLowerCase() + t.slice(1);
  const said = $derived(first1 ? (came.length ? `${names(came)} ${came.length > 1 ? "are" : "is"} in, and can open it.` : sent.length ? `${join(sent)} ${sent.length > 1 ? "haven't" : "hasn't"} joined yet.` : `Nobody else is in ${store.groupName} yet.`)
    : same ? `${has.length === store.room.length && has.length > 1 ? `Everyone in ${store.groupName}` : names(has)} ${low(has.length > 1 && has.length !== store.room.length ? stands(has[0]).replace(/^Has /, "Have ").replace(/^Gets /, "Get ") : stands(has[0]))}.`
    : has.length ? "" : still ? "You'll hear as soon as it's allowed." : asks && made?.word ? `${made.word.text}.` : d?.mine || d?.of ? "Only you can open it. You can share it from its page." : "Nobody else is here yet. Whoever you invite can open it.");
  /** Ready to type in, once you've asked to. */
  const here = (n: HTMLInputElement, on = rename) => { if (on) { n.focus({ preventScroll: true }); n.select(); } };
  let picBad = $state("");
  /** Every file in it, once you've asked. */
  let all = $state<Inside>();
  $effect(() => { void d?.id; void d?.look; untrack(() => { if (all && !mineTo) all = undefined; mineTo = false; }); });
  /** Changed from this page, so the list of files is already the new one. */
  let mineTo = false;
  async function files() { all = all ? undefined : await store.inside(); }
  async function drop(l?: string[]) { mineTo = !!all; const x = await store.leaveOut(l); if (x && (all || l)) all = x; else mineTo = false; }
  async function back() { mineTo = !!all; const x = await store.putBack(); if (x && all) all = x; else mineTo = false; }
  /** What may be a password, word for word. It's asked for again when that changes. */
  let finds = $state<Find[]>();
  const which = $derived(d?.phase === "ready" && !d.git?.id && d.leaks.length ? `${d.id} ${d.look} ${d.leaks.join()} ${d.guess?.join()}` : "");
  $effect(() => { const w = which, id = d?.id; if (!w || !id) { finds = undefined; return; } void untrack(() => store.finds({ id })).then((x) => { if (which === w) finds = x; }); });
  const not = async (ids: string[]) => { const x = await store.notKeys(ids); if (x) finds = x; };
  const page = () => { const id = d!.app!; store.draft = null; store.go("item", id); };
</script>

<div class="share">
  <div class="head">{#if target && !d}<AppIcon id={target.id} size={60} />{/if}<h1 class={[d && !store.empty && "on", done && "quietly"]} aria-live="polite">{#if d}{done ? headline : d.phase === "sending" ? (web ? `Adding ${d.name}` : `Adding ${d.name}`) : store.empty ? "swif can't take this one" : d.name || "Untitled"}{:else}{target ? `Update ${target.name}` : "Share something"}{/if}</h1></div>
  {#if !d && target?.host.on === "web"}{@render address()}
  {:else if d && done}{@render shared()}
  {:else}
  {#if more}<Elsewhere />{/if}
  <div class={["two", more && "less", d && "on", d && store.empty && "again"]}>
    {#if d}<div class="left">
    {#if reading}<p class="soft">{d.found}{what?.result && d.phase === "ready" ? `. ${what.result}` : ""}{#if first && !naming && !like}<button class="link rename" onclick={() => (rename = true)}>Rename</button>{/if}{#if !web && d.phase === "ready" && !store.empty}<button class="link rename" aria-expanded={!!all} onclick={files}>{all ? "Hide the files" : "See the files"}</button>{/if}</p>{/if}
    {#if first && naming}<label><span>Name</span><input id="own-name" class="field" bind:value={d.name} maxlength="40" use:here /></label>{/if}
    {#if d.phase === "ready" && store.empty}<p>{d.tip}</p>
    {:else if d.phase === "reading" || d.phase === "ready"}
      {#if store.newerDraft}<p class="fine stuck"><i class="px warn"></i><span><b>{d.via ?? "Your AI"} sent a newer one</b>This page still shows the one before.</span><button class="btn sm" onclick={() => store.newest()}>Show it</button></p>{/if}
      {#if stuck}<p class="fine stuck"><i class={["px", d.guess ? "warn" : "bad"]}></i><span><b>{(finds?.length ?? 1) > 1 ? (d.guess ? `There may be ${finds!.length} passwords in it` : `There are ${finds!.length} things in it that look like passwords`) : d.guess ? "There may be a password in it" : "There's a password in it"}</b>{d.guess && finds ? finds.length > 1 ? "Friends could read them. If one is real, take it out and change it" : "Friends could read it. If it's real, take it out and change it" : stuck.result}{#if d.git?.id}. Take it out on GitHub and push again.{d.git.public ? " It's public there, so change it too." : ""}{/if}</span>{#if d.git?.id}<button class="btn sm" onclick={() => store.lookAgain()}>Look again</button>{:else}<button class="btn sm" onclick={() => store.fixKey()}>Take {(finds?.length ?? 1) > 1 ? "them" : "it"} out</button>{/if}{#if d.guess && finds?.length}<button class="link not" onclick={() => not(finds!.map((f) => f.id))}>{finds.length > 1 ? "None of them are" : "It isn't one"}</button>{/if}</p>{#if finds?.length}<Finds {finds} not={(id) => not([id])} />{/if}{/if}
      {#if fine}<p class="fine"><i class="px on"></i><span>{fine}</span><button class="link" aria-expanded={checks} onclick={() => (checks = !checks)}>{checks ? "Hide the checks" : "See the checks"}</button></p>{/if}
      {#if read && !stuck}<p class="fine"><i class="px on"></i><span><b>AI review:</b> {read[0].toLowerCase()}{read.slice(1)}</span></p>{/if}
      <ul aria-live="polite">
        {#each d.phase === "reading" || checks ? d.checks : d.checks.filter((c) => (flagged(c) || c.id === "gone") && c !== stuck) as c (c.id)}
          <li class={["check", c.state === "wait" && "wait"]}><i class={["px", { ok: "on", bad: "bad", run: "run", wait: "", skip: "", warn: "warn" }[c.state]]}></i><p><b>{c.label}</b>{#if c.result}<small class={[c.state === "bad" && "err"]}>{c.result}</small>{/if}</p>{#if c.id === "goes"}{#if (c.n ?? 0) > 3 && !all}<button class="btn sm quiet" onclick={files}>See which</button>{:else}<button class="btn sm quiet" onclick={() => drop()}>Leave {c.n === 1 ? "it" : "them"} out</button>{/if}{:else if c.id === "gone"}<button class="btn sm quiet" onclick={back}>Put {c.n === 1 ? "it" : "them"} back</button>{:else if c.id === "review" && c.state === "warn" && c.result}<button class="btn sm quiet" onclick={() => store.copy(flawed(d!.name, c.result!), "Copied. Now paste it to your AI")}>Copy for my AI</button>{/if}</li>
        {/each}
      </ul>
      {#if all && d.phase === "ready"}<div class="files" transition:slide={{ duration: ms(180) }}>
        {#if all.odd.length}<h4>swif can't see the app using these</h4><ul>{#each all.odd as p (p)}<li><span>{p}</span><button class="link" aria-label="Leave out {p}" onclick={() => drop([p])}>Leave out</button></li>{/each}</ul>{/if}
        <h4>{all.odd.length ? "The app uses these" : "Everything in it"}</h4><ul>{#each all.goes as p (p)}<li><span>{p}</span></li>{/each}</ul>
        {#if all.left.length}<h4>Left out</h4><ul class="soft">{#each all.left as p (p)}<li><span>{p}</span></li>{/each}</ul>{/if}
      </div>{/if}
    {/if}
    {#if d.phase === "ready" && store.empty}<div class="row wrap">{#if /your AI/i.test(d.tip ?? "")}<button class="btn lg" onclick={copy}>{copied ? "Copied" : "Copy the message for your AI"}</button>{/if}<button class={["btn lg", /your AI/i.test(d.tip ?? "") && "quiet"]} onclick={() => store.openShare(d.of)}>Choose something else</button></div>
    {:else if d.phase === "ready"}
      <div class="form" in:slide={{ duration: ms(220) }}>
        {#if theirs}<p class="err" role="alert">{people[theirs.by].name} already has a {theirs.name} here. Pick another name.</p>{:else if live && !d.of}<p class="soft" role="status">You already share {live.name} here, so this goes out as its next version. Change the name to keep them apart.</p>{/if}
        {#if twin && !live && !theirs}<div class="twin"><h4>You already share {twin.i.name} in {join(twins.map((g) => g.name))}</h4>
          <div class="pick big" role="group" aria-label="Keep them the same?"><button class={[like && "on"]} aria-pressed={!!like} onclick={() => { if (d) d.apart = false; }}><b>Keep them the same</b>{n === 2 ? "Both groups" : `All ${n} groups`} get this version, and your updates from now on.</button><button class={[!like && "on"]} aria-pressed={!like} onclick={() => { if (d) d.apart = true; }}><b>Keep them separate</b>{twins.length > 1 ? "The others stay as they are." : `The one in ${twins[0].name} stays as it is.`} You update each one yourself.</button></div></div>{/if}
        {#if like && d}<label><span>What changed?</span><input id="own-note" class="field" bind:value={d.change} maxlength="300" placeholder="One line is plenty" /></label>
        {:else}<div><label><span>{live ? "What changed?" : "One line about it"}</span><input id="own-note" class="field" use:here={!!d.of} bind:value={d.note} maxlength={live ? 300 : 140} placeholder={live ? "One line is plenty" : "So people know what they're looking at"} /></label>
          {#if store.ai?.on && !web && !store.keyLeaks}<div class="by">{#if wrote && wrote === d.note}<span class="soft">AI wrote this.</span>{#if yours}<button class="link" onclick={() => { if (d) d.note = yours; wrote = ""; }}>Put mine back</button>{/if}{/if}<AiBtn id="words" label={wrote && wrote === d.note ? "Try another" : d.note.trim() ? "Write one for me" : "Write it for me"} busy="Reading your code" run={write} /></div>{/if}</div>{/if}
        {#if needs.length && d.back}<div><h4>What it needs from you</h4><Needs names={needs} filled={d.filled ?? []} save={(n, v) => store.fill(n, v)} /><p class="soft under">Your friends can't see this. Not sure what to put? Ask your AI.</p></div>{/if}
        {#if live}
          {#if goes.length > 1 && !asks}<div><h4>Who gets it now</h4><div class="pick"><button class={[!d.first && "on"]} aria-pressed={!d.first} onclick={() => (d.first = null)}>Everyone</button><button class={[!!d.first && "on"]} aria-pressed={!!d.first} onclick={() => (d.first ??= [...(live.testers ?? [])])}>A few first</button></div>
            {#if d.first}<div class={["pick", "few", goes.length > 14 && "lots"]}>{#each goes as w (w)}<button class={["who", d.first.includes(w) && "on"]} aria-pressed={d.first.includes(w)} onclick={() => (d.first = d.first!.includes(w) ? d.first!.filter((x) => x !== w) : [...d.first!, w])}><Avatar who={w} size={22} />{people[w].name}</button>{/each}</div>{/if}</div>{/if}
          <p class="soft">{!goes.length ? "Nobody else can open it yet." : asks ? "Somebody who runs the group looks at it first." : d.first ? `Everyone else stays on ${store.ver(live)} until you send it to them.` : store.wantsMore.length ? `It also ${join(store.wantsMore)}, so each person has to allow that first.` : `It asks for nothing new, so ${names(goes)} ${goes.length > 1 ? "have" : "has"} it next time they open it.`}{#if also.length} It reaches {join(also)} too.{/if}</p>
        {:else}
          <div class="lines">
            {@render line("to", "Opens for", d.mine ? "Just you" : !store.room.length ? "Everyone you invite" : d.to.length === store.room.length ? `Everyone in ${store.groupName}` : names(d.to), "who can open it", people_)}
            <div class="line"><span class="k">Runs</span><span>{web ? "Where it already is. Anyone with the address can still open it." : "On swif, kept apart from everything else"}</span></div>
            {#if !web}<div class="line"><span class="k">Can use</span><span>{uses}. {uses.startsWith("Nothing") ? "It isn't allowed the internet, microphone, camera or location." : "Nothing else is allowed."}</span></div>{/if}
            {#if d.git}<div class="line"><span class="k">Updates</span><span>{d.git.id ? `When somebody pushes to ${d.git.main} on GitHub` : "Only when you bring it in again. swif made one copy"}</span></div>{/if}
            {#if d.back}<div class="line"><span class="k">Server part</span><span>Starts when somebody opens it, and keeps its own data</span></div>
            {#if d.back.jobs.length}<div class="line"><span class="k">On a schedule</span><span>{[...new Set(d.back.jobs.map(jobWord))].join(", ")}</span></div>{/if}{/if}
            {#if d.saves && !like}{@render line("saves", "Saves", d.together ? "One for everyone" : "One for each person", "how it saves", saves_)}{/if}
            {#if !web && !like}{@render line("fits", "Works on", on ? named[on] : "Not said, so it opens the same everywhere", "what it works on", fits_)}{/if}
            {#if !like}{@render line("kind", "Listed in", `${shelves[d.kind]}${guess ? ", our guess" : ""}`, "where it's listed", kind_)}{/if}
          </div>
          {#if like}<p class="soft">{like.i.kind === "Game" ? "Scores, saves" : "Saves"} and notes stay separate in each group.{#if store.wantsMore.length} It also {join(store.wantsMore)}, so each person in {like.g.name} has to allow that first.{/if}</p>{/if}
        {/if}
        <div class="send">
        <div class="row wrap"><button class="btn lg" disabled={store.keyLeaks || !!theirs || !d.name.trim()} onclick={() => store.send()}>{#if live}{asks ? "Ask to update it" : d.first ? (d.first.length ? `Send it to ${d.first.length === 1 ? people[d.first[0]].name : `${d.first.length} people`}` : "Try it yourself first") : "Send the update"}{:else if asks}Ask to share it{:else if like}{n === 2 ? "Update both" : `Update all ${n}`}{:else}{d.mine ? "Add it just for you" : !store.room.length ? `Add to ${store.groupName}` : "Share with "}{!d.to.length ? "" : d.to.length === store.room.length ? store.groupName : d.to.length === 1 ? people[d.to[0]].name : `${d.to.length} people`}{/if}</button>
          {#if !web}<button class="btn lg quiet" onclick={() => store.tryDraft()}>Try it first</button>{/if}
          <button class="link" onclick={() => store.discard()}>Discard</button>
          {#if store.keyLeaks}<p class={[!d.guess && "err", d.guess && "soft"]}>{d.guess ? `Say if ${(finds?.length ?? 1) > 1 ? "those are passwords" : "that's a password"} first.` : "Take the password out first."}</p>{/if}</div></div>
      </div>
    {:else if d.phase === "sending"}<p class="soft" role="status"><i class="px run"></i> One moment.</p>
    {/if}
    </div>
    {:else}
    <section class="ai">
      <h2>Have your AI {target ? "update it" : more ? "add a new one" : "add it"}</h2>
      <p class="soft">{`Copy this message into Claude Code, Codex or another coding AI. ${target ? "After that, it can send every update for you." : "You'll be asked to approve here before it is shared."}`}</p>
      <div class="say"><p>{say}</p><p class="soft">The steps for your AI are copied too.</p></div>
      <div class="row wrap"><button class="btn lg" onclick={copy}>{copied ? "Copied" : "Copy the message"}</button>{#if copied && store.alerts === "ask"}<button class="link" onclick={() => store.setAlerts(true)}>Tell me when it's ready</button>{:else}<button class="link" onclick={() => (store.sheet = { kind: "guide" })}>See the full message</button>{/if}</div>
    </section>
    {/if}
    <div class="side">
      <div class={["spot", face && "full"]}>
        <Night hut={false} box="790 -150 790 900" />
        {#if face}<span class="mini" in:fade={{ duration: ms(420) }}><Cover {...face} /></span>
        {:else if open}
          <h2>{target ? "Or use a GitHub link" : "Or add a link"}</h2>
          <p class="note">{gitLink ? "swif makes its own copy of the project and runs that." : target ? "For a public project." : "To a website, or a public project on GitHub."}</p>
          <form class="paste" onsubmit={paste}><input id="share-link" class="field" aria-label="The link" placeholder={target ? "github.com/somebody/project" : "yoursite.com"} bind:value={link} /><button class="btn quiet" disabled={!link.trim()}>Continue</button></form>
          {#if store.hub !== null}<button class="link hub" onclick={() => (store.sheet = { kind: "github" })}><HubMark size={18} />Bring it from GitHub</button>{/if}
        {/if}
      </div>
      {#if first}<div class="art"><button class="link" onclick={() => (store.sheet = { kind: "art" })}>{d?.pic || d?.land || d?.wide || d?.icon || d?.mark ? "Change pictures" : "Use your own pictures"}</button>{#if !web && !store.keyLeaks}<AiBtn id="cover" label={drew && d?.pic === drew ? "Draw another" : "Draw one"} busy="Drawing" run={async () => { picBad = ""; await store.aiCover(!!drew); drew = d?.pic ?? ""; }} />{/if}{#if d?.pic || d?.land}<button class="link" onclick={() => { void store.setArt(undefined, "cover", null); void store.setArt(undefined, "landscape", null); }}>{drew ? "Take it off" : "Use the drawn one"}</button>{/if}</div>{/if}
      {#if first && (d?.wide || d?.icon || d?.mark)}<div class="also">{#if d.wide}<img class="wide" src={d.wide} alt="Its banner" />{/if}{#if d.icon}<img class="icon" src={d.icon} alt="Its icon" />{/if}{#if d.mark}<img class="mark" src={d.mark} alt="Its wordmark" />{/if}</div>{/if}
      {#if picBad && first}<p class="err" role="alert">{picBad}</p>{/if}
    </div>
  </div>
  {#if !d}
    {#if store.tossed}<p class="soft" role="status">Discarded {store.tossed.name || "it"}. <button class="link back" onclick={() => store.untoss()}>Put it back</button></p>{/if}
  {/if}
  {/if}
</div>

{#snippet shared()}{#if d}
  <div class="moment" in:fade={{ duration: ms(600) }}><Feature id={made?.id ?? "new"} name={d.name} title={headline} pic={d.pic} land={d.land} size="tall">
    {#if said || d.reached?.length}<p class="who" role="status">{#if has.length}<Faces who={has} size={34} />{/if}<span>{said}{#if d.reached?.length}{" "}It's updated in {join(d.reached)} too.{/if}</span></p>{/if}
    <div class="do"><button class="btn lg" onclick={() => { if (made) store.act(made); }}>Open it</button>{#if made && !still && !d.mine && !has.length && store.runs || first1}<button class="btn lg quiet" onclick={() => (store.sheet = { kind: "invite", thing: made!.id })}>Invite friends</button>{:else if made && !web && !d.of && has.length}<TellFriends i={made} only />{/if}</div>
    <div class="after"><button class="link" onclick={page}>See it in the library</button>{#if undoTo}<button class="link" onclick={() => { void store.do("app.version", { app: d.app, v: undoTo }); page(); }}>Put everyone back on {undoTo}</button>{:else if !first1}<button class="link" onclick={() => store.openShare()}>Share something else</button>{/if}</div>
  </Feature></div>
  {#if has.length && !same}<ul>{#each d.first && d.of ? d.first : has as w (w)}<li class="roll"><Avatar who={w} size={30} /><b>{people[w].name}</b><span class={[stands(w) === "Has the new version" ? "ok" : "soft"]}>{stands(w)}</span></li>{/each}</ul>{/if}
{/if}{/snippet}
{#snippet address()}<form class="paste" onsubmit={paste}>{#if target?.host.on === "web"}<label for="share-link">Its new address</label>{/if}<div><input id="share-link" class="field" aria-label="The link" placeholder="yoursite.com or github.com/somebody/project" bind:value={link} /><button class="btn" disabled={!link.trim()}>Continue</button></div><p class="soft hint">{gitLink ? "It's a project on GitHub, so swif makes its own copy and runs that." : target?.host.on === "here" ? "Only a public project on GitHub works here." : "It stays at that address. swif puts it in the library, and it opens from there."}</p></form>{/snippet}
{#snippet line(id: string, k: string, v: string, what: string, body: Snippet)}
  <div class="line"><span class="k">{k}</span><span>{v}</span><button class="link" aria-label="Change {what}" aria-expanded={edit === id} onclick={() => (edit = edit === id ? "" : id)}>{edit === id ? "Done" : "Change"}</button>
    {#if edit === id}<div class="body" transition:slide={{ duration: ms(180) }} onintroend={(e) => e.currentTarget.scrollIntoView({ block: "nearest", behavior: "smooth" })}>{@render body()}</div>{/if}</div>
{/snippet}
{#snippet people_()}{#if d}{#if store.groups.length > 1 && d.from !== "agent"}<div><h4>Which group</h4><div class="pick">{#each store.groups as g (g.id)}<button class={[store.group === g.id && "on"]} aria-pressed={store.group === g.id} onclick={() => store.shareWith(g.id)}>{g.name}</button>{/each}</div></div>{/if}
    <div class={["pick", store.room.length > 14 && "lots"]}><button class={[d.mine && "on"]} aria-pressed={d.mine} onclick={() => { d.to = []; d.mine = true; }}>Just me</button>{#if store.room.length !== 1}<button class={[!d.mine && d.to.length === store.room.length && "on"]} aria-pressed={!d.mine && d.to.length === store.room.length} onclick={() => { d.to = [...store.room]; d.mine = false; }}>{store.room.length ? "Everyone" : "Everyone I invite"}</button>{/if}{#each store.room as w (w)}<button class={["who", d.to.includes(w) && "on"]} aria-pressed={d.to.includes(w)} onclick={() => { d.to = d.to.includes(w) ? d.to.filter((x) => x !== w) : [...d.to, w]; d.mine = !d.to.length; }}><Avatar who={w} size={22} />{people[w].name}</button>{/each}</div>{/if}{/snippet}
{#snippet saves_()}{#if d}<Copies together={d.together} pick={(t) => (d.together = t)} />{/if}{/snippet}
{#snippet fits_()}{#if d}<Fits {on} pick={(k) => (d.fits = k)} />{/if}{/snippet}
{#snippet kind_()}{#if d}<div class="pick">{#each kinds as k}<button class={[d.kind === k && "on"]} aria-pressed={d.kind === k} onclick={() => { d.kind = k; sure = true; }}>{shelves[k]}</button>{/each}</div>{/if}{/snippet}

<style>
  .note { font-family: var(--body); }
  .head { display: flex; align-items: center; gap: 20px; margin-bottom: 8px; }
  .head:has(.quietly) { position: absolute; }
  .quietly { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  /* It arrives once, and then it's still: the cover comes up out of the dark, and its name with it. */
  .moment { display: grid; } .moment :global(.art) { animation: up 1s var(--ease) backwards; } .moment :global(.in > *) { animation: rise 0.7s var(--ease) 0.15s backwards; }
  @keyframes up { from { opacity: 0; scale: 1.05; } } @keyframes rise { from { opacity: 0; translate: 0 12px; } }
  .who { display: flex; align-items: center; gap: 14px; font-size: 16px; }
  .after { display: flex; flex-wrap: wrap; gap: 4px 26px; margin-top: 10px; }
  .rename { margin: 0 0 0 14px; min-height: 0; color: var(--cyan); }
  .fine { display: grid; grid-template-columns: 6px minmax(0, 1fr) auto; align-items: baseline; gap: 4px 14px; font-family: var(--body); color: var(--text-2); } .fine b { color: var(--text); } .fine + .fine { margin-top: -14px; }
  .fine + ul:empty { display: none; }
  .under { margin-top: 10px; }
  .by { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; margin-top: 8px; }
  .lines { border-top: 1px solid var(--line); }
  .line { display: grid; grid-template-columns: 108px minmax(0, 1fr) auto; align-items: center; gap: 0 16px; min-height: 52px; padding: 7px 0; border-bottom: 1px solid var(--line); }
  .line:last-child { border-bottom: 0; }
  .line .k { font-family: var(--body); color: var(--text-2); }
  .keeps { grid-template-columns: 108px minmax(0, 1fr); align-items: start; padding: 14px 0; }
  .body { grid-column: 1 / -1; padding: 8px 0 14px; } .body > :global(div + div) { margin-top: 12px; }
  .body { scroll-margin-bottom: 110px; }
  .form :global(:is(button, input, textarea)) { scroll-margin-bottom: 130px; }
  .send { position: sticky; z-index: 2; bottom: 0; display: grid; gap: 8px; padding: 14px 0; background: var(--bg); box-shadow: 0 -1px 0 var(--line); }
  .send .btn { min-width: 0; }
  .back { display: inline; min-height: 0; color: var(--text); }
  .also { display: flex; align-items: center; gap: 12px; } .also .wide { flex: 1; min-width: 0; height: 84px; object-fit: cover; border-radius: 10px; } .also .mark { flex: none; max-width: 150px; max-height: 56px; } .also .icon { flex: none; width: 56px; height: 56px; border-radius: 13px; }
  .few { margin-top: 10px; } .inline { display: block; min-height: 0; margin: 6px 0 0; text-align: left; }
  .mini { position: absolute; inset: 0; }
  .share { position: relative; container-type: inline-size; width: 100%; max-width: 1000px; padding: 40px var(--gutter) 24px; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 22px; }
  h1 { font-size: clamp(40px, 6vw, 64px); line-height: 0.95; color: var(--cream); overflow-wrap: anywhere; }
  h2 { font-size: 40px; margin-bottom: 8px; overflow-wrap: anywhere; }
  /* The spot holds the same place from the first screen to the last. */
  .two { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; }
  .two.on { column-gap: 48px; }
  .less :is(.ai, .spot) { min-height: 350px; } .less .ai .say { margin: 16px 0; }
  .left { display: grid; align-content: start; gap: 22px; }
  .ai, .spot { min-height: 388px; padding: 28px; border-radius: 18px; display: flex; flex-direction: column; align-items: flex-start; }
  .ai h2, .spot h2 { margin: 0; line-height: 1.05; } .spot h2 { font-size: 33px; } .ai p, .spot p { margin-top: 10px; font-size: 16px; }
  .ai { background: var(--bg-raised); box-shadow: 0 0 0 1px var(--line-strong) inset; transition: opacity 0.2s; }
  .ai .say { flex: 1; width: 100%; margin: 22px 0; padding: 18px 22px; border-radius: 12px; background: #020407; } .ai .say p { margin: 0; font: 15px/1.65 var(--mono); color: var(--cream); } .ai .say .soft { margin-top: 12px; font: 13px/1.5 var(--body); color: var(--text-2); }
  .side { display: grid; align-content: start; gap: 12px; } .two:not(.on) .side { align-content: stretch; }
  .spot { position: relative; isolation: isolate; overflow: hidden; background: #0a1830; } .on .spot { height: 388px; }
  .spot :global(.night) { z-index: -1; opacity: 0.7; transition: opacity 0.2s; }
  .spot::after { content: ""; position: absolute; inset: 0; border: 1px solid var(--line-strong); border-radius: inherit; pointer-events: none; } .spot.full::after { border: 0; }
  .spot .paste { width: 100%; margin-top: auto; } .spot .btn { width: 100%; } .spot .hub { display: flex; align-items: center; gap: 9px; margin-top: 8px; }
  .paste { display: grid; gap: 10px; } .paste label { font: 600 15px/1.4 var(--body); } .paste div { display: flex; align-items: center; gap: 16px; } .paste .field { flex: 1; } .paste .btn { height: 46px; }
  .art { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 14px; font-size: 13px; }
  .stuck span { display: grid; gap: 2px; } .stuck b { color: var(--text); } .stuck { align-items: center; }
  .check, .roll { display: flex; align-items: center; gap: 16px; min-height: 58px; padding: 10px 0; border-bottom: 1px solid var(--line); }
  .check p { flex: 1; } .stuck .not { grid-column: 3; justify-self: center; }
  .files { max-height: 340px; overflow-y: auto; padding: 4px 20px 16px; border: 1px solid var(--line); border-radius: 14px; font-family: var(--body); font-size: 14px; } .files h4 { margin: 14px 0 4px; font-size: 14px; } .files ul { gap: 0; } .files li { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; padding: 3px 0; color: var(--text-2); } .files li span { overflow-wrap: anywhere; }
  .wait { opacity: 0.45; }
  .run { background: var(--cream); animation: b 0.8s steps(2) infinite; }
  @keyframes b { 50% { opacity: 0.2; } }
  b, h4, label span { font: 600 15px/1.4 var(--body); }
  h4, label span { display: block; margin: 0 0 8px; }
  small { display: block; font-size: 13px; font-family: var(--body); color: var(--text-2); }
  small.err { color: var(--error); }
  .form { display: grid; gap: 22px; }
  .roll b { flex: 1; }
  @media (max-width: 640px) { .check { flex-wrap: wrap; } .check p { flex: 1 1 200px; } }
  @media (max-width: 640px) { .fine { grid-template-columns: 6px 1fr; } .fine .link { grid-column: 2; min-height: 32px; } .share { gap: 16px; padding-top: 24px; } .line { grid-template-columns: 84px minmax(0, 1fr) auto; } .keeps { grid-template-columns: minmax(0, 1fr); } }
  @container (max-width: 700px) {
    .two, .two.on { grid-template-columns: minmax(0, 1fr); } .ai, .spot { min-height: 0; } .spot { height: 230px; }
    /* The cover is in the corner, with the name, its pictures and what was found beside it. The rest starts below it. */
    h1.on { padding-right: 144px; }
    .on:not(.again) .art { margin-top: -14px; padding-right: 144px; } .on:not(.again) .left { grid-template-rows: minmax(98px, auto); } .on:not(.again):has(.art) .left { grid-template-rows: minmax(60px, auto); } .on:not(.again) .left > p.soft:first-child { padding-right: 144px; }
    .on:not(.again) .spot { position: absolute; top: 28px; right: var(--gutter); width: 120px; height: 160px; padding: 0; border-radius: 12px; }
    .on:not(.again) .side { order: -1; } .again .spot { height: 230px; } .art { justify-content: flex-start; }
  }
</style>
