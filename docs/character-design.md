# DayBreak character design — redesign brief (2026-12-25)

Status: **proposal for Claude to review/approve or counter-propose before remodeling.**
**Hair correction (2026-12-25, Liang feedback on concept sheet v1):** "Other
than david, the rest of their hair styles are not right." David/Codex hair is
correct and unchanged. Violet, Lucy and Okabe hairstyles below are the
corrected, reference-checked specs — model from these, not from concept v1.
Concept sheet v2 (held by Optimus, not committed) fixes all three.
Requested by Liang (CEO): he saw the current anime characters (aa8138a, 7fa67f7)
and said, honestly, he is "not a fan". He named four references and asked
Optimus to research them and work with Claude:

- Violet Evergarden (*Violet Evergarden*)
- David Martinez and Lucy (*Cyberpunk: Edgerunners*)
- Rintaro Okabe, the protagonist of *Steins;Gate*

> **Originality rule:** these are *inspiration for original DayBreak characters*,
> not replicas. Borrow energy, silhouette language, palette logic and 2–3
> signature traits per seat. Do not copy outfits 1:1, do not trace, no logos,
> no copyrighted artwork in the repo. If a viewer names the reference before
> they name the seat, we went too far.

## What the references actually look like (researched)

### Violet Evergarden
Pale-blonde hair, **shoulder length in her work style** (it is only hip-length
when worn loose, which is not the uniform look): soft center part, wispy thin
fringe strands over the forehead, face-framing locks ending at the chin, and
the rest gathered into two **small, low braided buns at the nape**, behind/below
the ears at jaw level, each tied with a deep-red ribbon whose tails hang down.
No loose hair below the shoulders, no twin tails, no high "space buns".
(Concept v1 got this wrong: high large buns + hip-length loose hair.) Large clear
blue eyes, thick lashes, doll-like impassive face. Auto Memories Doll uniform:
Prussian-navy cropped jacket with gold buttons over a white ruffled ribbon-tie
blouse/dress, emerald brooch at the throat (her one treasured item), brown
gloves over silver prosthetic arms, long brown heeled boots, leather typewriter
case + parasol. Palette: navy / white / cream / emerald / deep red / brown.
Vibe: soldier-straight posture, composed precision, elegant restraint —
emotion carried by tiny changes, not big expressions. Recognizable by:
braided buns + red ribbons, emerald brooch, navy-and-white uniform triangle.

### Lucy (Lucyna Kushinada, *Cyberpunk: Edgerunners*)
Naturally white hair in a short asymmetrical bob ending at the jaw/chin with
**straight blunt bangs cut straight across the forehead** above the eyebrows —
never a side-swept fringe, never hair covering an eye. Her left side (viewer's
right in a front view) has one longer straight lock reaching just past the chin
to the collarbone; the other side is shorter, tucked at jaw level. Pastel
rainbow gradient (pink → cyan → yellow-green) is concentrated on that long lock
and the tips; the rest stays white/pale pink. (Concept v1 got this wrong:
side-swept eye-covering fringe and a long rainbow curtain to the chest.) Red-purple eyes, light red
eye/lip makeup. Cropped white jacket over a black netrunner bodysuit with red
circuit accents, white shorts, grey thigh-high stockings, black knee boots.
Subtle/hidden cyberware, deep-dive port at the back of the skull. Palette:
white / black / red / pastel rainbow. Vibe: cool, guarded, aloof netrunner;
weight on one hip, arms crossed; vulnerability under the ice. Recognizable
by: split bob + pastel gradient, red makeup, white-crop/black-suit contrast.

### David Martinez (*Cyberpunk: Edgerunners*)
Warm brown skin, light-brown expressive eyes, dark-brown hair in a tall quiff
with shaved sides. Signature: his mother's bright **yellow EMT jacket** with
glowing blue collar lining and a green emblem on the back, over a black tee,
two gold chains (one with a cross), grey cropped sweatpants with yellow side
straps, white sneakers with blue straps. Lean athletic build that bulks up as
chrome accumulates (spinal Sandevistan). Palette: safety yellow / black /
grey / gold / cyan glow. Vibe: scrappy, earnest street-kid energy — wears his
heart and his jacket loud. Recognizable by: yellow jacket, quiff + shaved
sides, gold chains.

### Rintaro Okabe (*Steins;Gate*)
Tall, lanky young man, square jaw, bony cheeks, **short black hair swept back
and up away from the face — forehead and hairline fully exposed, no fringe**,
volume on top swept backward, tapered short sides/back ending above the ears,
small neat sideburns, a few thin loose strands at the hairline. No long side
locks, nothing touching jaw or neck, no mullet. (Concept v1 got this wrong:
long shaggy spiky fringe and side locks to the neck.)
light stubble, sharp brown eyes. Signature: long **white lab coat** worn open
and flaring, over a plain grey tee and khaki slacks, black military canvas
belt with brass buckle, red pen in the breast pocket, green indoor slippers,
flip phone pressed to his ear for dramatic calls to nobody. Palette: white /
grey / khaki / black / one red accent. Vibe: self-proclaimed mad scientist
"Hououin Kyouma" — sweeping gestures, villain laugh, pointing poses; manic
theatre over an exhausted, sincere core. Recognizable by: flaring lab coat
silhouette, swept-back hair + stubble, phone-to-ear pose.

