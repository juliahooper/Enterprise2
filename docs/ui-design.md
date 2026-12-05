# ISE Grand Prix: UI guide

How the site's look works, how to change a world, and what is still to fill in.
For the original brief see [BUILD_PROMPT.md](BUILD_PROMPT.md); for accessibility rules see
[accessibility-checklist.md](accessibility-checklist.md).

## The idea in one paragraph

Each career path is a **world** in a city: founder (San Francisco), startup (Dublin), multinational
(Zurich) and not-for-profit (Geneva). The landing page is an arcade screen with four floating
islands; your kart drives over a bridge to the one you pick. Each world has four **checkpoints**
(the topic pages), each with a mini-game in an **arcade cabinet**. Opening a topic marks it completed.
A **fit check** quiz scores how well the road suits you, and the **finish line** reflection
questions unlock once all four topics are completed.

Everything stays in the browser (`localStorage`). There are no accounts and no server.

---

## For path leads: editing a world

### Where things live

| What | File |
|---|---|
| Your world's home page text (before you read, finish line, real-world stories, additional resources) | `content/<path>/home.md` (see `content/_template/home.md` for how it maps to the page) |
| Topic pages | `content/<path>/<topic>/content.md` |
| Mini-games | `content/<path>/<topic>/interactive/*.yaml` |
| World settings: city, banner, overview, imagine box, racer profile, checkpoints, fit check, sources | `content/<path>/world.yaml` |

`npm run build` checks every `world.yaml`. A mistake stops the build with a message naming the
file and field, for example `content/mnc/world.yaml: fit_check.questions.0.options: Too small`.

### `world.yaml` field by field

```yaml
world:
  number: 3                 # order on the map (1-4)
  city: Zurich              # shown on the banner and map chip
  path_label: Multinational # the career name
  tagline: Join a large company with a global reach.
  accent: "#5FB6FF"         # the world's colour (buttons, headings, icons)
  banner: /pixel/banners/zurich.svg
  weather: snow             # flavour only

what:                       # "What this road is": one paragraph per item. [1] links to sources[0].
  - A multinational ... [1]
imagine:                    # "Imagine yourself": paragraphs; the last one is the question
  - It's June 2027 ...
racer_profile:              # a real person; needs written consent before it goes live
  photo: PLACEHOLDER        # path under /public, or PLACEHOLDER
  name: PLACEHOLDER
  role: software engineer, [Company]
  quote: "PLACEHOLDER: ..."
  consent: Written consent needed before publishing (brief rule).
checkpoint_icons:           # the four checkpoints, in race order
  - icon: shield            # contract, shop, chart, scales, lock, shield, planner, heart, sprout, tbc
    title: Ethics           # used only while the topic is still a placeholder
    game: Choose Your Next Step  # the planned game's name (not shown on the topic button)
    topic: Ethics           # the topic FOLDER name this checkpoint opens
    colour: "#5FA59C"       # the topic's card and tab colour, taken from the city banner (say which landmark in a comment)
fit_check:
  basis: Six quick questions, based on [1].
  questions:
    - q: How do you feel about risk?
      options:
        - { label: I avoid it, points: 0 }
        - { label: Some is fine, points: 1 }
        - { label: Bring it on, points: 2 }
  results:                  # the highest `min` that is <= the score wins
    - { min: 0, title: Maybe not this road, text: ... }
    - { min: 60, title: Strong fit, text: ... }
sources:                    # numbered [1], [2] ... in the order listed. End with a domain or DOI to link it.
  - Roach & Sauermann (2015), Founder or joiner? ... Management Science 61(9).
draft_by: claude            # shows a "Draft: path lead to review" tag in development only. Delete when reviewed.
```

Rules that keep the site honest:

- **Every fact needs a source.** Put `[n]` after the claim; it links to item n under `sources`.
- **Square brackets mark placeholders.** `[Company]` renders in italics as "still to fill".
  A racer-profile value starting `PLACEHOLDER` shows as a "[Quote to collect: ...]" prompt,
  "[Name]" or an empty photo frame.
