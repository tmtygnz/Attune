<script lang="ts">
  import Together from "./Together.svelte";
  import { Check, ChevronRight } from "@lucide/svelte";
  import Shape from "./Shape.svelte";
  import Garden from "./Garden.svelte";
  import Account from "./Account.svelte";
  import { data } from "./lib/state";
  let {
    compact = false,
    restore,
  }: { compact?: boolean; restore?: () => void } = $props();
  const views = [
    {
      role: "partner",
      title: "My partner’s cycle",
      detail: "See how she’s feeling and learn what helps, with her permission.",
    },
    {
      role: "self",
      title: "My cycle",
      detail: "Log how I feel, see my forecast and ask for support.",
    },
  ] as const;
</script>

<section class={["stack", "roles", { compact }]}>
  {#if !compact}<Garden step={0} />
    <h1>Whose cycle are you tracking?</h1>
  {:else}<h3>Cycle view</h3>{/if}
  <div class="choices">
    {#each views as v}
      <button
        aria-label={v.title}
        aria-pressed={$data.settings.role === v.role}
        onclick={() => $data.updateSettings({ role: v.role })}
      >
        <span class="art" aria-hidden="true"
          >{#if v.role === "self"}<Shape phase="menstrual" />{:else}<Shape
              phase="luteal"
            /><span><Shape phase="follicular" /></span>{/if}</span
        >
        <span
          ><strong>{v.title}</strong>{#if !compact}<small>{v.detail}</small
            >{/if}</span
        >
        {#if $data.settings.role === v.role}<Check
          />{:else if !compact}<ChevronRight />{/if}
      </button>
    {/each}
  </div>
  <small
    >{compact
      ? "Switching changes wording and tips. It keeps the same cycle records."
      : "You can change this in Settings. Choosing a view doesn’t share records with another account."}</small
  >
  {#if !compact}
    {#if restore}<button class="link" onclick={restore}>Restore a backup</button
      >{/if}
    <Together setup /><Account />
  {/if}
</section>

<style>
  .roles {
    width: 100%;
    max-width: 460px;
    margin: auto;
    padding: calc(var(--top) + 20px) 22px calc(var(--bottom) + 20px);
    overflow: auto;
    gap: 20px;
  }
  .roles > :global(*) {
    flex: none;
  }
  h1 {
    font-size: clamp(2rem, 9vw, 2.5rem);
  }
  .choices {
    display: grid;
    gap: 10px;
  }
  .choices button {
    display: grid;
    grid-template-columns: 48px 1fr 22px;
    gap: 12px;
    padding: 18px 14px;
    text-align: left;
    border-radius: 22px;
  }
  strong {
    font-size: 1.1rem;
    letter-spacing: -0.015em;
  }
  small {
    display: block;
    font-weight: 500;
  }
  strong + small {
    margin-top: 4px;
  }
  .art {
    position: relative;
    display: block;
    width: 46px;
    transition: transform 250ms cubic-bezier(0.22, 0.8, 0.25, 1);
  }
  .art span {
    position: absolute;
    width: 72%;
    right: -8%;
    bottom: 0;
  }
  .choices button:active .art {
    transform: rotate(-10deg);
  }
  .compact {
    padding: 16px;
    background: var(--card);
    border-radius: 17px;
    gap: 10px;
    overflow: visible;
  }
  .compact .choices {
    gap: 5px;
  }
  .compact .choices button {
    grid-template-columns: 30px 1fr 22px;
    padding: 10px;
    border-radius: 14px;
  }
  .compact .art {
    width: 28px;
  }
  .compact strong {
    font-size: 1rem;
  }
  [aria-pressed="true"] {
    background: var(--soft);
    color: var(--accent);
  }
</style>
