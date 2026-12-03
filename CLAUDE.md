# CLAUDE.md

## Skills

Project skills live in `.claude/skills/`. Use the matching skill whenever a task fits it, and
invoke it before starting the work, not after. If two fit, use the narrower one.

### Pixel art and game feel

- `codixel`: use for any pixel art design work: sprites, characters, icons, banners, scenes,
  tiles, effects or animations.
- `game-art`: art direction, palettes, sprite scale and asset organisation.
- `game-design`: the race/lap/checkpoint/coin mechanics, progression, rewards and difficulty.
- `quiz`: writing or reviewing any quiz content or quiz UI: the fit check (`fit_check` in
  `world.yaml`), knowledge checks, decision-game choices and their feedback. Every question
  must test something the page teaches, and every factual claim still needs a source link.

The site's pixel art is generated from text maps in `scripts/pixel/maps/` by `npm run pixel`.
Never edit `public/pixel/` by hand. Art made with codixel should end up as a map (or a source
the build reads), not a hand-placed file in `public/pixel/`. See `docs/ui-design.md`, "Pixel art".

### UI design and polish

- `frontend-design`: new pages or components, or reshaping an existing one. Keep to the
  Arcade CRT look in `docs/ui-design.md`; don't replace it with a generic style.
- `emil-design-eng`: interaction polish (hover/press states, transitions, small details).
- `web-design-guidelines`: reviewing UI code against the Web Interface Guidelines.
- `accessibility`: keyboard, focus, contrast, screen readers. The pixel font and CRT effects
  make this easy to get wrong, so check it on any UI change.
- `mobile-native`: anything that should feel right on a phone.
- `break-ui`: stress-testing a component with worst-case content (long titles, empty lists).

### Animation

- `animate`: building a new animation. `choreograph`: several elements moving together.
- `vercel-react-view-transitions`: page/route transitions in the Next.js app.
- `animation-performance`: janky or dropped-frame motion. `fix-layout-shift`: content that jumps.
- `find-animation-opportunities`, `improve-animations`, `remove-animations`: audits.
- `animation-vocabulary`: naming a motion effect.
- Typed by the user only: `/review-animations`, `/prototype`, `/pick-ui-library`,
  `/learn-taste`, `/ask-emil`.

### Code and testing

- `vercel-react-best-practices`: when writing or reviewing React components and Next.js pages.
- `webapp-testing`: checking a change in the running app with Playwright (screenshots,
  console errors, clicking through a flow).
