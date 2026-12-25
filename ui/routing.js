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
export function cover(from, { modes, limits = {}, busy = [], avoid = [] }) {
  const options = [3, 0, 1, 2].filter(
    (i) =>
      i !== from &&
      modes[i] !== "manual" &&
      !spent(limits[i]) &&
      !avoid.includes(i),
  );
  const rank = (i) => [
    busy.includes(i) ? 1 : 0,
    left(limits[i]) === null ? 1 : 0,
    -(left(limits[i]) ?? 0),
  ];
  options.sort((a, b) => {
    const x = rank(a),
      y = rank(b);
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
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
