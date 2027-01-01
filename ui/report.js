// Optional structured sub-agent reporting. Lead replies stay in the main
// thread; worker details collapse underneath. Tokens are never estimated.

const REPORT =
  /^<!-- daybreak-report (.{1,4000}) -->\r?\n/;
const USAGE =
  /^<!-- daybreak-usage (.{1,512}) -->\r?\n/;
const COMPLETE = /(?:\r?\n)?<!-- daybreak-complete -->\s*$/;

export function unpackHeaders(answer) {
  let text = String(answer ?? "");
  let usage = null;
  let report = null;
  let complete = false;
  if (COMPLETE.test(text)) {
    complete = true;
    text = text.replace(COMPLETE, "");
  }
  const usageLine = text.match(USAGE);
  if (usageLine) {
    try {
      usage = JSON.parse(usageLine[1]);
    } catch {
      usage = null;
    }
    text = text.slice(usageLine[0].length);
  }
  const reportLine = text.match(REPORT);
  if (reportLine) {
    try {
      report = normalizeReport(JSON.parse(reportLine[1]));
    } catch {
      report = null;
    }
    text = text.slice(reportLine[0].length);
  }
  return { answer: text, usage, report, complete };
}

export function normalizeReport(raw) {
  if (!raw || typeof raw !== "object") return null;
  const workers = Array.isArray(raw.workers) ? raw.workers : [];
  const clean = workers
    .slice(0, 12)
    .map((w) => ({
      name: String(w?.name || "Worker").slice(0, 40),
      status: ["active", "completed", "failed", "queued"].includes(w?.status)
        ? w.status
        : "completed",
      result: String(w?.result || w?.statusText || "").slice(0, 280),
    }))
    .filter((w) => w.name);
  if (!clean.length) return null;
  return {
    workers: clean,
    summary: String(raw.summary || "").slice(0, 400),
  };
}

export function leadSummary(answer, report) {
  const body = String(answer || "").trim();
  if (!report?.workers?.length) return body;
  if (report.summary) return report.summary + (body ? "\n\n" + body : "");
  return body;
}

export function activeWorkers(report) {
  return (report?.workers || []).filter((w) => w.status === "active");
}
