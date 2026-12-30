<script lang="ts">
  import Shape from "./Shape.svelte";
  import { stats, timeline, touch, data } from "./lib/state";
  import { shiftIso, diffDays } from "./lib/cycleEngine";
  import { PHASE_COLORS } from "./constants/palette";
  import { PHASE_META } from "./constants/theme";
  let {
    date,
    select,
    tip,
  }: { date: string; select: (iso: string) => void; tip: () => void } =
    $props();
  const day = $derived($timeline(date));
  const start = $derived(shiftIso(date, 1 - (day.cycleDay ?? 1)));
  const recorded = $derived($data.logs.findIndex((l) => l.startDate === start));
  const length = $derived(
    recorded > 0
      ? diffDays($data.logs[recorded - 1].startDate, start)
      : $stats.averageCycleLength,
  );
  const samples = $derived(Math.min(72, length));
  const dots = $derived(
    Array.from({ length: samples }, (_, i) => {
      const phase = $timeline(
        shiftIso(start, Math.round((i * length) / samples)),
      ).phase;
      return {
        color: phase ? PHASE_COLORS[phase] : "var(--soft)",
        angle: (360 * i) / samples,
      };
    }),
  );
  let dragging = $state(false);
  function drag(e: PointerEvent & { currentTarget: HTMLDivElement }) {
    if (!dragging) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2,
      y = e.clientY - box.top - box.height / 2;
    if (Math.hypot(x, y) < box.width * 0.3) return;
    const fraction = (Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1;
    const value = Math.round(fraction * length) % length;
    const next = shiftIso(start, value);
    if (next !== date) {
      touch();
      select(next);
    }
  }
</script>

<div class="wheel">
  <div
    class="dial"
    role="slider"
    tabindex="0"
    aria-label="Cycle day"
    aria-valuenow={day.cycleDay ?? 1}
    aria-valuemin="1"
    aria-valuemax={length}
    onkeydown={(e) => {
      if (["ArrowLeft", "ArrowDown", "ArrowUp", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        select(
          shiftIso(date, ["ArrowLeft", "ArrowDown"].includes(e.key) ? -1 : 1),
        );
      }
    }}
    onpointerdown={(e) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragging = true;
      drag(e);
    }}
    onpointermove={drag}
    onlostpointercapture={() => (dragging = false)}
  >
    <svg aria-hidden="true" viewBox="0 0 240 240">
      {#each dots as dot, i}
        <circle
          cx="120"
          cy="12"
          r={Math.min(9.5, 278 / dots.length)}
          transform={"rotate(" + dot.angle + " 120 120)"}
          fill={dot.color}
          class={{
            current:
              i ===
              Math.round((((day.cycleDay ?? 1) - 1) * samples) / length) %
                samples,
          }}
        />
      {/each}
    </svg>
  </div>
  {#if day.phase}
    <button class="bloom" aria-label="Show a care tip" onclick={tip}
      ><Shape phase={day.phase} /><span
        >{PHASE_META[day.phase].label}<b>Day {day.cycleDay}</b></span
      ></button
    >
  {/if}
</div>

<style>
  .wheel {
    position: relative;
    width: clamp(164px, 27dvh, 248px);
    max-width: 82%;
    aspect-ratio: 1;
    margin: 0 auto;
    animation: arrive 0.42s ease-out;
  }
  .dial,
  .dial svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: grab;
    border-radius: 50%;
  }
  .dial:active {
    cursor: grabbing;
  }
  circle {
    stroke: transparent;
    stroke-width: 2.5;
    transition:
      stroke 0.11s,
      fill 0.2s;
  }
  .current {
    stroke: var(--ink);
    paint-order: stroke;
    stroke-width: 6;
  }
  .bloom {
    position: absolute;
    inset: 13%;
    padding: 0;
    background: none;
    border-radius: 50%;
    color: #181521;
    transition: transform 0.2s;
  }
  .bloom:active {
    transform: scale(0.92) rotate(-3deg);
  }
  .bloom span {
    position: absolute;
    font-size: clamp(13px, 1.8dvh, 16px);
    line-height: 1.17;
  }
  .bloom b {
    display: block;
    font-weight: 780;
    letter-spacing: -0.035em;
    font-size: clamp(27px, 4.3dvh, 38px);
  }
  @keyframes arrive {
    from {
      opacity: 0;
      transform: rotate(-8deg) scale(0.93);
    }
  }
  @media (max-height: 740px) {
    .wheel {
      width: clamp(150px, 24dvh, 174px);
    }
  }
</style>
