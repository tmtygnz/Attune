<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import { X } from "@lucide/svelte";
  let {
    title,
    close,
    children,
  }: { title: string; close: () => void; children: Snippet } = $props();
  let modal: HTMLDialogElement;
  onMount(() => {
    modal.showModal();
    return () => modal.close();
  });
</script>

<dialog
  bind:this={modal}
  aria-label={title}
  oncancel={close}
  onclick={(e) => {
    if (e.target === modal) close();
  }}
>
  <section class="stack">
    <div class="row">
      <h2>{title}</h2>
      <button type="button" class="icon" aria-label="Close" onclick={close}><X /></button>
    </div>
    {@render children()}
  </section>
</dialog>
