<script lang="ts">
  import DateField from "./DateField.svelte";
  import { CalendarDays, Plus, Droplet, Undo2 } from "@lucide/svelte";
  import { format, parseISO } from "date-fns";
  import { today, timeline, stats, data } from "./lib/state";
  import { formatShort, shiftIso, diffDays } from "./lib/cycleEngine";
  import { moodTag, moods, symptoms, minimumRatings } from "./lib/timeline";
  import { PHASE_META } from "./constants/theme";
  import { PHASE_KEY } from "./constants/palette";
  import { personal } from "./lib/state";
  import { PH, personalCare } from "./content";
  import Chart from "./Chart.svelte";
  import Ring from "./Ring.svelte";
  import Sheet from "./Sheet.svelte";
  let { history }: { history: () => void } = $props();
  let focus = $state(""),
    date = $derived(focus || $today),
    modal = $state(""),
    pick = $state(""),
    more = $state(false),
    tag = $state(""),
    logDate = $state(""),
    notice = $state("");
  export function viewTitle() {
    return date === $today ? "Today" : date > $today ? "Forecast" : "Past day";
  }
  const d = $derived($timeline(date)),
    phase = $derived(d.phase),
    tags = $derived($data.checkIns[$today] ?? []),
    win = $derived($stats.nextPeriodWindow);
  const last = $derived($data.logs[0]),
    open = $derived(last && !last.endDate && last.note !== "end unknown");
  const late = $derived(
    last && diffDays($today, last.startDate) >= $stats.averageCycleLength,
  );
  function log() {
    const iso = logDate || $today;
    if (open) {
      if (iso < last.startDate) return;
      $data.logPeriodEnd(last.id, iso);
    } else {
      if (last && iso <= (last.endDate || last.startDate)) return;
      $data.logPeriodStart(iso);
    }
    notice = "Saved · " + formatShort(iso);
    logDate = "";
  }
</script>

