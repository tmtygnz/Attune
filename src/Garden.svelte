<script lang="ts">
  import Shape from "./Shape.svelte";
  let { step = -1 }: { step?: number } = $props();
  const phases = ["menstrual", "ovulation", "luteal", "follicular"] as const;
</script>

<div class={["garden", { compact: step >= 0 }]} aria-hidden="true">
  {#each phases as phase, i}
    <div class={["friend", { active: i === step }]} style:--i={i}>
      <Shape {phase} />
      <svg viewBox="0 0 100 100">
        <g class="eyes">
          <ellipse cx="42" cy="43" rx="2.3" ry="4.1" />
          <ellipse cx="58" cy="43" rx="2.3" ry="4.1" />
        </g>
        <path
          d={i === 1 ? "M45 51 Q50 56 55 51" : "M43 51 Q50 60 57 51"}
          stroke="currentColor"
          fill="none"
          stroke-width="2.5"
          stroke-linecap="round"
        />
      </svg>
    </div>
  {/each}
</div>

<style>
  .garden {
    position: relative;
    width: min(100%, 39dvh, 340px);
    aspect-ratio: 1.72;
    margin: 14px auto 22px;
    flex: none;
    color: #17131d;
  }
  .friend {
    position: absolute;
    width: 45%;
    rotate: -12deg;
    top: 3%;
    left: 2%;
    animation: arrive 0.44s cubic-bezier(0.19, 0.85, 0.28, 1) backwards;
    animation-delay: calc(var(--i) * 60ms);
    transition:
      translate 0.32s ease,
      rotate 0.32s ease;
  }
  .friend:nth-child(2) {
    width: 39%;
    left: 58%;
    top: 0;
    rotate: 12deg;
  }
  .friend:nth-child(3) {
    width: 39%;
    left: 21%;
    top: 35%;
    rotate: -6deg;
  }
  .friend:nth-child(4) {
    width: 36%;
    left: 53%;
    top: 42%;
    rotate: 11deg;
  }
  svg {
    position: absolute;
    inset: 0;
    fill: currentColor;
  }
  .eyes {
    transform-origin: center 43%;
    animation: blink 0.28s 0.95s;
  }
  .compact {
    width: min(75%, 32dvh, 250px);
    aspect-ratio: 3.5;
    margin: clamp(14px, 5dvh, 58px) auto 18px;
  }
  .compact .friend {
    top: 0;
    left: calc(var(--i) * 24%);
    width: 28%;
    rotate: 0deg;
  }
  .compact .active {
    translate: 0 -22%;
    rotate: -10deg;
  }
  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(12px) scale(0.88);
    }
  }
  @keyframes blink {
    40%,
    60% {
      transform: scaleY(0.12);
    }
  }
</style>
