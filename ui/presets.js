// Starting points for a new direction. The team and workflow stay the same.
const parts = (kind, done) =>
  "New direction: " +
  kind +
  "\nWhat we are making: \nWho it is for: \nDone when: " +
  done +
  "\nLimits: ";
export const presets = [
  [
    "Website",
    parts("website", "it opens locally, reads clearly and works on a phone"),
  ],
  ["Game", parts("game", "one full round can be played from start to finish")],
  [
    "Animation",
    parts("animation", "a timed preview can be watched from start to finish"),
  ],
  ["App", parts("app", "the main task works from start to finish")],
  [
    "Business",
    parts("business work", "there is a clear recommendation with sources"),
  ],
  ["Something else", parts("", "")],
];
