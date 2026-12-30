<script lang="ts">
  import type { Phase } from "./constants/theme";
  import { PHASE_COLORS } from "./constants/palette";
  let { phase }: { phase: Phase } = $props();
  function outline(kind: Phase) {
    const [lobes, depth, tilt] = {
      menstrual: [8, 3.6, 0],
      ovulation: [6, 5, 0],
      follicular: [4, 4, 0],
      luteal: [3, 3, 0.6],
    }[kind];
    return (
      Array.from({ length: 160 }, (_, i) => {
        const angle = (i * Math.PI) / 80;
        const radius = 49 - depth + depth * Math.cos(lobes * angle + tilt);
        return (
          (i ? "L" : "M") +
          (50 + Math.cos(angle) * radius).toFixed(2) +
          " " +
          (50 + Math.sin(angle) * radius).toFixed(2)
        );
      }).join("") + "Z"
    );
  }
</script>

<svg viewBox="0 0 100 100" aria-hidden="true"
  ><path d={outline(phase)} fill={PHASE_COLORS[phase]} /></svg
>

<style>
  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  path {
    transition:
      fill 0.24s,
      d 0.32s cubic-bezier(0.2, 0.8, 0.3, 1);
  }
</style>
