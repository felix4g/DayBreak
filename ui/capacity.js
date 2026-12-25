// Per-seat capacity, classified provider errors and a circuit breaker.
// Remaining plan quota is never inferred from spend. A 429 is not always a
// hard exhaustion: rate limits cool down; quota/spend caps stay exhausted.

const textOf = (value) =>
  typeof value === "string"
    ? value
    : value && typeof value === "object"
      ? JSON.stringify(value)
      : "";

export function extractStatus(text) {
  const match = String(text || "").match(
    /\b(?:HTTP\s*)?(?:status(?:\s*code)?[:\s]+)?(400|401|402|403|408|409|429|500|502|503|504)\b/i,
  );
  return match ? Number(match[1]) : 0;
}

export function parseRetryAfter(text) {
  const raw = String(text || "");
  const header = raw.match(/retry-after[:\s]+(\d+)/i);
  if (header) return Number(header[1]) * 1000;
  const seconds = raw.match(/retry(?:ing)? in (\d+)\s*s/i);
  if (seconds) return Number(seconds[1]) * 1000;
  return 0;
}

const QUOTA =
  /insufficient[_ ]quota|quota[_ ](?:exceeded|exhausted|reached)|spend(?:ing)?[_ ](?:cap|limit)|billing[_ ]hard[_ ]limit|payment[_ ]required|credit(?:s)?[_ ](?:exhausted|depleted)|out of (?:tokens|credits|usage)|usage[_ -]?limit|DAYBREAK_USAGE_OUT|plan[_ ]limit|Limit reached/i;
const RATE =
  /rate[ _-]?limit|too many requests|retry-after|temporarily unavailable|slow down/i;
const AUTH = /unauthori[sz]ed|invalid[_ ]api[_ ]key|not signed in|login required/i;

export function classifyFailure(input = {}) {
  const status = Number(input.status) || extractStatus(input.statusText || input.message || input.body || input.stderr);
  const blob = [
    input.message,
    input.body,
    input.stderr,
    input.stdout,
    input.statusText,
  ]
    .map(textOf)
    .filter(Boolean)
    .join("\n");
  const retryAfter = parseRetryAfter(blob) || Number(input.retryAfter) || 0;

  if (status === 402 || QUOTA.test(blob))
    return {
      kind: "exhausted",
      state: "exhausted",
      retry: false,
      status,
      retryAfter: 0,
      label: "Out of usage",
    };
  if (status === 429) {
    if (QUOTA.test(blob))
      return {
        kind: "exhausted",
        state: "exhausted",
        retry: false,
        status,
        retryAfter: 0,
        label: "Out of usage",
      };
    return {
      kind: "rate-limit",
      state: "cooling-down",
      retry: true,
      status,
      retryAfter: retryAfter || 60000,
      label: "Cooling down",
    };
  }
  if (RATE.test(blob) && !QUOTA.test(blob))
    return {
      kind: "rate-limit",
      state: "cooling-down",
      retry: true,
      status,
      retryAfter: retryAfter || 60000,
      label: "Cooling down",
    };
  if (status === 400)
    return {
      kind: QUOTA.test(blob) ? "exhausted" : "client",
      state: QUOTA.test(blob) ? "exhausted" : "unknown",
      retry: false,
      status,
      retryAfter: 0,
      label: QUOTA.test(blob) ? "Out of usage" : "Request rejected",
    };
  if (status === 401 || status === 403 || AUTH.test(blob))
    return {
      kind: "auth",
      state: "unknown",
      retry: false,
      status,
      retryAfter: 0,
      label: "Sign-in needed",
    };
  if (status >= 500)
    return {
      kind: "transient",
      state: "cooling-down",
      retry: true,
      status,
      retryAfter: retryAfter || 15000,
      label: "Cooling down",
    };
  if (/DAYBREAK_USAGE_OUT/i.test(blob))
    return {
      kind: "exhausted",
      state: "exhausted",
      retry: false,
      status,
      retryAfter: 0,
      label: "Out of usage",
    };
  return {
    kind: "error",
    state: "unknown",
    retry: false,
    status,
    retryAfter: 0,
    label: "Needs attention",
  };
}

export function detectExhaustion(text) {
  const result = classifyFailure({ message: text });
  return result.kind === "exhausted" || result.kind === "rate-limit";
}

export function emptyHealth() {
  return { state: "unknown", kind: "", until: 0, note: "", status: 0 };
}

export function applyFailure(health, classified, now = Date.now()) {
  const next = { ...(health || emptyHealth()) };
  next.kind = classified.kind;
  next.status = classified.status || 0;
  next.note = classified.label;
  next.state = classified.state;
  next.until =
    classified.state === "cooling-down"
      ? now + (classified.retryAfter || 60000)
      : 0;
  return next;
}

export function applySuccess(health) {
  return { state: "available", kind: "", until: 0, note: "", status: 0 };
}

export function refreshHealth(health, now = Date.now()) {
  if (!health) return emptyHealth();
  if (health.state === "cooling-down" && health.until && now >= health.until)
    return { ...health, state: "available", until: 0, note: "" };
  return health;
}

export function seatCapacity(seat, { busy, health, connected, now = Date.now() }) {
  const current = refreshHealth(health, now);
  if (busy) return "busy";
  if (current.state === "exhausted") return "exhausted";
  if (current.state === "cooling-down") return "cooling-down";
  if (connected === false) return "unknown";
  if (current.state === "available" || connected) return "available";
  return current.state || "unknown";
}

export function remainingHeadroom({ budget, used, reportedPercent }) {
  if (Number.isFinite(reportedPercent))
    return {
      kind: "reported",
      label:
        "provider reports " +
        Math.max(0, 100 - reportedPercent).toFixed(0) +
        "% headroom",
      estimate: false,
    };
  if (Number.isFinite(budget) && budget > 0 && Number.isFinite(used))
    return {
      kind: "estimate",
      label:
        "estimated remaining " +
        Math.max(0, budget - used).toLocaleString() +
        " of " +
        budget.toLocaleString() +
        " budgeted tokens",
      estimate: true,
    };
  return {
    kind: "unknown",
    label: "remaining unknown",
    estimate: false,
  };
}

export function canRoute(state) {
  return state === "available" || state === "unknown";
}
