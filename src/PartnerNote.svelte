<script lang="ts">
  import { call, link } from "./lib/partners";
  let busy = $state(false);
  import { Bell, Check } from "@lucide/svelte";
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
  async function send() {
    busy = true;
    result = "";
    try {
      await call("notify", { text: message.trim(), link: $link });
      result = "Sent";
    } catch (e) {
      result = e instanceof Error ? e.message : "Try again.";
    } finally {
      busy = false;
    }
  }
</script>

<section class="card">
  <h3>For my partner</h3>
  <small>Choose a starting point. Edit it before you share.</small>
  <div class="chips">
    {#each ideas as idea, i}<button
        disabled={busy}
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
    maxlength="300"
    disabled={busy}
    value={message}
    oninput={(e) => {
      drafts[selected] = e.currentTarget.value;
      result = "";
    }}
  ></textarea>
  <button
    class="secondary"
    disabled={!$link || busy || !message.trim()}
    onclick={send}
    >{#if result === "Sent"}<Check />Sent{:else}<Bell />{busy
        ? "Sending…"
        : "Send notification"}{/if}</button
  >
  {#if result && result !== "Sent"}<small role="status">{result}</small>{/if}
  {#if !$link}<small
      >Link your accounts in Settings to send notifications.</small
    >{/if}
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
