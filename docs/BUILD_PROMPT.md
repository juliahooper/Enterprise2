# ISE Grand Prix: full UI build prompt for Claude Code

> **How to use this:** unzip `ise-grand-prix-design-pack.zip` into the repo root (it adds `public/pixel/`, `content/*/world.yaml`, `design-reference/` and this file). Then open Claude Code in the repo on branch `web/ui-base` and paste everything below the line.

---

You are the front-end engineer and game UI designer for **ISE Grand Prix**, the Enterprise II project site in this repo (`lucak0909/Enterprise2`, branch `web/ui-base`). The site already renders all written content and every interactive game, but it looks deliberately plain: black on white, a sidebar and system fonts. Your job is to **redesign and rebuild the whole UI** to the locked design below, without breaking the content pipeline.

The design was planned and approved in a separate session, and every decision in this prompt is final unless it is marked **ASSUMPTION**. Exact visual references are in `design-reference/*.html`. These are prototype files from the design canvas; they won't run here, but their markup, inline styles and logic are the source of truth for spacing, colours and behaviour. Read them before building each page.

Work in milestones (section 12). After each one, run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`, fix everything, and commit. If a `frontend-design` skill is available, load it before writing UI code. If you can take screenshots (Playwright), check each page visually at 1280px and 390px wide before calling a milestone done.

## 1. Hard rules

1. **Content and app stay separate.** Writers own `content/`. You may only *add* `content/<path>/world.yaml`; it is already provided, and you may add to its schema. Do not edit anyone's `home.md`, `content.md` or game YAML. If a writer's content is broken, render it as gracefully as you can and list the problem in your summary.
2. **IP rule.** The site is *inspired by* Mario Kart, not a copy of it. That means:
   - no Nintendo characters, logos, fonts, "?" blocks, warp pipes, mushrooms or item boxes with "?";
   - no real company logos (Google, Y Combinator, CERN, Stripe, Dogpatch Labs): companies appear only as text labels and generic pixel buildings.

   Karts, coins, chequered flags, start lights, podiums, trophies, laps and "worlds" are all fine.
3. **Brief rules** (the module's assignment brief, as written into the team's planning doc). Every path home page must show its Pre-reading Questions, Anecdotes and Reflection Questions from `home.md`. Every topic page keeps its five parts: Introduction, Key Concepts, Case Study, Exercise, Additional Resources. Quotes from real people appear only with written consent, so keep the placeholders until the path leads fill them in. Every factual claim on a page must link to a source on that page.
4. **Accessibility:** WCAG 2.2 AA. Follow `docs/accessibility-checklist.md`. This includes keyboard access everywhere, visible focus, 4.5:1 text contrast, real `<button>` and `<a>` elements, alt text or `aria-label` on every meaningful image, decorative SVGs marked `aria-hidden`, honouring `prefers-reduced-motion`, and usability at 200% zoom and at 320px wide.
5. **No new heavy dependencies.** Use React, Next.js, CSS and inline SVG. No canvas game engines, no Three.js, no UI kits. Load fonts with `next/font/google`.
6. **Persistence:** `localStorage` only, versioned keys, wrapped in try/catch, and the site must work when storage is unavailable. No accounts, analytics, cookies or personal data. The racer name is free text and never leaves the browser.
7. **Keep it data-driven.** Adding or renaming a topic folder must still "just work", as it does now.

## 2. What already exists (don't rebuild these, reuse them)

- **Stack:**
  - Next.js 16 with the App Router and React 19, TypeScript.
  - Vitest for tests, ESLint.
  - CI runs tests on Node 20 and 22, plus lint, typecheck and build.
- **Routes:**
  - `/` lists all paths.
  - `/[path]` shows a path's `home.md` and its topic list.
  - `/[path]/[topic]` shows one topic.
  - Path slugs: `founder`, `startup`, `mnc`, `not-for-profit`.
- **`lib/content.ts`:**
  - Exports `getPathSlugs`, `getTopicSlugs`, `getPathHome`, `getTopic` (returning `ContentDoc` with `contentHtml`, `toc`, `interactives`, `author`, `isEmpty`, `isPlaceholder`), `getNavTree` and `getReadingOrder`.
  - Topics are ordered by `topic_order`. Note that the founder path has clashing `topic_order` values; keep the loader's existing tie-break and don't "fix" writers' frontmatter.
- **`lib/markdown`:** renders GFM, KaTeX, mermaid, `<details>`, and headings with ids. Headings with nothing under them are hidden.
- **Interactive games:**
  - `lib/game/schema.ts` and `lib/game/engine.ts` run YAML decision games (scene kinds: choice, multi, outcomes, number, cards; meters, endings, scorecard).
  - `components/interactive/DecisionGame.tsx` renders them.
  - The React simulators are `RunwayDilutionSim.tsx`, `MissionRunwaySim.tsx` and `charts.tsx`.
  - `InteractiveView.tsx` picks the right one.
  - `Article.tsx` renders HTML and mounts games where `<!-- interactive: id -->` sits or in the Interactive Element section, makes GFM checklists tickable (stored in localStorage), and draws mermaid diagrams.
- **`components/PageParts.tsx`:** `Breadcrumb`, `AuthorTag`, `PageToc`, `PrevNext`, `EmptySection`. `components/Sidebar.tsx` is the current nav.
- **`app/globals.css`:** about 940 lines of deliberately plain styles. You will replace most of it.

Re-skin the existing game engine and simulators. Do not rewrite their logic.

## 3. The design pack (already in the repo after unzipping)

```
public/pixel/landing-scene.svg              the landing scene (1280x940 viewBox), already pixelated
public/pixel/banners/{san-francisco,dublin,zurich,geneva}.svg   160x48-grid city banners
public/pixel/icons/{san-francisco,dublin,zurich,geneva}/{contract,shop,coins,scales,lock,shield,planner,heart,sprout,tbc}.svg
content/{founder,startup,mnc,not-for-profit}/world.yaml   per-world data: copy, fact tiles, quiz, sources
design-reference/FinalLanding.html, FinalKart.html, FinalHomeSF.html, FinalHomeDublin.html,
                 FinalHomeZurich.html, FinalHomeGeneva.html, FinalTopic.html
