<script lang="ts">
  import { Copy, Check } from "@lucide/svelte";
  let { self }: { self: boolean } = $props();
  const ideas = $derived([
    [
      self ? "Ask for help" : "Offer help",
      self
        ? "I could use a little help today. Could you take care of dinner?"
        : "Could I take dinner off your plate today?",
    ],
    [
      "Check in",
      "How are you doing today? I’ve got time to listen if you want to talk.",
    ],
    [
      "Say thanks",
      "I noticed the little things you’ve been doing for us. Thank you.",
    ],
  ]);
  let selected = $state(0),
    drafts = $state<string[]>([]),
    result = $state("");
  const message = $derived(drafts[selected] ?? ideas[selected][1]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      result = "Copied";
    } catch {
      result = "Select the text above to copy it.";
    }
  }
</script>

<section class="card">
  <h3>For my partner</h3>
  <small>Choose a starting point. Edit it before you share.</small>
  <div class="chips">
    {#each ideas as idea, i}<button
        aria-pressed={selected === i}
        class={{ chosen: selected === i }}
        onclick={() => {
          selected = i;
          result = "";
        }}>{idea[0]}</button
      >{/each}
  </div>
  <textarea
    aria-label="Message to my partner"
    rows="4"
    value={message}
    oninput={(e) => {
      drafts[selected] = e.currentTarget.value;
      result = "";
    }}
  ></textarea>
  <button class="secondary" disabled={!message.trim()} onclick={copy}
    >{#if result === "Copied"}<Check />Copied{:else}<Copy />Copy message{/if}</button
  >
  {#if result && result !== "Copied"}<small role="status">{result}</small>{/if}
</section>

<style>
  .chips {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }
  .chips button {
    padding-inline: 4px;
    font-size: 0.875rem;
    height: 100%;
    text-wrap: balance;
  }
</style>
