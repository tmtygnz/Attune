<script lang="ts">
  import { Cloud, CloudCheck, ChevronRight, CloudOff } from "@lucide/svelte";
  import Sheet from "./Sheet.svelte";
  import { cloud, configured, login, sync, disconnect } from "./lib/cloud";
  let { setup = false }: { setup?: boolean } = $props();
  let open = $state(false),
    email = $state(""),
    password = $state(""),
    mode = $state<"login" | "create" | "reset">("login");
  let issue = $state("");
  function close() {
    open = false;
    password = "";
    issue = "";
  }
  async function submit(e: SubmitEvent) {
    e.preventDefault();
    issue = "";
    await login(email.trim(), password, mode);
    password = "";
    if ($cloud.email && !$cloud.error && !$cloud.conflict) close();
  }
</script>

<button
  class={["account", { setup }]}
  type="button"
  onclick={() => {
    mode = "login";
    open = true;
  }}
>
  {#if $cloud.error || $cloud.conflict}<CloudOff
    />{:else if $cloud.email}<CloudCheck />{:else}<Cloud />{/if}
  <span
    >{$cloud.email ? "Account & sync" : "Sign in to sync"}
    {#if $cloud.email || !setup || !configured}<small
        >{!configured
          ? "Unavailable in this build"
          : $cloud.conflict
            ? "Choose which records to keep"
            : $cloud.error
              ? "Sync paused"
              : $cloud.busy
                ? "Syncing…"
                : $cloud.email || "Optional · Keep devices up to date"}</small
      >{/if}</span
  >
  <ChevronRight />
</button>
{#if open}
  <Sheet
    title={$cloud.email
      ? "Account & sync"
      : mode === "reset"
        ? "Reset password"
        : mode === "create"
          ? "Create account"
          : "Sign in to sync"}
    {close}
  >
    {#if !configured}
      <p>
        Cloud sync isn’t set up in this build. You can still use Attune on this
        device and export a backup in Settings.
      </p>
      <button class="primary" onclick={close}>Continue on this device</button>
    {:else if $cloud.email}
      <strong>{$cloud.email}</strong>
      {#if $cloud.conflict}
        <p>
          Your device and account have different records. Sync is paused. The
          copy you choose will replace the other one.
        </p>
        <small
          >Export a backup in Settings first if you need to keep both.</small
        >
        <button disabled={$cloud.busy} onclick={() => sync("pull")}
          >Replace device records with cloud copy</button
        >
        <button disabled={$cloud.busy} onclick={() => sync("push")}
          >Replace cloud records with device copy</button
        >
      {:else}
        <p role="status">{$cloud.busy ? "Syncing…" : $cloud.message}</p>
        <button class="primary" disabled={$cloud.busy} onclick={() => sync()}
          >Sync now</button
        >
      {/if}
      <small
        >Signing out stops sync. Records stay on this device and in your
        account.</small
      >
      <button
        disabled={$cloud.busy}
        onclick={async () => {
          try {
            await disconnect();
            close();
          } catch {
            issue = "Couldn’t sign out. Try again.";
          }
        }}>Sign out</button
      >
    {:else}
      {#if mode !== "reset"}
        <p>Keep your records in sync across devices.</p>
        <small
          >Only with her permission. Signing in syncs her name, periods,
          check-ins, care list and preferences to your Firebase account. Your
          Guide key and chats stay here.</small
        >
      {/if}
      <form class="stack" onsubmit={submit}>
        <label
          >Email<input
            required
            type="email"
            autocomplete="email"
            bind:value={email}
            placeholder="you@example.com"
          /></label
        >
        {#if mode !== "reset"}
          <label
            >Password<input
              required
              type="password"
              minlength={mode === "create" ? 8 : 1}
              autocomplete={mode === "create"
                ? "new-password"
                : "current-password"}
              placeholder={mode === "create"
                ? "At least 8 characters"
                : "Password"}
              bind:value={password}
            /></label
          >
        {/if}
        <button class="primary" disabled={$cloud.busy}
          >{$cloud.busy
            ? "Connecting…"
            : mode === "login"
              ? "Sign in & sync"
              : mode === "reset"
                ? "Send reset link"
                : "Create account & sync"}</button
        >
      </form>
      {#if $cloud.message}<p role="status">{$cloud.message}</p>{/if}
      <div class="row">
        <button
          class="link"
          disabled={$cloud.busy}
          onclick={() => {
            mode = mode === "login" ? "create" : "login";
            password = "";
          }}>{mode === "login" ? "Create account" : "Back to sign in"}</button
        >
        {#if mode === "login"}<button
            class="link"
            disabled={$cloud.busy}
            onclick={() => {
              mode = "reset";
              password = "";
            }}>Forgot password?</button
          >{/if}
      </div>
    {/if}
    {#if issue || $cloud.error}<p role="alert">{issue || $cloud.error}</p>{/if}
  </Sheet>
{/if}

<style>
  .account {
    width: 100%;
    text-align: left;
    gap: 12px;
    padding: 15px 18px;
    border-radius: 17px;
    color: var(--accent);
  }
  .account span {
    flex: 1;
    min-width: 0;
  }
  .account small {
    display: block;
    font-weight: 500;
    margin-top: 2px;
  }
  .account.setup {
    background: var(--card);
    padding-block: 13px;
  }
  .row .link {
    padding-inline: 0;
    font-size: 15px;
  }
  strong {
    overflow-wrap: anywhere;
  }
</style>
