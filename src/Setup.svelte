<script lang="ts">
  import Account from "./Account.svelte";
  import DateField from "./DateField.svelte";
  import { data, today } from "./lib/state";
  import { shiftIso } from "./lib/cycleEngine";
  import { ArrowRight, ChevronLeft } from "@lucide/svelte";
  import Shape from "./Shape.svelte";
  let { restore }: { restore: () => void } = $props();
  let step = $state(0),
    name = $state(""),
    start = $state(""),
    end = $state(""),
    status = $state(""),
    length = $state(28),
    regular = $state(""),
    unknown = $state(false);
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

<div class="setup stack">
  <div class="row">
    {#if step}<button
        class="icon"
        aria-label="Back"
        onclick={() => (step = step === 3 && unknown ? 1 : step - 1)}
        ><ChevronLeft /></button
      >{:else}<h2>Attune</h2>{/if}<small>Step {step + 1} of 4</small>
  </div>
  <div class="steps" aria-hidden="true">
    {#each [0, 1, 2, 3] as i}<i class={{ reached: i <= step }}></i>{/each}
  </div>
  <div class={["garden", { compact: step > 0 }]}>
    {#each ["menstrual", "ovulation", "luteal", "follicular"] as phase, i}<div
        class="petal"
        style:--n={i}
      >
        <Shape phase={phase as import("./constants/theme").Phase} />
      </div>{/each}
  </div>
  <form
    class="stack"
    onsubmit={(e) => {
      e.preventDefault();
      next();
    }}
  >
    {#if step === 0}
      <h1>Be there for her.</h1>
      <p>
        Track dates and check in together. Only save what she’s happy to share.
      </p>
      <label
        >Her name or nickname<input
          required
          maxlength="40"
          bind:value={name}
          placeholder="Name"
          autocomplete="off"
        /></label
      >
    {:else if step === 1}
      <h1>When did it start?</h1>
      <DateField
        label="First day of her last period"
        max={$today}
        required={!unknown}
        bind:value={start}
        onchange={() => (unknown = false)}
      />
      <div class="chips">
        {#each ["Today", "Yesterday", "Not sure"] as label, i}<button
            type="button"
            class={{
              chosen: i === 2 ? unknown : start === shiftIso($today, -i),
            }}
            onclick={() => {
              unknown = i === 2;
              start = unknown ? "" : shiftIso($today, -i);
            }}>{label}</button
          >{/each}
      </div>
    {:else if step === 2}
      <h1>Is she still bleeding?</h1>
      {#each ["Still bleeding", "Ended", "Not sure"] as choice}<button
          type="button"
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
      <h1>Is her cycle regular?</h1>
      <div class="chips">
        {#each ["Regular", "Irregular", "Not sure"] as choice}<button
            type="button"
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
            : false}
      >{step === 3
        ? unknown
          ? "Finish setup"
          : "Show predictions"
        : "Continue"}
      <ArrowRight size={18} /></button
    >
  </form>
  {#if !step}<Account setup /><button class="link" onclick={restore}
      >Restore a backup</button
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

  .steps {
    display: flex;
    gap: 6px;
  }
  .steps i {
    flex: 1;
    border-radius: 5px;
    height: 6px;
    background: var(--soft);
  }
  .steps i.reached {
    background: var(--ink);
  }
  .garden {
    width: min(100%, 38dvh);
    aspect-ratio: 1.48;
    margin: 8px auto;
    position: relative;
    flex: none;
    transition: width 0.3s ease;
  }
  .compact {
    width: min(55%, 22dvh);
  }
  .petal {
    position: absolute;
    width: 45%;
    animation: pop 0.36s cubic-bezier(0.2, 0.9, 0.28, 1.25) backwards;
    animation-delay: calc(var(--n) * 48ms);
  }
  .petal:nth-child(2) {
    right: 0;
    width: 41%;
    top: 7%;
  }
  .petal:nth-child(3) {
    bottom: 0;
    left: 16%;
    width: 36%;
    rotate: 25deg;
  }
  .petal:nth-child(4) {
    bottom: -2%;
    right: 9%;
    width: 41%;
  }
  @keyframes pop {
    from {
      transform: translateY(12px) scale(0.84) rotate(-8deg);
      opacity: 0.72;
    }
  }
  label {
    text-align: left;
  }
</style>
