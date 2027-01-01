// Event-log group chat router. Founder messages append immediately. Mentions
// from the founder or from agents enqueue seats. A per-round turn cap stops
// agent-to-agent loops. Concurrent seats run only when workspace isolation
// still holds (one local editor at a time).

import { TURN_CAP, mentionPattern, seatFromMention, localSeat } from "./config.js";

export function parseMentions(text, { prefixOnly = false } = {}) {
  const source = String(text || "");
  const seats = [];
  let team = false;
  if (prefixOnly) {
    let rest = source.trimStart();
    while (rest.startsWith("@")) {
      const part = rest.match(
        /^@(claude(?: code)?|grok(?: bot)?|muse|codex|chatgpt(?:\s*\/\s*codex)?|team|all|everyone)(?=$|[\s,:])/i,
      );
      if (!part) return null;
      const id = seatFromMention(part[1]);
      if (id === "team") return "team";
      if (id == null) return null;
      if (!seats.includes(id)) seats.push(id);
      rest = rest.slice(part[0].length).replace(/^[\s,:]+/, "");
    }
    return seats.length ? seats : null;
  }
  mentionPattern.lastIndex = 0;
  let match;
  while ((match = mentionPattern.exec(source))) {
    const id = seatFromMention(match[1]);
    if (id === "team") team = true;
    else if (id != null && !seats.includes(id)) seats.push(id);
  }
  if (team) return "team";
  return seats;
}

export function defaultTeamSeats() {
  return [0, 1, 2, 3, 0];
}

export function startRound({
  target,
  topic,
  seats,
  work = "",
  cap = TURN_CAP,
} = {}) {
  const invited =
    target === "team" ? defaultTeamSeats() : Array.isArray(seats) ? seats : [];
  return {
    target,
    topic,
    work,
    queue: invited.map((seat, index) => ({
      seat,
      reason: target === "team" && index === invited.length - 1 ? "close" : "invited",
    })),
    live: {},
    turns: 0,
    cap,
    failovers: [],
    events: [{ type: "founder", topic, at: Date.now() }],
    closerHeld: target === "team",
  };
}

export function liveSeats(round) {
  return Object.keys(round?.live || {}).map(Number);
}

export function enqueue(round, seat, reason) {
  if (!round || seat == null || seat < 0 || seat > 3) return false;
  if (round.turns + round.queue.length + liveSeats(round).length >= round.cap)
    return false;
  if (round.live[seat]) return false;
  if (round.queue.some((item) => item.seat === seat && item.reason !== "close"))
    return false;
  round.queue.push({ seat, reason: reason || "mentioned" });
  round.events.push({ type: "enqueue", seat, reason, at: Date.now() });
  return true;
}

export function applyAgentMentions(round, fromSeat, text) {
  const found = parseMentions(text);
  if (found === "team") {
    let added = 0;
    for (const seat of [0, 1, 2, 3])
      if (seat !== fromSeat && enqueue(round, seat, "mentioned by teammate"))
        added++;
    return added;
  }
  let added = 0;
  for (const seat of found || [])
    if (seat !== fromSeat && enqueue(round, seat, "mentioned by teammate"))
      added++;
  return added;
}

export function founderInterrupt(round, text, target) {
  if (!round) return startRound({ target, topic: text, seats: target === "team" ? defaultTeamSeats() : target });
  round.events.push({ type: "founder", topic: text, at: Date.now() });
  round.topic = text;
  const seats =
    target === "team"
      ? [0, 1, 2, 3]
      : Array.isArray(target)
        ? target
        : [];
  for (const seat of seats) enqueue(round, seat, "founder");
  return round;
}

export function nextDispatch(round, { busy = new Set(), editing = false, workspace = false } = {}) {
  if (!round) return [];
  const ready = [];
  const taken = new Set([...busy, ...liveSeats(round)]);
  let localEditor = editing || [...taken].some((seat) => localSeat(seat) && workspace);
  const pendingClose = round.queue.find((item) => item.reason === "close");
  const othersWaiting =
    round.queue.some((item) => item.reason !== "close") ||
    liveSeats(round).some((seat) => seat !== 0);
  const openerPending =
    round.target === "team" &&
    round.turns === 0 &&
    round.queue[0]?.seat === 0 &&
    round.queue[0]?.reason === "invited";
  for (let i = 0; i < round.queue.length; ) {
    const item = round.queue[i];
    if (item.reason === "close" && (othersWaiting || liveSeats(round).length)) {
      i++;
      continue;
    }
    if (openerPending && !(item.seat === 0 && item.reason === "invited")) {
      i++;
      continue;
    }
    if (taken.has(item.seat)) {
      i++;
      continue;
    }
    if (workspace && localSeat(item.seat) && localEditor) {
      i++;
      continue;
    }
    round.queue.splice(i, 1);
    taken.add(item.seat);
    if (workspace && localSeat(item.seat)) localEditor = true;
    ready.push(item);
    if (round.turns + ready.length + liveSeats(round).length >= round.cap) break;
    // Discussion turns may overlap; keep scanning for more safe seats.
    if (!workspace && ready.length >= 4) break;
  }
  if (pendingClose && !round.queue.includes(pendingClose) && !ready.includes(pendingClose)) {
    // closer remains queued until others finish
  }
  return ready;
}

export function markLive(round, seat, meta = {}) {
  round.live[seat] = { ...meta, seat, at: Date.now() };
}

export function clearLive(round, seat) {
  if (round?.live) delete round.live[seat];
}

export function completeTurn(round, seat, text) {
  clearLive(round, seat);
  round.turns++;
  round.events.push({ type: "reply", seat, at: Date.now() });
  applyAgentMentions(round, seat, text);
  return round.turns >= round.cap;
}

export function roundOpen(round) {
  return !!(
    round &&
    (round.queue.length || liveSeats(round).length) &&
    round.turns < round.cap
  );
}

export function skipSeat(round, seat) {
  if (!round) return;
  clearLive(round, seat);
  round.queue = round.queue.filter((item) => item.seat !== seat);
  round.turns++;
}
