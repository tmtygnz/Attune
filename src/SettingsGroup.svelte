<script lang="ts">
  import type { Snippet } from "svelte";
  import { ChevronDown, type Icon } from "@lucide/svelte";
  import { untrack } from "svelte";

  let { title, icon: Glyph, children, initial = false, hint = "" }: {
    title: string;
    icon: typeof Icon;
    children: Snippet;
    initial?: boolean;
    hint?: string;
  } = $props();
  let expanded = $state(untrack(() => initial));
  const id = $props.id();
</script>

<section class="group">
  <button type="button" aria-expanded={expanded} aria-controls={id}
    onclick={() => expanded = !expanded}>
    <Glyph /><span>{title}</span>
    {#if hint}<small>{hint}</small>{/if}
    <ChevronDown class="arrow" />
  </button>
  <div {id} hidden={!expanded}>
    {@render children()}
  </div>
</section>

<style>
  .group { background: var(--card); border-radius: 17px; }
  button { width: 100%; padding: 16px 18px; gap: 12px; text-align: left; }
  span { flex: 1; }
  button :global(svg:first-child), small { color: var(--accent); }
  button :global(.arrow) { color: var(--muted); width: 18px; }
  button[aria-expanded="true"] :global(.arrow) { transform: rotate(180deg); }
  div:not([hidden]) {
    display: flex;
    flex-direction: column;
    gap: 12px;
    border-top: 1px solid var(--soft);
    padding: 16px 18px 18px;
  }
  div :global(> .card) { padding: 0; }
  button:focus-visible { outline: 2px solid var(--accent); }
</style>
