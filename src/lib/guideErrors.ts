const reasons = {
  privacy:
    "No provider matches your OpenRouter privacy settings. Review them or choose another free model.",
  context:
    "The conversation is too long. Start a new chat or turn off Guide record access.",
  capacity: "The provider is busy. Try another free model or retry later.",
  routing:
    "No eligible provider was found. Try another free model in Settings.",
  daily:
    "The free daily request limit was reached. Check OpenRouter usage before retrying.",
  missing: "The shared key is missing. Share it again in Settings.",
  pairing:
    "The partner link changed. Refresh your account and check pairing in Settings.",
  session: "Your Attune sign-in expired. Sign in again.",
  decrypt:
    "Attune could not unlock the shared key. Check the Worker encryption configuration.",
  config: "The shared-key service is missing its encryption configuration.",
  upstream: "Attune could not connect to OpenRouter. Try again shortly.",
  service:
    "The partner service failed. Check the Worker and Firebase configuration.",
  model: "Shared Guide requires a free model. Choose Automatic in Settings.",
  request: "The shared chat request was invalid. Start a new chat.",
};

// Only return known categories. Provider text may echo prompts or credentials.
export function providerReason(message: unknown) {
  if (typeof message !== "string") return "";
  if (/privacy|data policy|data collection|data retention/i.test(message))
    return "privacy";
  if (/context length|context window|too many tokens/i.test(message))
    return "context";
  if (/daily|per.day|free_model_daily_requests/i.test(message)) return "daily";
  if (/overloaded|temporarily rate.limited|capacity/i.test(message))
    return "capacity";
  if (/no endpoints|no available providers/i.test(message)) return "routing";
  return "";
}

function describe(
  status: number,
  reason: unknown,
  shared: boolean,
  source: string,
) {
  const known =
    typeof reason === "string" && Object.hasOwn(reasons, reason)
      ? reasons[reason as keyof typeof reasons]
      : "";
  const fallback: Record<number, string> = {
    400: "Request rejected. Start a new chat or select another model.",
    401: shared
      ? "OpenRouter rejected the shared key. Replace it in Settings."
      : "Check your OpenRouter key in Settings.",
    402: "Check your OpenRouter credit balance and key spending limit.",
    403: "Access denied. Check OpenRouter key permissions and provider privacy settings.",
    404: "No matching endpoint. Choose another free model or review OpenRouter privacy settings.",
    408: "The provider timed out. Try again.",
    413: reasons.context,
    429: shared
      ? "Rate limit reached. Both partners share this quota. Try again later."
      : "Free model rate limit reached. Try again later.",
    502: "The model provider failed. Try a different free model.",
    503: "No provider is available for this request. Retry or switch models.",
  };
  return new Error(
    source +
      (shared ? " · shared key" : "") +
      (status ? " (" + status + ")" : "") +
      ". " +
      (known || fallback[status] || "Request failed. Please retry."),
  );
}

export function providerError(
  error: { code?: unknown; message?: unknown },
  shared: boolean,
  status = 0,
) {
  const code = Number(error?.code);
  return describe(
    status || (Number.isInteger(code) && code >= 400 && code <= 599 ? code : 0),
    providerReason(error?.message),
    shared,
    "OpenRouter",
  );
}

export async function responseError(response: Response, shared: boolean) {
  const body = await response.json().catch(() => null);
  if (!shared) return providerError(body?.error, false, response.status);
  if (body?.source === "openrouter")
    return describe(response.status, body.reason, true, "OpenRouter");
  if (body?.source === "attune")
    return describe(response.status, body.reason, true, "Attune");
  // Older Workers returned fixed error strings or an empty upstream response.
  switch (body?.error) {
    case "No shared key.":
      return describe(response.status, "missing", true, "Attune");
    case "Link changed. Refresh and try again.":
    case "Link ended.":
      return describe(response.status, "pairing", true, "Attune");
    case "Sign in again.":
      return describe(response.status, "session", true, "Attune");
    case "Partner service unavailable. Check Worker configuration.":
      return describe(response.status, "service", true, "Attune");
  }
  return describe(response.status, "", true, "Shared Guide");
}
