<script lang="ts">
  // Feedback: a friend says what's wrong, or has an idea. It goes to whoever made the thing, not the group.
  import { fade } from "svelte/transition";
  import { ms } from "../lib/motion";
  import { focusIn } from "../lib/focus";
  import { people } from "../lib/data";
  import { store } from "../lib/store.svelte";
  import AppIcon from "./AppIcon.svelte";
  import Icon from "./Icon.svelte";
  const at = $derived(store.telling);
  const i = $derived(at ? store.find(at.id) : undefined);
  const w = $derived(store.words[at?.id ?? ""]);
  /** Pressing the one that's on takes it off again. */
  const pick = (k: "wrong" | "idea") => (w.kind = w.kind === k ? "say" : k);
  const hint = $derived(w?.kind === "wrong" ? "What happened?" : w?.kind === "idea" ? "What would you like?" : "What do you want to say?");
  const to = $derived(i ? people[i.by].name : "");
  let bad = $state(false);
  let file = $state<HTMLInputElement>();
  $effect(() => { if (at?.over && store.running !== at.id) store.telling = null; });
  const shut = () => { store.telling = null; bad = false; };
  /** Only a real picture, and only what fits. */
  async function add(f?: File | null) {
    if (!f) return;
    bad = !/^image\/(png|jpe?g|webp|gif)$/.test(f.type) || f.size > 8e6;
    if (bad) return;
    const into = w;
    try { into.pic = await store.picture(f); } catch (e) { bad = true; store.no(e); }
  }
  let busy = $state(false);
  async function send(e?: Event) {
    e?.preventDefault();
    if (!at || busy || !w.text.trim()) return;
    busy = true;
    await store.sendTell(at.id, w.kind, w.text, { error: w.kind === "wrong" ? at.error : undefined, pic: w.pic });
    busy = false;
  }
  const start = (n: HTMLTextAreaElement) => { n.focus({ preventScroll: true }); };
</script>

{#if at && i && w}
  <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
  <div class={["shade", at.over && "over"]} transition:fade={{ duration: ms(120) }} onclick={(e) => { if (e.target === e.currentTarget) shut(); }}>
    <form class="tellbox" role="dialog" aria-modal="true" aria-labelledby="tell-h" use:focusIn onsubmit={send} onpaste={(e) => add([...(e.clipboardData?.files ?? [])][0])}
      onkeydown={(e) => { if (e.key === "Escape") { e.stopPropagation(); shut(); } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send(e); }}>
      <button type="button" class="x" aria-label="Close" title="Close" onclick={shut}><Icon name="x" size={18} /></button>
      <h2 id="tell-h"><AppIcon id={i.id} size={32} />Feedback on {i.name}</h2>
      <div class="pick"><button type="button" class={[w.kind === "wrong" && "on"]} aria-pressed={w.kind === "wrong"} onclick={() => pick("wrong")}>Something's wrong</button><button type="button" class={[w.kind === "idea" && "on"]} aria-pressed={w.kind === "idea"} onclick={() => pick("idea")}>I have an idea</button></div>
      <textarea class="field" use:start bind:value={w.text} maxlength="1000" aria-label={hint} placeholder={hint} aria-describedby="tell-who"></textarea>
      <p class="who" id="tell-who">Goes to {to}, not the group. {to} may pass it to a coding AI.</p>
      <div class="with">
        <p><b>Sent with it</b>Your name{#if i.host.on !== "web"}, and that you're on version {store.verOf(i, store.me)}{/if}{#if at.error && w.kind === "wrong"}<span class="hit" title={at.error}>The error it hit: <code>{at.error}</code></span>{/if}</p>
        {#if w.pic}<span class="pic"><img src={w.pic} alt="What {to} will get" /><button type="button" aria-label="Leave the picture out" title="Leave it out" onclick={() => (w.pic = undefined)}><Icon name="x" size={13} /></button></span>
        {:else}<button type="button" class="add" onclick={() => file?.click()}><Icon name="pic" size={17} />{bad ? "Try another picture" : "Add a picture"}</button>{/if}
        <input bind:this={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onchange={(e) => { add(e.currentTarget.files?.[0]); e.currentTarget.value = ""; }} />
      </div>
      <button class="btn" disabled={busy || !w.text.trim()}>Send feedback</button>
    </form>
  </div>
{/if}

<style>
  .shade { position: absolute; inset: 0; z-index: 55; display: grid; place-items: center; padding: 18px; background: rgba(3, 5, 9, 0.7); }
  /* Over an open app it hangs under its button, so what went wrong stays in view. */
  .over { place-items: start end; padding: 0; container-type: size; background: none; } .over .tellbox { margin: calc(max(18px, (100cqh - 900px) / 2) + 56px) calc(max(18px, (100cqw - 1180px) / 2) + 12px) 0 0; max-height: calc(100cqh - 82px); }
  .tellbox { position: relative; width: min(408px, 100%); max-height: 100%; overflow: auto; padding: 24px; border-radius: 20px; background: var(--bg-raised); box-shadow: 0 0 0 1px var(--line-strong) inset, 0 40px 90px -10px #000, 0 10px 30px rgba(0, 0, 0, 0.5); }
  @media (max-width: 640px) { .tellbox .pick button { padding-inline: 6px; font-size: 13px; white-space: nowrap; } .shade { padding: 8px; } .over .tellbox { margin: 64px 0 0; max-height: calc(100cqh - 82px); } .tellbox textarea { font-size: 16px; } }
  .tellbox:focus { outline: none; }
  .x { position: absolute; top: 14px; right: 14px; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; color: var(--text-2); } .x:hover { color: var(--text); background: var(--bg-hover); }
  h2 { display: flex; align-items: flex-start; gap: 12px; padding-right: 34px; font-size: 30px; line-height: 1.05; overflow-wrap: anywhere; }
  .pick { display: grid; grid-template-columns: 1fr 1fr; margin: 16px 0 12px; } .pick button { justify-content: center; min-height: 38px; }
  textarea { display: block; width: 100%; height: 112px; padding: 12px 14px; font-size: 15px; line-height: 1.45; resize: none; }
  .who { font-family: var(--body); margin-top: 10px; font-size: 13px; line-height: 1.45; color: var(--text-2); }
  .with { display: flex; align-items: center; justify-content: space-between; gap: 16px; height: 62px; margin: 12px 0 14px; font-size: 13px; line-height: 1.45; font-family: var(--body); color: var(--text-2); } .with p { min-width: 0; } .with b { display: block; font: 600 15px/1.4 var(--body); color: var(--text); }
  .hit { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } code { font: 12px var(--mono); }
  .add { flex: none; display: flex; align-items: center; gap: 7px; min-height: 36px; color: var(--text-2); } .add:hover { color: var(--text); }
  .pic { position: relative; flex: none; width: 103px; height: 58px; } .pic img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 9px; box-shadow: 0 0 0 1px var(--line-strong); }
  .pic button { position: absolute; top: -9px; right: -9px; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; color: var(--cream); background: #1a2433; box-shadow: 0 0 0 1px var(--line-strong), 0 0 0 4px var(--bg-raised); } .pic button:hover { background: #2a3648; }
  .btn { width: 100%; height: 44px; }
</style>
