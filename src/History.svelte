<script lang="ts">
  import { onMount } from "svelte";
  import { data, today } from "./lib/state";
  import { formatShort, type PeriodLog } from "./lib/cycleEngine";
  import Sheet from "./Sheet.svelte";
  let { initial }: { initial: string } = $props();
  let show = $state(false),
    id = $state(""),
    start = $state(""),
    end = $state(""),
    unknown = $state(false),
    note = $state(""),
    removed = $state<PeriodLog>(),
    error = $state("");
  function edit(l?: PeriodLog, iso = "") {
    id = l?.id ?? "";
    start = l?.startDate ?? (iso || $today);
    end = l?.endDate ?? "";
    unknown = l ? l.note === "end unknown" : !!iso && iso < $today;
    note = unknown ? "" : (l?.note ?? "");
    show = true;
    error = "";
  }
  onMount(() => {
    if (initial)
      edit(
        $data.logs.find(
          (l) =>
            l.startDate <= initial && (l.endDate ?? l.startDate) >= initial,
        ),
        initial,
      );
  });
  function save() {
    if (
      $data.logs.some(
        (l) =>
          l.id !== id &&
          l.startDate <= (end || start) &&
          (l.endDate || l.startDate) >= start,
      )
    ) {
      error = "These dates overlap another period.";
      return;
    }
    const values = {
      startDate: start,
      endDate: end || undefined,
      note: !end && unknown ? "end unknown" : note.trim() || undefined,
    };
    if (id) $data.updateLog(id, values);
    else $data.restoreLog({ ...values, id: crypto.randomUUID() });
    show = false;
    removed = undefined;
  }
</script>

<div class="stack">
  <button class="primary" onclick={() => edit()}>Add past period</button>
  {#if removed}<button
      class="link"
      onclick={() => {
        if (removed) $data.restoreLog(removed);
        removed = undefined;
      }}>Undo deletion</button
    >{/if}
  {#each $data.logs as l}<button class="card entry" onclick={() => edit(l)}
      ><b
        >{l.startDate} – {l.endDate
          ? formatShort(l.endDate)
          : l.note === "end unknown"
            ? "Unknown end"
            : "Ongoing"}</b
      >{#if l.note && l.note !== "end unknown"}<small>{l.note}</small
        >{/if}</button
    >{:else}<p>No periods logged yet.</p>{/each}
</div>
{#if show}<Sheet
    title={id ? "Edit period" : "Add past period"}
    close={() => (show = false)}
  >
    <form
      class="stack"
      onsubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label
        >Start date<input
          type="date"
          max={$today}
          required
          bind:value={start}
        /></label
      >
      <label
        >End date (optional)<input
          type="date"
          min={start}
          max={$today}
          bind:value={end}
        /></label
      >
      {#if !end}<label class="row"
          >End date unknown<input
            type="checkbox"
            bind:checked={unknown}
          /></label
        >{/if}
      {#if end || !unknown}<label
          >Note<input maxlength="200" bind:value={note} /></label
        >{/if}
      {#if error}<p role="alert">{error}</p>{/if}
      <button class="primary">Save period</button>
      {#if id}<button
          type="button"
          class="danger"
          onclick={() => {
            removed = $data.logs.find((l) => l.id === id);
            $data.deleteLog(id);
            show = false;
          }}>Delete period</button
        >{/if}
    </form></Sheet
  >{/if}

<style>
  .entry {
    align-items: flex-start;
    text-align: left;
  }
</style>
