// A Daybreak request can contain several provider turns. Cached input is
// already part of the Codex total but reported separately by Claude Code.
const valid = (x) => Number.isSafeInteger(x) && x >= 0;
function measure(row, claude) {
  if (!row || typeof row !== "object") return null;
  let input = row.input_tokens ?? row.prompt_tokens;
  const output = row.output_tokens ?? row.completion_tokens;
  if (claude && valid(input)) {
    const read = row.cache_read_input_tokens ?? 0,
      created = row.cache_creation_input_tokens ?? 0;
    if (!valid(read) || !valid(created)) return null;
    input += read + created;
  }
  const total =
    row.total_tokens ?? (valid(input) && valid(output) ? input + output : null);
  if (
    !valid(total) ||
    (valid(input) && total < input) ||
    (valid(output) && total < output) ||
    (valid(input) && valid(output) && total < input + output)
  )
    return null;
  return {
    input: valid(input) ? input : null,
    output: valid(output) ? output : null,
    total,
  };
}
export function countTokens(seat, mode, raw) {
  const rows = (Array.isArray(raw) ? raw : [raw]).map((r) =>
    measure(r, seat === 0 && mode === "cli"),
  );
  if (!rows.length || rows.some((x) => !x)) return null;
  const sum = (k) =>
    rows.every((r) => valid(r[k])) ? rows.reduce((n, r) => n + r[k], 0) : null;
  return { input: sum("input"), output: sum("output"), total: sum("total") };
}
export function summarize(events, seat) {
  const list = events.filter((e) => e.seat === seat);
  const measured = list.filter((e) => valid(e.tokens?.total));
  const sum = (k) =>
    measured.length && measured.every((e) => valid(e.tokens[k]))
      ? measured.reduce((a, e) => a + e.tokens[k], 0)
      : null;
  return {
    count: list.length,
    missing: list.length - measured.length,
    input: sum("input"),
    output: sum("output"),
    total: sum("total"),
  };
}
export function clockMode(date) {
  const h = date.getHours();
  return h >= 7 && h < 17 ? "day" : h < 6 || h >= 19 ? "night" : "dusk";
}
// Only explicit account values qualify. A context window or request token
// count says nothing about remaining subscription capacity.
export function planUsage(raw) {
  const report = Array.isArray(raw) ? raw.at(-1) : raw;
  if (!report || typeof report !== "object") return null;
  const { plan_used_percent: used, plan_remaining_tokens: remaining,
    plan_resets_at: reset } = report;
  const percent = Number.isFinite(used) && used >= 0 && used <= 100;
  if (!percent && !valid(remaining)) return null;
  const at = typeof reset === "string" ? Date.parse(reset) : NaN;
  if (reset != null && !Number.isFinite(at)) return null;
  return {
    ...(percent && { used }),
    ...(valid(remaining) && { remaining }),
    ...(Number.isFinite(at) && { resetsAt: Math.floor(at / 1000) }),
  };
}
export function unpackReply(answer) {
  // A sync client may attach real usage from a provider response. Never
  // ask a model to guess or estimate these values from character lengths.
  const split = answer.match(/^<!-- daybreak-usage (.{1,512}) -->[ \t]*\r?\n/);
  if (!split) return { answer, usage: null };
  // A reserved header is never part of a challenge response or routing
  // command. Partial reports must not prevent an exact reply from matching.
  const body = answer.slice(split[0].length);
  try {
    const usage = JSON.parse(split[1]);
    const tokens = countTokens(-1, "folder", usage),
      plan = planUsage(usage);
    return {
      answer: body,
      usage: tokens ? usage : null,
      ...(plan && { plan }),
    };
  } catch {
    return { answer: body, usage: null };
  }
}