Sources (appearance descriptions): Cyberpunk Wiki (Lucy, David), Steins;Gate
Wiki (Okabe), Violet Evergarden character profiles; visual check via image
search. Reference images are **not** committed to this repo.

## Audit of the current characters (aa8138a, 7fa67f7)

Credit first: the pipeline is good — `art/characters.py` models bodies/hair/
clothes in Blender, `ui/characters.js` loads them with toon shading, ink
outline, painted canvas faces, hair/scarf sway. **Keep all of that machinery**
(rig, seated/standing/walk integration, office scale, face-paint system).

Where the *looks* likely miss for Liang, concretely:

1. **Cute-chibi register vs. the references he named.** Current cast reads
   soft storybook: Claude = copper braid + round glasses + green cape over
   cream coat ("letter-writing director"); Grok = navy wind-blown hair, ice
   streak, headphones, padded two-tone jacket ("street scout"); Muse =
   violet twin-tails fading pink, clear visor, star clip, pleated skirt
   ("signal artist"); Codex = teal wavy cut, brass goggles, mint coat,
   mustard scarf ("workshop inventor"). Liang's references are all
   sharp, fashion-forward, slightly dangerous adults. The gap is taste
   register, not craft.
2. **Silhouettes are similar.** All four are compact figures differentiated
   mostly by hair color + one accessory. At office scale (small on screen,
   seated at desks) hair color is doing almost all the identification work.
   The references are identifiable by silhouette alone: flaring coat,
   braided buns + long skirt triangle, oversized yellow jacket, split bob.
3. **Palette is pastel-on-pastel.** Cream/mint/lilac/navy/orange sit close in
   value, so seats blur together against a bright office. References use
   one loud anchor color per character (yellow, white coat, navy/white,
   black/white/red) with disciplined neutrals around it.
4. **Faces are samey.** One eye system with recolored irises, blush on
   everyone, lashes toggled by index. The references have distinct face
   language: impassive doll, guarded half-lidded, earnest wide-eyed,
   manic sharp-browed.

## Proposed mapping (for Claude + Liang to approve)

One reference energy per seat, matched by role/personality:

