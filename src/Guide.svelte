<script lang="ts">
  import { onMount, tick } from "svelte";
  import { ArrowUp, Square } from "@lucide/svelte";
  import { marked } from "marked";
  import DOMPurify from "dompurify";
  import { link, sharedGuide, partnerRequest } from "./lib/partners";
  import { readAccess, readKey, readModel } from "./lib/credentials";
  import { askGuide, type Turn } from "./lib/openRouter";
  import { guideRecords } from "./lib/guideRecords";
  import { cycleStore } from "./lib/storage";
  import { todayIso } from "./lib/cycleEngine";
  import { personal } from "./lib/state";
  import { GUIDE, myQuestions } from "./content";
  let { settings }: { settings: () => void } = $props();
  let shared = $derived(!!$link && $sharedGuide === $link);
  let local = $state(false);
  let ready = $derived(local || shared);
  let access = $state(false),
    offline = $state(false),
    draft = $state(""),
    query = $state(""),
    error = $state("");
  let turns = $state<Turn[]>([]),
    controller = $state<AbortController | null>(null),
    list = $state<HTMLDivElement>();
  let alive = true;
  function markdown(s: string) {
    return DOMPurify.sanitize(marked.parse(s, { async: false, breaks: true }), {
      ALLOWED_TAGS: [
        "p",
        "br",
        "ol",
        "ul",
        "li",
        "strong",
        "em",
        "del",
        "blockquote",
        "code",
        "pre",
        "h1",
        "h2",
        "h3",
        "h4",
        "hr",
        "table",
        "thead",
        "tbody",
        "th",
        "tr",
        "td",
      ],
      ALLOWED_ATTR: [],
    });
  }
  onMount(() => {
    Promise.all([readKey(), readAccess()])
      .then(([key, a]) => {
        local = !!key;
        access = a;
      })
      .catch(() => (error = "Check your key in Settings."));
    return () => {
      alive = false;
      controller?.abort();
    };
  });
  function scroll() {
    void tick().then(() => {
      if (list) list.scrollTop = list.scrollHeight;
    });
  }
  async function send() {
    const text = draft.trim();
    if (!text || controller || !ready) return;
    const c = new AbortController();
    controller = c;
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      c.abort();
    }, 60000);
    const before = turns;
    turns = [...turns, { role: "user", content: text }];
    const pending = $state.snapshot(turns);
    error = "";
    draft = "";
    scroll();
    try {
      const pair = shared ? $link : "";
      const [key, allowed, model] = await Promise.all([
        pair ? null : readKey(),
        readAccess(),
        readModel(),
      ]);
      if ((!key && !pair) || c.signal.aborted || (pair && pair !== $link))
        throw Error();
      access = allowed;
      const snapshot = allowed
        ? guideRecords(cycleStore.getState(), todayIso())
        : null;
      function render(content: string) {
        if (!alive || c.signal.aborted) return;
        const nearEnd =
          !list || list.scrollHeight - list.scrollTop - list.clientHeight < 85;
        turns = [...pending, { role: "assistant", content }];
        if (nearEnd) scroll();
      }
      const answer = await askGuide(
        key ||
          ((payload, signal) =>
            partnerRequest("guideChat", { link: pair, payload }, signal)),
        pending,
        c.signal,
        snapshot,
        render,
        allowed ? $personal : undefined,
        model,
      );
      render(answer);
    } catch (e) {
      if (alive) {
        if (turns.length === pending.length) {
          turns = before;
          draft = text;
        }
        error = timedOut
          ? "Guide timed out after 60 seconds. Try another model."
          : c.signal.aborted
            ? "Reply stopped."
            : e instanceof Error && e.constructor === Error && e.message
              ? e.message
              : "Couldn’t reach Guide. Try again.";
        scroll();
      }
    } finally {
      clearTimeout(timeout);
      controller = null;
    }
  }
</script>

