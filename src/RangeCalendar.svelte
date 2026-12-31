<script lang="ts">
  import { ChevronLeft, ChevronRight } from "@lucide/svelte";
  import { tick } from "svelte";
  import { diffDays, shiftIso } from "./lib/cycleEngine";
  import { today, touch } from "./lib/state";

  let {
    start = $bindable(""),
    end = $bindable(""),
    unknown = $bindable(false),
    onselect,
  }: {
    start: string;
    end: string;
    unknown: boolean;
    onselect?: () => void;
  } = $props();

  const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const lowerMonth = "0001-01";
  const medium = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
  const spoken = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const parse = (iso: string) => new Date(iso + "T12:00:00");

  let month = $state((start || $today).slice(0, 7));
  let focusDate = $state(start || $today);
  let direction = $state(0);
  let daysEl = $state<HTMLElement>();

  const maxMonth = $derived($today.slice(0, 7));
  const first = $derived(new Date(month + "-01T12:00:00"));
  const rangeEnd = $derived(
    !unknown && end && (!start || end >= start) ? end : "",
  );
  const complete = $derived(Boolean(start && rangeEnd));
  const dates = $derived.by(() => {
    const last = new Date(first);
    last.setMonth(last.getMonth() + 1, 0);
    return Array.from(
      { length: last.getDate() },
      (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
    );
  });
  const leading = $derived(first.getDay());
  const trailing = $derived(Math.max(0, 42 - leading - dates.length));
  const startIndex = $derived(start ? dates.indexOf(start) : -1);
  const startCell = $derived(startIndex >= 0 ? leading + startIndex : -1);
  const openTail = $derived.by(() => {
    if (!start || rangeEnd || startCell < 0) return null;
    return { row: Math.floor(startCell / 7), col: startCell % 7 };
  });
  const tabDate = $derived(
    dates.includes(focusDate)
      ? focusDate
      : dates.includes(start)
        ? start
        : dates.includes($today)
          ? $today
          : (dates[0] ?? ""),
  );
  const summary = $derived.by(() => {
    if (complete) {
      const days = diffDays(rangeEnd, start) + 1;
      return {
        key: `range-${start}-${rangeEnd}`,
        main: medium.formatRange(parse(start), parse(rangeEnd)),
        sub: "Tap any day to start a new range.",
        badge: `${days} ${days === 1 ? "day" : "days"}`,
      };
    }
    if (start) {
      return {
        key: `open-${start}-${unknown}`,
        main: medium.format(parse(start)),
        sub: unknown
          ? "Tap a day to move the start."
          : "Tap the last day · same day = 1 day.",
        badge: unknown ? "Unknown" : "Ongoing",
      };
    }
    return {
      key: "empty",
      main: "Choose a start date",
      sub: "Tap a day on the calendar.",
      badge: "",
    };
  });

  function goMonth(next: string, dir?: number) {
    const clamped =
      next < lowerMonth ? lowerMonth : next > maxMonth ? maxMonth : next;
    direction = dir ?? (clamped > month ? 1 : -1);
    month = clamped;
  }
  function move(delta: number) {
    const next = new Date(first);
    next.setMonth(next.getMonth() + delta);
    const iso =
      String(next.getFullYear()).padStart(4, "0") +
      "-" +
      String(next.getMonth() + 1).padStart(2, "0");
    goMonth(iso, Math.sign(delta));
  }
  function select(date: string) {
    if (date > $today) return;
    touch();
    focusDate = date;
    if (unknown) {
      start = date;
      end = "";
    } else if (!start || end) {
      start = date;
      end = "";
    } else if (date >= start) {
      end = date;
    } else {
      start = date;
    }
    onselect?.();
  }
  async function focusDay(next: string) {
    if (next > $today) return;
    const targetMonth = next.slice(0, 7);
    direction = targetMonth > month ? 1 : targetMonth < month ? -1 : 0;
    month = targetMonth;
    focusDate = next;
    await tick();
    daysEl?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus();
  }
  function onDayKeydown(event: KeyboardEvent, date: string) {
    const delta =
      event.key === "ArrowLeft"
        ? -1
        : event.key === "ArrowRight"
          ? 1
          : event.key === "ArrowUp"
            ? -7
            : event.key === "ArrowDown"
              ? 7
              : 0;
    if (!delta) return;
    event.preventDefault();
    const next = shiftIso(date, delta);
    if (next > $today || next < "0001-01-01") return;
    void focusDay(next);
  }
  function dayLabel(date: string) {
    const base = spoken.format(parse(date));
    const isStart = date === start;
    const isEnd = Boolean(rangeEnd && date === rangeEnd);
    if (isStart && isEnd) return `${base}, period start and end`;
    if (isStart)
      return `${base}, period start${rangeEnd ? "" : unknown ? ", end unknown" : ", ongoing"}`;
    if (isEnd) return `${base}, period end`;
    if (start && rangeEnd && date > start && date < rangeEnd)
      return `${base}, in period range`;
    if (date === $today) return `${base}, today`;
    return base;
  }
  function delayFor(index: number) {
    const cell = leading + index;
    const origin = startCell >= 0 ? startCell : 0;
    return Math.min(Math.max(cell - origin, 0), 7);
  }
  function inBand(date: string) {
    return Boolean(
      start &&
      rangeEnd &&
      start !== rangeEnd &&
      date >= start &&
      date <= rangeEnd,
    );
  }
</script>

<div class="calendar">
  <div class="controls">
    <button
      class="icon"
      type="button"
      aria-label="Previous month"
      disabled={month <= lowerMonth}
      onclick={() => move(-1)}><ChevronLeft /></button
    >
    <strong aria-live="polite"
      >{first.toLocaleDateString("en-US", { month: "long" })}
      <input
        class="year"
        type="number"
        inputmode="numeric"
        aria-label="Year"
        min="1"
        max={Number($today.slice(0, 4))}
        value={first.getFullYear()}
        onkeydown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onchange={(e) => {
          const input = e.currentTarget;
          if (input.value && input.validity.valid) {
            const next =
              String(input.valueAsNumber).padStart(4, "0") + month.slice(4);
            goMonth(next);
          }
          input.value = String(Number(month.slice(0, 4)));
        }}
      /></strong
    >
    <button
      class="icon"
      type="button"
      aria-label="Next month"
      disabled={month >= maxMonth}
      onclick={() => move(1)}><ChevronRight /></button
    >
  </div>
  <div class="weekdays" aria-hidden="true">
    {#each weekdays as day}<span>{day}</span>{/each}
  </div>
  <div class="grid-wrap">
    {#if openTail}
      <span
        class={{ "open-rail": true, unknown }}
        aria-hidden="true"
        style="--row:{openTail.row};--col:{openTail.col}"
      ></span>
    {/if}
    {#key month}
      <div
        class={{
          days: true,
          "slide-next": direction > 0,
          "slide-prev": direction < 0,
        }}
        bind:this={daysEl}
      >
        {#each Array(leading) as _}<span class="blank" aria-hidden="true"
          ></span>{/each}
        {#each dates as date, i}
          <button
            type="button"
            class={{
              day: true,
              "is-start": date === start,
              "is-end": Boolean(rangeEnd && date === rangeEnd),
              "in-range": inBand(date),
              "range-start": inBand(date) && date === start,
              "range-end": inBand(date) && date === rangeEnd,
            }}
            data-date={date}
            style="--delay:{delayFor(i)}"
            aria-label={dayLabel(date)}
            aria-pressed={date === start ||
              Boolean(rangeEnd && date === rangeEnd)}
            aria-current={date === $today ? "date" : undefined}
            tabindex={date === tabDate ? 0 : -1}
            disabled={date > $today}
            onclick={() => select(date)}
            onkeydown={(e) => onDayKeydown(e, date)}
            ><span>{i + 1}</span></button
          >
        {/each}
        {#each Array(trailing) as _}<span class="blank" aria-hidden="true"
          ></span>{/each}
      </div>
    {/key}
  </div>
  <div class="range-bar" aria-live="polite">
    {#key summary.key}
      <div class="range-copy">
        <strong>{summary.main}</strong>
        <small>{summary.sub}</small>
      </div>
    {/key}
    {#if summary.badge}
      {#key summary.badge}<span class="badge">{summary.badge}</span>{/key}
    {/if}
  </div>
</div>

<style>
  .calendar {
    width: 100%;
    max-width: 400px;
    margin-inline: auto;
  }
  .controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .controls button {
    border-radius: 50%;
    background: var(--soft);
  }
  .controls strong {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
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
    text-align: left;
  }
  .year::-webkit-inner-spin-button {
    appearance: none;
  }
  .year:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
    border-radius: 6px;
  }
  .weekdays {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    text-align: center;
    padding-top: 10px;
  }
  .weekdays span {
    font-size: 13px;
    color: var(--muted);
    padding-bottom: 4px;
  }
  .grid-wrap {
    position: relative;
  }
  .open-rail {
    position: absolute;
    top: calc(var(--row) * 44px + 3px);
    left: calc((var(--col) + 0.5) * 100% / 7);
    width: calc((7 - var(--col) - 0.5) * 100% / 7);
    height: 38px;
    z-index: 0;
    pointer-events: none;
    border-radius: 0 19px 19px 0;
    background: linear-gradient(
      90deg,
      color-mix(in srgb, var(--accent) 18%, transparent),
      transparent 96%
    );
    transform-origin: left center;
    animation: rail-in 320ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .open-rail.unknown {
    animation:
      rail-in 320ms cubic-bezier(0.16, 1, 0.3, 1) both,
      rail-pulse 2s ease-in-out 480ms infinite alternate;
  }
  @keyframes rail-in {
    from {
      opacity: 0.3;
      transform: scaleX(0.15);
    }
  }
  @keyframes rail-pulse {
    to {
      opacity: 0.5;
    }
  }
  .days {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    grid-auto-rows: 44px;
    position: relative;
    z-index: 1;
    text-align: center;
  }
  .days.slide-next {
    animation: month-next 190ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  .days.slide-prev {
    animation: month-prev 190ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes month-next {
    from {
      opacity: 0.35;
      transform: translateX(10px);
    }
  }
  @keyframes month-prev {
    from {
      opacity: 0.35;
      transform: translateX(-10px);
    }
  }
  .day {
    position: relative;
    width: 100%;
    height: 44px;
    min-height: 44px;
    padding: 0;
    background: transparent;
    border-radius: 0;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    z-index: 1;
    transition: none;
  }
  .day:active {
    transform: none;
  }
  .day > span {
    position: relative;
    z-index: 1;
    display: grid;
    place-items: center;
    width: min(40px, calc(100% - 2px));
    aspect-ratio: 1;
    border-radius: 50%;
    transition:
      background-color 140ms ease,
      color 140ms ease,
      box-shadow 140ms ease,
      transform 120ms ease;
  }
  .day:active:not(:disabled) > span {
    transform: scale(0.9);
  }
  .day:focus-visible {
    outline: none;
  }
  .day:focus-visible > span {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  @media (hover: hover) {
    .day:not(:disabled):not(.is-start):not(.is-end):hover > span {
      background: var(--soft);
    }
  }
  .day:disabled {
    color: var(--muted);
    opacity: 0.38;
  }
  .day[aria-current="date"]:not(:disabled) > span {
    color: var(--accent);
    box-shadow: inset 0 0 0 1.5px currentColor;
  }
  .day.in-range::before {
    content: "";
    position: absolute;
    top: 50%;
    left: 0;
    right: 0;
    height: 38px;
    z-index: 0;
    transform: translateY(-50%);
    transform-origin: left center;
    background: color-mix(in srgb, var(--accent) 15%, transparent);
    animation: band-grow 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
    animation-delay: calc(var(--delay, 0) * 16ms);
  }
  .day.range-start::before {
    left: 50%;
  }
  .day.range-end::before {
    right: 50%;
  }
  @keyframes band-grow {
    from {
      opacity: 0.35;
      transform: translateY(-50%) scaleX(0.1);
    }
  }
  .day.is-start > span,
  .day.is-end > span {
    background: var(--ink);
    color: var(--card);
    box-shadow: 0 2px 7px color-mix(in srgb, var(--ink) 26%, transparent);
    animation: knob-in 260ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }
  .day.is-start[aria-current="date"] > span,
  .day.is-end[aria-current="date"] > span {
    color: var(--card);
    box-shadow: 0 2px 7px color-mix(in srgb, var(--ink) 26%, transparent);
  }
  @keyframes knob-in {
    from {
      transform: scale(0.72);
    }
  }
  .range-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 62px;
    margin-top: 8px;
    padding: 10px 13px;
    border-radius: 16px;
    background: var(--bg);
  }
  .range-copy {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
    animation: summary-in 210ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes summary-in {
    from {
      opacity: 0.35;
      transform: translateY(3px);
    }
  }
  .range-copy strong {
    font-size: 15px;
    line-height: 1.3;
  }
  .range-copy small {
    font-size: 13px;
    line-height: 1.35;
  }
  .badge {
    flex: none;
    padding: 5px 10px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--accent) 13%, transparent);
    color: var(--accent);
    font-size: 13px;
    font-weight: 720;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    animation: badge-in 230ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes badge-in {
    from {
      opacity: 0;
      transform: scale(0.86);
    }
  }
</style>