| Seat | Role | Reference energy | Why |
|---|---|---|---|
| **Claude** (#1) | Plans + reviews, gatekeeper | **Okabe** — mad-scientist planner | The lab is Claude's: plans, verdicts, dramatic certainty. Flaring coat = authority silhouette; red pen = the reviewer's mark. |
| **Optimus/Muse** (#2) | Coordinator / chief of staff | **Violet** — composed precision | Messages, letters, follow-through, memory. Elegant restraint, perfect posture, the one who delivers. |
| **Codex** (#3) | Builder | **David** — scrappy street-tech earnestness | Hands-on builder who wears the loud jacket and runs at the problem. Yellow = "work in progress" energy. |
| **Grok** (#4) | Research / ideas | **Lucy** — cool pastel netrunner | Lives on the network, finds things, guarded and sharp. Split bob + pastel = instantly the scout. |

Liang did not specify the mapping — this is Optimus's proposal. Swap freely;
the per-character specs below travel with the reference energy, not the seat.

## Per-character spec (modelable)

Shared: adult proportions (not chibi) — taller, ~6.5–7 heads in the office
rig if the scene allows, otherwise keep rig height and stretch proportions
within it; silhouette first; max 3 signature traits each; one loud anchor
color each; faces distinct per character (see below).

### Claude — "the lab director" (Okabe energy)
- Hair: black `#1c1a1e`, **short, swept back and up, forehead/hairline fully
  exposed, no fringe**; top volume swept backward, tapered sides/back above
  the ears, small sideburns, few loose hairline strands. Generation prompt:
  "short black hair swept back and up, exposed forehead, no fringe, tapered
  sides above the ears". Negative: no shaggy spikes over forehead, no side
  locks, no mullet.
- Face: sharp brows, brown eyes `#5a3a22`, light stubble on jaw, manic grin
  variant + exhausted flat variant (working vs idle).
- Outfit: long open off-white coat `#f4f1ea` to below the knee, flaring hem
  (sway part like Codex's current scarf), grey tee `#8a8d90`, khaki slacks
  `#b3a284`, black belt + brass buckle, **red pen** `#c62f3b` in breast
  pocket, dark shoes (green slippers optional easter egg at his desk).
- Silhouette: tall triangle, coat flare. Desk props: flip-phone-style
  handset, stacked plan documents, red pen cup.
- Posture/anim: pointing pose on verdict, arms-crossed X pose on REVISE,
  phone-to-ear while "thinking".

### Optimus/Muse — "the chief of staff" (Violet energy)
- Hair: pale blonde `#f2dfae`, **shoulder length**; soft center part, wispy
  fringe strands, chin-length face-framing locks, two **small low braided buns
  at the nape** (jaw level, behind the ears) with deep-red ribbon tails
  `#8e2434` hanging down. No loose hair below shoulders. Generation prompt:
  "shoulder-length blonde hair, center part, wispy fringe, two small low
  braided buns at the nape with red ribbon tails". Negative: no high space
  buns, no twin tails, no hip-length loose hair.
- Face: large clear blue eyes `#3d6fb8`, thick lashes, near-impassive;
  emotion = eyelid/brow micro-changes, no blush.
- Outfit: navy cropped tailored jacket `#22355e` gold buttons, white ruffled
  blouse `#faf6ee`, long cream skirt `#efe6d4`, **emerald brooch** `#0e7a5f`
  at throat (single jewel accent), brown boots `#6b4630`, brown gloves.
  (No prosthetic arms — that's Violet's story, not ours; gloves alone read
  "precise hands".)
- Silhouette: narrow top, long skirt triangle, bun bumps at head sides.
- Desk props: leather letter case, typewriter-ish keyboard, sealed envelopes.
- Posture/anim: ramrod straight, small bow on greeting, hands folded idle.

### Codex — "the builder" (David energy)
- Hair: dark brown `#2e2018` tall quiff, shaved sides (texture/paint the fade).
- Face: warm brown skin `#c68e5e`, wide earnest brown eyes, thick brows,
  open grin; tired variant with under-eye shadow when usage is low.
- Outfit: oversized **safety-yellow jacket** `#f5c518`, high collar with cyan
  glow lining `#59e3ff` (emissive part, like current Glow parts), reflective
  silver stripes, black tee, gold chain `#d9a441`, grey cropped pants,
  white sneakers with blue straps. Original back emblem: a simple white
  sunrise/gear mark — **not** the Edgerunners logo.
- Silhouette: boxy oversized jacket, quiff spike. Desk props: tools, spare
  parts, energy drink.
- Posture/anim: fist-pump on task start, sleeves pushed up while building.

### Grok — "the scout" (Lucy energy)
- Hair: white `#f2f0f5` short asymmetrical bob to jaw/chin, **straight blunt
  bangs across the forehead**; her left side (viewer's right) one longer lock
  past the chin to the collarbone with pastel gradient (pink `#ffb7d9` → cyan
  `#a8ecff` → yellow-green `#d8f7a8`) on that lock and the tips, other side
  shorter/tucked at jaw level, both eyes fully visible. Generation prompt:
  "short white asymmetrical bob, straight blunt bangs, one longer pastel
  rainbow lock on viewer's right reaching the collarbone". Negative: no
  side-swept fringe, no eye-covering hair, no chest-length curtain.
- Face: red-purple eyes `#a03a5e`, light red eyeshadow, half-lidded guarded
  default, small smirk variant.
- Outfit: cropped white jacket `#f6f6f8` over black tech bodysuit `#17171c`
  with thin red circuit lines `#e0344a` (emissive), white shorts, grey
  thigh-highs `#8b8f98`, black knee boots. Keep it office-appropriate:
  bodysuit reads as a high-tech turtleneck unitard, jacket worn on shoulders.
- Silhouette: sharp bob wedge, cropped jacket over dark column.
- Desk props: multiple floating screens, moon sticker on monitor (her dream,
  our scout's horizon), headphones around neck (keep from current Grok).
- Posture/anim: arms crossed, weight on one hip, head-tilt when researching.

## Readability rules at office scale
1. **Silhouette test:** black out textures; all four must still be nameable
   (coat flare / skirt+buns / boxy jacket+quiff / bob wedge).
2. **One loud anchor each:** white coat, navy+emerald, yellow jacket,
   black/white/red. No two seats share an anchor hue.
3. **Hair shape > hair color:** four different hair silhouettes, not four
   colors of similar hair.
4. **Faces:** distinct eye shape + brow + mouth per character; drop the
   universal blush; lashes only where they belong (Optimus, Grok).
5. **Seated readability:** signature trait must survive sitting at a desk —
   coat shoulders, buns+brooch, yellow jacket, bob+pastel all read from
   behind/above, which is how the office camera usually sees them.
6. **Status legibility stays:** working/waiting/out-of-usage states must
   still read (e.g. Codex's collar glow dims when out of tokens — David
   energy, honest signal).

## Keep vs replace
- **Keep:** Blender pipeline (`art/characters.py` structure), toon shading +
  ink outline, canvas face system, sway parts, rig/seated/walk integration,
  office, desk assignments, name labels.
- **Replace:** proportions (adult, distinct heights/builds), hair shapes,
  outfits, palettes, face language, signature accessories.
- **Concept sheet:** Optimus generated an original four-character concept
  image in this direction (not committed — binary; held by Optimus for Liang).
  **v2 supersedes v1**: v1 hairstyles for Claude/Optimus/Grok were wrong per
  Liang (David/Codex was right); v2 applies the corrected hair specs above.
  Use v2 as mood/silhouette reference, not as a texture or trace source.

## Ask of Claude
Review the mapping and specs; approve, swap seats, or counter-propose —
then remodel in `art/characters.py` (Claude builds, Optimus reviews,
reviewer ≠ builder). Liang gives final sign-off on looks before it ships
as the cast.