<div class="row">
  <button class="link" onclick={() => (offline = !offline)}
    >{offline ? "Back to chat" : "Offline questions"}</button
  >
  {#if !offline && turns.length && !controller}<button
      class="link"
      onclick={() => {
        turns = [];
        error = "";
        draft = "";
      }}>Clear chat</button
    >{/if}
</div>
{#if offline}
  <div class="messages stack">
    <input
      aria-label="Search questions"
      placeholder="Search questions"
      bind:value={query}
    />
    {#each ($personal ? myQuestions : GUIDE).filter((row) => row
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase())) as [group, q, a]}<details
        class="card"
      >
        <summary><small>{group}</small><br />{q}</summary>
        <p>{a}</p>
        {#if group === "When to get help"}<a
            class="button link"
            rel="noreferrer"
            target="_blank"
            href={"https://www.nhs.uk/symptoms/" +
              (q.includes("urgent")
                ? "period-pain/"
                : "missed-or-late-periods/")}>Read NHS guidance ↗</a
          >{/if}
      </details>{:else}<p>No matching questions.</p>{/each}
  </div>
{:else}
  <div class="messages stack" bind:this={list}>
    {#if !turns.length}
      <h2>What’s on your mind?</h2>
      <small
        >{shared ? "Using your shared key via Attune's server. " : ""}OpenRouter
        and a free model provider receive this chat. {access
          ? "Your latest records are included."
          : "Record access is off."} Leaving Guide clears this conversation.</small
      >
      {#if ready}
        {#each $personal ? [access ? "What patterns do my check-ins show?" : "How does Attune predict mood?", "How can I ask for support?", "Help me check in with my partner."] : [access ? "What patterns do her check-ins show?" : "How does Attune predict mood?", "Help me plan a low-key evening.", access ? "Explain her next period estimate." : "How reliable are cycle estimates?"] as q}<button
            class="suggest"
            onclick={() => (draft = q)}>{q}</button
          >{/each}
      {:else}<button class="primary" onclick={settings}
          >Add OpenRouter key in Settings</button
        >{/if}
    {/if}
    {#each turns as turn}<div
        class={["bubble", { mine: turn.role === "user" }]}
      >
        {#if turn.role === "user"}{turn.content}{:else}{@html markdown(
            turn.content,
          )}{/if}
      </div>{/each}
    {#if controller && turns.at(-1)?.role === "user"}<small>Thinking…</small
      >{/if}
    {#if error}<p role="alert">{error}</p>{/if}
  </div>
  {#if ready}
    <small class="caption"
      >Records {access ? "on" : "off"} · AI can make mistakes</small
    >
    <form
      class="row"
      onsubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <textarea
        rows="1"
        placeholder="Message Guide"
        aria-label="Message Guide"
        disabled={!!controller}
        maxlength="3000"
        bind:value={draft}
        onkeydown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            void send();
          }
        }}
      ></textarea>
      {#if controller}<button
          type="button"
          class="icon primary"
          aria-label="Stop reply"
          onclick={() => controller?.abort()}><Square /></button
        >{:else}<button
          class="icon primary"
          aria-label="Send message"
          disabled={!draft.trim()}><ArrowUp /></button
        >{/if}
    </form>
  {/if}
{/if}

<style>
  .messages {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 12px 0;
    scrollbar-width: none;
  }
  .messages > * {
    flex: none;
  }
  .link {
    padding: 0;
    font-size: 15px;
  }
  .suggest {
    text-align: left;
    justify-content: flex-start;
    border-radius: 20px;
    font-weight: 650;
    padding: 15px;
  }
  summary {
    cursor: pointer;
    font-weight: 650;
  }
  .bubble {
    line-height: 1.55;
    background: var(--card);
    padding: 14px 16px;
    border-radius: 22px;
    max-width: 92%;
    align-self: flex-start;
    overflow-wrap: anywhere;
    overflow: auto;
  }
  .mine {
    align-self: flex-end;
    background: var(--ink);
    color: var(--bg);
    white-space: pre-wrap;
  }
  .bubble :global(:is(p, ul, ol, pre, blockquote, h1, h2, h3)) {
    margin: 6px 0;
  }
  .bubble :global(:is(ol, ul)) {
    padding-left: 20px;
  }
  .bubble :global(pre) {
    white-space: pre-wrap;
  }
  .bubble :global(:is(h1, h2, h3)) {
    font-size: 1.0625rem;
    font-weight: 700;
    line-height: 1.3;
    letter-spacing: -0.015em;
  }
  .bubble :global(h1) {
    font-size: 1.25rem;
  }
  .bubble :global(h2) {
    font-size: 1.125rem;
  }
  .bubble :global(li + li) {
    margin-top: 0.35em;
  }
  .caption {
    text-align: center;
    margin: 5px auto;
  }
  form {
    background: var(--card);
    border-radius: 30px;
    padding: 6px;
  }
  textarea {
    resize: none;
    field-sizing: content;
    max-height: 120px;
    background: transparent;
  }
</style>
