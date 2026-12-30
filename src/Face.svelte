<script lang="ts">
  let { color = "#ffa48f", big = false }: { color?: string; big?: boolean } =
    $props();
</script>

<svg
  class={{ big }}
  aria-hidden="true"
  viewBox="0 0 100 96"
  width={big ? 154 : 64}
>
  <path
    fill={color}
    d="M50 2C80 2 98 23 98 49S79 94 49 94 2 76 2 48 19 2 50 2Z"
  />
  <path
    d="M23 42q6 7 12 0m30 0q6 7 12 0M41 54q9 10 18 0"
    stroke="#28243c"
    stroke-width="5"
    fill="none"
    stroke-linecap="round"
  />
</svg>

<style>
  svg {
    flex: none;
    animation: bob 4s ease-in-out infinite;
    overflow: visible;
  }
  .big {
    margin: 3vh auto;
    filter: drop-shadow(0 14px 24px #cf73502b);
  }
  @keyframes bob {
    50% {
      transform: translateY(-4px) rotate(4deg);
    }
  }
</style>
