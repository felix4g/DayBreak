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
  assert.match(native, /@"--output-format",@"stream-json"/);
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
import {
  startRound,
  startable,
  finishTurn,
  finished,
  invite,
  interrupt,
  mentioned,
  reopen,
  queued,
} from "../ui/rounds.js";
const begin = (m, busy) => {
  const now = startable(m, busy);
  for (const t of now) t.state = "live";
  return now.map((t) => t.seat);
};
const end = (m) =>
  m.turns.filter((t) => t.state === "live").forEach(finishTurn);
test("Everyone opens with Claude, works side by side and closes with Claude", () => {
  const m = startRound({ target: "team", topic: "x", seats: [0, 1, 2, 3, 0] });
  assert.deepEqual(begin(m), [0]);
  assert.deepEqual(begin(m), []);
  end(m);
  assert.deepEqual(begin(m), [1, 2, 3]);
  finishTurn(m.turns[1]);
  assert.deepEqual(begin(m), []);
  end(m);
  assert.deepEqual(begin(m), [0]);
  end(m);
  assert(finished(m));
});
test("named desks keep their order and shared files have one local editor", () => {
  const named = startRound({ target: "3,1", topic: "x", seats: [3, 1] });
  assert.deepEqual(begin(named), [3]);
  assert.deepEqual(begin(named), []);
  end(named);
  assert.deepEqual(begin(named), [1]);
  const shared = startRound({
    target: "team",
    seats: [0, 1, 2, 3, 0],
    work: "folder",
  });
  begin(shared);
  end(shared);
  interrupt(shared, [0]);
  assert.deepEqual(begin(shared), [1, 2, 3]);
  assert.deepEqual(begin(shared), []);
});
test("a busy first desk keeps its place in a named conversation", () => {
  const named = startRound({ target: "3,1", seats: [3, 1] });
  assert.deepEqual(begin(named, [3]), []);
  named.work = "folder";
  assert.deepEqual(begin(named, [0]), []);
  assert.deepEqual(begin(named), [3]);
  end(named);
  assert.deepEqual(begin(named), [1]);
  // An already dispatched folder request still has its normal time limit.
  const slow = startRound({ target: "1,3", seats: [1, 3] });
  Object.assign(slow.turns[0], { state: "live", ticket: "t", sentAt: 1000 });
  assert.deepEqual(startable(slow, [], 2000), []);
  assert.deepEqual(startable(slow, [], 200000), [slow.turns[1]]);
  const repeat = startRound({ target: "1", seats: [1] });
  Object.assign(repeat.turns[0], { state: "live", ticket: "t", sentAt: 1000 });
  interrupt(repeat, [1, 3]);
  assert.deepEqual(startable(repeat, [], 181000), []);
  assert.deepEqual(startable(repeat, [], 181001), [repeat.turns[2]]);
  finishTurn(repeat.turns[0]);
  assert.deepEqual(begin(repeat), [1]);
  const team = startRound({ target: "team", seats: [0, 1, 2, 3, 0] });
  finishTurn(team.turns[0]);
  assert.deepEqual(begin(team, [1]), [2, 3]);
});
test("desks can bring in a teammate, within a limit", () => {
  assert.deepEqual(
    mentioned("Next, @Grok and (@Muse). Mail a@codex.com"),
    [1, 2],
  );
  const m = startRound({ target: "0", topic: "x", seats: [0] });
  begin(m);
  end(m);
  assert.deepEqual(invite(m, 0, "@Claude @Codex @Muse", [0, 1, 3]), [3]);
  assert.deepEqual(invite(m, 0, "@Codex again", [3]), []);
  for (let n = 0; n < 9; n++) {
    begin(m);
    end(m);
    invite(m, n % 2 ? 3 : 1, n % 2 ? "@Grok" : "@Codex", [1, 3]);
  }
  assert.equal(m.turns.length, 5);
});
test("the founder can speak during a round or answer a blocked desk", () => {
  const m = startRound({ target: "team", topic: "x", seats: [0, 1, 2, 3, 0] });
  begin(m);
  assert.deepEqual(interrupt(m, null), []);
  assert.deepEqual(interrupt(m, [3]), []);
  assert.deepEqual(interrupt(m, [0]), [0]);
  assert.equal(m.turns.at(-1).part, "close");
  const solo = startRound({ target: "2", topic: "x", seats: [2] });
  begin(solo);
  end(solo);
  solo.asks = 2;
  assert.deepEqual(interrupt(solo, null), [2]);
  assert.equal(solo.asks, undefined);
});
test("a round saved by an earlier build reopens where it stopped", () => {
  const old = {
    target: "team",
    topic: "x",
    seats: [0, 1, 2, 3, 0],
    index: 1,
    ticket: "abc",
    binding: "b",
  };
  const m = reopen(old);
  assert.equal(m.turns[1].ticket, "abc");
  assert.deepEqual(
    queued(m).map((t) => t.seat),
    [2, 3, 0],
  );
  assert.equal(reopen({ ...old, index: 5, ticket: "" }), null);
  const lost = startRound({ target: "3", topic: "x", seats: [3] });
  begin(lost);
  assert.equal(queued(reopen(lost)).length, 1);
});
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
test("partial folder usage never changes the reply or fabricates a total", () => {
  for (const header of ['{"input_tokens":8}', '{"output_tokens":4}', '{"total_tokens":2,"input_tokens":8}', '{bad}']) {
    const r = unpackReply("<!-- daybreak-usage " + header + " -->\r\nDAYBREAK_PASS");
    assert(passed(r.answer));
    assert.equal(r.usage, null);
  }
  const report = unpackReply(
    '<!-- daybreak-usage {"input_tokens":12,"plan_used_percent":45} -->\nDAYBREAK_USAGE_OUT',
  );
  assert(usageOut(report.answer));
  assert.deepEqual(report.plan, { used: 45 });
  assert.equal(report.usage, null);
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
  const meeting = startRound({
    target: "team",
    topic: "Decide",
    seats: seatsFor("team"),
  });
  assert.deepEqual(
    meeting.turns.map((t) => t.seat),
    [0, 1, 2, 3, 0],
  );
  assert.deepEqual(seatsFor("2"), [2]);
  const prompt = agenda(
    null,
    [
      { seat: 1, text: "research" },
      { seat: 2, text: "design" },
      { seat: 3, text: "build" },
    ],
    meeting,
    meeting.turns[4],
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
  const pair = startRound({ target: "1,2", topic: "test", seats: [1, 2] });
  assert(!agenda(null, [], pair, pair.turns[1]).includes("Close the meeting"));
});

import { prepareRestore } from "../ui/recovery.js";
import { readThread, asks } from "../ui/thread.js";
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
  left,
  spent,
  cover,
  builder,
  mergeLimits,
  planLimits,
  currentLimits,
  latestPlan,
  usageOut,
  subTeams,
} from "../ui/routing.js";
import { packet, deskOf } from "../ui/team.js";
import { passed, blocked } from "../ui/conversation.js";
const uses = (...n) => ({
  limited: false,
  windows: n.map((used) => ({ used })),
});
test("takeover uses reported limits, prefers free desks and never guesses", () => {
  const modes = ["cli", "folder", "manual", "cli"];
  assert.equal(left(undefined), null);
  assert.equal(left(uses(15, 40)), 60);
  assert(spent({ limited: true, windows: [] }) && spent(uses(100)));
  assert(!spent(undefined));
  assert.equal(cover(0, { modes, limits: { 3: uses(20) } }), 3);
  assert.equal(cover(0, { modes, limits: { 3: uses(100) } }), 1);
  assert.equal(cover(0, { modes, limits: { 3: uses(20) }, busy: [3] }), 1);
  assert.equal(cover(0, { modes, limits: {}, avoid: [1, 3] }), null);
  assert.equal(builder({ modes, limits: { 0: uses(10), 3: uses(70) } }), 0);
  assert.equal(builder({ modes, limits: { 0: uses(10), 3: uses(20) } }), 3);
  assert.equal(builder({ modes, limits: { 0: uses(10) } }), 3);
});
test("a limit seen in a run holds until a newer report clears it", () => {
  const marks = { 3: { at: 5000, until: 90000 } };
  assert(mergeLimits({ 3: { at: 4, ...uses(20) } }, marks, 6000)[3].limited);
  assert(!mergeLimits({ 3: { at: 6, ...uses(20) } }, marks, 7000)[3].limited);
  assert.deepEqual(marks, {});
});
test("only an exact usage-out line hands work over", () => {
  assert(usageOut("DAYBREAK_USAGE_OUT\n") && usageOut("`DAYBREAK_USAGE_OUT`"));
  assert(!usageOut("Added retries for HTTP 429 and rate limit errors."));
  assert(!usageOut("If you are out, reply DAYBREAK_USAGE_OUT."));
  assert(passed("DAYBREAK_PASS") && !passed("PASS\nAll checks passed."));
  assert(blocked("Done.\n**BLOCKED:** Which logo?"));
  assert(!blocked("The request is blocked: see logs."));
});
test("folder apps can report real plan usage without token counts", () => {
  const r = unpackReply(
    '<!-- daybreak-usage {"plan_used_percent":1.5,"plan_resets_at":"2026-12-31T06:32:00Z"} -->\nDone',
  );
  assert.equal(r.answer, "Done");
  assert.equal(r.usage, null);
  const reset = Date.parse("2026-12-31T06:32:00Z");
  assert.deepEqual(r.plan, { used: 1.5, resetsAt: reset / 1000 });
  const plans = { 1: { ...r.plan, at: reset - 5000 } };
  assert.equal(left(planLimits(plans, reset - 1)[1]), 98.5);
  assert.deepEqual(planLimits(plans, reset + 1), {});
});
test("a step reassigned by an earlier build can still be restored", () => {
  const tasks = [0, 1, 2, 0, 3].map((seat) => ({ seat, answer: "done" }));
  const old = { projects: [{ id: "p", brief: "x", tasks, history: [] }] };
  const next = prepareRestore(old, {}).projects[0].tasks;
  assert.deepEqual(
    next.map((t) => t.seat),
    [0, 1, 2, 3, 0],
  );
  assert.deepEqual(next.map(deskOf), [0, 1, 2, 0, 3]);
});
test("sub-agent teams exist under every seat and packets follow reassignment", () => {
  assert.equal(subTeams.length, 4);
  assert(subTeams.every((t) => t.length >= 2));
  const p = {
    brief: "Make a game",
    notes: "",
    history: [],
    tasks: outline.map(([seat], i) => ({
      seat,
      ...(i === 3 && { by: 0 }), // Claude takes the build over from Codex
      name: outline[i][1],
      answer: i < 3 ? "done " + i : "",
    })),
  };
  const text = packet(p, 3);
  assert.match(text, /Daybreak Studio · Claude · Build/);
  assert.match(text, /DAYBREAK_USAGE_OUT/);
  assert.match(text, /Never approve your own work/);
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
  const plans = { 1: { used: 2, at: 1 } };
  const result = prepareRestore(snap, { ledger: [], checks: {}, plans });
  // Unfinished steps return to their own desk and are routed again.
  assert.deepEqual(result.projects[0].tasks.map(deskOf), [0, 1, 2, 3, 0]);
  assert.deepEqual(result.plans, plans);
});

