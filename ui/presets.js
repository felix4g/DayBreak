// Domain presets the founder can load into a direction brief. The live app
// bundles these; markdown copies live in presets/ for agents and export.
export const presets = [
  {
    id: "web",
    title: "Website",
    brief:
      "Create a public website. Type: website. For whom: the audience named in this brief. Done looks like: a working page or small site the founder can open locally, with clear copy, accessible navigation and no invented metrics. Budget: stay token-conscious and stop after the agreed review. Deadline: as the founder sets. Constraints: no publishing, no secrets in the repo, independent review before founder sign-off.",
  },
  {
    id: "game",
    title: "Game",
    brief:
      "Create a small playable game. Type: game. For whom: players named in this brief. Done looks like: a playable loop, readable rules, and a short note of what was tested. Budget: stay token-conscious and stop after the agreed review. Deadline: as the founder sets. Constraints: no store listing, no secrets, independent review before founder sign-off.",
  },
  {
    id: "animation",
    title: "Animation",
    brief:
      "Create an animation or motion piece. Type: animation. For whom: the audience named in this brief. Done looks like: a timed sequence or storyboard with shot list, style notes and a reviewable preview. Budget: stay token-conscious and stop after the agreed review. Deadline: as the founder sets. Constraints: no publishing, independent review before founder sign-off.",
  },
  {
    id: "business",
    title: "Business operations",
    brief:
      "Run a business-operations task. Type: business. For whom: the founder and the named stakeholders. Done looks like: a written recommendation, checklist or operating note with sources distinguished from hypotheses. Budget: stay token-conscious and stop after the agreed review. Deadline: as the founder sets. Constraints: no sending messages, no spending, no secrets in the repo, independent review before founder sign-off.",
  },
];

export const presetById = (id) => presets.find((p) => p.id === id) || null;
