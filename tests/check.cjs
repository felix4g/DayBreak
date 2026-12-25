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
  holdSeat = -1,
  releaseHold = null;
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
    case "workspace":
      team =
        params.op === "choose" ? { id: "w" + requests.length, name: "Shop" } : null;
      return calls({ action: "status", params: {} });
    case "status":
      return Object.assign(["cli", "manual", "manual", "cli"].map((mode, i) => ({
        mode:
          mode === "cli"
            ? mode
            : useFolders
              ? "folder"
              : testReply
                ? "api"
                : "manual",
        label: "Test " + i,
        binding: "folder" + i,
        folder: "Team " + i,
      })), { workspace: team || {} });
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
      prompts.push(params.prompt);
      if (params.mode === "folder") {
        assert.equal(params.binding, "folder" + params.seat);
        return { ticket: "ticket" + params.seat };
      }
      if (params.seat === holdSeat)
        await new Promise((res) => {
          releaseHold = res;
        });
      return {
        usage: [
          {
            input_tokens: 11,
            cache_read_input_tokens: 20,
            cache_creation_input_tokens: 3,
            output_tokens: 4,
          },
        ],
        answer:
          orders.length === 5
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
        if (ms === 1400) w.pollers.push(fn);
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
      w.setTimeout = (fn, t, ...args) => old(fn, t === 2300 ? 2 : t, ...args);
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
  assert.deepEqual(orders, [0]);
  for (let stage of [1, 2]) {
    const tab = qs('[data-action="task"][data-v="' + stage + '"]');
    assert(tab, "Manual handoff missing");
    tab.click();
    assert(qs("#response"));
    qs("#response").value = "Example reply " + stage;
    click("accept");
    await wake();
  }
  assert.deepEqual(orders, [0, 3, 0]);
  assert(cache.projects[0].tasks.every((t) => t.answer));
  assert.equal(cache.projects[0].approved, false);
  console.log(
    "PASS: two signed-in CLI stand-ins + Grok Bot and Muse manual replies through final review",
  );
  app.window.close();
  orders = [];
  testReply = true;
  app = run();
  await wake();
  click("chat");
  qs("#say").value = "Plan a field trial";
  click("sendChat");
  click("confirmChat");
  await wake();
  await wake();
  assert.equal(orders[0], 0);
  assert(orders.includes(1) && orders.includes(2) && orders.includes(3));
  assert.equal(orders.at(-1), 0);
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
  qs("#say").value = "Suggest a color";
  click("sendChat");
  click("confirmChat");
  await wake();
  assert.equal(orders.at(-1), 2);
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
  click("confirmChat");
  await wake();
  assert.equal(orders[0], 0);
  assert(orders.includes(1));
  assert(qs("#round").textContent.includes("Waiting"));
  assert(cache.threads[cache.current].meeting.ticket);
  const poll = async () => {
    for (let fn of app.window.pollers) await fn();
    await wake();
  };
  await poll();
  replySeat = 1;
  await poll();
  assert(orders.includes(2));
  replySeat = 2;
  await poll();
  await poll();
  assert(orders.includes(3) && orders.at(-1) === 0);
  assert(prompts.some((p) => p.includes("Grok Bot: Folder result 1")));
  assert(prompts.some((p) => p.includes("Muse: Folder result 2")));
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
  testCode = prompts.at(-1).split("\n").at(-1);
  await poll();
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
  for (let i of [1, 3]) qs('#chatPeople [data-v="' + i + '"]').click();
  assert.equal(qs("#say").value, "@Grok @Codex Test request");
  click("sendChat");
  click("confirmChat");
  await wake();
  assert(orders.includes(1));
  qs("#say").value = "@Muse Next question";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("skipChat");
  await wake();
  assert(orders.includes(3) || orders.includes(2) || orders.includes(1));
  if (cache.threads[cache.current].meeting) {
    click("stopChat");
    await wake();
  }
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
  collected = (params) =>
    params.seat === 1 ? new Promise((_, reject) => (fail = reject)) : {};
  orders = [];
  app.window.daybreakMenu("chat");
  qs("#say").value = "@Grok @Muse Compare notes";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("sendChat");
  click("confirmChat");
  await wake();
  assert(orders.includes(1));
  const pendingPolls = app.window.pollers.map((fn) => fn());
  click("skipChat");
  await wake();
  assert(orders.includes(2));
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
    click("confirmChat");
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
  assert((await say("@all Build a shop page")).includes("create, change and delete"));
  assert.equal(requests[0].seat, 0);
  assert.equal(requests.at(-1).seat, 0);
  assert(requests.some((r) => r.seat === 3 && r.access === "edit"));
  assert(requests.filter((r) => r.access === "edit").length >= 2);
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
  // Mid-round founder message, visible failover toggle, and reviewer stamp.
  cache = {};
  testReply = true;
  useFolders = false;
  orders = [];
  app = run();
  await wake();
  holdSeat = 1;
  click("chat");
  qs("#say").value = "@Grok research this";
  click("sendChat");
  click("confirmChat");
  await wake();
  qs("#say").value = "Founder follow-up while seats work";
  qs("#say").dispatchEvent(new app.window.Event("input"));
  click("sendChat");
  await wake();
  assert(qs("#messages").textContent.includes("Founder follow-up while seats work"));
  holdSeat = -1;
  if (releaseHold) releaseHold();
  await wake();
  click("usage");
  assert(qs("#failoverToggle"));
  qs("#failoverToggle").checked = false;
  qs("#failoverToggle").dispatchEvent(new app.window.Event("change"));
  click("close");
  console.log("PASS: founder can write mid-round and failover stays toggleable");
  app.window.close();
})().catch((e) => {
  console.error(e);
  if (app) console.error(qs("body").textContent.trim().slice(0, 850));
  process.exit(1);
});
