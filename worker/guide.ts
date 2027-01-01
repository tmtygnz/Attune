import { providerReason } from "../src/lib/guideErrors";
import { freeModel } from "../src/lib/models";

export async function vault(secret: string, link: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    Uint8Array.from(atob(secret), (c) => c.charCodeAt(0)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  const additionalData = new TextEncoder().encode(link);
  return {
    async seal(value: string) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const bytes = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData },
        key,
        new TextEncoder().encode(value),
      );
      return btoa(String.fromCharCode(...iv, ...new Uint8Array(bytes)));
    },
    async open(value: string) {
      const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
      return new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: bytes.slice(0, 12), additionalData },
          key,
          bytes.slice(12),
        ),
      );
    },
  };
}

export function guideFailure(reason: string, status = 400, source = "attune") {
  return Response.json(
    { source, reason },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function chat(key: string, payload: unknown) {
  if (typeof payload !== "string") return guideFailure("request");
  if (payload.length > 150000) return guideFailure("context", 413);
  let data;
  try {
    data = JSON.parse(payload);
  } catch {
    return guideFailure("request");
  }
  const { model, messages } = data ?? {};
  if (!freeModel(model)) return guideFailure("model");
  if (
    !Array.isArray(messages) ||
    !messages.length ||
    messages.length > 13 ||
    !messages.every(
      (m) =>
        m &&
        ["system", "user", "assistant"].includes(m.role) &&
        typeof m.content === "string",
    )
  )
    return guideFailure("request");
  const result = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    // This Worker compatibility date supports manual redirects. Never forward the bearer token.
    redirect: "manual",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: messages.map(({ role, content }) => ({ role, content })),
      stream: true,
      max_tokens: 650,
    }),
  }).catch(() => null);
  if (!result || (result.status >= 300 && result.status < 400))
    return guideFailure("upstream", 502);
  if (!result.ok) {
    const body = await result.json().catch(() => null);
    return guideFailure(
      providerReason(body?.error?.message),
      result.status,
      "openrouter",
    );
  }
  return new Response(result.body, {
    status: result.status,
    headers: {
      "Content-Type": result.headers.get("Content-Type") || "application/json",
      "Cache-Control": "no-store",
    },
  });
}
