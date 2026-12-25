// Who works next. Percentages come from each provider. An unknown limit stays
// unknown and is never treated as a number.
import { seats, stampFor, subTeams as teamSubs } from "./config.js";
import {
  classifyFailure,
  detectExhaustion as classifiedExhaustion,
} from "./capacity.js";

const LOCAL = [0, 3];
export function left(limit) {
  if (!limit) return null;
  if (limit.limited) return 0;
  const used = (limit.windows || []).map((w) => w.used).filter(Number.isFinite);
  return used.length ? Math.max(0, 100 - Math.max(...used)) : null;
}
export const spent = (limit) => left(limit) === 0;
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
export function builder({ modes, limits = {} }) {
  if (!LOCAL.every((i) => modes[i] === "cli")) return 3;
  const [claude, codex] = LOCAL.map((i) => left(limits[i]));
  return claude !== null && codex !== null && claude - codex >= 15 ? 0 : 3;
}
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
export const usageOut = (answer) =>
  /^[\s`*]*DAYBREAK\\?_USAGE\\?_OUT[\s`*.]*$/.test(answer || "");
export const subTeams = teamSubs;
export const subTeamNote = (seat) =>
  "Your sub-agent team is " +
  subTeams[seat].join(" + ") +
  ". Where your platform supports sub-agents, delegate parallelizable parts to them and report what each did. Optional header: <!-- daybreak-report {\"workers\":[{\"name\":\"Scout\",\"status\":\"completed\",\"result\":\"...\"}]} -->";
export function detectExhaustion(text) {
  return classifiedExhaustion(text);
}
export function classifySeatFailure(input) {
  return classifyFailure(input);
}
export function sameProviderModel(a, b) {
  if (!a || !b) return false;
  return a.provider === b.provider && a.model === b.model;
}
export function independentOf(author, candidateSeat, mode = "") {
  const authorStamp = author?.provider ? author : stampFor(author?.seat ?? author);
  const candidate = stampFor(candidateSeat, mode);
  if (authorStamp.seat === candidate.seat) return false;
  if (sameProviderModel(authorStamp, candidate)) return false;
  return true;
}
export function reviewerFor(builderSeat, rows, state = {}, authorStamp = null) {
  const stamp = authorStamp || stampFor(typeof builderSeat === "object" ? builderSeat.seat : builderSeat);
  const built = typeof builderSeat === "object" ? builderSeat.seat : builderSeat;
  const pool = [0, 3, 2, 1].filter((i) => i !== built && independentOf(stamp, i));
  return pool[0] == null ? null : { seat: pool[0], stamp: stampFor(pool[0]) };
}
export function remainingLabel() {
  return "remaining unknown";
}
export function failoverBadge(from, to, why) {
  return (
    "Failover · " +
    seats[from].name +
    " → " +
    seats[to].name +
    (why ? " · " + why : "")
  );
}
export function chooseSeat(candidates, rows, state = {}) {
  const busy = state.busy || new Set();
  const manual = state.manual || new Set();
  const cooling = state.cooling || new Set();
  const out = state.out || {};
  const ranked = candidates.filter((i) => {
    const isOut = out instanceof Set ? out.has(i) : !!out[i];
    return !busy.has(i) && !manual.has(i) && !cooling.has(i) && !isOut;
  });
  if (!ranked.length) return null;
  const seat = ranked[0];
  const row = rows?.[seat];
  return {
    seat,
    stamp: stampFor(seat),
    reason:
      row?.total != null
        ? "least measured usage today (" +
          row.total.toLocaleString() +
          " tokens); remaining quota unknown"
        : "available; usage unreported, remaining quota unknown",
  };
}