<div class="stack">
  {#if last}
    <div class="hero stack">
      <div class="row summary">
        <strong>{$data.settings.name}</strong><span
          >{format(parseISO(date), "EEE, MMM d, yyyy")}</span
        >
      </div>
      {#if phase}
        <Ring
          {date}
          select={(iso) => (focus = iso === $today ? "" : iso)}
          tip={() => (modal = "Care tip")}
        />
        <small class="hint"
          >{d.confirmed ? "Logged" : "Estimated"} · Drag the ring or tap the shape
          for a tip</small
        >
      {:else}<h2>Before first record</h2>{/if}
      <div class="graph">
        <Chart bind:date={() => date, (v) => (focus = v === $today ? "" : v)} />
        <small class="note"
          >◆ Symptoms · Hollow marks are estimates.<br />Hormones are
          illustrative.</small
        >
      </div>
      <button
        class="primary"
        onclick={() => {
          pick = date > $today ? date : shiftIso($today, 1);
          modal = "Predict the future";
        }}><CalendarDays />Predict the future</button
      >
    </div>
  {:else}<section class="card">
      <h2>Start tracking</h2>
      <p>
        Choose the first day of {$personal ? "your" : "her"} last period to see estimates.
      </p>
    </section>{/if}
  {#if date === $today}
    {#if late}<small
        >Past the expected start. Phase assumes a new cycle began on schedule.</small
      >{/if}
    <button onclick={() => (modal = "Daily check-in")}
      ><Plus />{tags.length ? "Edit daily check-in" : "Daily check-in"}</button
    >
    {#if tags.length}<strong>{tags.join(" · ")}</strong>{/if}
    {#if d.ratings < minimumRatings}<small
        >Mood forecast · {d.ratings} of {minimumRatings} ratings</small
      >{/if}
    <div class="row log">
      <button
        onclick={() => {
          pick = logDate || $today;
          modal = "Log date";
        }}><CalendarDays />{logDate ? formatShort(logDate) : "Today"}</button
      >
      <button
        class="primary"
        onclick={log}
        disabled={!!last &&
          (open
            ? (logDate || $today) < last.startDate
            : (logDate || $today) <= (last.endDate || last.startDate))}
        ><Droplet />{open ? "Bleeding stopped" : "Period started"}</button
      >
    </div>
    {#if notice && $data.saveStatus === "saved"}<small role="status"
        >{notice}</small
      >{/if}
  {:else}
    <button class="link" onclick={() => (focus = "")}
      ><Undo2 />Back to today</button
    >
    {#if date > $today && phase}<section class="card">
        <h2>How {$personal ? "you" : "she"} might feel</h2>
        <strong
          >{d.level === null
            ? "No mood estimate yet"
            : "Estimated mood · " + moods[Math.round(d.level)]}</strong
        >
        <small
          >{d.level === null
            ? d.ratings + " of " + minimumRatings + " mood ratings"
            : d.ratings + " ratings · " + d.count + " in this phase"}</small
        >
        {#if d.likely.length}<p>Often reported · {d.likely.join(", ")}</p>{/if}
        <small
          >{$stats.isIrregular ||
          late ||
          diffDays(date, last.startDate) >= $stats.averageCycleLength
            ? "Timing is especially uncertain. Future cycles can shift."
            : "Phase timing is approximate."}</small
        >
      </section>
    {:else if d.tags.length}<p>{d.tags.join(" · ")}</p>{/if}
  {/if}
  {#if phase}<section class="card">
      <h3>
        {$personal ? "Self-care" : "How to help"}
        {date === $today ? "today" : "· " + formatShort(date)}
      </h3>
      <p>
        {$personal
          ? personalCare[PHASE_KEY[phase]][0]
          : (d.advice ?? PH[PHASE_KEY[phase]][3])}
      </p>
      {#if d.nextPhase && d.daysUntilNextPhase}<hr />
        <span
          >{PHASE_META[d.nextPhase].label} phase around {formatShort(
            shiftIso(date, d.daysUntilNextPhase),
          )}</span
        >{/if}
      {#if win && date <= win.end}<small
          >Estimated next period · {formatShort(win.start)} – {formatShort(
            win.end,
          )}</small
        >{/if}
    </section>{/if}
  <button class="link" onclick={history}>Manage past periods</button>
</div>
{#if modal}
  <Sheet title={modal} close={() => (modal = "")}>
    {#if modal === "Care tip" && phase}
      <h2>
        {$personal
          ? personalCare[PHASE_KEY[phase]][0]
          : (d.advice ?? PH[PHASE_KEY[phase]][3])}
      </h2>
      <p>
        {$personal
          ? personalCare[PHASE_KEY[phase]][1]
          : PHASE_META[phase].partner.gesture}
      </p>
      <button class="primary" onclick={() => (modal = "")}>Done</button>
    {:else if modal === "Daily check-in"}
      <p>
        {$personal
          ? "Choose what you noticed."
          : "Only record what she shared."} Tap again to clear.
      </p>
      <strong>How did {$personal ? "you" : "she"} feel?</strong>
      <div class="chips moods">
        {#each moods as m, i}<button
            aria-pressed={tags.includes(moodTag(i))}
            class={{ chosen: tags.includes(moodTag(i)) }}
            onclick={() => $data.toggleCheckIn($today, moodTag(i))}>{m}</button
          >{/each}
      </div>
      <strong>{phase ? PHASE_META[phase].label + " · " : ""}Symptoms</strong>
      <div class="chips">
        {#each [...new Set( ["No symptoms", ...(phase ? symptoms[phase] : []), ...(more || !phase ? [...Object.values(symptoms).flat(), "Feeling good"] : []), ...tags.filter((t) => !t.startsWith("Mood · "))] )] as t}<button
            aria-pressed={tags.includes(t)}
            class={{ chosen: tags.includes(t) }}
            onclick={() => $data.toggleCheckIn($today, t)}>{t}</button
          >{/each}
      </div>
      <button class="link" onclick={() => (more = !more)}
        >{more ? "Fewer" : "More"} symptoms</button
      >
      <form
        class="row"
        onsubmit={(e) => {
          e.preventDefault();
          if (tag.trim() && !tags.includes(tag.trim()))
            $data.toggleCheckIn($today, tag.trim());
          tag = "";
        }}
      >
        <input
          aria-label="Another feeling"
          placeholder="Another feeling"
          maxlength="70"
          bind:value={tag}
        /><button class="icon secondary" aria-label="Add feeling"
          ><Plus /></button
        >
      </form>
      <button class="primary" onclick={() => (modal = "")}>Done</button>
    {:else}
      <form
        class="stack"
        onsubmit={(e) => {
          e.preventDefault();
          if (modal === "Log date") logDate = pick;
          else focus = pick;
          modal = "";
        }}
      >
        <DateField
          label={modal === "Log date" ? "Which day?" : "Choose a future date"}
          required
          min={modal === "Log date"
            ? open
              ? last.startDate
              : undefined
            : shiftIso($today, 1)}
          max={modal === "Log date" ? $today : "9999-12-31"}
          bind:value={pick}
        />
        <button class="primary"
          >{modal === "Log date" ? "Use date" : "See forecast"}</button
        >
      </form>
    {/if}
  </Sheet>
{/if}

<style>
  .moods {
    display: grid;
    grid-template-columns: 1.35fr repeat(4, 1fr);
    gap: 5px;
  }
  .moods button {
    padding-inline: 2px;
    font-size: 0.875rem;
  }
  @media (max-width: 22rem) {
    .moods {
      grid-template-columns: repeat(3, 1fr);
    }
  }
  .hero {
    gap: 9px;
  }
  .summary {
    font-size: 16px;
    overflow-wrap: anywhere;
  }
  .summary span {
    color: var(--muted);
    flex: none;
    font-size: 15px;
  }
  .hint {
    text-align: center;
    font-size: 13px;
  }
  .graph {
    background: var(--card);
    border-radius: 19px;
    padding: 8px 0 11px;
    overflow: hidden;
  }
  .note {
    display: block;
    font-size: 13px;
    line-height: 1.45;
    padding: 6px 14px 0;
  }
  .log button {
    padding-inline: 10px;
    font-size: 15px;
  }
  .log .primary {
    flex: 1;
  }
  @media (max-height: 740px) {
    .hero {
      gap: 6px;
    }
    .graph {
      padding: 4px 0 7px;
    }
    .hero .primary {
      min-height: 46px;
    }
  }
</style>
