<script lang="ts">
  import { link } from "./lib/partners";
  import { startUpdates, updateReady, celebration } from "./lib/updates";
  import Garden from "./Garden.svelte";
  import Account from "./Account.svelte";
  import { cloud, signedIn, checking, startSync } from "./lib/cloud";
  import { onMount } from "svelte";
  import { App as NativeApp } from "@capacitor/app";
  import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
  import {
    X,
    Sun,
    CalendarDays,
    Heart,
    MessageCircle,
    SlidersHorizontal,
    ChevronLeft,
  } from "@lucide/svelte";
  import Shape from "./Shape.svelte";
  import { data, touch, today, timeline } from "./lib/state";
  import Roles from "./Roles.svelte";
  import Setup from "./Setup.svelte";
  import Today from "./Today.svelte";
  import Cycle from "./Cycle.svelte";
  import Care from "./Care.svelte";
  import Guide from "./Guide.svelte";
  import Settings from "./Settings.svelte";
  import History from "./History.svelte";
  import "./base.css";
  const tabs = [
    ["Today", Sun],
    ["Next", CalendarDays],
    ["Care", Heart],
    ["Guide", MessageCircle],
  ] as const;
  let dayView = $state<ReturnType<typeof Today>>();
  let tab = $state(0),
    sub = $state(""),
    historyDate = $state(""),
    main = $state<HTMLElement>();
  $effect(() => {
    if (
      !$signedIn ||
      (!$data.settings.onboarded &&
        sub &&
        sub !== "Restore" &&
        !$cloud.busy &&
        !$checking &&
        !$link)
    ) {
      sub = "";
      tab = 0;
    }
  });
  function go(i: number) {
    touch();
    tab = i;
    sub = "";
    main?.scrollTo(0, 0);
  }
  let guideOpen = $state(false);
  function open(page: string, date = "") {
    guideOpen = false;
    sub = page;
    historyDate = date;
    main?.scrollTo(0, 0);
  }
  function back() {
    const modal = Array.from(document.querySelectorAll("dialog[open]")).at(-1);
    if (modal) {
      modal.dispatchEvent(new Event("cancel"));
      return;
    }
    if (sub) open("");
    else if (tab) go(0);
    else if (Capacitor.isNativePlatform()) void NativeApp.minimizeApp();
  }
  onMount(() => {
    void $data.hydrate().then(() => {
      void startUpdates();
      return startSync();
    });
    if (Capacitor.getPlatform() === "android") {
      const handle = NativeApp.addListener("backButton", back);
      return () => {
        void handle.then((h) => h.remove());
      };
    }
  });
  $effect(() => {
    if (Capacitor.getPlatform() === "android")
      void SystemBars.setStyle({
        style:
          $data.theme === "dark" ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
      });
    document.documentElement.dataset.theme = $data.theme;
    document
      .querySelector("meta[name=theme-color]")
      ?.setAttribute("content", $data.theme === "dark" ? "#050506" : "#f2f2f7");
  });
</script>

<div class="shell">
  {#if $data.loadFailed}<div class="card">
      Couldn’t read local records.<button
        onclick={() => void $data.hydrate().then(startSync)}>Try again</button
      >
    </div>
  {:else if !$data.hydrated || $checking}<div class="welcome" role="status">
      <Garden />
      <h1>Attune</h1>
      <small
        >{$signedIn ? "Checking for saved records…" : "Getting ready…"}</small
      >
    </div>
  {:else if !$signedIn}<Account setup />
  {:else if !$data.settings.role && !sub}<Roles
      restore={$data.settings.onboarded ? undefined : () => open("Restore")}
    />
  {:else if !$data.settings.onboarded && !sub}<Setup
      restore={() => open("Restore")}
    />
  {:else}
    <header class="row">
      {#if sub}<button class="icon" aria-label="Back" onclick={back}
          ><ChevronLeft /></button
        >{/if}
      {#if !sub && tab === 2}<div style="width:42px;flex:none">
          <Shape phase={$timeline($today).phase ?? "follicular"} />
        </div>{/if}
      <h1>
        {sub ||
          [
            dayView?.viewTitle() ?? "Today",
            "Cycle",
            $data.settings.role === "self"
              ? "Care for me"
              : "Care for " + $data.settings.name,
            "Guide",
          ][tab]}
      </h1>
      {#if !sub}<button
          class={["icon", { pending: $updateReady }]}
          aria-label={$updateReady ? "Settings, update ready" : "Settings"}
          onclick={() => open("Settings")}
          ><SlidersHorizontal size={21} /></button
        >{/if}
    </header>
    {#if $data.saveStatus === "error"}<button onclick={$data.retry}
        >Couldn’t save. Tap to retry.</button
      >{/if}
    <main bind:this={main} class={{ chat: tab === 3 && !sub }}>
      {#key $link}{#if sub === "Settings" || sub === "Restore"}<Settings
            {guideOpen}
            restoreOnly={sub === "Restore"}
            finish={() => go(0)}
          />
        {:else if sub === "Past periods"}<History initial={historyDate} />
        {:else if tab === 0}
          {#if $celebration}
            <aside class="card row celebration" role="status">
              <div><strong>{$celebration.title}</strong><p>{$celebration.body}</p></div>
              <button class="icon" aria-label="Dismiss update" onclick={() => celebration.set(undefined)}><X /></button>
            </aside>
          {/if}
          <Today
            bind:this={dayView}
            history={() => open("Past periods")}
          />
        {:else if tab === 1}<Cycle
            history={(date = "") => open("Past periods", date)}
          />
        {:else if tab === 2}<Care />
        {:else}<Guide settings={() => { open("Settings"); guideOpen = true; }} />{/if}{/key}
    </main>
    {#if $data.settings.onboarded}
      <nav aria-label="Main">
        <div class="rail">
          <div
            class="highlight"
            style:transform={"translateX(" + tab * 100 + "%)"}
          ></div>
          {#each tabs as [label, Icon], i}<button
              aria-current={tab === i ? "page" : undefined}
              onclick={() => go(i)}
              ><Icon
                size={22}
                strokeWidth={tab === i ? 2.5 : 1.8}
              />{label}</button
            >{/each}
        </div>
      </nav>
    {/if}
  {/if}
</div>

<style>
  .pending { position: relative; }
  .pending::after {
    content: "";
    position: absolute;
    top: 5px;
    right: 5px;
    width: 9px;
    height: 9px;
    background: var(--accent);
    border: 2px solid var(--card);
    border-radius: 50%;
  }
  .celebration { flex-direction: row; margin-bottom: 14px; }
  .celebration strong { color: var(--accent); }
  .celebration p { margin-top: 4px; }
  .welcome {
    min-height: 80dvh;
    display: grid;
    align-content: center;
    grid-template-columns: 100%;
    justify-items: center;
    gap: 12px;
  }
  .welcome h1 {
    font-size: 2.6rem;
    letter-spacing: -0.055em;
  }
  .welcome:after {
    content: "";
    background: linear-gradient(90deg, #ef997e, #f1c353, #81cf9b, #9e94ec);
    height: 4px;
    width: 78px;
    border-radius: 20px;
    margin-top: 10px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .welcome:after {
      animation: breathe 1.15s ease-in-out infinite alternate;
    }
  }
  @keyframes breathe {
    from {
      transform: scaleX(0.4);
      opacity: 0.5;
    }
  }
</style>
