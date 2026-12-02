# ISE Grand Prix: UI guide

How the site's look works, how to change a world, and what is still to fill in.
For the original brief see [BUILD_PROMPT.md](BUILD_PROMPT.md); for accessibility rules see
[accessibility-checklist.md](accessibility-checklist.md).

## The idea in one paragraph

Each career path is a **world** in a city: founder (San Francisco), startup (Dublin), multinational
(Zurich) and not-for-profit (Geneva). The landing page is an arcade screen with four floating
islands; your kart drives over a bridge to the one you pick. Each world has four **checkpoints**
(the topic pages), each with a mini-game in an **arcade cabinet**. Clearing a game pays coins.
A **fit check** quiz scores how well the road suits you, and the **finish line** reflection
questions unlock once all four checkpoints are cleared.

Everything stays in the browser (`localStorage`). There are no accounts and no server.

---

## For path leads: editing a world

### Where things live

| What | File |
|---|---|
| Your world's home page text (intro, pre-race questions, anecdotes, reflection) | `content/<path>/home.md` |
| Topic pages | `content/<path>/<topic>/content.md` |
| Mini-games | `content/<path>/<topic>/interactive/*.yaml` |
| World settings: city, banner, facts, imagine box, racer profile, checkpoints, fit check, sources | `content/<path>/world.yaml` |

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
facts:                      # up to three big-number tiles
  - big: "~4,200"
    text: PhD students surveyed [1]
imagine:                    # "Imagine yourself": paragraphs; the last one is the question
  - It's June 2027 ...
racer_profile:              # a real person; needs written consent before it goes live
  photo: PLACEHOLDER        # path under /public, or PLACEHOLDER
  name: PLACEHOLDER
  role: software engineer, [Company]
  quote: "PLACEHOLDER: ..."
  consent: Written consent needed before publishing (brief rule).
checkpoint_icons:           # the four checkpoints, in race order
  - icon: shield            # contract, shop, coins, scales, lock, shield, planner, heart, sprout, tbc
    title: Ethics           # used only while the topic is still a placeholder
    game: Choose Your Next Step  # shown until the topic has a real game YAML
    topic: Ethics           # the topic FOLDER name this checkpoint opens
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
- **No company logos or Nintendo-style motifs** in any art. Companies appear as text only.

### Checkpoints and topics

A checkpoint opens the topic folder named in `topic:`. Without `topic:` the checkpoints follow the
topics' reading order. A world shows at most four checkpoints; any extra topic folder is listed
under "More checkpoints", so adding a folder never hides content.

The topic's **mini-game** is the first game YAML in its `interactive/` folder. Finishing it marks
the checkpoint cleared and pays 50 coins, once. A checkpoint with no game YAML shows the `game:`
name from `world.yaml` with "coming soon".

### Home page sections (`home.md`)

