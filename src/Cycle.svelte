<script lang="ts">
  import DailyCheckIn from "./DailyCheckIn.svelte";
  import {
    addMonths,
    format,
    getDaysInMonth,
    parseISO,
    startOfMonth,
  } from "date-fns";
  import { ChevronLeft, ChevronRight } from "@lucide/svelte";
  import { data, today, stats, timeline } from "./lib/state";
  import { shiftIso, formatShort, buildCycleHistory } from "./lib/cycleEngine";
  import { analyzeSymptomPatterns } from "./lib/storage";
  import { PHASE_COLORS } from "./constants/palette";
  import { PHASE_META } from "./constants/theme";
  let { history }: { history: (date?: string) => void } = $props();
  let selected = $state(""),
    date = $derived(selected || $today),
    month = $derived(startOfMonth(parseISO(date)));
  let trends = $state(false),
    months = $state(3),
    metric = $state<"cycleLengthDays" | "periodDurationDays">(
      "cycleLengthDays",
    );
  const win = $derived($stats.nextPeriodWindow);
  const d = $derived($timeline(date));
  const cells = $derived(
    Array.from({ length: getDaysInMonth(month) }, (_, i) =>
      $timeline(shiftIso(format(month, "yyyy-MM-dd"), i)),
    ),
  );
  const from = $derived(
    format(addMonths(parseISO($today), -months), "yyyy-MM-dd"),
  );
  const logs = $derived(
    $data.logs.filter((l) => l.startDate >= from && l.startDate <= $today),
  );
  const rows = $derived(buildCycleHistory(logs));
  const patterns = $derived(
    analyzeSymptomPatterns(
      Object.fromEntries(
        Object.entries($data.checkIns).filter(
          ([k]) => k >= from && k <= $today,
        ),
      ),
      $data.logs,
    ),
  );
  const values = $derived(rows.filter((r) => r[metric] !== null));
  function mean(key: typeof metric) {
    const arr = rows.map((r) => r[key]).filter((x) => x !== null);
    return arr.length
      ? (arr.reduce((a, b) => a + b, 0) / arr.length)
          .toFixed(1)
          .replace(/\.0$/, "") + " days"
      : "—";
  }
  function move(n: number) {
    selected = format(addMonths(parseISO(date), n), "yyyy-MM-dd");
  }
</script>

