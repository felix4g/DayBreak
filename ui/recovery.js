import { settleDesks } from "./team.js";
// Restore content without reactivating a provider or rewinding usage.
export function prepareRestore(snapshot, current) {
  const invalid = () => {
    throw Error(
      "This recovery point cannot be opened. Your current workspace is unchanged.",
    );
  };
  if (!Array.isArray(snapshot?.projects) || (snapshot.schema || 1) > 2)
    invalid();
  const next = JSON.parse(JSON.stringify(snapshot));
  settleDesks(next.projects);
  const ids = new Set(["general", "dm-0", "dm-1", "dm-2", "dm-3"]);
  for (const p of next.projects) {
    if (
      typeof p?.id !== "string" ||
      !/^[a-z0-9_-]+$/i.test(p.id) ||
      ids.has(p.id) ||
      typeof p.brief !== "string" ||
      !Array.isArray(p.tasks) ||
      p.tasks.length !== 5
    )
      invalid();
    ids.add(p.id);
    p.tasks.forEach((t, i) => {
      if (t?.seat !== [0, 1, 2, 3, 0][i] || typeof t.answer !== "string")
        invalid();
      if (t.ticket)
        t.error =
          "Restored from a copy. The old request was detached. Review before sending again.";
      if (!t.answer || ![0, 1, 2, 3].includes(t.by)) delete t.by;
      for (const k of ["ticket", "binding", "folder", "sentAt", "syncError"])
        delete t[k];
    });
  }
  const threads = Object.create(null),
    drafts = Object.create(null);
  for (const id of ids) {
    const thread = next.threads?.[id];
    if (thread) {
      if (
        !Array.isArray(thread.feed) ||
        thread.feed.some(
          (m) =>
            ![-2, -1, 0, 1, 2, 3].includes(m?.seat) ||
            typeof m.text !== "string",
        )
      )
        invalid();
      if (thread.meeting)
        thread.feed.push({
          seat: -2,
          text: "Restored discussion. Outstanding turns were canceled locally.",
          at: Date.now(),
        });
      threads[id] = { feed: thread.feed, unread: 0, meeting: null };
    }
    if (typeof next.drafts?.[id] === "string") drafts[id] = next.drafts[id];
  }
  return {
    schema: 2,
    projects: next.projects,
    current: ids.has(next.current) ? next.current : "",
    ledger: current.ledger,
    checks: current.checks,
    ...(typeof current.followDevelopment === "boolean" && { followDevelopment: current.followDevelopment }),
    ...(current.plans && { plans: current.plans }),
    threads,
    drafts,
    draft: typeof next.draft === "string" ? next.draft : "",
    chatOpen: next.chatOpen !== false,
    boardHidden: next.boardHidden === true,
  };
}
