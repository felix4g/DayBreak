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
//   shared thread. It runs only inside a run the founder already approved.

export const subTeams = [
  ["Planner", "Reviewer"],
  ["Scout", "Fact-checker"],
  ["Designer", "Producer"],
  ["Builder", "Tester"],
];

export const subTeamNote = (seat) =>
  "Your sub-agent team is " +
  subTeams[seat].join(" + ") +
  ". Where your platform supports sub-agents, delegate parallelizable parts to them (a team under your team) and stay accountable for the combined result. Where it does not, run those as named workstreams yourself. Either way, report back in this thread what each sub-agent/workstream did, and include their token counts in your usage line only when the provider reports real counts — never estimate.";

const EXHAUSTION =
  /DAYBREAK_USAGE_OUT|usage[ _-]?out|out of (tokens|credits|usage)|usage limit|rate[ _-]?limit|too many requests|quota (exceeded|exhausted|reached)|credits? (exhausted|depleted)|limit (reached|exceeded)|resets? (at|in)\b.*\blimit|\b429\b/i;

export function detectExhaustion(text) {
  return typeof text === "string" && EXHAUSTION.test(text);
}

// rows: summarize() output per seat (today). state: {busy:Set, out:Set|object,
// manual:Set} of seat indexes that cannot take work right now.
export function rankSeats(candidates, rows, state = {}) {
  const busy = state.busy || new Set();
  const manual = state.manual || new Set();
  const out = state.out || new Set();
  const isOut = (i) => (out instanceof Set ? out.has(i) : !!out[i]);
  return candidates
    .filter((i) => !busy.has(i) && !manual.has(i) && !isOut(i))
    .map((i, order) => ({
      seat: i,
      order,
      measured: rows?.[i]?.total != null,
      total: rows?.[i]?.total ?? null,
    }))
    .sort((a, b) => {
      // Measured seats first (we know something), least measured spend first.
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
    reason:
      row?.total != null
        ? "least measured usage today (" +
          row.total.toLocaleString() +
          " tokens); remaining quota unknown"
        : "available; usage unreported, remaining quota unknown",
  };
}

// The reviewer is never the builder. Claude reviews by default; if Claude
// built it (or is unavailable), the next capable seat with headroom reviews.
export function reviewerFor(builder, rows, state = {}) {
  const pool = [0, 3, 2, 1].filter((i) => i !== builder);
  return chooseSeat(pool, rows, state);
}

export function remainingLabel() {
  return "remaining unknown";
}