<div class="stack">
  <div class={["switcher", { right: trends }]}>
    <button aria-pressed={!trends} onclick={() => (trends = false)}
      >Calendar</button
    ><button aria-pressed={trends} onclick={() => (trends = true)}
      >Trends</button
    >
  </div>
  {#if trends}
    <div class="chips">
      {#each [3, 6] as n}<button
          class={{ chosen: n === months }}
          onclick={() => (months = n)}>{n} months</button
        >{/each}
    </div>
    <div class="row">
      <div>
        <small>Cycle average</small>
        <h2>{mean("cycleLengthDays")}</h2>
      </div>
      <div>
        <small>Period average</small>
        <h2>{mean("periodDurationDays")}</h2>
      </div>
    </div>
    <section class="card">
      <h3>Cycle consistency</h3>
      {#if logs.length >= 3}<p>
          Shortest to longest · {Math.min(
            ...rows.map((r) => r.cycleLengthDays ?? Infinity),
          )}–{Math.max(...rows.map((r) => r.cycleLengthDays ?? 0))} days
        </p>{:else}<p>
          Three period starts in this range reveal a pattern.
        </p>{/if}
      <small>{logs.length} period {logs.length === 1 ? "start" : "starts"} since {formatShort(from)}</small>
    </section>
    <section class="card">
      <h3>Length by start date</h3>
      <div class={["switcher", { right: metric === "periodDurationDays" }]}>
        {#each ["cycleLengthDays", "periodDurationDays"] as k, i}<button
            aria-pressed={metric === k}
            onclick={() =>
              (metric = i ? "periodDurationDays" : "cycleLengthDays")}
            >{i ? "Period" : "Cycle"}</button
          >{/each}
      </div>
      {#each values as r}<div class="row">
          <span>{formatShort(r.log.startDate)}</span><meter
            min="0"
            max={Math.max(1, ...values.map((v) => v[metric] ?? 0))}
            value={r[metric] ?? 0}
          ></meter><b>{r[metric]}d</b>
        </div>{:else}<p>
          {metric === "cycleLengthDays"
            ? "Log two period starts."
            : "Add an end date to a period."}
        </p>{/each}
    </section>
    <section class="card">
      <h3>Symptom history</h3>
      {#each patterns as pattern}<div class="row">
          <b>{pattern.tag}</b><small
            >{pattern.count}× {pattern.avgCycleDay
              ? "· around day " + pattern.avgCycleDay
              : ""}</small
          >
        </div>{:else}<p>No check-ins in this range.</p>{/each}
    </section>
  {:else}
    {#if win}<div>
        <small
          >{win.end < $today
            ? "Previous estimate"
            : "Next period may start"}</small
        >
        <h2>{formatShort(win.start)} – {formatShort(win.end)}</h2>
        <small>{$stats.confidence} confidence</small>
      </div>{/if}
    <section class="card calendar">
      <div class="row">
        <button
          class="icon"
          aria-label="Previous month"
          onclick={() => move(-1)}><ChevronLeft /></button
        >
        <h3>{format(month, "MMMM yyyy")}</h3>
        <button class="icon" aria-label="Next month" onclick={() => move(1)}
          ><ChevronRight /></button
        >
      </div>
      <div class="grid">
        {#each ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as weekday}<small
            >{weekday}</small
          >{/each}
        {#each Array(month.getDay()) as _}<span></span>{/each}
        {#each cells as cell, i}<button
            class={{ logged: cell.confirmed, chosen: date === cell.date }}
            aria-label={cell.date}
            aria-pressed={date === cell.date}
            onclick={() => (selected = cell.date)}
            >{i + 1}{#if cell.phase}<i
                style:background={PHASE_COLORS[cell.phase]}
              ></i>{/if}</button
          >{/each}
      </div>
      <hr />
      <div class="row">
        <div>
          <strong>{formatShort(date)}</strong><br /><small
            >{d.phase
              ? (d.confirmed ? "Logged" : "Estimated") +
                " · " +
                PHASE_META[d.phase].label
              : "No cycle data"}</small
          >
        </div>
        <button class="link" onclick={() => (selected = "")}>Today</button>
      </div>
      {#if d.phase}<details>
          <summary>Day {d.cycleDay} details</summary>
          <p>{PHASE_META[d.phase].explanation}</p>
          {#if d.tags.length}<p>
              {d.tags.join(", ")}
            </p>{/if}{#if d.likely.length}<p>
              Often reported · {d.likely.join(", ")}
            </p>{/if}
        </details>{/if}
    </section>
    <div class="chips">
      {#each Object.entries(PHASE_COLORS) as [key, color]}<small
          ><i style:background={color}></i>
          {PHASE_META[key as keyof typeof PHASE_META].label}</small
        >{/each}
    </div>
    <small
      >Coral marks logged bleeding. Dots show estimates. Never use these dates
      for contraception.</small
    >
    <DailyCheckIn {date} />
    {#if date <= $today}<button class="primary" onclick={() => history(date)}
        >Log or edit {formatShort(date)}</button
      >{/if}
    {#if win}<section class="card">
        <h3>Possible start dates</h3>
        {#each [0, 1, 2] as n}<div class="row">
            <span
              >{formatShort(shiftIso(win.start, n * $stats.averageCycleLength))} –
              {formatShort(
                shiftIso(win.end, n * $stats.averageCycleLength),
              )}</span
            ><small>{n === 0 ? "Next" : "Cycle " + (n + 1)}</small>
          </div>{/each}<small
          >{$stats.confidenceReason} Later dates can shift.</small
        >
      </section>{/if}
  {/if}
  <button class="link" onclick={() => history()}>Manage past periods</button>
</div>

<style>
  .switcher {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border-radius: 999px;
    background: var(--soft);
    padding: 4px;
  }
  .switcher::before {
    content: "";
    position: absolute;
    inset: 4px auto 4px 4px;
    width: calc(50% - 4px);
    border-radius: inherit;
    background: var(--card);
    pointer-events: none;
    transition: transform 250ms cubic-bezier(.22, .8, .25, 1);
  }
  .switcher.right::before {
    transform: translateX(100%);
  }
  .switcher button {
    position: relative;
    border-radius: inherit;
    background: none;
    color: var(--muted);
    transition: color 150ms ease;
  }
  .switcher button:active {
    transform: none;
  }
  .switcher [aria-pressed="true"] {
    color: var(--ink);
  }
  @media (prefers-reduced-motion: reduce) {
    .switcher::before,
    .switcher button {
      transition: none;
    }
  }
  .calendar {
    padding: 10px 12px 16px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    text-align: center;
    gap: 3px 0;
  }
  .grid button {
    padding: 0 0 4px;
    min-height: 44px;
    position: relative;
    isolation: isolate;
    background: transparent;
    border-radius: 50%;
    font-variant-numeric: tabular-nums;
    font-size: 15px;
  }
  .grid button::before {
    content: "";
    position: absolute;
    z-index: -1;
    width: min(40px, calc(100% - 4px));
    aspect-ratio: 1;
    border-radius: 50%;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
  }
  .grid .logged::before {
    background: color-mix(in srgb, #ff9785 32%, var(--card));
  }
  .grid button.chosen::before {
    background: var(--ink);
  }
  i {
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }
  .grid i {
    position: absolute;
    top: calc(50% + 8px);
    left: 50%;
    transform: translateX(-50%);
    width: 5px;
    height: 5px;
  }
  meter {
    flex: 1;
    accent-color: var(--accent);
  }
  summary {
    cursor: pointer;
    color: var(--accent);
    font-weight: 800;
    padding: 10px 0;
  }
</style>
