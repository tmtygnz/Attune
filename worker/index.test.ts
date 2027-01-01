import { test, expect } from "bun:test";
import worker, { handle } from "./index";
test("missing credentials never reach Firestore", async () => {
  const res = await worker.fetch(
    new Request("https://worker.test", { method: "POST" }),
    { FIREBASE_SERVICE_ACCOUNT: "{}" },
  );
  expect(res.status).toBe(401);
});
test("single-use invite, mutual link, member notification and unlink", async () => {
  const root = "projects/demo/databases/(default)/documents/";
  const owner = root + "users/a",
    partner = root + "users/b";
  const raw = JSON.stringify({
    version: 1,
    payload: {
      settings: {
        name: "A",
        role: "self",
        onboarded: true,
        irregularMarked: false,
        defaultCycleLength: 28,
        defaultPeriodLength: 5,
      },
      theme: "dark",
      logs: [],
      checkIns: {},
      care: { custom: ["private"], done: [], day: "" },
    },
  });
  const docs = new Map<string, any>([
    [
      owner,
      {
        name: owner,
        fields: { records: { stringValue: raw } },
        updateTime: "0",
      },
    ],
  ]);
  const original = globalThis.fetch;
  let version = 0,
    sent = "";
  globalThis.fetch = (async (url: string, opts: RequestInit) => {
    if (url.startsWith("https://openrouter.ai/")) {
      expect(new Headers(opts.headers).get("Authorization")).toBe(
        "Bearer sk-or-test",
      );
      expect(JSON.parse(String(opts.body)).model).toBe("demo/model:free");
      return Response.json({ ok: true });
    }
    if (!opts.body) {
      const doc = docs.get(url.split("/v1/")[1]);
      return doc ? Response.json(doc) : new Response(null, { status: 404 });
    }
    const data = JSON.parse(String(opts.body));
    if (url.endsWith(":runQuery"))
      return Response.json(
        [...docs.values()]
          .filter(
            (d) =>
              d.fields.uid?.stringValue ===
              data.structuredQuery.where.fieldFilter.value.stringValue,
          )
          .map((document) => ({ document })),
      );
    if (url.endsWith(":send")) {
      sent = data.message.token;
      return Response.json({});
    }
    for (const w of data.writes) {
      const key = w.delete || w.update.name;
      expect(w.currentDocument).toEqual(
        docs.has(key)
          ? { updateTime: docs.get(key).updateTime }
          : { exists: false },
      );
      if (w.delete) docs.delete(key);
      else docs.set(key, { ...w.update, updateTime: String(++version) });
    }
    return Response.json({});
  }) as unknown as typeof fetch;
  const run = (id: string, action: string, params = {}) =>
    handle(id, { action, ...params }, "demo", "test", btoa("x".repeat(32)));
  try {
    const { code } = (await run("a", "invite")) as { code: string };
    await expect(run("a", "join", { code })).rejects.toThrow();
    await run("b", "join", { code });
    const link = docs.get(owner).fields.link.stringValue;
    expect(docs.get(partner).fields.link.stringValue).toBe(link);
    expect(
      docs.get(root + "pairs/" + link).fields.records.stringValue,
    ).not.toContain("private");
    await expect(run("c", "join", { code })).rejects.toThrow();
    await expect(run("c", "notify", { link, text: "hello" })).rejects.toThrow();
    await run("b", "device", { enabled: true, token: "phone" });
    await run("a", "notify", { link, text: "hello" });
    expect(sent).toBe("phone");
    const payload = JSON.stringify({
      model: "demo/model:free",
      messages: [{ role: "user", content: "hi" }],
    });
    await run("a", "guideKey", { link, key: "sk-or-test" });
    expect(JSON.stringify([...docs.values()])).not.toContain("sk-or-test");
    expect(docs.get(root + "pairs/" + link).fields.guide.stringValue).toBe(
      "enabled",
    );
    await expect(run("c", "guideChat", { link, payload })).rejects.toThrow();
    await expect(
      run("b", "guideKey", { link: "another", remove: true }),
    ).rejects.toThrow();
    expect(
      ((await run("b", "guideChat", { link, payload })) as Response).status,
    ).toBe(200);
    expect(
      (
        (await run("b", "guideChat", {
          link,
          payload: payload.replace(":free", ""),
        })) as Response
      ).status,
    ).toBe(400);
    await run("b", "guideKey", { link, remove: true });
    await expect(run("a", "guideChat", { link, payload })).rejects.toThrow();
    await run("b", "guideKey", { link, key: "sk-or-test" });
    await run("b", "unlink", { link });
    expect(docs.has(root + "guideKeys/" + link)).toBe(false);
    await expect(run("a", "guideChat", { link, payload })).rejects.toThrow();
    expect(docs.get(owner).fields.link).toBeUndefined();
    expect(docs.get(owner).fields.records.stringValue).toContain("private");
    expect(docs.has(root + "pairs/" + link)).toBe(false);
  } finally {
    globalThis.fetch = original;
  }
});
import { chat } from "./guide";
test("Worker only relays a safe reason for a provider failure", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = Object.assign(
      async () =>
        Response.json(
          {
            error: {
              message: "No endpoints match your data policy sk-or-private",
              metadata: { raw: "private chat" },
            },
          },
          { status: 404 },
        ),
      original,
    );
    const result = await chat(
      "sk-or-test",
      JSON.stringify({
        model: "openrouter/free",
        messages: [{ role: "user", content: "hello" }],
      }),
    );
    expect(result.status).toBe(404);
    expect(await result.json()).toEqual({
      source: "openrouter",
      reason: "privacy",
    });
  } finally {
    globalThis.fetch = original;
  }
});

test("shared Guide refuses redirects without forwarding the key", async () => {
  const original = globalThis.fetch;
  const requests: [string, RequestRedirect | undefined][] = [];
  try {
    globalThis.fetch = Object.assign(
      async (url: RequestInfo | URL, init?: RequestInit) => {
        requests.push([String(url), init?.redirect]);
        return Response.redirect("https://example.invalid/", 307);
      },
      original,
    );
    const result = await chat(
      "sk-or-test",
      JSON.stringify({
        model: "openrouter/free",
        messages: [{ role: "user", content: "hello" }],
      }),
    );
    expect(requests).toEqual([
      ["https://openrouter.ai/api/v1/chat/completions", "manual"],
    ]);
    expect(result.status).toBe(502);
    expect(result.headers.has("location")).toBe(false);
    expect(await result.json()).toEqual({ source: "attune", reason: "upstream" });
  } finally {
    globalThis.fetch = original;
  }
});