test("private chats are kept when a workspace is restored", () => {
  const chat = { feed: [{ seat: -1, text: "hi" }], meeting: null };
  const old = { projects: [], threads: { "dm-2": chat }, drafts: {} };
  assert.equal(prepareRestore(old, {}).threads["dm-2"].feed.length, 1);
});

test("the GitHub thread shows who wrote to whom and who was asked", () => {
  const at = (n) => "2026-01-01T00:0" + n + ":00Z";
  const posts = readThread([
    { at: at(3), body: "**Optimus / Muse: PASS** ok" },
    {
      at: at(1),
      body: "**Claude Code: ready.**\n\nNEXT: Muse\n\n---\n_Generated by [Claude Code](x)_",
    },
    { at: at(2), body: "unsigned note" },
    {
      at: at(4),
      body: "**Claude Code: split.**\n\n**Grok:** review this.\n**Next, so nobody waits:** I build.",
    },
    { at: at(5), body: "Nobody signed this ALERT" },
    { at: at(6), body: "**Codex: ALERT**\nNEXT: all" },
  ]);
  assert.deepEqual(
    posts.map((p) => [p.seat, p.to]),
    [
      [0, [2]],
      [2, [0]],
      [0, [1]],
      [3, "team"],
    ],
  );
  assert(!posts[0].text.includes("Generated"));
  assert.deepEqual(Object.keys(asks(posts.slice(0, 3))), ["1"]);
  assert.deepEqual(Object.keys(asks(posts)), ["0", "1", "2"]);
  assert.equal(asks(posts)[0].by, 3);
});
test("alerts are never dropped and their writer is never guessed", () => {
  const read = (body) => {
    const [p] = readThread([{ at: "2026-01-01T00:00:00Z", body }]);
    return p && [p.seat, p.to, p.asks];
  };
  assert.deepEqual(read("**Codex: ALERT — tests fail on main**\n\nNEXT: all"), [3, "team", true]);
  assert.deepEqual(read("**Muse: ALERT — sign-in changed**"), [2, "team", true]);
  assert.deepEqual(read("ALERT: **Grok Bot:** main does not build"), [1, "team", true]);
  assert.deepEqual(read("ALERT: Codex token count may have leaked\nNEXT: all"), [null, "team", true]);
  assert.deepEqual(read("**Claude Code: ALERT — look**\nNEXT: Codex"), [0, [3], true]);
  assert.equal(read("please read this alert"), undefined);
});

