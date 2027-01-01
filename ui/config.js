// Central team, seat, folder and local-path metadata for the DayBreak baseline.
// Bundle identifier and Application Support path stay fixed so existing Mac
// projects, preferences and Recovery snapshots are never orphaned.

export const APP = {
  name: "Daybreak",
  bundleId: "studio.daybreak.localoffice",
  dataPath: "~/Library/Application Support/Daybreak",
  recoveryPath: "~/Library/Application Support/Daybreak/Recovery",
  projectsFile: "Projects.json",
};

export const FOLDER_POLL_MS = 1400;
export const TURN_CAP = 12;
export const COMPLETE_MARK = "<!-- daybreak-complete -->";
export const TRANSCRIPT_FILE = "team.md";

export const seats = [
  {
    id: 0,
    name: "Claude",
    short: "Claude",
    aliases: ["claude", "claude code"],
    role: "Director & reviewer",
    job: "Director and reviewer",
    provider: "anthropic",
    model: "claude-code",
    route: "Local CLI on this Mac",
    cli: "claude",
    local: true,
    folderHint: "",
    color: "#ff9d5c",
    portrait: ["#ffe5cf", "#ff924c", "#35577e"],
    url: "https://claude.ai/new",
    blurb:
      "Turns the brief into a plan, assigns the team clear deliverables, and checks the finished work against the plan. Can send a draft back for changes.",
    subTeam: ["Planner", "Reviewer"],
    capabilities: ["plan", "review", "build", "research", "design"],
  },
  {
    id: 1,
    name: "Grok Bot",
    short: "Grok",
    aliases: ["grok", "grok bot"],
    role: "Research analyst",
    job: "Research analyst",
    provider: "xai",
    model: "grok-bot",
    route: "Official app, private synced folder",
    cli: "",
    local: false,
    folderHint: "Daybreak Grok Bot",
    color: "#86b8ff",
    portrait: ["#dceafe", "#293451", "#5287dc"],
    url: "https://grok.com/product/bot",
    blurb:
      "Checks the audience, alternatives and current evidence. Separates sourced facts from assumptions and flags risks for the team.",
    subTeam: ["Scout", "Fact-checker"],
    capabilities: ["research", "plan", "review"],
  },
  {
    id: 2,
    name: "Muse",
    short: "Muse",
    aliases: ["muse"],
    role: "Creative director",
    job: "Creative director",
    provider: "meta",
    model: "muse",
    route: "Official app, private synced folder",
    cli: "",
    local: false,
    folderHint: "Daybreak Muse",
    color: "#e29be2",
    portrait: ["#f3defb", "#dfa5ed", "#9762bb"],
    url: "https://muse.ai/",
    blurb:
      "Designs the visual direction, layout, voice and user experience. Hands specific colors, type, copy and interactions to engineering.",
    subTeam: ["Designer", "Producer"],
    capabilities: ["design", "plan", "review"],
  },
  {
    id: 3,
    name: "Codex",
    short: "Codex",
    aliases: ["codex", "chatgpt", "chatgpt/codex"],
    role: "Engineer",
    job: "Engineer",
    provider: "openai",
    model: "codex",
    route: "Local CLI on this Mac",
    cli: "codex",
    local: true,
    folderHint: "",
    color: "#44d3b3",
    portrait: ["#c9f6ef", "#43cdb6", "#11897b"],
    url: "https://chatgpt.com/codex",
    blurb:
      "Turns research and design into a practical deliverable. Provides code or working drafts, tests and clear limits. Generated code is never run automatically.",
    subTeam: ["Builder", "Tester"],
    capabilities: ["build", "plan", "review"],
  },
];

export const roles = seats.map((s) => s.name);
export const jobs = seats.map((s) => s.job);
export const people = seats.map((s) => [s.name, s.role, s.color, s.blurb, s.url]);
export const subTeams = seats.map((s) => s.subTeam);
export const localSeat = (seat) => !!seats[seat]?.local;
export const stampFor = (seat, mode = "") => ({
  agent: seats[seat]?.name || "Unknown",
  provider: seats[seat]?.provider || "unknown",
  model:
    mode === "api" && seat === 1
      ? "grok-api"
      : mode === "api" && seat === 2
        ? "muse-api"
        : seats[seat]?.model || "unknown",
  seat,
});
export const mentionPattern =
  /@(claude(?: code)?|grok(?: bot)?|muse|codex|chatgpt(?:\s*\/\s*codex)?|team|all|everyone)(?=$|[\s,:.!])/gi;

export function seatFromMention(token) {
  const name = String(token || "")
    .replace(/^@/, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (name === "team" || name === "all" || name === "everyone") return "team";
  if (name.startsWith("claude")) return 0;
  if (name.startsWith("grok")) return 1;
  if (name === "muse") return 2;
  if (name.startsWith("codex") || name.startsWith("chatgpt")) return 3;
  return null;
}