- **Quotes from real people need written consent** before you replace a placeholder.
- **No Nintendo-style motifs** in any art. **Company logos appear only on the landing islands**
  (the Y Combinator sign, a DPL sign, the Google G and a CERN sign), a team decision for this
  unpublished college project. Everywhere else, companies appear as text only.

### Checkpoints and topics

A checkpoint opens the topic folder named in `topic:`. Without `topic:` the checkpoints follow the
topics' reading order. A world shows at most four checkpoints; any extra topic folder is listed
under "More checkpoints", so adding a folder never hides content.

The topic's **mini-game** is the first game YAML in its `interactive/` folder. Every topic button
says Start and keeps saying it; opening the topic (or finishing its game) marks it completed, and
the button then also shows a flag and "Completed". The button doesn't name the game.

### Home page sections (`home.md`)

The path page reads these `##` headings from `home.md` (case doesn't matter). The template
(`content/_template/home.md`) uses the first name in each row and maps every section of the page
to the file, or the `world.yaml` field, its words come from.

| Heading | Becomes |
|---|---|
| "Before you read" (or "Pre-reading Questions") | **Before you read**: a numbered list of questions to think about. No answer boxes |
| "Real-world stories" (or "Anecdotes") | **Real-world stories**, under Additional resources: each paragraph that starts with **bold text** becomes a card titled with it |
| "Finish line" (or "Reflection Questions") | **Finish line**: questions to think over, unlocked once all four topics are completed. No answer boxes |
| "Additional resources" | Shown as written under **Additional resources** |
| anything else | Also under Additional resources, with its own heading |

### Topic pages

Topic pages render `content.md` as written. Two things are picked up automatically:

- **Exercise quest log:** the first numbered list (`1.`, `2.` ...) under the `## Exercise` heading
  becomes a checklist. Ticks are saved in the browser.
- **Lap bar:** the `##` headings become the sticky progress bar. Long headings are shortened
  (Introduction becomes Intro, "Case Study: ..." becomes Case study, and so on).

---

## For developers

### Design tokens (`app/globals.css`)

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0B0820` | page background |
| `--panel` / `--panel-deep` | `#1A1440` / `#120C2E` | pixel boxes |
| `--line` / `--line-strong` | `#3A2E80` / `#7A6BD0` | box edges; input edges (3:1 or better) |
| `--text` / `--text-strong` / `--muted` | `#E9E3FF` / `#FFFDF7` / `#B9AEE6` | body, headings, notes |
| `--pink` | `#FF4FB0` | links on hover; section headings off the world pages (`--accent`'s default) |
| `--gold` | `#FFD23F` | links, H3, the picked option (a gold fill) |
| `--ok` / `--bad` | `#3DF5A0` / `#FF4F6A` | game verdicts |
| `--accent` | per world | set by `[data-world="<path>"]` on the page wrapper |

World accents: founder `#FF8A5C`, startup `#3DF5A0`, mnc `#5FB6FF`, not-for-profit `#C08BFF`.
Text on an accent fill is black.

Fonts come from `next/font/google`: **Bruno Ace** (`--font-display`) for page titles only
(`.page-title`, `.world-title`, `.banner-title`, `.garage-title`), in capitals and thickened with a
text stroke, as the closest web font to the lettering in the landing title art, and for section
headings (`.section-title`) in sentence case without the stroke; **Press Start 2P**
(`--font-pixel`) for short labels only (topic badges, "Start", counters, eyebrows), never below
11px; **Lexend** (`--font-body`) for reading text, at 18px with a 72ch measure, and in semibold for
any title longer than a few words (topic cards and tabs, story cards, the quiz heading).
Building blocks: `.pbx` pixel box (box-shadow corners), `.pbtn` buttons (`-primary`, `-world`,
`-secondary`, `-gold`), `.scanlines`, `.pixelated` (`image-rendering: pixelated`). Focus is a 3px
white outline offset by 3px everywhere. `prefers-reduced-motion` turns off every transition, the
kart drive and smooth scrolling.

### Components

| Area | Components |
|---|---|
| Chrome | `SiteHeader` (`backOnly` on the garage and path pages), `SiteFooter` |
| Landing | `WorldChips` (desktop map chips and the kart drive), `MobileChips` |
| World page | `CityBanner`, `CheckpointGrid`, `WorldParts` (what, imagine, racer, ghost laps, sources), `RaceQuestions` (pre-race, finish line), `FitCheck` |

**The fit check** plays like an arcade menu. The question and answers are in Lexend (the pixel
font is kept for the counter, key caps and score, where the text is short). Progress is a strip of
race track: your kart moves one gate per answer towards the chequered flag, and waits at the flag
on the result. Each answer is a button with a gold key cap and a hard shadow; a pixel cursor
points at the answer under the pointer or with keyboard focus. A picked answer flashes and sinks
for 260 ms before the next question (instant with reduced motion). The result shows a trophy, the
score and a ten-cell gauge.
| Topic page | `CityBanner` (topic variant), `LapBar`, `Article` (prose, quest log, game portals) |
| Games | `ArcadeCabinet` wraps every game. `interactive/InteractiveView` passes `onComplete`, which clears the checkpoint |
| Kart | `KartSprite` (rear and side views), `KartBuilder` (the garage) |

Data helpers in `lib/` are pure and unit-tested: `world.ts` (schema, checkpoints, citations),
`progress.ts`, `kart.ts`, `homeSections.ts`, `fitCheck.ts`, `lapLabels.ts`, `readTime.ts`.

### Browser storage

| Key | Holds |
|---|---|
| `isegp:v1:progress` | completed topics, fit scores, quest-log ticks |
| `isegp:v1:kart` | name, number, colours, body style, wheels |

Both are versioned, validated on read, and fall back to memory when storage is blocked.
There are no coins and no typed answers: the site used to pay coins for the quiz, games and
opening topics, and had answer boxes under the questions. Now it just tracks which topics you have
opened, and the questions are food for thought. Progress saved before then still loads; its old
`coins`, `awarded`, `pre` and `reflect` fields are ignored.

### Pixel art

All pixel art is generated. Don't edit the files in `public/pixel/` by hand; edit the maps or scenes and run:

```sh
npm run pixel
```

| Map | Output |
|---|---|
| `scripts/pixel/maps/icons/*.txt` (16x16, shared palette in `build-pixel.mjs`) | `public/pixel/icons/<city>/*.svg`, tinted per city with weather drawn only on empty pixels |
| `scripts/pixel/maps/ui/*.txt` (own palette at the top of each map) | `public/pixel/ui/*.svg` at one unit per pixel, sized in CSS: the quiz's menu cursor, chequered flag, trophy and start lights |
| `scripts/pixel/scenes/banners.mjs` (160x48, drawn in code) | `public/pixel/banners/*.svg` |
| `scripts/pixel/scenes/landing.mjs` + `lib/landing-scene.json` (320x256, drawn in code) | `public/pixel/landing-sky.png`, `landing-clouds.png`, `landing-scene.png` (layers, shown 4x with `image-rendering: pixelated`) and `landing-edge.json` (bottom-row colours) |

Each map is one character per pixel; `.` is transparent. The icon palette in `build-pixel.mjs` has a
hue-shifted ramp per material (paper, gold, steel, leaf, glass, skin), dark to light; `a`, `A`, `l`
and `D` are the world accent, its shade, its tint and its outline. Each part of an icon is drawn
the same way: a selective outline (the part's shade tone on its lit top and left edges, its darkest
tone on the bottom and right, so edges stay visible on the dark page) and a lit inner bevel on the
top left.

**The banners** are drawn in code with the landing scene's method (`scenes/kit.mjs`: one light from
the top left, hue-shifted ramps, flat bands with dither only at their seams). They share one layout:
sky and landmarks above row 30, water or quay to row 37 (water mirrors what stands above it), a
racing kerb in the world's accent and white on rows 38-39, and the road on rows 40-47 with its
centre line on row 43. Keep that layout so the kart stays on the road, and keep landmarks below row
12, which wide screens crop off.

The banners have no kart drawn in; `CityBanner` places the player's own kart on the road.

**Path pages** follow the landing page: the title (eyebrow, the path's name, its tagline) sits on
plain page colour above the city banner, never over it, in pixel letters with a neon glow in the
path's accent that flickers on once. The banner below is art alone, capped at 320px tall and
cropped from the top of the sky, so the road and kart stay in view; the kart's offset from the
bottom is in width units (`cqw`) so it stays on the road when the art is cropped. Boxes on the
page (imagine, racer, quiz, finish line, stories) are flat panels like the garage's, with
no purple outline. The header has only the back link.

The page below the banner is a course. The sections from the overview to the finish line are
**legs** (`.leg` in `app/[path]/page.tsx`), and a kerb in the world's accent and white, like the
banner's own, runs down their left edge from the first heading to the finish line. Each heading is
a gate on it, and the last one is chequered. Additional resources and sources come after the
finish, off the line. Where the browser supports scroll-driven animation, the kerb beside the
section you are reading is lit and the rest dims; under reduced motion it is simply lit.

**Topic colours** come from the city's banner: each `checkpoint_icons` entry in `world.yaml` has a
`colour` picked from a landmark in the art (San Francisco's Golden Gate orange, Geneva's Jet d'Eau
blue, and so on). The colour frames the topic's card and its tab and fills its number badge, which
has dark text. `test/world.test.ts` checks that each colour is in the banner SVG, that it shows
against the panel (3:1) and that the badge text reads on it (4.5:1). If you redraw a banner, check
the colours still pass. Without a `colour`, the topic takes the world accent.

**The landing scene** is drawn in code rather than as a map, so islands and bridges can move
without redrawing every row. `lib/landing-scene.json` holds its geometry in scene pixels: each
island's centre, top, width and depth, its chip position, the bridge curve from the road's end to
the island's front edge, and where the path on the island ends. The page reads the same file
(through `lib/landingScene.ts`, which validates it) for the chips and the kart's drive, so editing
it and running `npm run pixel` moves the art, the chips and the drive together.
`test/landingScene.test.ts` checks that every bridge starts at the road and lands on its island.

The landing page is the scene alone, full window width. It stacks three layers: a plain night
sky, a strip of clouds that drifts one scene pixel at a time (`steps(320)` over 4 minutes), and
the islands, track and hill. The track is plain dark grey: the straight has a dashed white centre
line, and its four branches curve out of it (one smooth distance field) with no markings. From
`fadeFrom` down, a CSS mask fades the scene into the page. On top sit the heading, the chips, the
player's kart and a pixel tyre in the top right corner that links to the garage.

The heading and the tyre are artwork made outside the pixel build:
`public/pixel/E2_LandingPageTitle.svg` and `public/pixel/tyre_icon.svg`. They were exported on
large empty canvases, so `CroppedImg` in `app/page.tsx` shows only the box each one fills. If
either file is re-exported, measure that box again. The heading's text is its alt text, taken
from `title` in `content/_site/home.yaml`. It sits in a band of page colour above the scene and
flickers on once. All of this motion is off under `prefers-reduced-motion`.

**The garage** (`/garage`) keeps it plain: the kart alone on the page colour, with an underglow in
its body colour, under a number-plate chip. Its header has only the back link. The heading echoes
the landing title (neon glow, one flicker). The kart is drawn at whole multiples of its 32 columns
(4x, 6x, 8x), so every pixel stays square. On wide screens it sits left of the controls and stays
in view while they scroll; on narrower ones it is a sticky strip above them. The plate chip and the
picked-swatch pointer reuse the map chips' stepped pointer.

The controls are three tabs (Racer, Paint, Parts) that you can open in any order, following the
WAI-ARIA tabs pattern: arrow keys, Home and End move between tabs. Each tab ends with a link to the
next one. Save stays in the panel below the tabs, and Randomise is a separate full-width button
under the panel. Only the open tab is shown, so the panel fits
its controls. On wide screens the kart's column has a fixed height (700px, about the tallest tab's
panel), so the kart stays put when the panel's height changes. If a tab gains controls, check that
height in `app/globals.css`.
The tab names are in `content/_site/shared.yaml` (`tab_racer`, `tab_paint`, `tab_parts`, `next_tab`).

The kart (`KartSprite`) has two views, both drawn 1:1 with the scene's pixels: the rear view is
32×28, and the side view (facing right) is 48×28, with the tyres on the same row (24). Both are
stacked text maps, one character per pixel; the rear view's maps are the left half, mirrored, and
the side view's tyres are generated as discs (back tyres bigger than the front). Both are shaded
from the player's own colours (darker steps lean blue-violet, lighter ones warm, like the scene's
ramps), lit from the top left, carry the number as pixel digits, and are outlined so they read on
the dark track. The bottom rows under the tyres are a soft shadow: CSS that stands the side kart on
a road (`.banner-home .banner-kart`, `.lost-kart`) allows for them.