```

- **Using the pixel art:** render every pixel-art SVG with `image-rendering: pixelated` (or inline it with `shape-rendering="crispEdges"`). Never smooth or blur it. Icons are 20×20 grids exported at 160px; scale them only by whole multiples where you can.
- **About `landing-scene.svg`:** it gets its pixel look from an SVG filter over a vector drawing. That's acceptable for v1. If time allows, hand-redraw it as true pixel art on a 160×118 grid in the same composition (stretch goal, see section 12).

## 4. Vocabulary (centralise in `lib/copy.ts`)

These are **ASSUMPTIONS**, so keep every label in one file so they can change in one place.

| Term on the site | Means |
|---|---|
| World | One of the four career paths |
| Checkpoint | A topic page |
| Your kart | The user's avatar |
| Coins | Points |
| Fit check | The personality quiz |
| Ghost laps | Anecdotes |
| Finish line | Reflection questions |
| Before you race | Pre-reading questions |

| World | City | Path | Tagline | Accent | Weather |
|---|---|---|---|---|---|
| 1 | San Francisco | Founder | Start your own company. | `#FF8A5C` | golden sunset |
| 2 | Dublin | Startup | Join a small team early. | `#3DF5A0` | evening drizzle |
| 3 | Zurich | Multinational | Join a big tech company. | `#5FB6FF` | snowy blue hour |
| 4 | Geneva | Not-for-profit & research | Build for a mission. | `#C08BFF` | clear starry night |

Map path slugs to worlds: `founder`→SF, `startup`→Dublin, `mnc`→Zurich, `not-for-profit`→Geneva. Read city, accent and banner from `world.yaml` where possible.

## 5. Design system

### 5.1 Look

The look is **Arcade CRT**: a pixel-art game world seen through an old arcade screen. It uses a dusk palette, hard pixel edges, stepped "pixel" borders, subtle scanlines and glow. It should feel playful but stay readable; the long text is coursework and has to be easy to read.

### 5.2 Tokens (CSS custom properties in `app/globals.css`)

```css
:root{
  --bg:#0B0820;        /* page background */
  --panel:#1A1440;     /* cards, boxes */
  --panel-deep:#120C2E;/* inset boxes (quiz, imagine, game screen surround) */
  --line:#3A2E80;      /* pixel borders, dividers */
  --track:#2B1F55;     /* empty progress, placeholders */
  --text:#E9E3FF;      /* body text */
  --text-strong:#FFFDF7;
  --muted:#B9AEE6;     /* captions, sources, notes */
  --pink:#FF4FB0;      /* section headings, primary CTA */
  --gold:#FFD23F;      /* HUD, eyebrows, focus accents, coins */
  --ok:#3DF5A0; --bad:#FF4F6A;
  --accent:var(--world-accent, #FF4FB0); /* set per world on <body data-world> */
  --sky-1:#1E2A6E; --sky-2:#7B4FB8; --sky-3:#F59AB8; /* landing dusk */
}
[data-world="founder"]{--world-accent:#FF8A5C}
[data-world="startup"]{--world-accent:#3DF5A0}
[data-world="mnc"]{--world-accent:#5FB6FF}
[data-world="not-for-profit"]{--world-accent:#C08BFF}
```

On an accent background, text is black (`#000`). Check contrast for any new pairing.

