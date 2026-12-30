<script lang="ts">
  import { onMount } from "svelte";
  import { format, parseISO } from "date-fns";
  import { today, timeline, stats, touch } from "./lib/state";
  import { diffDays, shiftIso } from "./lib/cycleEngine";
  import { PHASE_COLORS } from "./constants/palette";
  import { PHASE_META } from "./constants/theme";
  import type { TimelineDay } from "./lib/timeline";
  let { date = $bindable() }: { date: string } = $props();
  const step = 46,
    center = 730;
  let rail: HTMLDivElement;
  let anchor = $state(""),
    offset = $state(0);
  const first = $derived(Math.round(offset / 8) * 8 - 20);
  const points = $derived(
    anchor
      ? Array.from({ length: 41 }, (_, i) =>
          $timeline(shiftIso(anchor, first + i)),
        )
      : [],
  );
  const series = ["Estrogen", "Progesterone", "Mood"];
  function chart(d: TimelineDay) {
    const t =
      1 - ((d.daysRemainingInPhase ?? 0) + 0.5) / (d.phaseDurationDays || 1);
    const wave = Math.sin(Math.PI * t);
    const [e, p] = d.phase
      ? {
          menstrual: [0.12 + 0.05 * t, 0.06],
          follicular: [0.17 + 0.55 * t * t, 0.06],
          ovulation: [0.72 + 0.36 * wave - 0.42 * t, 0.06 + 0.17 * t],
          luteal: [0.3 + 0.3 * wave - 0.18 * t, 0.23 + 0.67 * wave - 0.17 * t],
        }[d.phase]
      : [null, null];
    return [e, p, d.level === null ? null : 0.08 + (0.84 * d.level) / 4].map(
      (v) => (v === null ? null : 102 - 90 * v),
    );
  }
  const levels = $derived(points.map(chart));
  function path(k: number) {
    let result = "";
    levels.forEach((v, i) => {
      const y = v[k],
        prev = levels[i - 1]?.[k],
        x = (i + 0.5) * step;
      if (y !== null)
        result +=
          prev == null
            ? "M" + (i + 0.5) * step + " " + y
            : " C" +
              (x - step / 2) +
              " " +
              prev +
              " " +
              (x - step / 2) +
              " " +
              y +
              " " +
              x +
              " " +
              y;
    });
    return result;
  }
  function jump(iso: string) {
    anchor = iso;
    offset = 0;
    date = iso;
    rail.scrollLeft = center * step;
  }
  onMount(() => jump(date));
  $effect(() => {
    if (anchor && diffDays(date, anchor) !== offset) jump(date);
  });
  function moved() {
    const n = Math.round(rail.scrollLeft / step) - center;
    if (n === offset || !anchor) return;
    offset = n;
    date = shiftIso(anchor, n);
    touch();
    if (Math.abs(n) > center - 40) jump(date);
  }
  function select(i: number) {
    rail.scrollTo({
      left: (center + first + i) * step,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
</script>

<div class="chart">
  <div class="railbox" bind:this={rail} onscroll={moved}>
    <div class="run" style:width={"calc(100% + " + center * 2 * step + "px)"}>
      <div
        class="plot"
        style:left={"calc(50% + " + (first - 0.5) * step + "px)"}
      >
        <svg width={points.length * step} height="123" aria-hidden="true">
          {#each [15, 58, 101] as y}<line
              x1="0"
              x2="100%"
              y1={y}
              y2={y}
              stroke="currentColor"
              opacity=".11"
              stroke-dasharray="3 5"
            />{/each}
          {#each series as name, k}<path
              d={path(k)}
              stroke={"var(--s" + k + ")"}
              stroke-width={k === 2 ? 3 : 2.5}
              fill="none"
            />{/each}
          {#each points as d, i}
            {#if levels[i][2] !== null}<circle
                cx={(i + 0.5) * step}
                cy={levels[i][2]}
                r="4"
                stroke="var(--s2)"
                stroke-width="2"
                fill={d.date > $today ? "var(--card)" : "var(--s2)"}
              />{/if}
            <rect
              x={i * step}
              y="112"
              height="7"
              width={step + 0.3}
              fill={d.phase ? PHASE_COLORS[d.phase] : "var(--soft)"}
            />
            {#if d.symptomMarker}<path
                d={"M" + (i + 0.5) * step + " 110l6 6 -6 6 -6 -6Z"}
                stroke="currentColor"
                fill={d.date > $today ? "var(--card)" : "currentColor"}
              />{/if}
          {/each}
        </svg>
        {#each points as d, i (d.date)}
          <button
            class={{ active: d.date === date }}
            tabindex={Math.abs(first + i - offset) <= 3 ? 0 : -1}
            aria-label={format(parseISO(d.date), "MMMM d, yyyy")}
            aria-pressed={d.date === date}
            onclick={() => select(i)}
            ><span>{Number(d.date.slice(-2))}</span><i
              style:background={d.date === date
                ? "var(--ink)"
                : d.phase
                  ? PHASE_COLORS[d.phase]
                  : "var(--muted)"}
            ></i></button
          >
        {/each}
      </div>
    </div>
  </div>
  <div class="cursor"></div>
  <div class="row phases">
    {#each Object.entries(PHASE_META) as [key, item]}<button
        class={{ active: $timeline(date).phase === key }}
        onclick={() => {
          const from = $timeline(date).phase ? date : $today;
          for (
            let n = 1;
            n <= Math.max(100, 2 * $stats.averageCycleLength);
            n++
          ) {
            const iso = shiftIso(from, n);
            if (
              $timeline(iso).phase === key &&
              $timeline(shiftIso(iso, -1)).phase !== key
            ) {
              jump(iso);
              break;
            }
          }
        }}>{item.label}</button
      >{/each}
  </div>
  <div class="legend">
    {#each series as name, k}<span style:color={"var(--s" + k + ")"}
        >━ {name}</span
      >{/each}
  </div>
</div>

<style>
  .chart {
    position: relative;
    --s0: #b82b56;
    --s1: #6443bc;
    --s2: #007461;
  }
  :global([data-theme="dark"]) .chart {
    --s0: #ffa4b6;
    --s1: #c0afff;
    --s2: #62e3c4;
  }
  .railbox {
    overflow-x: auto;
    scrollbar-width: none;
    scroll-snap-type: x mandatory;
    overscroll-behavior-x: contain;
    overflow-anchor: none;
    direction: ltr;
  }
  .run {
    height: 149px;
    position: relative;
    overflow: hidden;
  }
  .plot {
    position: absolute;
    display: flex;
    top: 0;
  }
  svg {
    transform-origin: top;
    transform: scaleY(0.82);
    position: absolute;
    top: 47px;
    pointer-events: none;
  }
  .plot button {
    flex: none;
    width: 46px;
    height: 148px;
    display: block;
    text-align: center;
    background: none;
    padding: 0;
    scroll-snap-align: center;
    font-size: 15px;
    color: var(--muted);
    position: relative;
  }
  .plot button span {
    position: absolute;
    top: 3px;
    left: 0;
    width: 100%;
  }
  .plot i {
    position: absolute;
    height: 16px;
    bottom: 101px;
    width: 5px;
    left: 20.5px;
    border-radius: 8px;
    transition: height 0.14s;
  }
  .plot .active i {
    height: 22px;
  }
  .cursor {
    position: absolute;
    pointer-events: none;
    top: 47px;
    left: calc(50% - 1px);
    width: 2px;
    height: 96px;
    background: var(--ink);
    opacity: 0.56;
  }
  .phases {
    gap: 2px;
    padding: 0 10px;
  }
  .phases button {
    padding: 0;
    background: none;
    color: var(--muted);
    font-size: clamp(0.8125rem, 3.6vw, 0.875rem);
    font-weight: 650;
  }
  @media (max-width: 350px) {
    .phases {
      padding-inline: 5px;
    }
    .legend {
      gap: 6px;
    }
  }
  button.active {
    color: var(--ink);
    font-weight: 780;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 0 14px;
    font-size: 13px;
    font-weight: 650;
  }
</style>