The world page reads these `##` headings from `home.md` (case doesn't matter):

| Heading contains | Becomes |
|---|---|
| "pre-reading" | **Before you race**: each list item becomes a question with an answer box |
| "anecdote" | **Ghost laps**: each paragraph that starts with **bold text** becomes a card titled with it |
| "reflection" | **Finish line**: questions that unlock after all four checkpoints |
| anything else | "More from the path lead", shown as written |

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
| `--pink` | `#FF4FB0` | section headings, links on hover |
| `--gold` | `#FFD23F` | links, coins, H3 |
| `--ok` / `--bad` | `#3DF5A0` / `#FF4F6A` | game verdicts |
| `--accent` | per world | set by `[data-world="<path>"]` on the page wrapper |

World accents: founder `#FF8A5C`, startup `#3DF5A0`, mnc `#5FB6FF`, not-for-profit `#C08BFF`.
Text on an accent fill is black.

Fonts come from `next/font/google`: **Press Start 2P** (`--font-pixel`) for headings and labels
only, **Lexend** (`--font-body`) for reading text, at 18px with a 72ch measure.

Building blocks: `.pbx` pixel box (box-shadow corners), `.pbtn` buttons (`-primary`, `-world`,
`-secondary`, `-gold`), `.scanlines`, `.pixelated` (`image-rendering: pixelated`). Focus is a 3px
white outline offset by 3px everywhere. `prefers-reduced-motion` turns off every transition, the
kart drive and smooth scrolling.

### Components

| Area | Components |
|---|---|
| Chrome | `SiteHeader`, `SiteFooter`, `HudCoins` |
| Landing | `WorldChips` (desktop map chips and the kart drive), `MobileChips`, `WhichWorld`, `PickRoadButton` |
| World page | `CityBanner`, `CheckpointGrid`, `WorldParts` (what, imagine, racer, ghost laps, sources), `RaceQuestions` (pre-race, finish line), `FitCheck` |
| Topic page | `CityBanner` (topic variant), `LapBar`, `Article` (prose, quest log, game portals), `VisitAward` |
| Games | `ArcadeCabinet` wraps every game. `interactive/InteractiveView` passes `onComplete`, which clears the checkpoint |
| Kart | `KartSprite` (rear and side views), `KartBuilder` (the garage) |

Data helpers in `lib/` are pure and unit-tested: `world.ts` (schema, checkpoints, citations),
`progress.ts`, `kart.ts`, `homeSections.ts`, `fitCheck.ts`, `lapLabels.ts`, `readTime.ts`.

### Browser storage

| Key | Holds |
|---|---|
| `isegp:v1:progress` | coins, awards already paid, cleared checkpoints, fit scores, pre-race and reflection answers, quest-log ticks |
| `isegp:v1:kart` | name, number, colours, body style, wheels |

Both are versioned, validated on read, and fall back to memory when storage is blocked.
Coins: fit check 10, finishing a game 50, opening a checkpoint 5. Each pays once.

### Pixel art

All pixel art is generated. Don't edit the files in `public/pixel/` by hand; edit the maps and run:

```sh
npm run pixel
```

| Map | Output |
|---|---|
| `scripts/pixel/maps/icons/*.txt` (16x16, shared palette in `build-pixel.mjs`) | `public/pixel/icons/<city>/*.svg`, tinted per city with weather drawn only on empty pixels |
| `scripts/pixel/maps/banners/*.txt` (160x48, palette at the top) | `public/pixel/banners/*.svg`, with sky bands dithered |
| `scripts/pixel/maps/landing.txt` (320x235, palette at the top) | `public/pixel/landing-scene.png`, shown 4x with `image-rendering: pixelated` |

Each map is one character per pixel; `.` is transparent. A palette line is `<char> #RRGGBB`,
followed by a `---` line and then the rows. In icon maps, `a`, `A` and `l` are the world accent,
its shade and its tint.

The banners have no kart drawn in; `CityBanner` places the player's own kart on the road. The
landing scene's bridges match the curves in `app/page.tsx` (`SCENE`), so if you move an island,
update both.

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
| `content/startup/home.md`, `content/mnc/home.md`, `content/not-for-profit/home.md` | whole file | Still the template: no pre-race questions, ghost laps or reflection yet. Author is "Your name (Path Lead)" |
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
   have no game YAML, so those checkpoints can't be cleared yet, and so neither can those worlds' finish lines.
5. **Two games on one topic.** not-for-profit Ethics has two game YAMLs. Either one clears the
   checkpoint; the card shows the first one's name.
6. **Founder anecdotes have no visible sources.** Their sources sit in an HTML comment in
   `home.md`, which the site strips. Add `[n]` references or a sources list.

### Decisions made during the build

- The **runway dilution simulator** has no natural ending, so it clears when you press "Lock in my plan".
- **"Show the questions anyway"** on the finish line reveals the reflection questions early but
  doesn't count as clearing the world.
- The **founder checkpoint order** follows `world.yaml` (see issue 1), not `topic_order`.
