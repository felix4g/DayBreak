// One chat round. Turns are queued, live or done. Everyone rounds open with
// Claude, let the other desks work side by side and close with Claude. A list
// of named desks keeps the order you wrote.
export const INVITES = 4;
const names = ["claude", "grok", "muse", "codex"];
const local = (seat) => seat === 0 || seat === 3;
export const live = (m) => m?.turns.filter((t) => t.state === "live") || [];
export const queued = (m) => m?.turns.filter((t) => t.state === "queued") || [];
export function startRound({ target, topic, seats, work = "" }) {
  const m = { target, topic, work, turns: [], next: 1, invites: 0, error: "" };
  const all = target === "team";
  seats.forEach((seat, i) =>
    add(
      m,
      seat,
      all ? (i ? (i === seats.length - 1 ? "close" : "") : "open") : "",
    ),
  );
  return m;
}
// "by" is the desk that asked for the turn. The founder is -1.
function add(m, seat, part = "", by = -1) {
  const turn = { id: m.next++, seat, part, by, state: "queued" };
  const last = m.turns.findIndex(
    (t) => t.part === "close" && t.state === "queued",
  );
  if (last < 0) m.turns.push(turn);
  else m.turns.splice(last, 0, turn);
  return turn;
}
// Turns that can start now. A desk has one turn at a time, and one local desk
// at a time works on shared files.
const PATIENCE = 180000;
export function startable(m, busy = [], now = Date.now()) {
  // A desk that answers from its own app holds up the others only briefly.
  const slow = (t) => t.ticket && now - t.sentAt > PATIENCE;
  const active = live(m).map((t) => t.seat);
  const taken = new Set([...active, ...busy]);
  const ready = [];
  for (const t of queued(m)) {
    const others = m.turns.some(
      (o) =>
        o !== t &&
        o.state !== "done" &&
        !slow(o) &&
        (t.part === "close" || o.part === "open"),
    );
    if (others) continue;
    if (m.target !== "team") {
      if (ready.length || live(m).some((o) => !slow(o))) break;
      // A second request to a timed-out folder must wait for its first
      // reply, but the other named desks can still proceed.
      if (active.includes(t.seat)) continue;
    }
    if (taken.has(t.seat) || (m.work && local(t.seat) && [...taken].some(local))) {
      // Only a team round can start another queued desk out of order.
      if (m.target !== "team") break;
      continue;
    }
    taken.add(t.seat);
    ready.push(t);
  }
  return ready;
}
export function finishTurn(turn) {
  turn.state = "done";
  for (const k of ["ticket", "binding", "prompt", "sentAt", "woke", "byHand"]) delete turn[k];
}
export function requeue(turn) {
  finishTurn(turn);
  turn.state = "queued";
}
export const finished = (m) => m.turns.every((t) => t.state === "done");
// Desks a reply asks for by name. Addresses such as team@codex.com do not count.
export function mentioned(text) {
  const found = [];
  for (const [, name] of (text || "").matchAll(
    /(?:^|[\s(*_>])@(claude|grok|muse|codex)\b/gi,
  )) {
    const seat = names.indexOf(name.toLowerCase());
    if (!found.includes(seat)) found.push(seat);
  }
  return found;
}
// A reply can bring in a teammate. Desks that still have a turn see the
// message anyway, and a small limit stops two desks from talking in circles.
export function invite(m, from, text, available) {
  const added = [];
  for (const seat of mentioned(text)) {
    if (m.invites >= INVITES) break;
    if (seat === from || !available.includes(seat)) continue;
    if (queued(m).some((t) => t.seat === seat)) continue;
    m.invites++;
    add(m, seat, "", from);
    added.push(seat);
  }
  return added;
}
// The founder can speak during a round. Named desks get a turn. Otherwise the
// desks still to speak will read it, or Claude answers if none are left.
export function interrupt(m, seats) {
  const targets =
    seats || (m.asks !== undefined ? [m.asks] : queued(m).length ? [] : [0]);
  delete m.asks;
  m.error = "";
  return targets.filter((seat) => {
    if (queued(m).some((t) => t.seat === seat && t.part !== "close"))
      return false;
    add(m, seat);
    return true;
  });
}
// Bring back a saved round. Requests to local tools ended with the app, while
// folder requests can still be answered.
export function reopen(m) {
  if (!m) return null;
  if (!Array.isArray(m.turns)) {
    if (!Array.isArray(m.seats)) return null;
    const round = startRound({ ...m, seats: m.seats });
    round.turns.forEach((t, i) => {
      if (i < m.index) t.state = "done";
      else if (m.covers?.[i] !== undefined) t.from = m.covers[i];
    });
    const now = round.turns[m.index];
    if (now && m.ticket)
      Object.assign(now, {
        state: "live",
        ticket: m.ticket,
        binding: m.binding,
      });
    m = round;
  }
  for (const t of live(m)) if (!t.ticket) requeue(t);
  return finished(m) && m.asks === undefined ? null : m;
}
