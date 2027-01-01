// Who works next. Percentages come from each provider. An unknown limit stays
// unknown and is never treated as a number.
const LOCAL = [0, 3];
export function left(limit) {
  if (!limit) return null;
  if (limit.limited) return 0;
  const used = (limit.windows || []).map((w) => w.used).filter(Number.isFinite);
  return used.length ? Math.max(0, 100 - Math.max(...used)) : null;
}
// A full window counts as spent, so no desk moves on to paid extra usage.
export const spent = (limit) => left(limit) === 0;
// The connected desk to continue a turn. Prefer one that is free, then the
// most plan usage left, then a desk that does not report its limits.
export function cover(from, { modes, limits = {}, busy = [], avoid = [], first = [] }) {
  const options = [3, 0, 1, 2].filter(
    (i) =>
      i !== from &&
      modes[i] !== "manual" &&
      !spent(limits[i]) &&
      !avoid.includes(i),
  );
  const rank = (i) => [
    first.includes(i) ? 0 : 1,
    busy.includes(i) ? 1 : 0,
    left(limits[i]) === null ? 1 : 0,
    -(left(limits[i]) ?? 0),
  ];
  options.sort((a, b) => {
    const x = rank(a),
      y = rank(b);
    const k = x.findIndex((v, n) => v !== y[n]);
    return k < 0 ? 0 : x[k] - y[k];
  });
  return options[0] ?? null;
}
// Building is the heaviest step. Give it to the other engineer only when both
// limits are known and the difference is clear.
export function builder({ modes, limits = {} }) {
  if (!LOCAL.every((i) => modes[i] === "cli")) return 3;
  const [claude, codex] = LOCAL.map((i) => left(limits[i]));
  return claude !== null && codex !== null && claude - codex >= 15 ? 0 : 3;
}
// Plan usage reported in folder replies, without entries whose reset passed.
export function planLimits(plans, now = Date.now()) {
  const next = {};
  for (const [seat, p] of Object.entries(plans || {}))
    if (now < (p.resetsAt ? p.resetsAt * 1000 : p.at + 86400000))
      next[seat] = {
        at: p.at / 1000,
        limited: false,
        windows: [{ name: "Plan", used: p.used, resetsAt: p.resetsAt }],
      };
  return next;
}
// The last readings from the local tools, without what has since expired. These
// are the same rules the Mac side applies, for when it cannot be reached.
export function currentLimits(readings, now = Date.now()) {
  const next = {};
  for (const [seat, r] of Object.entries(readings || {})) {
    const fresh = (end, trust) =>
      end ? end * 1000 > now : now - r.at * 1000 < trust;
    const windows = (r.windows || []).filter((w) => fresh(w.resetsAt, 86400000));
    const limited = !!r.limited && fresh(r.resetsAt, 3600000);
    next[seat] = { ...r, windows, limited };
  }
  return next;
}
// Keep a limit seen during a run until a newer provider report clears it.
export function mergeLimits(fresh, marks, now = Date.now()) {
  const next = { ...fresh };
  for (const [seat, mark] of Object.entries(marks)) {
    const report = fresh[seat];
    if (now > mark.until || (report && report.at * 1000 > mark.at)) {
      delete marks[seat];
      continue;
    }
    next[seat] = { windows: [], ...report, limited: true };
  }
  return next;
}
// A desk reports it is out with this line as its whole reply. A reply that
// only mentions rate limits or errors is normal work.
export const usageOut = (answer) =>
  /^[\s`*]*DAYBREAK\\?_USAGE\\?_OUT[\s`*.]*$/.test(answer || "");
export const subTeams = [
  ["Planner", "Reviewer"],
  ["Scout", "Fact-checker"],
  ["Designer", "Producer"],
  ["Builder", "Tester"],
];
const PROVIDER = [
  { provider: "anthropic", model: "claude-code" },
  { provider: "xai", model: "grok-bot" },
  { provider: "meta", model: "muse" },
  { provider: "openai", model: "codex" },
];
export function stampFor(seat) {
  return { seat, ...(PROVIDER[seat] || { provider: "unknown", model: "unknown" }) };
}
export function independentOf(authorSeat, candidateSeat) {
  if (authorSeat === candidateSeat) return false;
  const a = stampFor(authorSeat),
    b = stampFor(candidateSeat);
  return !(a.provider === b.provider && a.model === b.model);
}
