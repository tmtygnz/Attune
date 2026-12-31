<script lang="ts">
  import { Cloud, CloudCheck, ChevronRight, CloudOff } from "@lucide/svelte";
  import Sheet from "./Sheet.svelte";
  import { Capacitor } from "@capacitor/core";
  import Garden from "./Garden.svelte";
  import { LoaderCircle, Mail, ChevronLeft, Eye, EyeOff } from "@lucide/svelte";
  const socialAvailable =
    !Capacitor.isNativePlatform() ||
    Capacitor.isPluginAvailable("FirebaseAuthentication");
  let provider = $state<"google" | "apple" | null>(null);
  let emailOpen = $state(!socialAvailable),
    reveal = $state(false);
  function changeMode(next: "login" | "create" | "reset") {
    mode = next;
    password = "";
    reveal = false;
    cloud.update((s) => ({ ...s, error: "", message: "" }));
  }
  let retryGoogle = $state(false);
  async function choose(method: "google" | "apple", alternate = false) {
    provider = method;
    password = "";
    await login("", "", method, alternate);
    retryGoogle = method === "google" && !!$cloud.error;
    provider = null;
    if ($cloud.email && !$cloud.error && !$cloud.conflict) close();
  }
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

{#if setup}
  <section class="welcome stack">
    {#if emailOpen && socialAvailable}
      <button
        class="icon"
        aria-label="Back to sign-in options"
        disabled={$cloud.busy}
        onclick={() => {
          changeMode("login");
          emailOpen = false;
        }}><ChevronLeft /></button
      >
    {/if}
    {#if !emailOpen}<Garden />{/if}
    <h1>Attune</h1>
    <h2>
      {mode === "reset"
        ? "Reset password"
        : mode === "create"
          ? "Create account"
          : "Sign in to continue"}
    </h2>
    {#if !emailOpen}<p>
        Follow her cycle together and find small ways to help each day.
      </p>{/if}
    {#if !configured}
      <p role="alert">
        Firebase is missing from this build. Configure the three Firebase web
        variables and rebuild to sign in.
      </p>
    {:else}
      {#if $cloud.error}<p role="alert">{$cloud.error}</p>{/if}
      {#if retryGoogle && Capacitor.getPlatform() === "android"}
        <button
          class="secondary"
          disabled={$cloud.busy}
          onclick={() => choose("google", true)}
          >Try alternate Google picker</button
        >
      {/if}

      {#if !emailOpen}
        <div class="providers">
          {#each ["google", "apple"] as method}
            <button
              class={method}
              disabled={$cloud.busy}
              aria-busy={provider === method}
              onclick={() => choose(method === "google" ? "google" : "apple")}
            >
              {#if provider === method}<LoaderCircle aria-hidden="true" />{/if}
              {#if provider !== method}
                {#if method === "google"}
                  <svg viewBox="0 0 24 24" aria-hidden="true"
                    ><path
                      fill="#4285f4"
                      d="M22.6 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h6a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-2 3.2-4.7 3.2-8.1"
                    /><path
                      fill="#34a853"
                      d="M12 23c3 0 5.5-1 7.4-2.6l-3.6-2.8c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1V17A11 11 0 0 0 12 23"
                    /><path
                      fill="#fbbc05"
                      d="M5.8 14.2a7 7 0 0 1 0-4.4V7H2.1a11 11 0 0 0 0 10z"
                    /><path
                      fill="#ea4335"
                      d="M12 5.3c1.7 0 3.2.6 4.3 1.7l3.2-3.1A10.7 10.7 0 0 0 12 1a11 11 0 0 0-9.9 6l3.7 2.8A6.6 6.6 0 0 1 12 5.3"
                    /></svg
                  >
                {:else}<svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    fill="currentColor"
                    ><path
                      d="M17 1c.2 2.7-2 5-4.6 5 .1-2.6 2.2-4.8 4.6-5ZM20.7 8.3c-3.5 2-3.2 7.1.7 8.6-1 2.5-2.8 6-5.1 6-1.5 0-2.2-.9-4.1-.9-1.8 0-2.8.9-4 .9C5.3 22.9 2 16.8 2 12.3 2 8.4 4.7 6 7.6 6c1.8 0 3.3 1 4.4 1s2.8-1.1 4.5-1.1c1.6 0 3.3.7 4.2 2.4Z"
                    /></svg
                  >{/if}
              {/if}Continue with {method === "google" ? "Google" : "Apple"}
            </button>
          {/each}
          <button
            disabled={$cloud.busy}
            class="email"
            onclick={() => {
              changeMode("login");
              emailOpen = true;
            }}><Mail />Continue with email</button
          >
        </div>
        <small class="privacy"
          >Only sync what she agrees to share. Her name, periods, check-ins,
          care list and preferences sync across devices. Guide chats and keys
          stay here.</small
        >
      {:else}
        <p>
          {mode === "reset"
            ? "Enter your email to get a reset link."
            : "Use your email to sync records with her permission."}
        </p>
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
          <button class="primary" disabled={$cloud.busy}
            >{$cloud.busy && !provider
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
      {/if}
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

      {#if issue || $cloud.error}<p role="alert">
          {issue || $cloud.error}
        </p>{/if}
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

  .providers {
    display: grid;
    gap: 10px;
  }
  .providers button {
    min-height: 50px;
    border-radius: 999px;
    border: 1px solid #89898f;
    background: white;
    color: #171719;
    font-weight: 620;
    transition:
      transform 150ms ease-out,
      opacity 150ms ease-out;
  }
  .providers .apple {
    background: black;
    color: white;
  }
  .providers button[aria-busy="true"] {
    opacity: 1;
  }
  .providers [aria-busy="true"] :global(svg) {
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }
  .providers .email {
    background: var(--card);
    color: var(--ink);
    border-color: transparent;
  }
  .providers button {
    gap: 10px;
  }
  .welcome p {
    color: var(--muted);
    max-width: 34ch;
    margin-inline: auto;
  }
  .welcome form {
    text-align: left;
  }
  .welcome .primary {
    border-radius: 99px;
  }
  .welcome .providers {
    margin-top: 12px;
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
