<script lang="ts">
  import RangeCalendar from "./RangeCalendar.svelte";
  import { onMount } from "svelte";
  import { data, today, touch } from "./lib/state";
  import type { PeriodLog } from "./lib/cycleEngine";
  import Sheet from "./Sheet.svelte";
  const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
  function periodLabel(log: PeriodLog) {
    const first = new Date(log.startDate + "T12:00:00");
    if (log.endDate)
      return dates.formatRange(first, new Date(log.endDate + "T12:00:00"));
    return (
      dates.format(first) +
      " · " +
      (log.note === "end unknown" ? "Unknown end" : "Ongoing")
    );
  }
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
    if (!start) {
      error = "Choose a start date.";
      return;
    }
    const rangeEnd = !unknown && end ? end : "";
    if (rangeEnd && rangeEnd < start) {
      error = "End date can’t be before the start date.";
      return;
    }
    if (
      $data.logs.some(
        (l) =>
          l.id !== id &&
          l.startDate <= (rangeEnd || start) &&
          (l.endDate || l.startDate) >= start,
      )
    ) {
      error = "These dates overlap another period.";
      return;
    }
    const values = {
      startDate: start,
      endDate: rangeEnd || undefined,
      note: !rangeEnd && unknown ? "end unknown" : note.trim() || undefined,
    };
    if (id) $data.updateLog(id, values);
    else $data.restoreLog({ ...values, id: crypto.randomUUID() });
    touch();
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
      ><b>{periodLabel(l)}</b>{#if l.note && l.note !== "end unknown"}<small
          >{l.note}</small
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
      <RangeCalendar
        bind:start
        bind:end
        bind:unknown
        onselect={() => (error = "")}
      />
      <label class="switch-row"
        >End date unknown<input
          type="checkbox"
          role="switch"
          checked={unknown}
          onchange={(e) => {
            unknown = e.currentTarget.checked;
            if (unknown) end = "";
            error = "";
            touch();
          }}
        /></label
      >
      {#if !unknown}<label
          >Note<input
            maxlength="200"
            bind:value={note}
            oninput={() => (error = "")}
          /></label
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
  .entry small {
    font-weight: 450;
  }
  .entry {
    align-items: flex-start;
    text-align: left;
  }
</style>
