<script lang="ts">
  import { CalendarDays, ChevronLeft, ChevronRight } from "@lucide/svelte";
  import Sheet from "./Sheet.svelte";
  import { today } from "./lib/state";

  let {
    label,
    value = $bindable(""),
    min = "",
    max = "9999-12-31",
    required = false,
    onchange,
  }: {
    label: string;
    value: string;
    min?: string;
    max?: string;
    required?: boolean;
    onchange?: () => void;
  } = $props();

  let open = $state(false);
  let month = $state("");
  const first = $derived(new Date(month + "-01T12:00:00"));
  const dates = $derived.by(() => {
    const last = new Date(first);
    last.setMonth(last.getMonth() + 1, 0);
    return Array.from({ length: last.getDate() }, (_, i) =>
      month + "-" + String(i + 1).padStart(2, "0")
    );
  });
  const lower = $derived(min || "0001-01-01");
  function show() {
    const date = value || $today;
    month = (date < lower ? lower : date > max ? max : date).slice(0, 7);
    open = true;
  }
  function move(delta: number) {
    const date = new Date(first);
    date.setMonth(date.getMonth() + delta);
    month =
      String(date.getFullYear()).padStart(4, "0") +
      "-" +
      String(date.getMonth() + 1).padStart(2, "0");
  }
  function choose(date: string) {
    value = date;
    onchange?.();
    open = false;
  }
</script>

<div class="field">
  <label
    >{label}<input
      type="date"
      {min}
      {max}
      {required}
      bind:value
      {onchange}
    /></label
  >
  <button
    class="trigger"
    type="button"
    aria-label={"Open calendar for " + label}
    aria-haspopup="dialog"
    onclick={show}><CalendarDays /></button
  >
</div>
{#if open}
  <Sheet title={label} close={() => (open = false)}>
    <div class="row controls">
      <button
        class="icon"
        type="button"
        aria-label="Previous month"
        disabled={month <= lower.slice(0, 7)}
        onclick={() => move(-1)}><ChevronLeft /></button
      >
      <strong aria-live="polite"
        >{first.toLocaleDateString("en-US", { month: "long" })}
        <input
          class="year"
          type="number"
          inputmode="numeric"
          aria-label="Year"
          onkeydown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          min={Number(lower.slice(0, 4))}
          max={Number(max.slice(0, 4))}
          value={first.getFullYear()}
          onchange={(e) => {
            const input = e.currentTarget;
            if (input.value && input.validity.valid) {
              const next =
                String(input.valueAsNumber).padStart(4, "0") + month.slice(4);
              month =
                next < lower.slice(0, 7)
                  ? lower.slice(0, 7)
                  : next > max.slice(0, 7)
                    ? max.slice(0, 7)
                    : next;
            }
            input.value = String(Number(month.slice(0, 4)));
          }}
        /></strong
      >
      <button
        class="icon"
        type="button"
        aria-label="Next month"
        disabled={month >= max.slice(0, 7)}
        onclick={() => move(1)}><ChevronRight /></button
      >
    </div>
    <div class="days">
      {#each ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as day}<small
          >{day}</small
        >{/each}
      {#each Array(first.getDay()) as _}<span></span>{/each}
      {#each dates as date, i}
        <button
          type="button"
          aria-label={date}
          aria-pressed={date === value}
          aria-current={date === $today ? "date" : undefined}
          disabled={date < lower || date > max}
          onclick={() => choose(date)}><span>{i + 1}</span></button
        >
      {/each}
    </div>
    <div class="row actions">
      <button
        type="button"
        disabled={$today < lower || $today > max}
        onclick={() => choose($today)}>Today</button
      >
      {#if !required && value}<button type="button" onclick={() => choose("")}
          >Clear date</button
        >{/if}
    </div>
  </Sheet>
{/if}

<style>
  .field {
    position: relative;
  }
  .trigger {
    position: absolute;
    inset: auto 0 0;
    width: 100%;
    justify-content: flex-end;
    background: transparent;
    color: var(--muted);
  }
  input::-webkit-calendar-picker-indicator {
    opacity: 0;
  }
  .controls button {
    border-radius: 50%;
    background: var(--soft);
  }
  strong {
    font-size: 17px;
    text-align: center;
  }
  input.year {
    width: 5ch;
    padding: 0;
    color: var(--accent);
    background: transparent;
    font: inherit;
    appearance: textfield;
  }
  .year::-webkit-inner-spin-button {
    appearance: none;
  }
  .days {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    text-align: center;
    row-gap: 2px;
  }
  small {
    font-size: 13px;
    padding-bottom: 6px;
  }
  .days button {
    padding: 0;
    background: transparent;
    border-radius: 50%;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }
  .days span {
    display: grid;
    place-items: center;
    width: min(40px, calc(100% - 3px));
    aspect-ratio: 1;
    border-radius: 50%;
  }
  .days button:disabled {
    color: var(--muted);
    opacity: 0.48;
  }
  [aria-current="date"]:enabled span {
    color: var(--accent);
    box-shadow: inset 0 0 0 1.5px currentColor;
  }
  .days button[aria-pressed="true"]:enabled span {
    background: var(--ink);
    color: var(--card);
    box-shadow: none;
  }
  .actions {
    border-top: 1px solid var(--soft);
    padding-top: 6px;
  }
  .actions button {
    color: var(--accent);
    padding: 0 6px;
    font-size: 15px;
  }
</style>
