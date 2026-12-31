<script lang="ts">
  import { PHASE_META } from "./constants/theme";
  import { Plus } from "@lucide/svelte";
  import { format, parseISO } from "date-fns";
  import { data, today, personal, timeline } from "./lib/state";
  import { moodTag, moods, symptoms } from "./lib/timeline";
  import Sheet from "./Sheet.svelte";

  let { date }: { date: string } = $props();
  let editing = $state("");
  let more = $state(false);
  let tag = $state("");
  const phase = $derived($timeline(editing || date).phase);
  const tags = $derived($data.checkIns[editing || date] ?? []);
  function close() {
    editing = "";
    more = false;
    tag = "";
  }
</script>

{#if date <= $today}
  <button onclick={() => (editing = date)}>
    <Plus />{tags.length ? "Edit daily check-in" : "Daily check-in"}
  </button>
{/if}
{#if editing}
  <Sheet title="Daily check-in" {close}>
    <strong>{format(parseISO(editing), "EEEE, MMM d, yyyy")}</strong>
    <p>
      {$personal ? "Choose what you noticed." : "Only record what she shared."} Tap
      again to clear.
    </p>
    <strong>How did {$personal ? "you" : "she"} feel?</strong>
    <div class="chips moods">
      {#each moods as m, i}<button
          aria-pressed={tags.includes(moodTag(i))}
          class={{ chosen: tags.includes(moodTag(i)) }}
          onclick={() => $data.toggleCheckIn(editing, moodTag(i))}>{m}</button
        >{/each}
    </div>
    <strong>{phase ? PHASE_META[phase].label + " · " : ""}Symptoms</strong>
    <div class="chips">
      {#each [...new Set( ["No symptoms", ...(phase ? symptoms[phase] : []), ...(more || !phase ? [...Object.values(symptoms).flat(), "Feeling good"] : []), ...tags.filter((t) => !t.startsWith("Mood · "))] )] as t}<button
          aria-pressed={tags.includes(t)}
          class={{ chosen: tags.includes(t) }}
          onclick={() => $data.toggleCheckIn(editing, t)}>{t}</button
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
          $data.toggleCheckIn(editing, tag.trim());
        tag = "";
      }}
    >
      <input
        aria-label="Another feeling"
        placeholder="Another feeling"
        maxlength="70"
        bind:value={tag}
      /><button class="icon secondary" aria-label="Add feeling"><Plus /></button
      >
    </form>
    <button class="primary" onclick={close}>Done</button>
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
</style>