### 5.3 Typography

| Role | Font | Size, line-height |
|---|---|---|
| H1, world and checkpoint titles | Press Start 2P | 46px desktop / 28px mobile, 1.05 |
| H2, section headings (pink) | Press Start 2P | 16px, 1.4 |
| H3, card titles | Press Start 2P | 13–16px, 1.5 |
| Eyebrows, labels, HUD, buttons | Press Start 2P | 11–13px |
| Body | Lexend 400 | 18px, 1.55, max 72ch |
| Small print (captions, sources, notes) | Lexend | 15px |
| Strong | Lexend 600 | — |

- Both are Google Fonts; load them via `next/font/google` (`Press_Start_2P` weight 400, `Lexend` weights 400 and 600) and expose them as CSS variables.
- Press Start 2P is very wide. Use about 0.72× the size you'd use for a normal font, keep headings short, and never use it for paragraphs or below 11px.
- Lexend is used for all reading text, including text inside game screens.

### 5.4 Pixel primitives (shared classes or components)

- **`.pbx` (pixel box):** `background:var(--panel); box-shadow:0 -4px 0 0 var(--line),0 4px 0 0 var(--line),-4px 0 0 0 var(--line),4px 0 0 0 var(--line);`. This gives stepped corners. No border-radius anywhere except the CRT bezel and the kart-builder colour swatches. On hover or selected, swap `var(--line)` for `var(--accent)`.
- **Buttons:**
  - Primary: `background:var(--pink); color:#000`.
  - World: `background:var(--accent); color:#000`.
  - Secondary: `var(--panel)` with `var(--line)` ring.
  - All in Press Start 2P 13–15px, padding 14px 18px, square corners, at least 44px tall.
  - Hover: `translateY(-3px)`.
- **Scanlines:** an overlay `repeating-linear-gradient(0deg, rgba(0,0,0,.25) 0 2px, transparent 2px 4px)` with `pointer-events:none`. Use it on banners, the landing scene and the game screen only, never over body text.
- **CRT bezel (landing scene only):** a 16px `#222` border, 24px radius, `overflow:hidden` and `box-shadow: inset 0 0 120px rgba(0,0,0,.75)` vignette.
- **Text shadow on pixel titles over art:** `4px 4px 0 #000` for H1 and `2px 2px 0 #000` for small text.
- **Focus:** `outline:3px solid #fff; outline-offset:3px` on everything focusable. Never remove it.
- **Motion:**
  - Only use motion that responds to user actions: hover lift, the kart driving to a world, quiz transitions.
  - No autoplaying loops except optional slow waterfall or star twinkle on the landing page.
  - Under `prefers-reduced-motion: reduce`, turn all of it off.

### 5.5 Layout

- Content width is 1280px max with 40px side padding (20px under 640px).
- One long-scroll column per page. Paragraphs cap at about 72ch.
- Remove the current sidebar and right-hand TOC; the new navigation is described per page.
- **Global header**, every page except the landing (which overlays its own):
  - left: "ISE Grand Prix" in Press Start 2P 14px, linking to `/`;
  - right: "◀ World map" (to `/`) and "Build your kart" (to `/garage`);
  - a HUD reading `Coins 000` in `--gold`, from the progress store.
- **Footer:** small Lexend text, "Enterprise II project, ISE", plus a link to the full sources/AI-use page (see section 9).

## 6. Pages

### 6.1 Landing page `/` (reference: `design-reference/FinalLanding.html`)

1. **Scene.**
   - `public/pixel/landing-scene.svg` sits full width in the CRT bezel, with the scanline overlay.
   - It shows a grassy cliff with your kart seen from behind, and a golden road that forks into four plank bridges to four floating islands. Each island carries its landmarks:
     - San Francisco: Golden Gate, startup office.
     - Dublin: harp bridge, brick warehouse.
     - Zurich: Alps, glass tower, tram.
     - Geneva: Jet d'Eau, wooden CERN-style globe.
   - The nav overlays the top: "ISE Grand Prix" on the left; "Build your kart", "Which world am I?" and "Sources" on the right. All in Press Start 2P, white with a 2px black shadow.
   - The H1 is centred at about 92px from the top: "You've finished ISE. Which road do you take?" (Press Start 2P at about 33px, white, black outline shadow).
