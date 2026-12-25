<script lang="ts">
  // Whose copy of the saves it is: one that everybody shares, or one each.
  let { together, pick }: { together: boolean; pick: (together: boolean) => void } = $props();
</script>

<div class="pick big">
  <button class={[together && "on"]} aria-pressed={together} onclick={() => pick(true)}><b>One save for everyone</b>Change something and everyone sees it, like a shared list.</button>
  <button class={[!together && "on"]} aria-pressed={!together} onclick={() => pick(false)}><b>A save for each person</b>Like individual save files in a game. Nobody else sees yours.</button>
</div>
