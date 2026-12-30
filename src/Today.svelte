<script lang="ts">
  import { CalendarDays, Plus, Droplet, Undo2 } from "@lucide/svelte";
  import { format, parseISO } from "date-fns";
  import { today, timeline, stats, data } from "./lib/state";
  import { formatShort, shiftIso, diffDays } from "./lib/cycleEngine";
  import { moodTag, moods, symptoms, minimumRatings } from "./lib/timeline";
  import { PHASE_META } from "./constants/theme";
  import { PHASE_COLORS, PHASE_KEY } from "./constants/palette";
  import { PH } from "./content";
  import Chart from "./Chart.svelte";
  import Face from "./Face.svelte";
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
    <div
      class="hero stack"
      style:--phase={phase ? PHASE_COLORS[phase] : "var(--soft)"}
    >
      <div class="row summary">
        <div>
          <small
            >{$data.settings.name} · {format(
              parseISO(date),
              "EEE, MMM d, yyyy",
            )}</small
          >
          <div class="day">{d.cycleDay ? "Day " + d.cycleDay : "No data"}</div>
          <strong
            >{phase
              ? PHASE_META[phase].label +
                (d.confirmed ? " · Logged" : " · Estimated")
              : "Before first record"}</strong
          >
        </div>
        {#if phase}<Face color={PHASE_COLORS[phase]} />{/if}
      </div>
      <Chart bind:date={() => date, (v) => (focus = v === $today ? "" : v)} />
      <small class="note"
        >◆ Symptoms · Hollow marks are estimates.<br />Hormones are
        illustrative.</small
      >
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
      <p>Choose the first day of her last period to see estimates.</p>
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
        <h2>How she might feel</h2>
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
        How to help {date === $today ? "today" : "· " + formatShort(date)}
      </h3>
      <p>{d.advice ?? PH[PHASE_KEY[phase]][3]}</p>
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
    {#if modal === "Daily check-in"}
      <p>Only record what she shared. Tap again to clear.</p>
      <strong>How did she feel?</strong>
      <div class="chips">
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
        <label
          >{modal === "Log date" ? "Which day?" : "Choose a future date"}<input
            type="date"
            required
            min={modal === "Log date"
              ? open
                ? last.startDate
                : undefined
              : shiftIso($today, 1)}
            max={modal === "Log date" ? $today : "9999-12-31"}
            bind:value={pick}
          /></label
        >
        <button class="primary"
          >{modal === "Log date" ? "Use date" : "See forecast"}</button
        >
      </form>
    {/if}
  </Sheet>
{/if}

<style>
  .hero {
    background: color-mix(in srgb, var(--phase) 17%, transparent);
    padding: 16px 0 12px;
    border-radius: 29px;
    gap: 10px;
  }
  .summary,
  .note {
    padding: 0 16px;
    overflow-wrap: anywhere;
  }
  .day {
    font-size: 38px;
    letter-spacing: -0.05em;
    font-weight: 950;
    line-height: 1.2;
  }
  .hero button {
    margin: 0 12px;
  }
  .log button {
    padding-inline: 10px;
    font-size: 15px;
  }
  .log .primary {
    flex: 1;
  }
</style>
