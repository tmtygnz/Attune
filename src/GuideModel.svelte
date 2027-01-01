<script lang="ts">
  import { onMount } from "svelte";
  import { automatic, freeModel } from "./lib/models";
  import { readModel, saveModel } from "./lib/credentials";
  let selected = $state(automatic),
    models = $state<string[]>([]),
    status = $state("Loading free models…");
  onMount(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        selected = await readModel();
        const res = await fetch("https://openrouter.ai/api/v1/models", {
          signal: controller.signal,
        });
        const { data } = await res.json();
        models = data
          .map((m: { id: string }) => m.id)
          .filter((id: string) => freeModel(id) && id !== automatic)
          .sort();
        status = models.length ? "" : "No other free models available.";
      } catch {
        status =
          "Couldn’t load free models. Automatic routing is still available.";
      }
    })();
    return () => controller.abort();
  });
</script>

<label
  >Guide model
  <select
    value={selected}
    onchange={async (e) => {
      const value = e.currentTarget.value;
      try {
        await saveModel(value);
        selected = value;
      } catch {
        status = "Couldn’t save the model.";
      }
    }}
  >
    <option value={automatic}>Automatic · Free</option>
    {#if selected !== automatic && !models.includes(selected)}<option
        value={selected}>{selected}</option
      >{/if}
    {#each models as id}<option value={id}>{id.replace(":free", "")}</option
      >{/each}
  </select>
</label>
<small
  >{status || "Free models only. Your choice applies on this device."}</small
>

<style>
  select {
    display: block;
    width: 100%;
    min-width: 0;
    max-width: 100%;
    margin-top: 8px;
    padding: 12px;
    border-radius: 12px;
    font: inherit;
    color: inherit;
    background: transparent;
    border: 1px solid currentColor;
  }
  option {
    color: CanvasText;
    background: Canvas;
  }
</style>
