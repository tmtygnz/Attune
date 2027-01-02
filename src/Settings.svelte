<script lang="ts">
  import SettingsGroup from "./SettingsGroup.svelte";
  import { CalendarDays, MessageCircle, Download, Database } from "@lucide/svelte";
  import { enabled, updates, checkUpdates, checkingUpdate, updateReady, installedBuild, applyUpdate, restarting } from "./lib/updates";
  import Together from "./Together.svelte";
  import GuideModel from "./GuideModel.svelte";
  import { link, sharedGuide, call } from "./lib/partners";
  import Roles from "./Roles.svelte";
  import Account from "./Account.svelte";
  import { disconnect, imports } from "./lib/cloud";
  import { untrack } from "svelte";
  import { Capacitor } from "@capacitor/core";
  import { data } from "./lib/state";
  import { parseData, snapshot } from "./lib/backup";
  import { readAccess, saveAccess, readKey, storeKey } from "./lib/credentials";
  import Sheet from "./Sheet.svelte";
  let later = $state(false);
  let { guideOpen, restoreOnly, finish }: { guideOpen: boolean; restoreOnly: boolean; finish: () => void } =
    $props();
  let name = $state(""),
    length = $state(28),
    duration = $state(5),
    irregular = $state(false);
  let key = $state(""),
    saved = $state(false),
    access = $state(false),
    busy = $state(true),
    message = $state(""),
    profile = $state(""),
    modal = $state(""),
    raw = $state(""),
    review = $state(""),
    error = $state("");
  $effect(() => {
    void $imports;
    const s = untrack(() => $data.settings);
    name = s.name;
    length = s.defaultCycleLength;
    duration = s.defaultPeriodLength;
    irregular = s.irregularMarked;
    void execute(async () => {
      access = await readAccess();
      saved = !!(await readKey());
    });
  });
  async function execute(work: () => Promise<void>) {
    busy = true;
    message = "";
    try {
      await work();
    } catch {
      message = "Couldn’t update secure settings. Try again.";
    } finally {
      busy = false;
    }
  }
  let shared = $derived(!!$link && $sharedGuide === $link);
  function share(remove = false) {
    const pair = $link;
    const entered = key.trim();
    if (!pair) return;
    void execute(async () => {
      const value = remove ? null : entered || (await readKey());
      if (!remove && (!value || !/^sk-or-[a-zA-Z0-9_-]{1,500}$/.test(value))) {
        message = "Enter a valid OpenRouter key.";
        return;
      }
      await call("guideKey", { link: pair, remove, key: value });
      key = "";
      message = remove ? "Shared key removed." : "Shared key saved.";
    });
  }
  function save() {
    $data.updateSettings({
      name: name.trim(),
      defaultCycleLength: length,
      defaultPeriodLength: duration,
      irregularMarked: irregular,
    });
    profile = "Changes saved.";
  }
  function restore() {
    try {
      const backup = parseData(raw, true);
      if (!review) {
        review =
          backup.settings.name +
          " · " +
          backup.logs.length +
          " periods · " +
          Object.keys(backup.checkIns).length +
          " check-ins";
        return;
      }
      void execute(async () => {
        await saveAccess(false);
        $data.restore(raw);
        finish();
      });
    } catch {
      error = "Invalid backup. Paste the complete Attune export.";
    }
  }
</script>

