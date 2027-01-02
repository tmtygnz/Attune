<script lang="ts">
  import SettingsGroup from "./SettingsGroup.svelte";
  import { enabled, updateAlerts, toggleUpdateAlerts } from "./lib/updates";
  import { Link2, Bell, Check } from "@lucide/svelte";
  import { personal } from "./lib/state";
  import { sync, cloud } from "./lib/cloud";
  import {
    localAlerts,
    toggleDaily,
    call,
    link,
    push,
    notifications,
    androidPush,
  } from "./lib/partners";
  import { onDestroy } from "svelte";
  let { setup = false } = $props();
  let open = $state(false),
    code = $state(""),
    issued = $state(""),
    busy = $state(false),
    status = $state(""),
    confirm = $state(false);
  let alertError = $state("");
  let timer: ReturnType<typeof setTimeout>;
  onDestroy(() => clearTimeout(timer));
  const clean = $derived(code.replace(/[\s-]/g, "").toUpperCase());
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(issued);
      status = "Code copied.";
    } catch {
      status = "Press and hold the code to copy it.";
    }
  }
  async function run(action: string) {
    busy = true;
    status = "";
    try {
      alertError = "";
      if (action === "updates") return await toggleUpdateAlerts();
      if (action === "enable" || action === "daily") {
        if (action === "daily") await toggleDaily();
        else await notifications(!$push.enabled);
        return;
      }
      if (action === "invite" || action === "join") {
        await sync();
        if ($cloud.error || $cloud.conflict || $cloud.busy)
          throw Error("Finish syncing your records first.");
      }
      const result = await call(action, { code: clean, link: $link });
      clearTimeout(timer);
      issued = result.code || "";
      confirm = false;
      if (issued)
        timer = setTimeout(() => {
          issued = "";
          status = "Code expired. Create another to try again.";
        }, 600000);
      if (action === "join" || action === "unlink") {
        code = "";
        open = false;
        await sync();
      }
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Try again.";
      if (["updates", "enable", "daily"].includes(action)) alertError = reason;
      else status = reason;
    } finally {
      busy = false;
    }
  }
</script>

{#if setup}
  {#if !$link}{@render partner()}{/if}
{:else}
  <SettingsGroup title="Partner" icon={Link2} hint={$link ? "Linked" : ""}>
    {@render partner()}
  </SettingsGroup>
{/if}
{#snippet partner()}
  <section class="card together">
    {#if $link}
      <h3><Check /> Linked with your partner</h3>
      <small
        >Both of you can update this cycle. Disconnecting keeps the shared
        history with the cycle owner and restores the partner’s previous
        tracker.</small
      >
      {#if confirm}
        <button class="danger" disabled={busy} onclick={() => run("unlink")}
          >Disconnect now</button
        >
        <button class="secondary" onclick={() => (confirm = false)}
          >Stay linked</button
        >
      {:else}<button class="secondary" onclick={() => (confirm = true)}
          >Disconnect</button
        >{/if}
    {:else if setup && !open}
      <button class="secondary" onclick={() => (open = true)}
        ><Link2 /> I have an invite code</button
      >
    {:else}
      <h3>
        <Link2 />
        {setup || !$personal ? "Join my partner" : "Invite my partner"}
      </h3>
      <small
        >Both of you can see and edit the cycle owner’s name, periods, notes and
        check-ins. Forecasts update for both of you. Care preferences stay
        private.</small
      >
      {#if !setup && $personal}
        {#if issued}
          <output>{issued.match(/.{4}/g)?.join(" ")}</output><button
            class="primary"
            onclick={copyCode}>Copy invite code</button
          >
          <small
            >Share privately. Anyone with this code can join once within 10
            minutes.</small
          >
          <button
            class="secondary"
            onclick={() => run("cancel")}
            disabled={busy}>Cancel invite</button
          >
        {:else}<button
            class="secondary"
            onclick={() => run("invite")}
            disabled={busy}>Create invite code</button
          >{/if}
      {:else}
        <small
          >Your own tracker stays separate. Ask your partner for a code from
          Settings.</small
        >
        <input
          aria-label="Invite code"
          placeholder="Enter invite code"
          autocomplete="off"
          autocapitalize="characters"
          bind:value={code}
        />
        <button
          class="primary"
          disabled={busy || clean.length !== 16}
          onclick={() => run("join")}
          >{busy ? "Linking…" : "Link accounts"}</button
        >
      {/if}
    {/if}
    {#if status}<small role="status">{status}</small>{/if}
  </section>
{/snippet}
{#if !setup}
  <SettingsGroup title="Notifications" icon={Bell}>
    {#if androidPush}
      <small
        >Partner messages and optional forecasts may appear on your lock screen.</small
      >
      <label class="switch-row"
        >Partner messages<input
          role="switch"
          type="checkbox"
          disabled={busy}
          checked={$push.enabled}
          onchange={(e) => {
            e.currentTarget.checked = $push.enabled;
            void run("enable");
          }}
        /></label
      >
    {/if}{#if localAlerts}<label class="switch-row"
        >Morning mood forecast<input
          role="switch"
          type="checkbox"
          disabled={busy}
          checked={$push.daily}
          onchange={(e) => {
            e.currentTarget.checked = $push.daily;
            void run("daily");
          }}
        /></label
      >
      <small
        >Around 8 am local time, look ahead to today and the next two days. Open
        Attune weekly to renew alerts.</small
      >{/if}{#if localAlerts || androidPush}
      {#if enabled && localAlerts}
        <label class="switch-row">App update alerts<input type="checkbox" role="switch"
          disabled={busy} checked={$updateAlerts} onchange={(e) => {
            e.currentTarget.checked = $updateAlerts;
            void run("updates");
          }} /></label>
        <small>Get a notification after Attune updates on this phone.</small>
      {/if}
      {#if alertError || $push.message}<small role="status">{alertError || $push.message}</small>{/if}
    {:else}<small
        >Enable partner messages and morning forecasts in Settings on your
        Android phone.</small
      >{/if}
  </SettingsGroup>
{/if}

<style>
  h3 {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  output {
    display: block;
    text-align: center;
    font: 600 clamp(0.93rem, 4vw, 1.2rem) monospace;
    letter-spacing: 0.035em;
    padding: 18px 0;
    user-select: all;
    border-block: 1px solid color-mix(in srgb, currentColor 10%, transparent);
  }
  @media (prefers-reduced-motion: no-preference) {
    output,
    .together input {
      animation: arrive 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
  }
  @keyframes arrive {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
</style>
