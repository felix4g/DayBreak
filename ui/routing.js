// Token-aware routing, failover detection, peer review and sub-agent teams.
//
// Honesty rules baked into this module:
// - Remaining plan capacity is never inferred from reported spend. A seat's
//   remaining quota is "unknown" unless the provider itself reports it.
// - Headroom ranking therefore uses *measured usage today* (least measured
//   spend first) only as a tie-breaker among capable, available seats, and
//   seats with no measured data rank after measured seats rather than being
//   assumed to have the most capacity.
// - Failover is never silent: callers must announce the handoff in the
//   shared thread. Automatic failover is toggleable.
// - Independent review never falls back onto the author's own provider/model.

import { seats, stampFor, subTeams as teamSubs } from "./config.js";
import { classifyFailure, detectExhaustion as classifiedExhaustion } from "./capacity.js";

export const subTeams = teamSubs;

export const subTeamNote = (seat) =>
  "Your sub-agent team is " +
  subTeams[seat].join(" + ") +
  ". Where your platform supports sub-agents, delegate parallelizable parts to them (a team under your team) and stay accountable for the combined result. Where it does not, run those as named workstreams yourself. Either way, report back in this thread what each sub-agent/workstream did, and include their token counts in your usage line only when the provider reports real counts — never estimate. Optional first line: <!-- daybreak-report {\"workers\":[{\"name\":\"Scout\",\"status\":\"completed\",\"result\":\"...\"}]} -->";

export function detectExhaustion(text) {
  return classifiedExhaustion(text);
}

export function classifySeatFailure(input) {
  return classifyFailure(input);
}

const isBlocked = (i, state) => {
  const busy = state.busy || new Set();
  const manual = state.manual || new Set();
  const cooling = state.cooling || new Set();
  const out = state.out || new Set();
  const isOut = out instanceof Set ? out.has(i) : !!out[i];
  return busy.has(i) || manual.has(i) || cooling.has(i) || isOut;
};

// rows: summarize() output per seat (today). state: {busy, out, cooling, manual}
export function rankSeats(candidates, rows, state = {}) {
  return candidates
    .filter((i) => !isBlocked(i, state))
    .map((i, order) => ({
      seat: i,
      order,
      measured: rows?.[i]?.total != null,
      total: rows?.[i]?.total ?? null,
      reported: state.headroom?.[i],
    }))
    .sort((a, b) => {
      if (a.reported != null && b.reported != null && a.reported !== b.reported)
        return b.reported - a.reported;
      if (a.measured !== b.measured) return a.measured ? -1 : 1;
      if (a.measured && a.total !== b.total) return a.total - b.total;
      return a.order - b.order;
    })
    .map((r) => r.seat);
}

export function chooseSeat(candidates, rows, state = {}) {
  const ranked = rankSeats(candidates, rows, state);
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

// The reviewer is never the builder, and never the author's provider/model.
export function reviewerFor(builder, rows, state = {}, authorStamp = null) {
  const stamp = authorStamp || stampFor(typeof builder === "object" ? builder.seat : builder);
  const builderSeat = typeof builder === "object" ? builder.seat : builder;
  const pool = [0, 3, 2, 1].filter(
    (i) => i !== builderSeat && independentOf(stamp, i),
  );
  return chooseSeat(pool, rows, state);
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
