const { JSDOM, VirtualConsole } = require("jsdom");
const fs = require("fs"),
  assert = require("node:assert/strict");
const html = fs.readFileSync(
  "build/Daybreak.app/Contents/Resources/Office.html",
  "utf8",
);
let points = [],
  cache = {},
  exported = "",
  orders = [],
  saved = [],
  oldfile = "",
  testReply = false;
let useFolders = false,
  prompts = [],
  replySeat = 0,
  testCode = "",
  collected = null,
  team = null,
  requests = [],
  plan = {},
  full = [],
  say4 = null,
  hold = null,
  github = [],
  modesNow = null,
  broken = {},
  setup = [],
  woke;
const calls = async ({ action, params }) => {
  switch (action) {
    case "snapshots":
      return {
        items: points.map((s, i) => ({
          name: String(i),
          at: 1000 * i,
          manual: true,
          size: 1024,
        })),
      };
    case "checkpoint":
      points.push(structuredClone(params));
      return {};
    case "readSnapshot":
      return structuredClone(points[Number(params.name)]);
    case "load":
      return structuredClone(cache);
    case "store":
      cache = structuredClone(params);
      saved.push(true);
      return {};
    case "download":
      exported = params.value;
      return {};
    case "import":
      return { body: oldfile };
    case "thread":
      if (!github) throw new Error("Could not read the GitHub thread.");
      return { items: github };
    case "capacity":
      return plan === "hang" ? new Promise(() => {}) : structuredClone(plan);
    case "workspace":
      team =
        params.op === "choose"
          ? { id: "w" + requests.length, name: "Shop" }
          : null;
      return calls({ action: "status", params: {} });
    case "status":
      return Object.assign(
        ["cli", "manual", "manual", "cli"].map((mode, i) => ({
          mode: modesNow
            ? modesNow[i]
            : mode === "cli"
              ? mode
              : useFolders
                ? "folder"
                : testReply
                  ? "api"
                  : "manual",
          label: "Test " + i,
          binding: "folder" + i,
          folder: "Team " + i,
        })),
        { workspace: team || {} },
      );
    case "connectAll":
    case "login":
      setup.push(params.seat ?? "all");
      return {};
    case "wake":
      setup.push(params);
      return calls({ action: "status", params: {} });
    case "collect":
      assert.equal(params.binding, "folder" + params.seat);
      assert.equal(params.ticket, "ticket" + params.seat);
      if (collected) return collected(params);
      return params.seat === replySeat
        ? { answer: testCode || "Folder result " + params.seat }
        : {};
    case "run":
      orders.push(params.seat);
      requests.push(params);
      if (full.includes(params.seat))
        throw new Error("Limit reached. No plan usage left.");
      prompts.push(params.prompt);
      if (hold?.[params.seat]) await hold[params.seat];
      if (broken[params.seat]) throw new Error(broken[params.seat]);
      if (params.mode === "folder") {
        assert.equal(params.binding, "folder" + params.seat);
        return { ticket: "ticket" + params.seat, woke };
      }
      return {
        usage: [
          {
            input_tokens: 11,
            cache_read_input_tokens: 20,
            cache_creation_input_tokens: 3,
            output_tokens: 4,
          },
        ],
        answer: say4?.[params.seat]
          ? say4[params.seat]
          : orders.length === 5
            ? "PASS\nTest check"
            : "record for stage " + orders.length,
      };
    case "copy":
      return {};
    default:
      throw new Error("Unexpected call: " + action);
  }
};
function run() {
  const logs = new VirtualConsole();
  logs.on("jsdomError", (e) => {
    if (!e.message.includes("canvas") && !e.message.includes("parse CSS"))
      console.error("jsdom", e.message);
  });
  const app = new JSDOM(html, {
    url: "about:blank",
    pretendToBeVisual: true,
    runScripts: "dangerously",
    virtualConsole: logs,
    beforeParse(w) {
      w.pollers = [];
      w.setInterval = (fn, ms) => {
        if (ms === 4600) w.pollers.push(fn);
        if (ms === 30000) w.pollUsage = fn;
        if (ms === 300000) w.pollBackground = fn;
      };
      w.webkit = { messageHandlers: { daybreak: { postMessage: calls } } };
      w.HTMLDialogElement.prototype.showModal = function () {
        this.setAttribute("open", "");
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.removeAttribute("open");
      };
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.TextDecoder = TextDecoder;
      w.TextEncoder = TextEncoder;
      const old = w.setTimeout.bind(w);
      w.setTimeout = (fn, t, ...args) => old(fn, t === 2300 ? 2 : t === 45000 ? 40 : t, ...args);
    },
  });
  return app;
}
let app;
const doc = () => app.window.document;
const qs = (sel) => doc().querySelector(sel);
function click(a, sel = "") {
  let element = qs(sel + '[data-action="' + a + '"]');
  assert(element, "missing " + a);
  element.click();
}
// The review opens only for desks you have not agreed to yet.
const confirm = () => {
  if (qs("#modal").open) click("confirmChat");
};
const wait = () => new Promise((res) => setImmediate(res));
const wake = async () => {
  for (let i = 0; i < 5; i++) await wait();
};
(async () => {
  app = run();
  await wake();
  assert.equal(qs("h2").textContent, "Your team");
  assert.equal(qs(".roster").children.length, 4);
  app.window.daybreakMenu("connect");
  assert(qs("#modal").textContent.includes("Claude Code"));
  assert(!qs("#modal").textContent.includes("Download for Mac"));
  click("close");
  click("example");
  for (
    let attempts = 0;
    attempts < 100 && !cache.projects[0].tasks.every((t) => t.answer);
    attempts++
  )
    await new Promise((res) => setTimeout(res, 15));
  await wake();
  assert(cache.projects[0].tasks.every((t) => t.answer));
  assert.equal(cache.ledger.length, 0);
  click("approve");
  click("export", "#modal ");
  await wake();
  assert(exported.includes("SenseSort"));
  oldfile = exported;
  assert(cache.projects[0].approved);
  app.window.close();
  app = run();
  await wake();
  assert(qs("#sidebar").textContent.includes("Approved"));
  app.window.daybreakMenu("projects");
  click("import");
  await wake();
  assert.equal(cache.projects.length, 2);
  assert(cache.projects[0].tasks[3].answer.includes("html"));
  assert(cache.projects[0].approved);
  console.log(
    "PASS: bundled Mac UI, four desks, demo, approval, export, reload and import",
  );
  app.window.close();
  testReply = true;
  app = run();
  await wake();
  app.window.daybreakMenu("new");
  qs("#brief").value = "Build a mock study app";
  click("assign");
  click("confirmRun");
  await wake();
  assert.deepEqual(orders, [0, 1, 2, 3, 0]);
  assert(cache.projects[0].tasks.every((t) => t.answer));
  assert.equal(cache.projects[0].approved, false);
  assert(qs("#modal").textContent.includes("Review passed"));
  click("redo", "#modal ");
  qs("#edits").value = "Use an orange title";
  click("confirmRedo");
  assert.deepEqual(
    cache.projects[0].tasks.map((t) => !!t.answer),
    [true, true, true, false, false],
  );
  assert.equal(cache.projects[0].history.length, 2);
  click("export", "#modal ");
  await wake();
  oldfile = exported;
  click("close");
  app.window.daybreakMenu("projects");
  click("import");
  await wake();
  assert.equal(cache.projects[0].history.length, 2);
  assert.equal(cache.projects[0].notes, "Use an orange title");
  assert.equal(cache.projects.length, 4);
  assert(!cache.projects[0].tasks[3].answer);
  console.log(
    "PASS: simulated CLI replies, parallel steps, build, review, revisions, prior versions and partial import",
  );
  app.window.close();
  testReply = false;
  orders = [];
  app = run();
  await wake();
  app.window.daybreakMenu("new");
  qs("#brief").value = "Design a local coding challenge";
  click("assign");
  click("confirmRun");
  await wake();
  await wake();
  await wake();
  // Nobody is asked to copy and paste. Connected desks cover for the others.
  assert.deepEqual(orders, [0, 3, 0, 3, 0]);
  assert.deepEqual(cache.projects[0].tasks.map((t) => t.by ?? t.seat), [0, 3, 0, 3, 0]);
  assert(cache.projects[0].tasks.every((t) => t.answer));
  assert.equal(cache.projects[0].approved, false);
  console.log(
    "PASS: two signed-in CLI stand-ins cover for Grok Bot and Muse through final review",
  );
  app.window.close();
  // With one desk, its own build cannot be reviewed. The step says what to do.
  orders = [];
  modesNow = ["cli", "manual", "manual", "manual"];
  app = run();
  await wake();
  app.window.daybreakMenu("new");
  qs("#brief").value = "One desk only";
  click("assign");
  click("confirmRun");
  for (let n = 0; n < 4; n++) await wake();
  assert.deepEqual(orders, [0, 0, 0, 0]);
  assert(cache.projects[0].tasks[4].error.includes("Connect another desk"));
  qs('[data-action="task"][data-v="4"]').click();
  assert(qs('#modal [data-action="connect"]'));
  assert(!qs("#modal textarea"));
  app.window.close();
  // Run alone, a review still held by its builder moves on and never goes quiet.
  const reviewAlone = async () => {
    delete cache.projects[0].tasks[4].by;
    cache.projects[0].tasks[4].seat = cache.projects[0].tasks[3].by ?? 0;
    cache.projects[0].tasks[4].error = "";
    orders = [];
    app = run();
    await wake();
    qs('[data-action="task"][data-v="4"]').click();
    qs('#modal [data-action="single"]').click();
    await wake();
  };
  await reviewAlone();
  assert.deepEqual(orders, []);
  assert(cache.projects[0].tasks[4].error.includes("isn’t connected"));
  app.window.close();
  // A builder that is out of usage does not hold up a connected reviewer.
  modesNow = ["cli", "manual", "manual", "cli"];
  plan = { 0: { at: Math.floor(Date.now() / 1000), limited: true, windows: [] } };
  await reviewAlone();
  assert.deepEqual(orders, [3]);
  assert(cache.projects[0].tasks[4].answer);
  plan = {};
  modesNow = null;
  app.window.close();
  orders = [];
  testReply = true;
  app = run();
  await wake();
  click("chat");
  qs("#say").value = "Plan a field trial";
  click("sendChat");
  confirm();
  await wake();
  await wake();
  assert.deepEqual(orders, [0, 1, 2, 3, 0]);
  assert.equal(cache.threads[cache.current].meeting, null);
  assert.equal(qs("#messages").querySelectorAll(".message").length, 6);
  const before = cache.ledger.length;
  assert.equal(cache.ledger.at(-1).tokens.total, 38);
  assert.equal(cache.ledger.at(-2).tokens.total, 15);
  click("usage");
  assert.equal(doc().querySelectorAll(".meter").length, 4);
  click("close");
  app.window.close();
  app = run();
  await wake();
  click("chat");
  assert(qs("#messages").textContent.includes("Plan a field trial"));
  assert.equal(cache.ledger.length, before);
  qs("#audience").value = "2";
  const todayBefore = qs("#tokenToday").title;
  qs("#say").value = "Suggest a color";
  click("sendChat");
  confirm();
  click("usage");
  qs('#usage [data-v="today"]').click();
  qs("#modal details").open = true;
  await wake();
  assert.notEqual(qs("#tokenToday").title, todayBefore);
  assert.equal(qs("#usage").dataset.scope, "today");
  assert.equal(qs("#modal details").open, true);
  const todayTotal = cache.ledger.filter(e =>
    new Date(e.at).toDateString() === new Date().toDateString()
  ).reduce((sum, e) => sum + (e.tokens?.total ?? 0), 0);
  assert.equal(qs("#tokenTotal").textContent, todayTotal.toLocaleString());
  click("close");
  assert.deepEqual(orders, [0, 1, 2, 3, 0, 2]);
  assert.equal(cache.ledger.length, before + 1);
  console.log(
    "PASS: four-way chat, individual messages, per-seat token storage and restart",
  );
  app.window.close();
  testReply = false;
  useFolders = true;
  orders = [];
  app = run();
  await wake();
  click("chat");
  qs("#say").value = "Make a launch decision";
  click("sendChat");
  confirm();
  await wake();
  // Claude opens, then the other three work side by side.
  assert.deepEqual(orders, [0, 1, 2, 3]);
  assert(qs("#round").textContent.includes("Waiting"));
  const waiting = () =>
    cache.threads[cache.current].meeting.turns
      .filter((t) => t.ticket)
      .map((t) => t.seat);
  assert.deepEqual(waiting(), [1, 2]);
  const poll = async () => {
    for (let fn of app.window.pollers) await fn();
    await wake();
  };
  await poll();
  assert.deepEqual(waiting(), [1, 2]);
  replySeat = 1;
  await poll();
  assert.deepEqual(waiting(), [2]);
  assert.deepEqual(orders, [0, 1, 2, 3]);
  replySeat = 2;
  await poll();
  assert.deepEqual(orders, [0, 1, 2, 3, 0]);
  assert(prompts.at(-1).includes("Grok Bot: Folder result 1"));
  assert(prompts.at(-1).includes("Muse: Folder result 2"));
  assert(prompts.at(-1).includes("Codex: record for stage 4"));
  assert(!cache.threads[cache.current].meeting);
  click("exitChat");
  click("connect", "nav ");
  qs('[data-action="testRoute"][data-v="1"]').click();
  click("startCheck");
  await wake();
  assert.equal(cache.checks[1].state, "waiting");
  replySeat = 1;
  await poll();
  assert.equal(cache.checks[1].state, "failed");
  qs('[data-action="testRoute"][data-v="1"]').click();
  click("startCheck");
  await wake();
  testCode = '<!-- daybreak-usage {"input_tokens":8} -->\n' +
    prompts.at(-1).split("\n").at(-1);
  await poll();
  assert.equal(cache.ledger.at(-1).tokens, null);
  assert.equal(cache.checks[1].state, "passed");
  console.log(
    "PASS: sync pauses, distinct folder bindings, correct context, wrong and matching challenge replies",
  );
  app.window.close();
  app = run();
  await wake();
  orders = [];
  testCode = "";
  replySeat = 0;
  app.window.daybreakMenu("chat");
  qs("#say").value = "Test request";
  for (let i of [1, 3]) qs('#mentions [data-v="' + i + '"]').click();
  assert.equal(qs("#say").value, "@Grok @Codex Test request");
  click("sendChat");
  confirm();
  await wake();
  assert.deepEqual(orders, [1]);
  qs("#say").value = "@Muse Next question";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("skipChat");
  await wake();
  assert.deepEqual(orders, [1, 3]);
  assert(qs("#messages").textContent.includes("skipped by the founder"));
  assert(!cache.threads[cache.current].meeting);
  app.window.close();
  app = run();
  await wake();
  assert(!qs("#teamroom").hidden);
  assert.equal(qs("#say").value, "@Muse Next question");
  click("wideChat");
  assert(doc().body.classList.contains("wideChat"));
  click("office");
  assert(!doc().body.classList.contains("wideChat"));
  console.log(
    "PASS: shared room, multi-mentions, skip, draft recovery and expanded chat",
  );
  app.window.daybreakMenu("recovery");
  await wake();
  click("checkpoint");
  await wake();
  assert.equal(points.length, 1);
  click("close");
  click("chat");
  qs("#say").value = "a newer draft";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("recovery", "header ");
  await wake();
  click("preview");
  await wake();
  const runs = orders.length;
  click("restore");
  await wake();
  assert.equal(points.length, 2);
  assert.equal(points[1].drafts[cache.current], "a newer draft");
  assert.equal(cache.drafts[cache.current], "@Muse Next question");
  assert.equal(orders.length, runs);
  console.log(
    "PASS: manual restore saves the previous chat draft and sends no provider requests",
  );
  app.window.close();
  // A reply can land while the Mac app is closed. The native bridge needs two
  // polls to see a stable file, so an old check must still look for it.
  const nextPoll = async () => {
    for (let fn of app.window.pollers) await fn();
    await wake();
  };
  cache.checks = {
    1: {
      connection: "folder/folder1",
      ticket: "ticket1",
      state: "waiting",
      at: Date.now() - 3600000,
      expected: "Daybreak Grok Bot ready 12345678",
      note: "",
    },
  };
  let polls = 0;
  collected = () =>
    ++polls < 3 ? {} : { answer: "Daybreak Grok Bot ready 12345678" };
  app = run();
  await wake();
  await nextPoll();
  assert.equal(cache.checks[1].state, "failed");
  assert(cache.checks[1].note.includes("30 minutes"));
  const writes = saved.length;
  await nextPoll();
  assert.equal(saved.length, writes, "an unchanged late check is not re-saved");
  await nextPoll();
  assert.equal(cache.checks[1].state, "passed");
  console.log("PASS: a matching test reply is accepted after the time limit");
  // Skip a stalled speaker while its folder check is still in progress.
  let fail;
  collected = () => new Promise((_, reject) => (fail = reject));
  orders = [];
  app.window.daybreakMenu("chat");
  qs("#say").value = "@Grok @Muse Compare notes";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("sendChat");
  confirm();
  await wake();
  assert.deepEqual(orders, [1]);
  const pendingPolls = app.window.pollers.map((fn) => fn());
  click("skipChat");
  await wake();
  assert.deepEqual(orders, [1, 2]);
  fail(Error("offline"));
  await Promise.all(pendingPolls);
  await wake();
  assert.equal(cache.threads[cache.current].meeting.error, "");
  console.log("PASS: a skipped speaker cannot fail the next turn");
  app.window.close();
  // One shared workspace for the whole team.
  cache = {};
  collected = null;
  useFolders = false;
  testReply = true;
  orders = [];
  requests = [];
  app = run();
  await wake();
  const say = async (text) => {
    qs("#say").value = text;
    qs("#say").dispatchEvent(new app.window.Event("input"));
    click("sendChat");
    const review = qs("#modal").textContent;
    confirm();
    await wake();
    await wake();
    return review;
  };
  assert(qs("#workRow").hidden);
  assert(!(await say("@Codex hello")).includes("create, change and delete"));
  assert.equal(requests.at(-1).access, undefined);
  assert(requests.at(-1).prompt.includes("discussion only"));
  click("connect", "nav ");
  click("workspace");
  await wake();
  assert(qs("#workspaceCard").textContent.includes("Shop"));
  click("close");
  assert(!qs("#workRow").hidden);
  requests = [];
  assert(
    (await say("@all Build a shop page")).includes("create, change and delete"),
  );
  assert.deepEqual(
    requests.map((r) => [r.seat, r.access, r.workspace]),
    [
      [0, "edit", team.id],
      [1, undefined, undefined],
      [2, undefined, undefined],
      [3, "edit", team.id],
      [0, "edit", team.id],
    ],
  );
  assert(requests.every((r) => r.prompt.includes("“Shop”")));
  assert(requests.every((r) => !r.prompt.includes("discussion only")));
  qs("#workMode").checked = false;
  await say("@Claude just talk");
  assert.equal(requests.at(-1).access, undefined);
  requests = [];
  orders = [];
  click("exitChat");
  qs("#brief").value = "Build a shop page";
  click("assign");
  await wake();
  click("run");
  assert(qs("#modal").textContent.includes("create, change and delete"));
  click("confirmRun");
  await wake();
  await wake();
  assert.deepEqual(
    requests.map((r) => [r.seat, r.access]),
    [
      [0, "read"],
      [1, undefined],
      [2, undefined],
      [3, "edit"],
      [0, "edit"],
    ],
  );
  assert(requests[3].prompt.includes("real files in the shared workspace"));
  assert(!requests[3].prompt.includes("Do not send messages, run commands"));
  console.log("PASS: agents share one workspace with the reviewed access");
  app.window.close();
  // Takeover, balance and independent review.
  const plenty = (used) => ({
    at: Date.now() / 1000 - 60,
    limited: false,
    windows: [{ name: "5-hour", used }],
  });
  const fresh = async () => {
    cache = {};
    orders = [];
    requests = [];
    app = run();
    await wake();
    await wake();
  };
  const project = async () => {
    click("exitChat");
    qs("#brief").value = "Build a shop page";
    click("assign");
    await wake();
    click("run");
    click("confirmRun");
    for (let n = 0; n < 6; n++) await wake();
  };
  plan = { 0: plenty(20), 3: plenty(30) };
  full = [3];
  await fresh();
  await say("@Codex fix the header");
  await wake();
  assert.deepEqual(orders, [3, 0]);
  assert(requests[1].prompt.includes("taking this turn over from Codex"));
  assert(
    qs("#messages").textContent.includes(
      "Claude takes over this turn from Codex",
    ),
  );
  assert(!cache.threads.general.meeting);
  assert(qs("#chatPeople").textContent.includes("Out of usage"));
  assert(qs("#chatPeople").textContent.includes("80% left"));
  click("usage");
  assert(qs("#usage").textContent.includes("80% left"));
  assert(qs("#usage").textContent.includes("has not reported plan usage left"));
  // Plan readings can change while the panel stays open. A poll must not
  // launch another AI request, erase local counts or change the filter.
  await wake();
  const countBefore = qs("#tokenTotal").textContent;
  qs("#modal summary").focus();
  plan[0] = plenty(25);
  await app.window.pollUsage();
  assert(qs("#usage").textContent.includes("75% left"));
  assert(qs("#chatPeople").textContent.includes("75% left"));
  assert.equal(doc().activeElement, qs("#modal summary"));
  Object.defineProperty(doc(), "hidden", { configurable: true, value: true });
  plan[0] = plenty(28);
  app.window.pollBackground();
  await wake();
  assert(qs("#usage").textContent.includes("72% left"));
  delete doc().hidden;
  plan[0] = plenty(20);
  app.window.dispatchEvent(new app.window.Event("focus"));
  await wake();
  assert(qs("#usage").textContent.includes("80% left"));
  // A read that never answers does not stop the next one.
  const readings = plan;
  plan = "hang";
  await app.window.pollUsage();
  plan = { ...readings, 0: plenty(40) };
  await app.window.pollUsage();
  assert(qs("#usage").textContent.includes("60% left"));
  plan = readings;
  await app.window.pollUsage();
  assert.equal(qs("#tokenTotal").textContent, countBefore);
  assert.deepEqual(orders, [3, 0]);
  app.window.close();
  // Codex runs out in the build. Claude builds, so another desk reviews.
  await fresh();
  await project();
  assert.deepEqual(orders.slice(0, 1).concat(orders.slice(3)), [0, 3, 0, 1]);
  assert.deepEqual([...orders.slice(1, 3)].sort(), [1, 2]);
  assert.equal(cache.projects[0].tasks[3].by, 0);
  assert.equal(cache.projects[0].tasks[4].by, 1);
  assert(cache.projects[0].tasks[4].answer);
  app.window.close();
  // Claude has clearly more left, so it builds and Codex reviews.
  full = [];
  plan = { 0: plenty(5), 3: plenty(70) };
  await fresh();
  await project();
  assert.deepEqual(orders.slice(3), [0, 3]);
  app.window.close();
  // Nobody has usage left. The round stops and says why.
  full = [0, 1, 2, 3];
  await fresh();
  await say("@Claude hello");
  for (let n = 0; n < 4; n++) await wake();
  assert.deepEqual([...orders].sort(), [0, 1, 2, 3]);
  assert(cache.threads.general.meeting.error.includes("Every connected desk"));
  console.log(
    "PASS: visible takeover, balanced building and independent review",
  );
  app.window.close();
  // Desks pass, keep work that mentions limits, and stop when they need you.
  full = [];
  say4 = {
    0: "Added retries for HTTP 429 and rate limit errors.",
    1: "DAYBREAK_PASS",
    2: "BLOCKED: Which logo should I use?",
  };
  await fresh();
  await say("@Claude @Grok @Muse @Codex start");
  for (let n = 0; n < 4; n++) await wake();
  assert.deepEqual(orders, [0, 1, 2]);
  const thread = () => cache.threads.general;
  const feed = cache.threads.general.feed.map((m) => m.text);
  assert(feed.includes(say4[0]));
  assert(feed.includes("Grok Bot had nothing to add."));
  assert(!feed.includes("DAYBREAK_PASS"));
  assert(
    cache.threads.general.meeting.error.includes("Muse needs your answer"),
  );
  assert(requests[0].prompt.includes("Do not echo, pad or agree"));
  // Answering needs no second review. Muse replies, then the round goes on.
  say4 = { 2: "Using the sun logo. @Claude please check the page." };
  qs("#say").value = "The sun logo";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("sendChat");
  for (let n = 0; n < 6; n++) await wake();
  assert.deepEqual([...orders].slice(0, 3), [0, 1, 2]);
  assert.deepEqual([...orders].slice(3).sort(), [0, 2, 3]);
  assert(requests.at(-1).prompt.includes("Founder: The sun logo"));
  assert(!thread().meeting);
  assert(thread().feed.some((m) => m.text === "Muse asked Claude to join."));
  // One brief can be discussed or assigned from the groupchat.
  say4 = null;
  click("direction");
  qs('[data-action="preset"][data-v="1"]').click();
  assert(qs("#plan").value.startsWith("New direction: game"));
  click("assignPlan");
  assert(cache.projects[0].brief.startsWith("New direction: game"));
  assert(qs("#modal").textContent.includes("Run team"));
  console.log(
    "PASS: desks pass, ask, bring in teammates and take answers mid-round",
  );
  app.window.close();
  // A desk or character opens a private chat in the same panel.
  plan = {};
  await fresh();
  let release;
  hold = { 3: new Promise((resolve) => (release = resolve)) };
  const talk = async (text) => {
    qs("#say").value = text;
    qs("#say").dispatchEvent(new app.window.Event("input"));
    click("sendChat");
    for (let n = 0; n < 3; n++) await wake();
  };
  await talk("@Codex Fix the page");
  confirm();
  await wake();
  assert.deepEqual(orders, [3]);
  qs('.pin[data-v="2"]').click();
  assert.equal(qs("#teamroom h2").textContent, "Muse");
  assert(qs("#mentions").hidden);
  assert.equal(qs("#say").getAttribute("aria-label"), "Message Muse");
  await talk("Secret plan: a purple logo. @Codex stays out");
  // No review step, and the team round keeps running.
  assert(!qs("#modal").open);
  assert.deepEqual(orders, [3, 2]);
  assert(requests[1].prompt.includes("Private chat in Daybreak. You are Muse"));
  assert(requests[1].prompt.includes("Founder: @Codex Fix the page"));
  assert.equal(cache.threads["dm-2"].feed.length, 2);
  assert(cache.threads.general.meeting);
  // Codex is busy with the team, so its private message waits.
  qs('#chatPeople [data-v="3"]').click();
  await talk("One question");
  assert.deepEqual(orders, [3, 2]);
  assert(qs("#round").textContent.includes("Finishing other work"));
  release();
  hold = null;
  for (let n = 0; n < 5; n++) await wake();
  assert.deepEqual(orders, [3, 2, 3]);
  assert(!cache.threads.general.meeting);
  assert(!cache.threads["dm-3"].meeting);
  assert.equal(cache.threads.general.unread, 1);
  assert(qs('#chatPeople [data-action="chat"] .badge'));
  // Nothing private reaches another desk.
  click("chat", "#chatPeople ");
  await say("@Claude @Grok Next step?");
  for (let n = 0; n < 4; n++) await wake();
  for (const q of requests.filter((q) => q.seat !== 2))
    assert(!q.prompt.includes("purple logo"));
  // A desk without usage keeps the message. No other desk takes it.
  full = [0];
  const sent = orders.length;
  qs('#chatPeople [data-v="0"]').click();
  await talk("Only for you");
  assert.deepEqual(orders.slice(sent), [0]);
  assert(cache.threads["dm-0"].meeting.error.includes("out of plan usage"));
  assert(!qs('[data-action="coverChat"]'));
  // Private chats survive a restart.
  app.window.close();
  full = [];
  app = run();
  await wake();
  qs('.person[data-v="2"], .pin[data-v="2"]').click();
  assert(qs("#messages").textContent.includes("purple logo"));
  click("profile");
  assert(qs("#modal").textContent.includes("Creative director"));
  console.log("PASS: private chats stay private and run beside the team");
  app.window.close();
  // The board shows who is working, who is waiting and who wrote to whom.
  plan = {};
  full = [];
  await fresh();
  const desk = (i) => qs('#live .liveDesk[data-v="' + i + '"]').textContent;
  const wrote = () => qs("#live .liveTalk").textContent;
  assert(qs("#live .liveHead").textContent.includes("Nobody working"));
  assert(desk(0).includes("Idle"));
  let finish;
  hold = { 0: new Promise((resolve) => (finish = resolve)) };
  say4 = { 0: "Header fixed. @Codex please test it." };
  await say("@Claude Fix the header");
  assert(qs("#live .liveHead").textContent.includes("1 working"));
  assert(desk(0).includes("Working"));
  assert(desk(0).includes("Replying to you"));
  assert(desk(3).includes("Idle"));
  assert.equal(qs('.pin[data-v="0"] em').textContent, "Working");
  assert(wrote().includes("You → Claude"));
  let done;
  hold = { 3: new Promise((resolve) => (done = resolve)) };
  finish();
  for (let n = 0; n < 4; n++) await wake();
  assert(wrote().includes("Claude → Codex"));
  assert(desk(3).includes("Replying to Claude"));
  assert(!desk(0).includes("Working"));
  done();
  hold = null;
  say4 = null;
  for (let n = 0; n < 4; n++) await wake();
  assert(wrote().includes("Codex → Claude"));
  assert(qs("#live .liveHead").textContent.includes("Nobody working"));
  // Posts on GitHub appear beside the app's own messages.
  github = [
    {
      at: new Date().toISOString(),
      body: "**Claude Code: <img src=x> ready**\n\nNEXT: Muse",
    },
  ];
  click("threadView");
  click("readThread");
  await wake();
  assert(wrote().includes("Claude → Muse · GitHub"));
  assert(desk(2).includes("Claude asked on GitHub"));
  assert(qs("#github").textContent.includes("<img src=x> ready"));
  assert(!qs("#github .bubble img"));
  github = null;
  click("readThread");
  await wake();
  assert(qs("#github").textContent.includes("Could not read"));
  assert(wrote().includes("Claude → Muse · GitHub"));
  app.window.document.querySelector("#modal").close?.();
  github = [];
  // Nothing from GitHub enters a prompt.
  assert(!prompts.some((p) => p.includes("<img src=x>")));
  click("liveBoard");
  assert(!qs("#live .liveDesk"));
  assert.equal(cache.boardHidden, true);
  console.log("PASS: the board shows who works and who wrote to whom");
  app.window.close();
  // No message goes to a desk that cannot answer.
  modesNow = ["manual", "manual", "manual", "manual"];
  team = null;
  await fresh();
  const type = async (text) => {
    qs("#say").value = text;
    qs("#say").dispatchEvent(new app.window.Event("input"));
    click("sendChat");
    for (let n = 0; n < 4; n++) await wake();
  };
  assert(!qs("#setupBar").hidden);
  assert(qs("#setupBar").textContent.includes("Claude, Grok Bot, Muse, and"));
  await type("Hello team");
  assert(qs("#modal").textContent.includes("Nothing was sent"));
  assert.equal(qs("#say").value, "Hello team");
  assert(!cache.threads?.general?.meeting);
  assert.deepEqual(orders, []);
  click("connect", "#modal ");
  assert(qs("#connections").textContent.includes("0 of 4 can reply here"));
  click("connectAll");
  await wake();
  assert.deepEqual(setup, ["all"]);
  // Setup finishes outside the app. The page notices without a click.
  modesNow = ["cli", "cli", "manual", "cli"];
  app.window.dispatchEvent(new app.window.Event("focus"));
  for (let n = 0; n < 3; n++) await wake();
  assert(qs("#connections").textContent.includes("3 of 4 can reply here"));
  click("testAll");
  for (let n = 0; n < 3; n++) await wake();
  assert.deepEqual(orders, [0, 1, 3]);
  click("close");
  // The group answers with everyone who is connected.
  orders = [];
  say4 = { 0: "One", 1: "Two", 3: "Three" };
  assert.equal(qs("#say").value, "Hello team");
  click("sendChat");
  assert(!qs("#modal").textContent.includes("Muse"));
  confirm();
  for (let n = 0; n < 6; n++) await wake();
  assert.deepEqual(orders, [0, 1, 3, 0]);
  const lines = () => cache.threads.general.feed.map((m) => m.text);
  assert.deepEqual(lines(), ["Hello team", "One", "Two", "Three", "One"]);
  assert(!cache.threads.general.meeting);
  assert(qs("#setupBar").textContent.includes("Muse can’t reply yet"));
  // The next message needs no review.
  orders = [];
  await type("And now?");
  assert(!qs("#modal").open);
  assert.deepEqual(orders, [0, 1, 3, 0]);
  // One failing desk explains itself and the others still reply.
  broken = { 1: "Grok Build reported: overloaded" };
  orders = [];
  await type("Third message");
  assert.deepEqual(orders, [0, 1, 3, 0]);
  assert(
    lines().includes(
      "Grok Bot could not reply. Grok Build reported: overloaded. To try again, write @Grok.",
    ),
  );
  assert(!cache.threads.general.meeting);
  qs('#chatPeople [data-v="1"]').click();
  await type("Are you there?");
  assert(qs("#round").textContent.includes("overloaded"));
  broken = {};
  say4 = { 1: "Here now" };
  click("resumeChat");
  for (let n = 0; n < 3; n++) await wake();
  assert.equal(cache.threads["dm-1"].feed.at(-1).text, "Here now");
  // A private message to an unconnected desk stays in the box.
  qs('#chatPeople [data-v="2"]').click();
  orders = [];
  await type("Draw a sun");
  assert.deepEqual(orders, []);
  assert(qs("#modal").textContent.includes("Muse isn’t connected"));
  assert.equal(qs("#say").value, "Draw a sun");
  assert(!cache.threads["dm-2"]?.meeting);
  assert(!qs("#modal").textContent.includes("paste"));
  click("close");
  // Phrases show whole. A long reply folds, but a question for you does not.
  qs('#chatPeople [data-v="1"]').click();
  const bubble = () => [...doc().querySelectorAll("#messages .bubble")].at(-1);
  say4 = { 1: "- Ship today\n- Muse checks colors" };
  await type("Short?");
  assert.equal(bubble().textContent, "• Ship today\n• Muse checks colors");
  assert(!bubble().classList.contains("folded"));
  say4 = { 1: "Long answer. ".repeat(60).trim() };
  await type("Long?");
  assert(bubble().classList.contains("folded"));
  click("unfold");
  assert(!bubble().classList.contains("folded"));
  click("unfold");
  assert(bubble().classList.contains("folded"));
  assert.equal(cache.threads["dm-1"].feed.at(-1).text, say4[1]);
  say4 = { 1: "Long answer. ".repeat(60) + "\nBLOCKED: Which one?" };
  await type("Stuck?");
  assert(!bubble().classList.contains("folded"));
  assert(!qs('[data-action="manualChat"], [data-action="byHand"]'));
  app.window.close();
  console.log("PASS: messages reach connected desks and never go nowhere");
  // Grok Bot starts at once. A slow app never holds the group back.
  modesNow = ["cli", "folder", "folder", "cli"];
  collected = () => ({});
  woke = true;
  say4 = { 0: "Plan", 3: "Built" };
  await fresh();
  await say("Launch today?");
  for (let n = 0; n < 4; n++) await wake();
  assert.deepEqual([...orders].sort(), [0, 1, 2, 3]);
  assert(qs("#round").textContent.includes("Working in its app"));
  await type("Anyone free?");
  assert.deepEqual(orders.slice(4), [0, 3]);
  for (const t of cache.threads.general.meeting.turns)
    if (t.ticket) t.sentAt -= 200000;
  app.window.close();
  orders = [];
  app = run();
  await wake();
  click("resumeChat");
  for (let n = 0; n < 4; n++) await wake();
  assert(orders.includes(0), "Claude closes without the slow apps");
  click("usage");
  assert(qs("#usage").textContent.includes("Waiting · count pending"));
  const priorTotal = Number(qs("#tokenTotal").textContent);
  const priorCount = cache.ledger.length;
  collected = ({ seat }) => ({
    answer: (seat === 1
      ? '<!-- daybreak-usage {"input_tokens":18,"output_tokens":7,"plan_used_percent":31} -->\n'
      : '<!-- daybreak-usage {"output_tokens":7} -->\n') + "Late " + seat,
  });
  await nextPoll();
  assert(cache.threads.general.feed.some((m) => m.text === "Late 1"));
  assert(cache.threads.general.feed.some((m) => m.text === "Late 2"));
  assert.equal(qs("#tokenTotal").textContent, String(priorTotal + 25));
  assert(qs("#usage").textContent.includes("69% left"));
  assert(qs("#usage").textContent.includes("Unreported"));
  assert(!qs("#usage").textContent.includes("count pending"));
  await nextPoll();
  assert.equal(cache.ledger.length, priorCount + 2);
  assert.equal(qs("#tokenTotal").textContent, String(priorTotal + 25));
  click("close");
  console.log("PASS: live plan refresh, folder counts, missing usage and repeat polls");
  assert(!cache.threads.general.meeting);
  click("connect", "nav ");
  click("wakeSetup");
  assert(qs("#guide").textContent.includes("reply_file"));
  assert(qs("#guide").textContent.includes("daybreak-usage"));
  qs("#wakeUrl").value = "https://example.grok.com/hook";
  qs("#wakeKey").value = "k-secret";
  click("saveWake");
  await wake();
  assert.equal(setup.at(-1).key, "k-secret");
  assert(!JSON.stringify(cache).includes("k-secret"));
  app.window.close();
  console.log("PASS: Grok Bot wakes at once and slow apps hold nobody back");
  // A message during a round always reaches a connected desk, and a desk you
  // never agreed to gets nothing before you review it.
  collected = null;
  modesNow = ["manual", "cli", "manual", "cli"];
  let unblock;
  hold = { 3: new Promise((r) => (unblock = r)) };
  await fresh();
  await say("@Codex fix the header");
  assert.deepEqual(orders, [3]);
  await say("Use blue");
  const turns = () =>
    cache.threads.general.meeting.turns
      .filter((t) => t.state === "queued")
      .map((t) => t.seat);
  assert.deepEqual(turns(), [3], "an offline Claude is never the default");
  qs("#say").value = "@Grok check the colors";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("sendChat");
  assert(qs("#modal").open);
  assert(qs("#modal").textContent.includes("Grok Bot"));
  assert.equal(qs("#say").value, "@Grok check the colors");
  assert.deepEqual(turns(), [3]);
  assert(!cache.threads.general.feed.some((m) => m.text.includes("colors")));
  click("confirmChat");
  assert.deepEqual(turns(), [3, 1]);
  assert(!qs("#modal").open);
  hold = null;
  unblock();
  for (let n = 0; n < 6; n++) await wake();
  assert.deepEqual(orders, [3, 3, 1]);
  app.window.close();
  // Only the desk everyone waits for is connected, so it answers next.
  modesNow = ["manual", "folder", "manual", "manual"];
  await fresh();
  await say("@Grok find a font");
  await say("Prefer a free one");
  assert.deepEqual(turns(), [1]);
  app.window.close();
  // A project run checks the connection too, and keeps your draft.
  modesNow = ["cli", "manual", "manual", "cli"];
  hold = { 0: new Promise(() => {}) };
  await fresh();
  await project();
  if (qs("#modal").open) click("close");
  qs("#say").value = "@Muse pick a color";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("sendChat");
  assert(qs("#modal").textContent.includes("Muse isn’t connected"));
  assert.equal(qs("#say").value, "@Muse pick a color");
  hold = null;
  app.window.close();
  console.log("PASS: a message during a round is reviewed and always has a reader");
  // A paid API desk is reviewed again when a message continues a reopened
  // round. Canceling changes nothing.
  modesNow = ["cli", "api", "manual", "cli"];
  collected = null;
  hold = { 0: new Promise(() => {}) };
  say4 = null;
  await fresh();
  await say("Plan the launch");
  app.window.close();
  hold = null;
  app = run();
  await wake();
  orders = [];
  const roundNow = () => JSON.stringify(cache.threads.general);
  const untouched = roundNow();
  qs("#say").value = "Keep it short";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("sendChat");
  assert(qs("#modal").open);
  assert(qs("#modal").textContent.includes("Grok Bot"));
  qs("#modal").close();
  await wake();
  assert.deepEqual(orders, []);
  assert.equal(roundNow(), untouched);
  click("sendChat");
  click("confirmChat");
  for (let n = 0; n < 6; n++) await wake();
  assert(orders.includes(1));
  app.window.close();
  // A folder that is away for a moment does not pause the round. One that
  // stays away does, and the chat names it.
  modesNow = ["cli", "folder", "folder", "cli"];
  let away = 0;
  collected = ({ seat }) => {
    if (seat === 1 && away-- > 0) throw new Error("offline");
    return {};
  };
  await fresh();
  await say("Launch today?");
  for (let n = 0; n < 4; n++) await wake();
  away = 4;
  for (let n = 0; n < 5; n++) await nextPoll();
  assert.equal(cache.threads.general.meeting.error, "");
  away = 5;
  for (let n = 0; n < 5; n++) await nextPoll();
  assert(qs("#round").textContent.includes("Check access to Grok Bot’s folder"));
  app.window.close();
  console.log("PASS: reopened rounds are reviewed and a brief folder problem is ignored");
  // Release requirement: one groupchat message reaches all four connected
  // desks in one visible thread. A working private chat is not enough.
  modesNow = ["cli", "folder", "folder", "cli"];
  woke = false;
  collected = () => ({});
  say4 = { 0: "Claude opens: ship the timer.", 3: "Codex: built. @Muse name it." };
  await fresh();
  await say("What do we ship first?");
  for (let n = 0; n < 4; n++) await wake();
  const promptsFor = (seat) =>
    requests.filter((r) => r.seat === seat).map((r) => r.prompt);
  for (const seat of [0, 1, 2, 3])
    assert(promptsFor(seat)[0].includes("What do we ship first?"), "desk " + seat);
  // Everyone after Claude reads Claude's opening.
  for (const seat of [1, 2, 3])
    assert(promptsFor(seat)[0].includes("Claude opens: ship the timer."));
  const shown = () => qs("#messages").textContent;
  const speakers = () =>
    new Set(cache.threads.general.feed.map((m) => m.seat).filter((n) => n >= 0));
  assert.deepEqual([...speakers()].sort(), [0, 3]);
  assert(shown().includes("Codex: built."));
  // Quit while two apps still owe a reply. It arrives after reopening.
  app.window.close();
  app = run();
  await wake();
  assert(shown().includes("What do we ship first?"));
  // A message after reopening starts the round again by itself.
  say4 = { 0: "Claude again.", 3: "Codex: sound added." };
  requests.length = 0;
  await say("@Claude which timer?");
  assert(!qs("#modal").open);
  for (let n = 0; n < 4; n++) await wake();
  assert(promptsFor(0).length, "a follow-up never waits for Continue");
  assert(promptsFor(0)[0].includes("which timer?"));
  collected = ({ seat }) => ({
    answer: seat === 1 ? "Grok: people want it. @Codex add sound." : "Muse: call it Sunny.",
  });
  for (let n = 0; n < 8; n++) {
    await nextPoll();
    await wake();
  }
  assert.deepEqual([...speakers()].sort(), [0, 1, 2, 3]);
  for (const text of ["ship the timer", "Codex: built", "people want it", "call it Sunny"])
    assert(shown().includes(text), text);
  // Both handoffs gave the named desk a turn that includes the request.
  const system = cache.threads.general.feed.map((m) => m.text);
  assert(system.includes("Codex asked Muse to join."));
  assert(system.includes("Grok Bot asked Codex to join."));
  assert(promptsFor(3).at(-1).includes("@Codex add sound"));
  assert(promptsFor(2).at(-1).includes("@Muse name it"));
  assert(!cache.threads.general.meeting, "the round ends");
  // A follow-up after another restart still carries all four replies.
  app.window.close();
  app = run();
  await wake();
  say4 = null;
  requests.length = 0;
  await say("@Codex @Claude what is left?");
  for (let n = 0; n < 4; n++) await wake();
  assert.deepEqual(requests.map((r) => r.seat), [3, 0]);
  for (const text of ["ship the timer", "Codex: built", "people want it", "call it Sunny"])
    assert(requests[0].prompt.includes(text), "follow-up context: " + text);
  assert.equal(Object.keys(cache.threads).filter((k) => k.startsWith("dm-") && cache.threads[k].feed?.length).length, 0);
  app.window.close();
  console.log("PASS: one groupchat message reaches all four desks, with handoffs, late replies and a follow-up after reopening");
  // An entry saved without text, by an older version, must not stop messages.
  // A round that was stuck behind it continues with the next one.
  modesNow = ["cli", "cli", "manual", "cli"];
  const stuck = (text) => ({ seat: 0, source: "App handoff", at: 1, ...text });
  const turn = (id, seat, part = "") => ({ id, seat, part, by: -1, state: "queued" });
  cache = {
    schema: 2, projects: [], current: "", ledger: [],
    threads: {
      general: {
        feed: [{ seat: -1, text: "hello all", at: 1 }, stuck({ text: "Fine" }), stuck()],
        unread: 0,
        meeting: { target: "team", topic: "hello all", next: 3, error: "", work: "",
          turns: [turn(1, 0, "open"), turn(2, 1)] },
      },
      "dm-0": { feed: [{ seat: -1, text: "hi", at: 1 }, stuck()], unread: 0, meeting: null },
    },
  };
  say4 = { 0: "- Hi", 1: "- Hi", 3: "- Hi" };
  requests = [];
  app = run();
  await wake();
  if (qs("#teamroom").hidden) click("chat", "nav ");
  qs('#chatPeople [data-v="0"]').click();
  await say("are you there?");
  assert.equal(requests.length, 1, "a private message is sent");
  assert.equal(cache.threads["dm-0"].feed.at(-1).text, "- Hi");
  qs("#chatPeople button").click();
  await say("anyone?");
  for (let n = 0; n < 6; n++) await wake();
  assert(requests.some((r) => r.seat === 1), "the stuck round continues");
  assert(cache.threads.general.feed.every((m) => typeof m.text === "string"));
  app.window.close();
  console.log("PASS: a chat entry without text never stops messages");
})().catch((e) => {
  console.error(e);
  if (app) console.error(qs("body").textContent.trim().slice(0, 850));
  process.exit(1);
});
