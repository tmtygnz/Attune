<script lang="ts">
  import Together from "./Together.svelte";
  import Account from "./Account.svelte";
  import DateField from "./DateField.svelte";
  import { data, today, personal } from "./lib/state";
  import { shiftIso } from "./lib/cycleEngine";
  import { ArrowRight, ChevronLeft } from "@lucide/svelte";
  import Garden from "./Garden.svelte";
  import { tick } from "svelte";
  let { restore }: { restore: () => void } = $props();
  let step = $state(0),
    name = $state(""),
    start = $state(""),
    end = $state(""),
    status = $state(""),
    length = $state(28),
    regular = $state(""),
    unknown = $state(false);
  let container: HTMLDivElement;
  const total = $derived(unknown ? 3 : 4);
  const current = $derived(Math.min(step + 1, total));
  $effect(() => {
    const page = step;
    void tick().then(() => {
      if (!container) return;
      container.scrollTop = 0;
      if (page) container.querySelector("h1")?.focus({ preventScroll: true });
    });
  });
  function next() {
    if (step === 0) {
      if (name.trim()) step++;
      return;
    }
    if (step === 1) {
      step = unknown ? 3 : 2;
      return;
    }
    if (step === 2) {
      step++;
      return;
    }
    $data.completeOnboarding({
      name,
      lastStartDate: unknown ? undefined : start,
      lastEndDate: status === "Ended" && !unknown ? end : undefined,
      unknownEnd: status === "Not sure",
      periodLength: 5,
      cycleLength: length,
      irregularMarked: regular !== "Regular",
    });
  }
</script>

<div bind:this={container} class="setup stack">
  <div class="row">
    {#if step}<button
        class="icon"
        aria-label="Back"
        onclick={() => (step = step === 3 && unknown ? 1 : step - 1)}
        ><ChevronLeft /></button
      >{:else}<button
        class="link"
        onclick={() => $data.updateSettings({ role: undefined })}
        ><ChevronLeft />Change view</button
      >{/if}<small aria-live="polite">Step {current} of {total}</small>
  </div>
  <div class="steps" aria-hidden="true">
    <i style:transform={"scaleX(" + current / total + ")"}></i>
  </div>
  <Garden {step} />
  {#key step}
    <form
      class="stack"
      onsubmit={(e) => {
        e.preventDefault();
        next();
      }}
    >
      {#if step === 0}
        <h1 tabindex="-1">
          {$personal ? "What should we call you?" : "What’s your partner’s name?"}
        </h1>
        <p>
          {$personal
            ? "A nickname works. You can change it later."
            : "A nickname works. Only save what she’s happy to share."}
        </p>
        <label
          >{$personal ? "Your name or nickname" : "Her name or nickname"}<input
            required
            maxlength="40"
            bind:value={name}
            placeholder="Name"
            autocomplete="off"
          /></label
        >
      {:else if step === 1}
        <h1 tabindex="-1">
          When did {$personal ? "your" : "her"} last period start?
        </h1>
        <p>If you’re unsure, skip the date and add it later.</p>
        <DateField
          label={$personal
            ? "First day of your last period"
            : "First day of her last period"}
          max={$today}
          required={!unknown}
          bind:value={start}
          onchange={() => {
            unknown = false;
            if (end < start) end = "";
          }}
        />
        <div class="chips">
          {#each ["Today", "Yesterday", "Not sure"] as label, i}<button
              type="button"
              aria-pressed={i === 2 ? unknown : start === shiftIso($today, -i)}
              class={{
                chosen: i === 2 ? unknown : start === shiftIso($today, -i),
              }}
              onclick={() => {
                unknown = i === 2;
                start = unknown ? "" : shiftIso($today, -i);
                if (end < start) end = "";
              }}>{label}</button
            >{/each}
        </div>
      {:else if step === 2}
        <h1 tabindex="-1">
          {$personal ? "Are you" : "Is she"} still bleeding?
        </h1>
        <p>You can update this later.</p>
        {#each ["Still bleeding", "Ended", "Not sure"] as choice}<button
            type="button"
            aria-pressed={status === choice}
            class={{ chosen: status === choice }}
            onclick={() => (status = choice)}>{choice}</button
          >{/each}
        {#if status === "Ended"}<DateField
            label="Last day of bleeding"
            min={start}
            max={$today}
            required
            bind:value={end}
          />{/if}
      {:else}
        <h1 tabindex="-1">Is {$personal ? "your" : "her"} cycle regular?</h1>
        <p>
          Count from the first day of one period to the first day of the next.
        </p>
        <div class="chips">
          {#each ["Regular", "Irregular", "Not sure"] as choice}<button
              type="button"
              aria-pressed={regular === choice}
              class={{ chosen: regular === choice }}
              onclick={() => (regular = choice)}>{choice}</button
            >{/each}
        </div>
        <label
          >Typical cycle length in days<input
            type="number"
            min="18"
            max="60"
            required
            bind:value={length}
          /></label
        ><small
          >Estimates can shift. Never use these dates for contraception.</small
        >
      {/if}
      <button
        class="primary"
        disabled={step === 0
          ? !name.trim()
          : step === 2
            ? !status
            : step === 3
              ? !regular
              : !unknown && !start}
        >{step === 3
          ? unknown
            ? "Finish setup"
            : "Show predictions"
          : "Continue"}
        <ArrowRight size={18} /></button
      >
    </form>{/key}
  {#if !step}{#if !$personal}<Together setup />{/if}<Account /><button
      class="link"
      onclick={restore}>Restore a backup</button
    >{/if}
</div>

<style>
  .setup {
    height: 100%;
    overflow: auto;
    padding: calc(var(--top) + 20px) 24px calc(var(--bottom) + 24px);
    text-align: left;
  }
  .setup h1 {
    font-size: clamp(2rem, 9vw, 2.5rem);
  }

  .setup {
    max-width: 460px;
    width: 100%;
    margin-inline: auto;
  }
  .setup > * {
    flex: none;
  }
  .setup .row {
    min-height: 44px;
  }
  .steps {
    height: 5px;
    background: var(--soft);
    border-radius: 99px;
  }
  .steps i {
    display: block;
    height: 100%;
    background: var(--ink);
    border-radius: inherit;
    transform-origin: left;
    transition: transform 0.32s cubic-bezier(0.22, 0.8, 0.25, 1);
  }
  form {
    animation: page-in 0.22s ease-out;
  }
  h1:focus {
    outline: none;
  }
  p {
    color: var(--muted);
    margin-bottom: 6px;
  }
  button.primary {
    margin-top: 8px;
    border-radius: 999px;
  }
  .chips {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }
  .chips button {
    padding-inline: 2px;
    font-size: 0.875rem;
  }
  @media (max-width: 350px) {
    .setup {
      padding-inline: 15px;
    }
    .chips button {
      font-size: 0.8125rem;
    }
  }
</style>