test("an app that takes long holds the round only briefly", () => {
  const m = startRound({ target: "team", topic: "x", seats: [0, 1, 3, 0] });
  m.turns[0].state = "done";
  m.turns[2].state = "done";
  Object.assign(m.turns[1], { state: "live", ticket: "t", sentAt: 1000 });
  assert.deepEqual(startable(m, [], 2000), []);
  assert.deepEqual(
    startable(m, [], 200000).map((t) => t.part),
    ["close"],
  );
});

test("the arcade and workshop can be reached and left", () => {
  for (const place of [4, 5])
    for (let seat = 0; seat < 4; seat++) {
      const t = trip(seat, [seat, -2], place);
      let pose;
      for (let i = 0; i < 900 && !pose?.waiting; i++) pose = step(t, 0.05, false);
      assert(pose.waiting && t.z > 9);
      for (let i = 0; i < 1500 && !pose.done; i++) pose = step(t, 0.05, true);
      assert(pose.done);
      assert.deepEqual([t.x, t.z], [seat, -2]);
    }
});

test("without Claude, Everyone has no opener or closer and works side by side", () => {
  // present("team") drops offline desks, so Claude offline leaves [1, 2, 3].
  const m = startRound({ target: "team", topic: "x", seats: [1, 2, 3] });
  assert.deepEqual(
    m.turns.map((t) => t.part),
    ["", "", ""],
  );
  assert.deepEqual(begin(m), [1, 2, 3]);
  for (const turn of m.turns) {
    const prompt = agenda(null, [], m, turn);
    assert(!prompt.includes("Open this discussion"));
    assert(!prompt.includes("Close the meeting"));
  }
  const solo = startRound({ target: "team", topic: "x", seats: [2] });
  assert.equal(solo.turns[0].part, "");
  // Claude connected with a middle desk offline keeps the bookends.
  const partial = startRound({ target: "team", topic: "x", seats: [0, 3, 0] });
  assert.deepEqual(
    partial.turns.map((t) => t.part),
    ["open", "", "close"],
  );
  // A round saved with the old mislabeling is repaired on reopen, but a
  // turn another desk legitimately took over keeps its part.
  const saved = startRound({ target: "team", topic: "x", seats: [1, 2, 3] });
  saved.turns[0].part = "open";
  Object.assign(saved.turns[2], { part: "close" });
  assert.deepEqual(
    reopen(saved).turns.map((t) => t.part),
    ["", "", ""],
  );
  const covered = startRound({
    target: "team",
    topic: "x",
    seats: [0, 1, 2, 3, 0],
  });
  Object.assign(covered.turns[4], { seat: 3, from: 0 });
  assert.equal(reopen(covered).turns[4].part, "close");
});
test("invites see mentions in brackets and quotes, not addresses", () => {
  assert.deepEqual(mentioned("[@Codex] please"), [3]);
  assert.deepEqual(mentioned('"@Codex" and \'@Muse\''), [3, 2]);
  assert.deepEqual(mentioned("`@Grok` {@Claude} <@Codex> “@Muse”"), [
    1, 0, 3, 2,
  ]);
  assert.deepEqual(mentioned("Mail a@codex.com or team@claude.com"), []);
  const m = startRound({ target: "0", topic: "x", seats: [0] });
  begin(m);
  end(m);
  assert.deepEqual(invite(m, 0, "Next: [@Codex] to build it", [3]), [3]);
});
test("reopening a waiting folder turn restores its sent time", () => {
  const before = Date.now();
  const old = reopen({
    target: "team",
    topic: "x",
    seats: [0, 1, 2, 3, 0],
    index: 1,
    ticket: "abc",
    binding: "b",
  });
  assert(Number.isFinite(old.turns[1].sentAt));
  assert(old.turns[1].sentAt >= before && old.turns[1].sentAt <= Date.now());
  // A real saved sent time is kept, not restarted.
  const kept = reopen({
    target: "team",
    topic: "x",
    seats: [0, 1, 2, 3, 0],
    index: 1,
    ticket: "abc",
    binding: "b",
    sentAt: 12345,
  });
  assert.equal(kept.turns[1].sentAt, 12345);
  // Current-format rounds saved without a sent time get one too, so the
  // patience limit can still free Claude's close.
  const m = startRound({ target: "team", topic: "x", seats: [0, 1, 2, 3, 0] });
  m.turns[0].state = "done";
  m.turns[2].state = "done";
  m.turns[3].state = "done";
  Object.assign(m.turns[1], { state: "live", ticket: "t", sentAt: "soon" });
  const reopened = reopen(m);
  assert(Number.isFinite(reopened.turns[1].sentAt));
  assert.deepEqual(startable(reopened, [], Date.now()), []);
  assert.deepEqual(
    startable(reopened, [], reopened.turns[1].sentAt + 200000).map(
      (t) => t.part,
    ),
    ["close"],
  );
});