<div class="stack">
  {#if !restoreOnly}
    {#if $updateReady && !later}
      <section class="card" aria-label="Update ready">
        <h3>A little upgrade is ready</h3>
        <p>I’ve been working on myself. Again.</p>
        {@render restart()}
        <button class="link" disabled={$restarting} onclick={() => later = true}>Later</button>
      </section>
    {/if}
    <Account />
    <Together />
    <SettingsGroup title="Cycle & profile" icon={CalendarDays}>
      {#if !$link}<Roles compact />{/if}
    <form
      class="card"
      onsubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <label
        >{$data.settings.role === "self" ? "Your name" : "Her name"}<input
          required
          maxlength="40"
          bind:value={name}
        /></label
      >
      <label
        >Typical cycle length in days<input
          required
          type="number"
          min="18"
          max="60"
          bind:value={length}
        /></label
      >
      <label
        >Typical period length in days<input
          required
          type="number"
          min="1"
          max="14"
          bind:value={duration}
        /></label
      >
      <label class="switch-row"
        >Irregular cycles<input
          type="checkbox"
          role="switch"
          bind:checked={irregular}
        /></label
      >
      <button class="primary" disabled={!name.trim()}>Save changes</button>
      {#if profile && $data.saveStatus === "saved"}<small>{profile}</small>{/if}
    </form>
    </SettingsGroup>
    <label class="card switch-row"
      >Dark mode<input
        type="checkbox"
        role="switch"
        checked={$data.theme === "dark"}
        onchange={(e) =>
          $data.setTheme(e.currentTarget.checked ? "dark" : "light")}
      /></label
    >
    <SettingsGroup title="Guide" icon={MessageCircle} initial={guideOpen}>
    <section class="card">
      <h3>OpenRouter Free</h3>
      <GuideModel />
      <small
        >{Capacitor.isNativePlatform()
          ? "Your personal key stays in secure device storage."
          : "Your personal key stays in memory until reload."} OpenRouter and its
        model provider receive your messages.</small
      >
      <label class="switch-row"
        >Guide record access<input
          type="checkbox"
          role="switch"
          checked={access}
          disabled={busy}
          onchange={(e) => {
            const value = e.currentTarget.checked;
            e.currentTarget.checked = access;
            void execute(async () => {
              await saveAccess(value);
              access = value;
            });
          }}
        /></label
      >
      <small
        >Only share records with permission. Each message includes up to 12
        periods, 60 check-ins including custom entries, and fresh predictions
        until you turn this off.</small
      >
      <input
        type="password"
        autocomplete="off"
        aria-label="OpenRouter API key"
        placeholder={saved
          ? "Key saved · paste to replace"
          : "OpenRouter API key"}
        bind:value={key}
      />
      {#if $link}
        <small
          >{shared
            ? "Shared key active for both partners. It takes priority over personal keys."
            : "Share a key to let both partners use Guide."} Shared keys are encrypted
          in Firestore. Chats pass through Attune's server and are not saved there.
          Either partner can replace or remove the key. Unpairing deletes it.</small
        >
        {#if key.trim() || (saved && !shared)}
          <button class="primary" disabled={busy} onclick={() => share()}
            >{shared
              ? "Replace shared key"
              : key.trim()
                ? "Share key with partner"
                : "Share saved key with partner"}</button
          >
        {/if}
        {#if shared}<button
            class="secondary"
            disabled={busy}
            onclick={() => share(true)}>Remove shared key</button
          >{/if}
      {/if}
      {#if key.trim()}<button
          class="primary"
          disabled={busy}
          onclick={() => {
            const k = key.trim();
            if (!/^sk-or-\S+$/.test(k)) {
              message = "Enter a key beginning with sk-or-.";
              return;
            }
            void execute(async () => {
              await storeKey(k);
              saved = true;
              key = "";
              message = "Key saved.";
            });
          }}>{$link ? "Save on this device only" : "Save key"}</button
        >{/if}
      {#if saved}<button
          disabled={busy}
          class="secondary"
          onclick={() =>
            execute(async () => {
              await storeKey(null);
              saved = false;
              key = "";
              message = "Key removed.";
            })}>{$link ? "Remove personal key" : "Remove key"}</button
        >{/if}
      {#if message}<small role="status">{message}</small>{/if}
      <a
        class="button link"
        href="https://openrouter.ai/settings/keys"
        target="_blank"
        rel="noreferrer">Manage OpenRouter keys ↗</a
      >
    </section>
    </SettingsGroup>
    {#if enabled && (!$updateReady || later)}
      <SettingsGroup title="App updates" icon={Download} hint={$updateReady ? "Ready" : $installedBuild ? "Build " + $installedBuild : ""}>
        {#if $updateReady}
          {@render restart()}
        {:else}
          <p role="status">{$updates}</p>
          <button class="secondary" disabled={$checkingUpdate} onclick={checkUpdates}>Check for updates</button>
        {/if}
      </SettingsGroup>
    {/if}
    <SettingsGroup title="Data & privacy" icon={Database}>
    <section class="card">
      <h3>Data on this device</h3>
      <p>Backups include private records. Store them somewhere safe.</p>
      <button
        class="secondary"
        onclick={() => {
          raw = JSON.stringify({ version: 1, payload: snapshot($data) });
          modal = "Export backup";
          error = "";
        }}>Export backup</button
      >
      <button
        class="secondary"
        disabled={!!$link}
        onclick={() => {
          raw = "";
          review = "";
          error = "";
          modal = "Restore backup";
        }}>Restore backup</button
      >
    </section>
    {#if $link}<small>Disconnect before restoring or deleting data.</small
      >{/if}<button
      disabled={!!$link}
      class="danger"
      onclick={() => (modal = "Delete all data?")}>Delete all data</button
    >
    </SettingsGroup>
  {:else}{@render importForm()}{/if}
</div>
{#snippet restart()}
  <small role="status">{$updates} Save any edits first.</small>
  <button class="primary" disabled={$restarting || $data.saveStatus === "saving" || $data.saveStatus === "error"}
    onclick={applyUpdate}>{$restarting ? "Restarting…" : "Update now"}</button>
{/snippet}
{#snippet importForm()}
  <div class="stack">
    <p>
      Paste a version 1 Attune backup. Restoring replaces existing records and
      turns off Guide record access.
    </p>
    <textarea
      rows="6"
      aria-label="Paste backup"
      bind:value={raw}
      oninput={() => {
        review = "";
        error = "";
      }}
    ></textarea>
    {#if error || message}<p role="alert">{error || message}</p>{/if}
    {#if review}<b>{review}</b>{/if}
    <button
      disabled={!!$link || !raw.trim() || busy}
      class="primary"
      onclick={restore}>{review ? "Replace records" : "Review backup"}</button
    >
  </div>
{/snippet}
{#if modal}<Sheet title={modal} close={() => (modal = "")}>
    {#if modal === "Export backup"}
      <textarea
        aria-label="Backup"
        rows="6"
        readonly
        value={raw}
        onclick={(e) => e.currentTarget.select()}
      ></textarea>
      <button
        class="primary"
        onclick={async () => {
          try {
            await navigator.clipboard.writeText(raw);
            error = "Copied.";
          } catch {
            error = "Select the text and copy manually.";
          }
        }}>Copy backup</button
      >{#if error}<small>{error}</small>{/if}
    {:else if modal === "Restore backup"}{@render importForm()}
    {:else}<p>
        Delete periods, check-ins, preferences and the OpenRouter key from this
        device? This signs you out. Cloud records and exported backups stay
        separate.
      </p>
      <button class="secondary" onclick={() => (modal = "")}
        >Keep my data</button
      >
      <button
        class="danger"
        disabled={busy}
        onclick={() =>
          execute(async () => {
            await saveAccess(false);
            await storeKey(null);
            await disconnect();
            $data.resetAllData();
            finish();
          })}>Yes, delete</button
      >
      {#if message}<p>{message}</p>{/if}
    {/if}</Sheet
  >{/if}
