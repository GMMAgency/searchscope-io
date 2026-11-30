# Visual production

The studio, components and renderer for Searchscope's editorial visuals: diagrams, charts, motion, carousels and interactive article embeds. It lives next to the website so the visuals use the site's own tokens and fonts. It is never deployed. Only approved outputs get copied into the site.

The look comes from the Instrument design system v1.4 (24 Nov 2026). `foundation/tokens.css` is its drop-in token sheet; compositions use those variables and never raw hex.

## House style

Every article graphic uses `foundation/brand.css`, the website's own design language as the live homepage and about page draw it, under Instrument v1.4 (24 Nov 2026). The root element is `.bx`. The vocabulary:

- **Surfaces:** paper (`--surface`), white panels with 1px hairlines and the faint coordinate grid (`.bx-grid`).
- **Type:** Geist Mono labels (`.bx-k`, `.bx-n`) and figures (`.bx-v`), Inter for sentences, Geist 600 for the one headline.
- **Shapes:** mono pills (`.bx-pill`), bracket connectors, a mono arrow (`.bx-arrow`), one ink-bordered card (`.bx-out`), and viewfinder ticks (`.bx-ticks`) on the single framed element.
- **The window:** a light product window (`.bx-win`), as in the homepage hero. It's the one object allowed a soft lift.
- **Colour:** data only (`--m-*` marks, `data-tone` text), always with an arrow or a value.
- **Copy:** about 60 words at most inside a graphic, with nuance in the caption.

Compositions should vary (frames, charts, tables, windows, flows), but the language stays the same. `npm run validate` fails a graphic whose `style.css` uses a raw colour, a blurred shadow or a named font. The older `vp-` film and social layer (`tokens.css`, `components.css`) needs the same treatment before it's used again.

## Commands

Run these from `visual-production/`. Each one below has been run successfully.

| Command | What it does |
| --- | --- |
| `npm install` | Installs pinned tools (Vite, Playwright 1.61.1, zod, yaml). Needs Node 20.19+ and ffmpeg on the PATH. |
| `npm run studio` | Local studio at http://127.0.0.1:4410/studio/ with a gallery, preview, scrub and checks. Localhost only. |
| `npm run validate` | Checks every asset's config, copy, data and component names. Add an id to check one. |
| `npm test` | Tests the logic viewers read: computed figures, flag rules, the timeline, the schema. |
| `npm run typecheck` | TypeScript. |
| `npm run render -- <id> --variant <preset>` | Renders from the same composition the studio shows. A video gives `master.mp4`, `web.mp4`, `web.webm`, a poster and a contact sheet. A still gives a PNG. A carousel gives PNGs plus a PDF. |
| `npm run render -- <id> --variant <preset> --stills` | One PNG per scene of a motion variant, for review. |
| `npm run board` | Renders the direction board to `out/board/direction-board.png`. |

Renders go to `out/<id>/<variant>/` (gitignored), with a `render.json` recording the source hash, commit, files and any checks that failed.

## Layout

```
authoring/    schema.ts (the asset spec), GUIDE.md (how to make an asset)
foundation/   tokens.css, fonts.css (the site's own font files), components.css
engine/       timeline (deterministic motion), stage (mounting and frame checks), presets
components/   brand, chrome, chart, lanes, cards, nodes, registry
assets/<id>/  asset.yaml, data.json, composition.ts, style.css (+ brief.md, review.md, kept local)
studio/       gallery, preview, capture page for the renderer, direction board
render/       render CLI, board renderer
scripts/      validate
tests/
```

## Rules the code enforces

- **Labels travel with the picture.** An asset with sample data, or a claim short of live, gets its stamps in the footer automatically. The renderer refuses to write a data frame without them.
- **Line style says what kind of number it is.** Solid is measured or tracked, dashed is estimated, dots are sampled observations, squares are dated events.
- **Colour means something.** Hue only appears in data, and every coloured change carries an arrow.
- **Motion is entrance only.** Hard cuts between scenes, nothing over 600ms, and a reading-time check on every piece of text.
- **Figures are computed.** Copy never hard-codes a number; compositions derive it from `data.json`.
- **No em dashes, no data vendor names.** Data is credited to Searchscope. The names to avoid live in `internal/copy-avoid.json`, which stays local.

## Publishing

Not built yet (phase 2). The plan: an asset whose `review.status` is `approved` gets copied into `holding/visuals/<id>/` with a manifest, and a small embed pattern places it in a blog post. Until then nothing here reaches the site.

## Internal files

The website repo is public. Briefs, review notes and the decision record stay local: `assets/*/brief.md`, `assets/*/review.md` and `internal/` are gitignored.