test("desks working side by side are told whose replies are still coming", () => {
  const m = startRound({ target: "team", topic: "Hello", seats: [0, 1, 2, 3, 0] });
  const [open, grok, muse, codex, close] = m.turns;
  const text = (t) => agenda(null, [], m, t);
  assert.doesNotMatch(text(open), /Working on this same message now/);
  finishTurn(open);
  for (const t of [grok, muse, codex]) t.state = "live";
  assert.match(text(muse), /now: Grok Bot, Codex\. Their replies are not below yet/);
  finishTurn(grok);
  assert.match(text(muse), /now: Codex\. /);
  finishTurn(muse);
  finishTurn(codex);
  assert.doesNotMatch(text(close), /Working on this same message now/);
  const named = startRound({ target: "named", topic: "Hello", seats: [1, 2] });
  assert.doesNotMatch(agenda(null, [], named, named.turns[1]), /Working on this same/);
});

test("a local plan reading expires even when no newer one arrives", () => {
  const at = 1_800_000_000,
    ms = at * 1000,
    hour = 3600000;
  const readings = {
    0: {
      at,
      limited: true,
      windows: [
        { name: "5-hour", used: 100, resetsAt: at + 3600 },
        { name: "Weekly", used: 20, resetsAt: at + 86400 },
      ],
    },
    3: { at, limited: false, windows: [{ name: "Weekly", used: 40 }] },
  };
  assert.equal(left(currentLimits(readings, ms)[0]), 0);
  // The full window reset and the block without a reset time is an hour old.
  assert.equal(left(currentLimits(readings, ms + hour)[0]), 80);
  assert.equal(left(currentLimits(readings, ms + hour)[3]), 60);
  for (const seat of [0, 3])
    assert.equal(left(currentLimits(readings, ms + 24 * hour)[seat]), null);
});