---

## Still to fill in (as of 2 Dec 2026)

### Placeholders by file

| File | Field | What's needed |
|---|---|---|
| `content/*/world.yaml` (all four) | `racer_profile.photo`, `.name`, `.quote` | A real person with written consent |
| `content/founder/world.yaml` | `racer_profile.role` | `[Company]` |
| `content/startup/world.yaml` | `racer_profile.role` | `[Startup]` |
| `content/mnc/world.yaml` | `racer_profile.role` | `[Company]` |
| `content/not-for-profit/world.yaml` | `racer_profile.role` | `[Charity or research lab]` |
| `content/startup/world.yaml` | `checkpoint_icons` 3 and 4 | "Topic 3 (TBC)", "Topic 4 (TBC)" |
| `content/mnc/world.yaml` | `checkpoint_icons` 2 and 3 | "Topic 2 (TBC)", "Topic 3 (TBC)" |
| `content/*/world.yaml` (all four) | `draft_by` | Path lead to review, then delete the line |
| `content/startup/home.md`, `content/mnc/home.md`, `content/not-for-profit/home.md` | whole file | Still the template: no before-you-read questions, stories or finish-line questions yet. Author is "Your name (Path Lead)" |
| `founder/corruption-and-governance`, `startup/topic-3`, `startup/topic-4`, `mnc/topic-2`, `mnc/topic-3`, `not-for-profit/topic-3` | `author` | "Your name" (template topics) |
| `content/not-for-profit/topic-4/corruptiongovernancenfp.md` | `author` | "Your name" |
| `content/startup/commercialisation/commercialisation-founding-engineers.md` | `ai_use` | "TODO: declare AI use" |