2. **World chips.** Four pixel-box `<a>` links overlay the scene. Each is positioned absolutely with `transform:translate(-50%,-100%)`, using percentages of the scene:

   | Chip | Position (left / top) | Second line (in that world's accent) |
   |---|---|---|
   | San Francisco | 16.4% / 33% | Founder |
   | Dublin | 36.7% / 30.5% | Startup |
   | Zurich | 63.3% / 29% | Multinational |
   | Geneva | 84% / 27.5% | Not-for-profit & research |

   The first line is the city name (Press Start 2P 12px).
3. **Kart drive (ASSUMPTION, keep it simple).** Clicking a chip animates a small kart sprite (overlay, about 48px) along the bridge to that island over about 600ms, then navigates. Use one `<path>` per bridge with `offset-path`, or keyframes between a few points. The link must work instantly with JavaScript off and under reduced motion.
4. **Under the scene,** in a strip on `--panel-deep`:
   - one Lexend paragraph: "Four careers, four worlds, four checkpoints each. Pick a road, imagine yourself in it, and clear a mini-game at every checkpoint. Not sure? The fit check scores you for each one.";
   - buttons: **Pick your road** (in your kart colour, scrolls to or focuses the chips), **Build your kart** (to `/garage`, with a tiny kart icon) and **Which world am I?** (gold).
5. **"Which world am I?"** links to `/#which` for now. A cross-world quiz is a stretch goal (section 12). Until then, the section says to take the fit check on each world.
6. **Mobile (<768px):** the scene stays in proportion at the top. The four chips move out of the scene into a 2×2 grid of large pixel buttons under it, each with the world's mini icon and accent.

### 6.2 Kart builder `/garage` (reference: `design-reference/FinalKart.html`)

- **Opening it:** it opens from the landing page and the header. It is not a forced first step; everyone gets a default kart.
- **Layout:**
  - Header: "Build your kart", with one Lexend line: "Pick it once. Your kart waits on the cliff on the world map, drives to whichever world you choose, and sits at the start line of every checkpoint."
  - Left: a preview card holding the **rear view** (24×22 grid, about 320px wide, on a dusk gradient with a road strip below) and the **side view** (34×20 grid on a road strip). The racer name and number sit above it.
  - Right: the controls.
- **Controls** (all real buttons or inputs with labels):

  | Control | Options |
  |---|---|
  | Racer name | text input, max 12 characters, default "Racer" |
  | Number | 1–99, with − and + buttons, wraps around |
  | Body colour | 8 swatches: Red #E5322D, Orange #FF8A5C, Yellow #FFD23F, Green #2FB65A, Mint #3DF5A0, Blue #2F6FD6, Violet #8A4FE0, Pink #FF4FB0 |
  | Trim and spoiler | 6 swatches: Ink #2B2350, White #FFFDF7, Gold #FFD23F, Cyan #3DF5FF, Pink #FF4FB0, Silver #9A98A8 |
  | Helmet | 6 swatches: White #FFFDF7, Gold #FFD23F, Red #E5322D, Blue #5FB6FF, Violet #C08BFF, Black #22212B |
  | Body style | Classic, Speedster or Buggy |
  | Wheels | Standard, Big or Slick |

  There is also a **Randomise** button.
- **Swatches:** 44px, with `aria-label` set to the colour name and `aria-pressed`. The selected one gets a double ring (`0 0 0 3px #0B0820, 0 0 0 6px #FFD23F`).
- **Sprite geometry:** copy the rect geometry for every body, wheel and helmet variant exactly from the reference. Build it as a `<KartSprite view="rear"|"side" kart={...} size={n}/>` component that's reused everywhere a kart appears: landing cliff overlay, landing drive animation, topic page start line, and the 404 page.
- **Live alt text:** the sprite's `aria-label` describes the current kart, e.g. "Your kart from behind: a red Classic with gold trim, a white helmet and number 7."
- **Saving:**
  - "Save and back to the map" saves to `localStorage` key `isegp:v1:kart` as `{name,num,body,trim,helmet,shape,wheel}` and returns to `/`.
  - Note under the buttons: "Saved in this browser only. No account and no personal data: the name can be anything."
  - The `<KartSprite>` on the landing cliff uses the saved kart. The scene SVG's own kart is hidden behind an overlay sprite, or remove it from the SVG and always use the overlay.

### 6.3 World home page `/[path]` (references: `design-reference/FinalHome*.html`)

Set `data-world` on `<body>` (or a wrapper) so `--accent` follows the world. Then, top to bottom:

1. **City banner.** Show `world.banner` full width at a fixed 160:48 aspect, with scanlines. Overlaid at top left:
   - eyebrow "World {n} · {City}" (gold, Press Start 2P 12px);
   - H1 with the path label (Press Start 2P 46px, white, 4px black shadow);
   - tagline (Lexend, white, 2px shadow).
2. **Choose a checkpoint.** This is the focus of the page. Below the H2 "Choose a checkpoint" sits the Lexend line "Four topics, each with a mini-game. Race them in any order."
   - **Layout B3:** a 2×2 grid. Each cell is one big `<a>` to the topic page. It holds the topic's **pixel icon at 150px with no background or tile**, and next to it, stacked:
     - "Checkpoint {n}" (accent, Press Start 2P 11px);
     - the topic title (Press Start 2P 16px, white);
     - the mini-game name (Lexend 16px, muted);
     - "Race ▶" (gold, Press Start 2P 11px).
   - Hover or focus lifts it 6px. Under 768px it becomes one column.
   - The icon comes from `world.yaml` `checkpoint_icons[i].icon` by topic order. Use `/pixel/icons/{city}/{icon}.svg` and fall back to `tbc`.
   - The title comes from the real topic (`getNavTree`). The game name comes from the topic's first interactive `title` if present, else `world.yaml`, else "Mini-game TBC".
   - Placeholder topics (not started) still show, with the dashed `tbc` icon and muted text.
   - Show progress on each card when present: "Cleared" with a gold flag, or "2/3 coins".
3. **What this road is.** H2, then the `world.yaml` `what` paragraphs, then three **fact tiles**. Each tile is a pixel box with the big value in Press Start 2P 24px gold and the text in Lexend 15px. Citations `[n]` become superscript links to `#sources` and the numbered list item.
4. **Imagine yourself + Racer profile,** side by side (stacked under 900px).
   - **Imagine yourself:** a deep pixel box styled like an RPG dialogue box, with a small pink ▼ caret bottom right. It holds the three `imagine` paragraphs, the last one in gold.
   - **Racer profile:** a pixel box with a 120px photo slot (4px outline in the accent colour) and the quote, name and role.
   - While `racer_profile` fields say `PLACEHOLDER`, show a striped placeholder photo, "[Quote to collect: {prompt}]", "[Name], {role}", and the consent note in muted text. Never invent a quote.
5. **Before you race.** H2, then the Pre-reading Questions parsed from `home.md` (section 7.2). Each question gets a small textarea, "Your quick answer", saved to `localStorage` per path so the Finish line can show it back.
6. **Fit check.** See section 6.4.
7. **Ghost laps.** H2, then the Anecdotes section from `home.md` rendered as cards in a 3-column grid, one per bold-titled paragraph. Use the bold lead-in (e.g. "**The co-founder who got diluted (Facebook, 2005).**") as the card title (gold, Press Start 2P 13px); the rest of the paragraph is the body. If the section is empty, show one muted line: "Ghost laps are coming soon." Do not show placeholder cards.
8. **Finish line.** H2, then the Reflection Questions from `home.md`.
   - Locked until all four checkpoints are cleared (progress store): show a padlock pixel box saying "Reflection questions unlock when you clear all four checkpoints. They take you back to your pre-race answers so you can see what changed."
   - Unlocked: show each question with a textarea, and the user's pre-race answers beside or under the matching question.
   - Provide a "Show anyway" link so content is never truly hidden, for markers and screen-reader users.
9. **Sources.** H2, `id="sources"`, an ordered list from `world.yaml` `sources` plus any source notes the writer included in `home.md` (they're in HTML comments now; show only what's visible). Muted, 15px.

Keep a link to the path's `home.md` author and AI-use declaration at the bottom (`AuthorTag` plus the `ai_use` text).

### 6.4 Fit check component `<FitCheck world>`

Data comes from `world.yaml` `fit_check`: 6 questions with 3 options each worth 2, 1 or 0 points, results by minimum score, and a `basis` line with citations.

1. **Start card** (deep pixel box):
   - eyebrow "Fit check" (accent);
   - title "Is the {founder | startup | multinational | mission} road for you?" (Press Start 2P 22px);
   - Lexend: "Six quick questions, one at a time." followed by the `basis` text with citation links;
   - muted line: "About one minute. A fun self-check, not a validated test.";
   - button **Start the quiz** (accent).
2. **Question screens, one at a time:**
   - top row: "Question n of 6" (accent) and six 16px progress blocks (answered = accent, current = gold, upcoming = `--track`);
   - the question in Press Start 2P 18–22px;
   - three full-width answer buttons labelled A, B and C (gold letter, then the Lexend label);
   - picking an answer moves straight to the next question;
   - a **◀ Back** button from question 2 onwards, with previous answers shown as selected;
   - move focus to the question heading on each step and announce "Question n of 6" in an `aria-live="polite"` region.
3. **Result screen:**
   - eyebrow "Your result";
   - the result title (Press Start 2P 22px) and the score % (Press Start 2P 32px gold);
   - an 18px bar filled to the score in the accent colour;
   - the result text;
   - **Race again** (pink) resets.
   - Score = points ÷ 12 × 100, rounded.
   - Save the last score per world in the progress store, and award 10 coins the first time per world.
4. All state lives in React; nothing is required to persist except the last score.

### 6.5 Topic page `/[path]/[topic]` (reference: `design-reference/FinalTopic.html`)

1. **Banner.** The world's banner at a fixed height of 288px, cropped centred (`object-fit:cover` / `preserveAspectRatio="xMidYMid slice"`). Overlaid bottom left:
   - eyebrow "{City} · Checkpoint {n} of 4";
   - H1 with the topic title (Press Start 2P 44px desktop, 24px mobile);
   - meta line in Lexend: "By {author} · {n} min read + {m} min game", where read time is words ÷ 200, rounded, and game time is 5 min if the topic has a game.
2. **Lap bar.** A pixel box that sticks to the top while scrolling (`position:sticky; top:0`). It shows "Lap" and one segment per H2 in the article: Intro, Key concepts, Case study, Exercise, Mini-game, Resources. Build the list from `toc` depth-2 items, shortening long labels.
   - Each segment is a link to its heading with a 10px bar on top: accent for sections already read (passed in the scroll), `--track` for the rest.
   - Update the current segment with `IntersectionObserver`.
   - Under 640px, collapse to "Lap 3/6 ▾" that opens the list.
3. **Article.** The existing `Article` component, restyled:
   - H2s become pink Press Start 2P 16px;
   - H3s become gold Press Start 2P 13px;
   - paragraphs use Lexend 18/1.55 at 72ch;
   - links are gold with a pink hover;
   - tables get pixel-box styling with horizontal scroll;
   - blockquotes become deep pixel boxes;
   - `<details>` becomes a pixel box with a ▶ marker;
   - KaTeX and mermaid stay legible on the dark background (mermaid theme set to dark, or render on a `--panel` card);
   - images get a 4px `--line` frame.
4. **Exercise as quest log.** Inside the Exercise section, GFM checklists already work. Also turn the items of the *first ordered list* in that section into tickable quest items: a 22px checkbox in the accent colour plus a label, stored like the checklists. Keep the list semantics (`<ol>` with checkboxes inside labels).
5. **Mini-game in the arcade cabinet.** Every interactive (decision games and simulators) mounts inside `<ArcadeCabinet title>`:
   - Outer body: `#2A1D5C`, max-width 860px, centred, `box-shadow: 0 0 0 6px #120C2E, 0 0 40px rgba(255,79,176,.35)`.
   - **Marquee:** the game title in Press Start 2P 16px white with a pink neon `text-shadow` (`0 0 10px #FF4FB0`) on `#120C2E`.
   - **Screen:** `#06041A` with `inset 0 0 0 4px #000, inset 0 0 60px rgba(61,245,160,.15)`. Text is Lexend 18px in `#D8FFE0`.
   - **HUD row:** the game title on the left and the stage on the right (e.g. "Clause 2/5", "Year 3", "Score 4/5"), Press Start 2P 10–11px gold.
   - Stage labels are Press Start 2P 10px pink; scene titles are Press Start 2P 18px white.
   - **Choices:** full-width buttons, unselected `#1A1440` with a 2px `#3A2E80` inset ring, selected `#3DF5A0` with black text. Prefix them A, B, C.
   - Feedback text is gold.
   - **Outcome rows:** a tag "PROTECTED" (or the game's `passLabel`) on `#3DF5A0`, or "EXPOSED" (`failLabel`) on `#FF4F6A`, both with black text in Press Start 2P 9px, then the title and text.
   - Endings: a big score in Press Start 2P 40px gold.
   - Primary buttons: pink with black Press Start 2P 11px text.
   - **Control panel** below the screen (decorative, `aria-hidden`): a pixel joystick (red ball) and two round buttons (pink and gold).
   - Meters and charts in the simulators use the accent, gold and `--ok`/`--bad` colours on dark. Keep their tables (`TableView`), since they are the accessible alternative.
   - When a game reaches an ending, award 50 coins and mark the checkpoint cleared (progress store).
6. **After the article:** Additional resources and Sources are already in the writer's markdown, so style them. Then a row with "◀ Back to {City}" (text link) and "Checkpoint {n+1}: {title} ▶" (pink button). On the last checkpoint, link to the world's Finish line (`/[path]#finish`).

### 6.6 Other pages

- **404 page:** a pixel road ending at a broken bridge, your kart, the text "Off the track. This page doesn't exist.", and a "Back to the world map" button.
- **Sources & AI use (`/about`):** every path's `world.yaml` sources grouped by world, plus each page's `ai_use` declaration pulled from frontmatter. This supports the marking rubric's transparency point. Link it from the footer.

## 7. Data and code structure

### 7.1 `lib/world.ts`

- Load `content/<path>/world.yaml` with `yaml` and validate it with `zod`. Mirror the provided files:
  - **World metadata:** `world{number, city, path_label, tagline, accent, banner, weather}`.
  - **Copy:** `what[]`, `facts[{big,text}]`, `imagine[]`, `racer_profile{photo,name,role,quote,consent}`.
  - **Topics:** `checkpoint_icons[{icon,title,game}]`.
  - **Quiz:** `fit_check{basis, questions[{q, options[{label,points}]}], results[{min,title,text}]}`.
  - **Sources and extras:** `sources[]`, optional `suggested_pre_reading`, optional `draft_by`.
- A malformed file must fail the build with a message naming the file and field, matching how games are validated today.
- Parse citations: turn `[n]` in any text field into `<sup><a href="#src-n">[n]</a></sup>` when rendering. Sources render with ids `src-1` and so on.
- `suggested_pre_reading` is **not rendered**. It is a note for the path lead.
- Export `getWorld(pathSlug)` and `WORLD_ORDER`.

### 7.2 `home.md` sections

Split the rendered `home.md` by H2 into `{preReading, anecdotes, reflection, other}` using the heading ids from `lib/markdown`; match on the text "Pre-reading", "Anecdotes" and "Reflection", case-insensitive. Render each where section 6.3 says. Anything else the writer added goes in a "More from the path lead" section just above Sources. Add tests for this split using the founder `home.md`.

### 7.3 Progress store `lib/progress.ts` (client)

- `localStorage` key `isegp:v1:progress`, shaped `{coins, cleared:{[path/topic]:true}, fit:{[path]:score}, pre:{[path]:{[q]:text}}, reflect:{...}, quests:{...}}`.
- Provide `useProgress()` built on `useSyncExternalStore`, and pure helpers (`award`, `clear`, `isWorldComplete`) with unit tests.
- Coins: fit check +10 once per world; game ending +50 once per topic; visiting a topic page +5 once.

### 7.4 Components to create

`KartSprite`, `PixelBox`, `PixelButton`, `CityBanner`, `WorldChips`, `CheckpointGrid`, `FactTiles`, `ImagineBox`, `RacerProfile`, `FitCheck`, `GhostLaps`, `FinishLine`, `LapBar`, `ArcadeCabinet`, `HudCoins`, `SiteHeader`, `SiteFooter`. Delete `Sidebar` and `PageToc` once nothing uses them, and update the tests that reference them.

## 8. Accessibility specifics

- Every pixel SVG that carries meaning gets `role="img"` and a real `aria-label`. Banners are described like "Pixel art of Dublin in the rain: the Samuel Beckett harp bridge…"; take the full text from `design-reference`. Decorative pieces (scanlines, joystick, sparkles) are `aria-hidden`.
- Checkpoint links have an accessible name of "Checkpoint {n}: {title}, mini-game {game}".
- The fit check moves focus correctly and announces progress. Results are given in text, not only as a bar.
- Game outcomes say PROTECTED or EXPOSED in words, not only by colour (they already do).
- The lap bar and the landing chips work by keyboard, in a logical tab order.
- Test at 200% zoom and at 320px. No horizontal scroll except inside tables and code.
- Respect `prefers-reduced-motion`: no kart drive, no hover lift, no smooth scroll.
- Press Start 2P is never below 11px. Long or important text is always Lexend.

## 9. Content and sources rules

- Every number in a fact tile or paragraph has a citation that links to a numbered source on the same page. The sources are in `world.yaml`; don't add claims that aren't there.
- Placeholders in square brackets stay visible, in muted italics, so the team can see what's missing. Make them easy to find with `grep "\[.*\]"`.
- `world.yaml` for startup, MNC and NFP is drafted by Claude (`draft_by: claude`). Show a small muted "Draft: path lead to review" tag on those pages *only in development builds* (`process.env.NODE_ENV !== 'production'`).
- Don't rewrite or paraphrase writers' markdown. Style it only.

## 10. Responsive rules

- At 1280px and up, everything is as described.
- At 900–1279px, side-by-side pairs stack where cramped and the checkpoint grid stays 2×2.
- At 768px and below, the checkpoint grid becomes one column, H1 drops to 28px, and the landing chips move under the scene.
- At 390px, check every page. Buttons are full width, and the arcade cabinet loses its control panel and side padding.
- Banners always keep their aspect ratio or a cropped fixed height (topic page). Never stretch pixel art.

## 11. Testing

- Keep every existing test passing, and update any that depend on the old layout.
- Add tests:
  - the `world.yaml` schema (all four files validate; a broken fixture fails with a useful message);
  - fit-check scoring and result selection;
  - progress helpers (award once, clear, world complete);
  - the `home.md` section split;
  - lap-bar label shortening.
- Run `npm run build` to prove every route still generates statically.

## 12. Build order (commit after each milestone, all checks green)

1. **Foundations:**
   - fonts, tokens, `globals.css` rewrite;
   - `SiteHeader` and `SiteFooter`;
   - `PixelBox` and `PixelButton`;
   - remove the sidebar layout.

   Pages should still render, just restyled.
2. **Data:**
   - `lib/world.ts` and its schema;
   - `lib/progress.ts`;
   - the `home.md` section split;
   - tests for all three.
3. **World home page:** banner, B3 checkpoint grid with icons, what/facts, imagine and racer, before you race, fit check, ghost laps, finish line, sources. Do all four worlds.
4. **Topic page:** banner, lap bar, restyled article, quest-log exercise, next and back links.
5. **Arcade cabinet:** re-skin `DecisionGame` and both simulators inside `ArcadeCabinet`, and wire coins and clearing.
6. **Landing page:** scene, chips, under-scene strip, mobile chips, kart drive animation.
7. **Garage:** `KartSprite`, the builder, persistence, and kart use on landing, topic page and 404.
8. **Polish:** 404 and `/about`; accessibility pass with the checklist; responsive pass; reduced motion.
9. **Stretch goals** (only if everything above is done):
   - a cross-world "Which world am I?" quiz that averages the four fit checks into a podium (1st/2nd/3rd world);
   - hand-drawn pixel redraw of the landing scene;
   - island hover animations (waterfalls, twinkling stars).

At the end, write `docs/ui-design.md` summarising tokens, components and how writers edit `world.yaml`. List every placeholder still to fill, by file and field, and any writer content issues you saw (for example, founder `topic_order` clashes or empty templates).

## Appendix A: topic icon meanings (art is in `public/pixel/icons/`)

| Icon | Topic | Used on |
|---|---|---|
| contract | contract with a wax seal | Founder contracts |
| shop | shop with an awning | Commercialisation (Founder, Startup) |
| coins | rising coin stacks | Finance and valuation |
| scales | scales of justice | Corruption and governance (Founder, NFP) |
| lock | padlock | Data protection (Startup) |
| shield | shield with a tick | GDPR (NFP) |
| planner | kanban planner | Project management (MNC) |
| heart | heart held in a hand | Ethics (MNC, NFP) |
| sprout | coins with a sprout | Economics and sustainability (NFP) |
| tbc | dashed box | Topics not picked yet |

Each city's icon set is the same art tinted with that world's accent colour, plus a weather touch: San Francisco has warm sparkles, Dublin has rain streaks, Zurich has a snow cap on every top edge, and Geneva has twinkling stars. If a new topic needs an icon, draw it on the same 16×16 grid, placed at offset (2,3) on a 20×20 canvas. The palette letters, as used in the design generator, are:

| Letter | Colour |
|---|---|
| k | `#0B0820` outline |
| a | accent |
| A | accent × 0.6 |
| w | `#FFFDF7` |
| l | `#9ED9FF` |
| s | `#9A98A8` |
| g | `#FFD23F` |
| G | `#C98F1E` |
| r | `#E5322D` |
| n | `#3DCB5A` |
| N | `#1E7A35` |
| p | `#F2C9A0` |

## Appendix B: city banner contents (art is in `public/pixel/banners/`)

All banners use a 160×48 grid: sky bands, water at rows 32–40 and a road at rows 40–48 with your kart.

- **San Francisco (sunset):** Golden Gate towers and cables, Marin hills, the skyline with the Transamerica Pyramid, a small startup office with an orange stripe (Y Combinator, unlabelled), and a setting sun with its reflection.
- **Dublin (drizzle):** the brick CHQ warehouse (Dogpatch Labs), the Samuel Beckett harp bridge over the Liffey, the tilted Convention Centre drum, the red-and-white Poolbeg chimneys, and rain streaks.
- **Zurich (snowy blue hour):** snow-capped Alps, the Grossmünster twin towers, glass offices at Europaallee (Google Zurich, unlabelled), a blue-and-white tram on the road, and snowflakes.
- **Geneva (starry night):** Mont Blanc, the wooden CERN globe, the Palais des Nations with a row of flags, the Jet d'Eau on the lake, the moon and stars.

## Appendix C: key copy

- **Landing H1:** "You've finished ISE. Which road do you take?"
- **Landing strip:** "Four careers, four worlds, four checkpoints each. Pick a road, imagine yourself in it, and clear a mini-game at every checkpoint. Not sure? The fit check scores you for each one."
- **Home:** "Choose a checkpoint" / "Four topics, each with a mini-game. Race them in any order."
- **Finish line (locked):** "Reflection questions unlock when you clear all four checkpoints. They take you back to your pre-race answers so you can see what changed."
- **Garage:** "Pick it once. Your kart waits on the cliff on the world map, drives to whichever world you choose, and sits at the start line of every checkpoint."
- **Style:** write any new copy in plain sentence case, in the same voice. Use active verbs, name buttons by what they do, and write no filler.