test("remaining plan tokens are explicit and never derived from consumption", () => {
  const parse = (data) => unpackReply("<!-- daybreak-usage " + JSON.stringify(data) + " -->\nAnswer");
  for (const v of [-1, 1.1, "30", null, Number.MAX_SAFE_INTEGER + 1])
    assert.equal(parse({plan_remaining_tokens:v}).plan, undefined);
  assert.equal(parse({total_tokens:900, context_window:1000}).plan, undefined);
  const report = parse({plan_remaining_tokens:42, plan_used_percent:9});
  assert.deepEqual(report.plan, { used:9, remaining:42 });
  assert.equal(report.usage, null);
  const p = {1:{remaining:0, at:1000, resetsAt:5}};
  assert.equal(left(planLimits(p, 4999)[1]), 0);
  assert.equal(planLimits(p, 5000)[1], undefined);
  assert.equal(left(planLimits({1:{remaining:42, at:1000}},2000)[1]), null);
});

test("a newer window supersedes a previous balance and empty reads do not hide it", () => {
  const balance = { at: 10, remaining: 0, limited: true, windows: [] };
  const fresh = { at: 15, limited: false, windows: [{ used: 21 }] };
  assert.equal(left(latestPlan(fresh, balance)), 79);
  assert.equal(left(latestPlan({...fresh, windows: []}, balance)), 0);
  assert.equal(left(latestPlan({...fresh, at: 9}, balance)), 0);
  assert.equal(planLimits({1:{remaining:37, at:1000, resetsAt:0}},2000)[1], undefined);
});

test("Drive can add whitespace after the usage header", () => {
  const report = unpackReply('<!-- daybreak-usage {"plan_used_percent":37.5} -->  \t\r\nHello');
  assert.equal(report.plan.used, 37.5);
  assert.equal(report.answer, "Hello");
});

test("a Muse percentage probe cannot undo an explicit refusal", () => {
  const marks = { 2: { at: 1000, until: 80000, holdUntilReset: true } };
  const fresh = { 2: { at: 31, ...uses(97) } };
  const modes = ["manual", "manual", "cli", "manual"];
  assert.equal(cover(0, { modes, limits: mergeLimits(fresh, marks, 32000) }), null);
  assert.equal(cover(0, { modes, limits: mergeLimits(fresh, marks, 80000) }), 2);
});
