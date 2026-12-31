<script lang="ts">
  import { Check, Plus, X } from "@lucide/svelte";
  import { today, data, timeline } from "./lib/state";
  import PartnerNote from "./PartnerNote.svelte";
  import { personal } from "./lib/state";
  import { PH, SY, personalCare } from "./content";
  import { PHASE_KEY } from "./constants/palette";
  import { PHASE_META } from "./constants/theme";
  let text = $state("");
  const day = $derived($timeline($today)),
    key = $derived(day.phase ? PHASE_KEY[day.phase] : null);
  const custom = $derived($data.care.custom);
  const tasks = $derived([
    ...new Set([
      ...($personal
        ? [
            ...(key ? personalCare[key].slice(1) : ["Make time for myself"]),
            "Ask how my partner is doing",
          ]
        : key
          ? PH[key][4]
          : ["Ask what would help", "Offer to handle dinner"]),
      ...custom,
    ]),
  ]);
  const done = $derived(
    $data.care.day === $today
      ? $data.care.done.filter((t) => tasks.includes(t))
      : [],
  );
  function update(list: string[], items = custom) {
    $data.setCare({ day: $today, done: list, custom: items });
  }
</script>

<div class="stack">
  <small
    >{day.phase ? PHASE_META[day.phase].label + " · " : ""}{$personal
      ? "Time for you"
      : day.advice
        ? "Based on her check-in"
        : "Today’s idea"}</small
  >
  <h2>
    {$personal
      ? key
        ? personalCare[key][0]
        : "What would make today easier?"
      : (day.advice ?? (key ? PH[key][3] : "Check in before making plans."))}
  </h2>
  <section class="card">
    <h3>Your checklist · {done.length} of {tasks.length}</h3>
    <progress value={done.length} max={tasks.length}></progress>
    {#each tasks as task}<div class="row">
        <button
          class="task"
          aria-pressed={done.includes(task)}
          onclick={() =>
            update(
              done.includes(task)
                ? done.filter((t) => t !== task)
                : [...done, task],
            )}
          ><span
            >{#if done.includes(task)}<Check />{/if}</span
          >{task}</button
        >{#if custom.includes(task)}<button
            class="icon"
            aria-label={"Remove " + task}
            onclick={() =>
              update(
                done.filter((t) => t !== task),
                custom.filter((t) => t !== task),
              )}><X /></button
          >{/if}
      </div>{/each}
  </section>
  <PartnerNote self={$personal} />
  <h3>{$personal ? "My preferences" : "Her preferences"}</h3>
  <small>Custom ideas stay on the list. Checks reset each day.</small>
  <form
    class="row"
    onsubmit={(e) => {
      e.preventDefault();
      if (text.trim() && !tasks.includes(text.trim()))
        update(done, [...custom, text.trim()]);
      text = "";
    }}
  >
    <input
      bind:value={text}
      placeholder="A favorite activity"
      aria-label="A favorite activity"
      maxlength="90"
    /><button class="icon" aria-label="Add activity"><Plus /></button>
  </form>
  {#if key}<section class="card">
      {#each ["Food", "Movement", "Rest"] as label, i}<div class="row">
          <strong>{label}</strong><span>{SY[key][i]}</span>
        </div>{/each}
    </section>{/if}
</div>

<style>
  .task {
    padding: 0;
    text-align: left;
    gap: 12px;
  }
  .task span {
    border: 1px solid var(--muted);
    border-radius: 50%;
    width: 25px;
    height: 25px;
    flex: none;
    display: grid;
    place-items: center;
  }
  .task[aria-pressed="true"] {
    color: var(--muted);
    text-decoration: line-through;
  }
  progress {
    width: 100%;
    height: 9px;
    appearance: none;
    border: none;
    overflow: hidden;
    border-radius: 8px;
    background: var(--soft);
  }
  progress::-webkit-progress-bar {
    background: var(--soft);
  }
  progress::-webkit-progress-value {
    background: var(--accent);
    border-radius: 8px;
    transition: width 0.28s ease;
  }
  progress::-moz-progress-bar {
    background: var(--accent);
  }
  .task[aria-pressed="true"] span {
    background: var(--accent);
    color: var(--card);
    border-color: transparent;
    animation: check 0.24s ease-out;
  }
  @keyframes check {
    50% {
      transform: scale(1.12);
    }
  }
  .card .row + .row {
    border-top: 1px solid var(--soft);
    padding-top: 6px;
  }
  .card strong {
    min-width: 90px;
  }
  .card .row {
    justify-content: flex-start;
  }
  .task {
    font-weight: 550;
    text-align: left;
    flex: 1;
    justify-content: flex-start;
  }
</style>