### Content issues for writers

These come from the writers' files, which the UI deliberately leaves as they are:

1. **Founder topic order clash.** Three founder topics set `topic_order: 1`, so their reading order
   is arbitrary. The map uses the `topic:` order in `world.yaml` instead (contracts,
   commercialisation, finance, corruption). Give each topic its own number.
2. **Startup commercialisation is non-standard.** The file isn't named `content.md` and has no
   Introduction, Case Study or Exercise headings, so the lap bar and quest log have less to work with.
3. **No numbered list in the Exercise** for `mnc/topic-1`, `not-for-profit/topic-2` and
   `not-for-profit/topic-4`, so they get no quest-log checklist.
4. **Games named but not built.** mnc "Choose Your Next Step" and the not-for-profit governance quiz
   have no game YAML yet.
5. **Two games on one topic.** not-for-profit Ethics has two game YAMLs. Either one clears the
   checkpoint; the card shows the first one's name.
6. **Founder anecdotes have no visible sources.** Their sources sit in an HTML comment in
   `home.md`, which the site strips. Add `[n]` references or a sources list.

### Decisions made during the build

- The **runway dilution simulator** has no natural ending, so it clears when you press "Lock in my plan".
- **"Show the questions anyway"** on the finish line reveals the reflection questions early but
  doesn't count as clearing the world.
- The **founder checkpoint order** follows `world.yaml` (see issue 1), not `topic_order`.
