import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { outline } from "../ui/team.js";
const native = fs.readFileSync("macos/Daybreak.m", "utf8");
const ui = fs.readFileSync("ui/app.js", "utf8");
test("Claude plans and reviews, Grok and Muse work concurrently, Codex builds", () => {
  assert.deepEqual(
    outline.map(([seat, , deps]) => [seat, deps]),
    [
      [0, []],
      [1, [0]],
      [2, [0]],
      [3, [0, 1, 2]],
      [0, [0, 1, 2, 3]],
    ],
  );
});
test("bridge contract keeps folder binding and provider usage fields", () => {
  assert.match(native, /@"--output-format",@"json"/);
  assert.match(native, /@"exec",@"--json"/);
  assert.match(native, /@"turn.completed"/);
  assert.match(ui, /binding: available\[n\]\?\.binding/);
  assert.match(ui, /r\.usage \?\? null/);
});

import {
  clockMode,
  countTokens,
  summarize,
  unpackReply,
} from "../ui/activity.js";
import { trip, step } from "../ui/walks.js";
import { agenda, seatsFor } from "../ui/conversation.js";
test("clock follows local time at all transitions", () => {
  const sample = [0, 5, 6, 7, 12, 16, 17, 18, 19, 23].map((h) =>
    clockMode(new Date(2026, 2, 9, h, 5)),
  );
  assert.deepEqual(sample, [
    "night",
    "night",
    "dusk",
    "day",
    "day",
    "day",
    "dusk",
    "dusk",
    "night",
    "night",
  ]);
});
test("separate provider counters and no fabricated zeroes", () => {
  const a = countTokens(0, "cli", [
    {
      input_tokens: 11,
      cache_read_input_tokens: 20,
      cache_creation_input_tokens: 3,
      output_tokens: 4,
    },
  ]);
  const b = countTokens(3, "cli", [
    { input_tokens: 45, cached_input_tokens: 18, output_tokens: 7 },
    { input_tokens: 3, output_tokens: 9 },
  ]);
  assert.deepEqual(a, { input: 34, output: 4, total: 38 });
  assert.deepEqual(b, { input: 48, output: 16, total: 64 });
  assert.equal(
    countTokens(1, "api", {
      input_tokens: 20,
      output_tokens: 17,
      total_tokens: 40,
    }).total,
    40,
  );
  assert.equal(
    countTokens(2, "api", { prompt_tokens: 8, completion_tokens: 4 }).total,
    12,
  );
  assert.equal(countTokens(1, "folder", []), null);
  assert.equal(countTokens(1, "folder", { total_tokens: -10 }), null);
  assert.equal(countTokens(1, "folder", { total_tokens: 0 }).total, 0);
  const feed = [
    { seat: 0, tokens: a },
    { seat: 0, tokens: null },
    { seat: 3, tokens: b },
  ];
  assert.deepEqual(summarize(feed, 0), {
    count: 2,
    missing: 1,
    input: 34,
    output: 4,
    total: 38,
  });
  assert.equal(summarize(feed, 1).total, null);
  assert.equal(summarize(feed, 3).total, 64);
  const reply = unpackReply(
    '<!-- daybreak-usage {"input_tokens":12,"output_tokens":35} -->\nConfirmed',
  );
  assert.equal(reply.answer, "Confirmed");
  assert.equal(countTokens(1, "folder", reply.usage).total, 47);
  assert.equal(unpackReply("plain answer").usage, null);
});
test("idle movement returns to all desks, including interrupted trips", () => {
  for (let n = 0; n < 4; n++)
    for (let stop = 0; stop < 4; stop++)
      for (let interrupted of [true, false]) {
        const home = [n + 0.214, 1.6],
          t = trip(n, home, stop);
        let done = false,
          hidden = false;
        for (let k = 0; k < 1100 && !done; k++) {
          const v = step(t, 0.05, interrupted && k >= 17);
          done = !!v.done;
          hidden = hidden || !!v.hidden;
        }
        assert(done);
        assert.equal(hidden, stop === 3 && !interrupted);
        assert(Math.hypot(t.x - home[0], t.z - home[1]) < 0.001);
      }
});
test("each later reply sees previous speakers and Claude closes the round", () => {
  const meeting = {
    target: "team",
    topic: "Decide",
    index: 4,
    seats: seatsFor("team"),
  };
  assert.deepEqual(meeting.seats, [0, 1, 2, 3, 0]);
  assert.deepEqual(seatsFor("2"), [2]);
  const prompt = agenda(
    null,
    [
      { seat: 1, text: "research" },
      { seat: 2, text: "design" },
      { seat: 3, text: "build" },
    ],
    meeting,
  );
  for (const part of [
    "Close the meeting",
    "Grok Bot: research",
    "Muse: design",
    "Codex: build",
    "Decide",
  ])
    assert(prompt.includes(part));
});

import { conferenceTrip } from "../ui/walks.js";
test("meeting seats are distinct and every visitor can return home", () => {
  const ends = new Set();
  for (let i = 0; i < 4; i++) {
    const path = conferenceTrip(i, [i, -3]);
    let pose;
    for (let k = 0; k < 600 && !pose?.waiting; k++)
      pose = step(path, 0.05, false);
    assert(pose.waiting);
    ends.add(path.x + "_" + path.z);
    for (let k = 0; k < 600 && !pose.done; k++) pose = step(path, 0.05, true);
    assert(pose.done);
    assert.deepEqual([path.x, path.z], [i, -3]);
  }
  assert.equal(ends.size, 4);
});

