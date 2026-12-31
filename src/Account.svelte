<script lang="ts">
  import {
    CircleAlert,
    Cloud,
    CloudCheck,
    ChevronRight,
    CloudOff,
    Eye,
    EyeOff,
  } from "@lucide/svelte";
  import Sheet from "./Sheet.svelte";
  let name = $state(""),
    reveal = $state(false),
    attempts = $state(0);
  function changeMode(next: "login" | "create" | "reset") {
    mode = next;
    password = "";
    reveal = false;
    attempts = 0;
    cloud.update((s) => ({ ...s, error: "", message: "" }));
  }
  import { cloud, configured, login, sync, disconnect } from "./lib/cloud";
  let { setup = false }: { setup?: boolean } = $props();
  let open = $state(false),
    email = $state(""),
    password = $state(""),
    mode = $state<"login" | "create" | "reset">("login");
  let issue = $state("");
  const errorTitle = $derived(
    mode === "create"
      ? "Couldn’t create your account"
      : mode === "reset"
        ? "Couldn’t send the reset link"
        : "Couldn’t sign in",
  );
  function close() {
    open = false;
    password = "";
    issue = "";
    attempts = 0;
  }
  async function submit(e: SubmitEvent) {
    e.preventDefault();
    issue = "";
    await login(email.trim(), password, mode, name.trim());
    password = "";
    if ($cloud.error) {
      reveal = false;
      attempts++;
    }
    if ($cloud.email && !$cloud.error && !$cloud.conflict) close();
  }
</script>

{#snippet alert(title: string, message: string, repeat = false)}
  <div
    class={{ alert: true, repeat }}
    role="alert"
    aria-atomic="true"
  >
    <CircleAlert size={20} strokeWidth={2.2} aria-hidden="true" />
    <span class="alert-copy">
      <strong>{title}</strong>
      <span>{message}</span>
    </span>
  </div>
{/snippet}

{#if setup}
  <section class="welcome stack">
    <h1>Attune</h1>
    <h2>
      {mode === "reset"
        ? "Reset password"
        : mode === "create"
          ? "Create account"
          : "Sign in to continue"}
    </h2>

    {#if !configured}
      {@render alert(
        "Sign-in isn’t configured",
        "Firebase is missing from this build. Add the three Firebase web variables and rebuild to sign in.",
      )}
    {:else}
      <p>
        {mode === "reset"
          ? "Enter your email to get a reset link."
          : "Support your partner through her cycle, or track your own."}
      </p>
      <form class="stack" onsubmit={submit}>
        {#if mode === "create"}<label
            >Your name<input
              required
              maxlength="40"
              autocomplete="name"
              bind:value={name}
              placeholder="First name or nickname"
            /></label
          >{/if}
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
          <div class="password">
            <label
              >Password<input
                id="account-password"
                required
                type={reveal ? "text" : "password"}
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
            <button
              type="button"
              class="icon"
              aria-label={reveal ? "Hide password" : "Show password"}
              onclick={() => (reveal = !reveal)}
              >{#if reveal}<EyeOff />{:else}<Eye />{/if}</button
            >
          </div>{/if}
        {#if $cloud.error}
          {#key `${attempts}:${$cloud.error}`}
            {@render alert(errorTitle, $cloud.error, attempts > 1)}
          {/key}
        {/if}
        <button
          class="primary"
          disabled={$cloud.busy || (mode === "create" && !name.trim())}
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
            changeMode(mode === "login" ? "create" : "login");
            password = "";
          }}>{mode === "login" ? "Create account" : "Back to sign in"}</button
        >
        {#if mode === "login"}<button
            class="link"
            disabled={$cloud.busy}
            onclick={() => {
              changeMode("reset");
              password = "";
            }}>Forgot password?</button
          >{/if}
      </div>
      {#if mode !== "reset"}<small class="privacy"
          >Names, cycle records, check-ins and preferences sync across devices.
          Only save what she agrees to share.</small
        >{/if}
    {/if}
  </section>
{:else}
  <button
    class="account"
    type="button"
    onclick={() => {
      mode = "login";
      open = true;
    }}
  >
    {#if $cloud.error || $cloud.conflict}<CloudOff
      />{:else if $cloud.email}<CloudCheck />{:else}<Cloud />{/if}
    <span
      >Account & sync<small
        >{$cloud.conflict
          ? "Choose which records to keep"
          : $cloud.error
            ? "Sync paused"
            : $cloud.busy
              ? "Syncing…"
              : $cloud.email}</small
      ></span
    >
    <ChevronRight />
  </button>
  {#if open}
    <Sheet title="Account & sync" {close}>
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

      {#if issue || $cloud.error}
        {#key `${attempts}:${issue}:${$cloud.error}`}
          {@render alert("Something went wrong", issue || $cloud.error || "")}
        {/key}
      {/if}
    </Sheet>
  {/if}
{/if}

<style>
  .welcome {
    overflow: auto;
    padding: calc(var(--top) + 24px) 22px calc(var(--bottom) + 24px);
    margin: auto;
    width: 100%;
    max-width: 460px;
    text-align: center;
  }
  .welcome h1 {
    flex: none;
    font-size: 2.6rem;
    letter-spacing: -0.02em;
  }
  .welcome h2 {
    font-size: 1.3rem;
  }
  .welcome > :global(*) {
    flex-shrink: 0;
  }

  .welcome p {
    color: var(--muted);
    max-width: 34ch;
    margin-inline: auto;
  }
  .alert {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    border: 1px solid color-mix(in srgb, var(--danger) 34%, transparent);
    border-radius: 14px;
    background: color-mix(in srgb, var(--danger) 10%, var(--card));
    color: var(--danger);
    text-align: left;
    animation: alert-enter 0.32s cubic-bezier(0.22, 0.8, 0.25, 1);
  }
  .alert.repeat {
    animation: alert-reject 0.46s cubic-bezier(0.22, 0.8, 0.25, 1);
  }
  .alert :global(svg) {
    flex: none;
    margin-top: 1px;
  }
  .alert-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .alert-copy strong {
    font-size: 0.9375rem;
    font-weight: 750;
    line-height: 1.3;
  }
  .alert-copy > span {
    color: var(--ink);
    font-size: 0.9375rem;
    font-weight: 500;
    line-height: 1.4;
    text-wrap: pretty;
    overflow-wrap: anywhere;
  }
  @keyframes alert-enter {
    from {
      opacity: 0;
      transform: translateY(-10px) scale(0.96);
    }
    60% {
      opacity: 1;
      transform: translateY(1px) scale(1.01);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @keyframes alert-reject {
    0% {
      opacity: 0;
      transform: translateY(-10px) scale(0.96);
    }
    28% {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
    40% {
      transform: translateX(-5px);
    }
    53% {
      transform: translateX(4px);
    }
    66% {
      transform: translateX(-3px);
    }
    79% {
      transform: translateX(2px);
    }
    90% {
      transform: translateX(-1px);
    }
    100% {
      transform: translateX(0);
    }
  }
  .welcome form {
    text-align: left;
  }
  .welcome .primary {
    border-radius: 99px;
  }

  .privacy {
    margin-top: 6px;
    text-wrap: balance;
  }
  .password {
    position: relative;
  }
  .password input {
    padding-right: 52px;
  }
  .password input::-ms-reveal {
    display: none;
  }
  .password button {
    position: absolute;
    bottom: 1px;
    right: 4px;
    background: none;
    color: var(--muted);
  }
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

  .row .link {
    padding-inline: 0;
    font-size: 15px;
  }
  strong {
    overflow-wrap: anywhere;
  }
</style>
