import { expect, test } from "bun:test";
import { askGuide, type Turn } from "./openRouter";

test("Guide sends only recent chat turns to the free router and handles rate limits", async () => {
  const original = globalThis.fetch;
  const turns: Turn[] = Array.from({ length: 13 }, (_, i) => ({
    role: i % 2 ? "assistant" : "user",
    content: String(i),
  }));
  const signal = new AbortController().signal;
  let calls = 0;
  try {
    globalThis.fetch = Object.assign(
      async (url: RequestInfo | URL, init?: RequestInit) => {
        expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
        expect(new Headers(init?.headers).get("Authorization")).toBe(
          "Bearer sample",
        );
        expect(init?.signal).toBe(signal);
        const body = JSON.parse(String(init?.body));
        expect(body.model).toBe("openrouter/free");
        expect(body.messages.slice(1)).toEqual(turns.slice(-11));
        calls++;
        return calls === 1
          ? Response.json({ choices: [{ message: { content: " example " } }] })
          : new Response(null, { status: 429 });
      },
      original,
    );
    expect(await askGuide("sample", turns, signal)).toBe("example");
    await expect(askGuide("sample", turns, signal)).rejects.toThrow(
      "rate limit",
    );
  } finally {
    globalThis.fetch = original;
  }
});
import { readStream } from "./openRouter";
test("Guide emits partial Markdown across UTF-8 and SSE boundaries", async () => {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(
    ': ping\r\ndata: {"choices":[{"delta":{"content":"**Hi"}}]}\r\n\ndata: {"choices":[{"delta":{"content":" 🌱**"}}]}\n\ndata: [DONE]',
  );
  const chunks: string[] = [];
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      for (const b of bytes) c.enqueue(Uint8Array.of(b));
      c.close();
    },
  });
  expect(await readStream(stream, (t) => chunks.push(t))).toBe("**Hi 🌱**");
  expect(chunks).toEqual(["**Hi", "**Hi 🌱**"]);
});
test("Guide rejects a dropped stream", async () => {
  const stream = new Response(
    'data: {"choices":[{"delta":{"content":"partial"}}]}\n',
  ).body!;
  await expect(readStream(stream)).rejects.toThrow("Incomplete reply");
});