import { recipients } from "../ui/conversation.js";
test("only founder prefixes choose who speaks in the shared room", () => {
  assert.equal(recipients("@All team", "0"), "team");
  assert.equal(recipients("@Muse, @Claude @muse hi", "team"), "2,0");
  assert.equal(recipients("@Grok Bot @codex help", "team"), "1,3");
  assert.equal(recipients("@Unknown hello", "team"), null);
  assert.equal(recipients("Please quote @Codex", "1"), "1");
  assert.equal(recipients("email@company.org", "team"), "team");
  assert(
    !agenda(null, [], {
      target: "1,2",
      topic: "test",
      index: 1,
      seats: [1, 2],
    }).includes("Close the meeting"),
  );
});

import { prepareRestore } from "../ui/recovery.js";
test("restoring an old workspace cannot replay jobs, roll back usage or resume a chat", () => {
  const old = {
    projects: [
      {
        id: "p",
        brief: "Demo",
        tasks: outline.map(([seat]) => ({
          seat,
          answer: "",
          ticket: "old",
          binding: "old",
        })),
      },
    ],
    current: "p",
    threads: {
      p: { meeting: { ticket: "old" }, feed: [{ seat: 0, text: "first" }] },
    },
    drafts: { p: "unsent" },
    checks: { 1: { state: "waiting" } },
  };
  const now = { ledger: [{ stage: "test" }], checks: {} };
  const result = prepareRestore(old, now);
  assert.equal(result.ledger, now.ledger);
  assert.equal(result.checks, now.checks);
  assert.equal(result.threads.p.meeting, null);
  assert.equal(result.threads.p.feed[0].text, "first");
  assert.equal(result.drafts.p, "unsent");
  assert(result.projects[0].tasks.every((t) => !t.ticket && !t.binding));
  assert.equal(old.projects[0].tasks[0].ticket, "old");
  assert.throws(() => prepareRestore({ projects: [{ id: "bad" }] }, now));
});

import {
  detectExhaustion,
  chooseSeat,
  reviewerFor,
  subTeams,
} from "../ui/routing.js";
import { packet } from "../ui/team.js";
test("usage-out detection and token-aware routing route around a dead seat", () => {
  assert(detectExhaustion("DAYBREAK_USAGE_OUT"));
  assert(detectExhaustion("Error 429: rate limit reached"));
  assert(detectExhaustion("You have hit your usage limit"));
  assert(!detectExhaustion("Here is the finished build."));
  // Codex (3) out of usage: build pool [3,0,2,1] must pick a free seat.
  const rows = [
    { total: 900 },
    { total: 100 },
    { total: null },
    { total: 5000 },
  ];
  const pick = chooseSeat([3, 0, 2, 1], rows, { out: { 3: { at: 1 } } });
  assert.equal(pick.seat, 1); // least measured usage among free seats
  assert.match(pick.reason, /remaining quota unknown/);
  // Unmeasured seats never outrank measured ones (no assumed capacity).
  assert.equal(chooseSeat([2, 0], rows, {}).seat, 0);
  // Busy/manual seats are skipped; nobody free means null, not a guess.
  assert.equal(
    chooseSeat([0, 1], rows, { busy: new Set([0]), manual: new Set([1]) }),
    null,
  );
});
test("reviewer is never the builder, even after failover", () => {
  const rows = [{ total: 1 }, { total: 2 }, { total: 3 }, { total: 4 }];
  assert.equal(reviewerFor(3, rows, {}).seat, 0); // Claude reviews Codex
  assert.notEqual(reviewerFor(0, rows, {}).seat, 0); // Claude built it
  assert.notEqual(
    reviewerFor(0, rows, { out: { 3: { at: 1 } } }).seat,
    0,
  );
});
test("sub-agent teams exist under every seat and packets follow reassignment", () => {
  assert.equal(subTeams.length, 4);
  assert(subTeams.every((t) => t.length >= 2));
  const p = {
    brief: "Make a game",
    notes: "",
    history: [],
    tasks: outline.map(([seat], i) => ({
      seat: i === 3 ? 0 : seat, // build reassigned Codex -> Claude
      name: outline[i][1],
      answer: i < 3 ? "done " + i : "",
    })),
  };
  const text = packet(p, 3);
  assert.match(text, /Daybreak Studio · Claude · Build/);
  assert.match(text, /DAYBREAK_USAGE_OUT/);
  assert.match(text, /never review your own work/);
});

test("restore accepts reassigned task seats after failover", () => {
  const snap = {
    projects: [
      {
        id: "p2",
        brief: "Game",
        tasks: outline.map(([seat], i) => ({
          seat: i === 3 ? 0 : i === 4 ? 3 : seat, // Claude built, Codex reviews
          answer: "",
        })),
      },
    ],
    current: "p2",
    threads: {},
    drafts: {},
  };
  const result = prepareRestore(snap, { ledger: [], checks: {}, exhausted: { 3: { at: 1 } } });
  assert.equal(result.projects[0].tasks[3].seat, 0);
  assert.equal(result.projects[0].tasks[4].seat, 3);
  assert.deepEqual(result.exhausted, { 3: { at: 1 } });
});
