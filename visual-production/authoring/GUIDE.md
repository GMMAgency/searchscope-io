# Making an asset

For a person or a Claude session starting from an article brief. Read the README first.

## 1. Write the idea down before any layout

Make `assets/<id>/brief.md` (it stays local). Answer these in a line each:

- What single relationship, change or decision should the viewer get?
- Who is reading, and what will they do with it?
- What is the focal point of each frame?
- What's measured, estimated, third-party, observed, crawled or invented?
- What's live in the product, what's a GMM internal workflow, and what's a concept? Check the app code before calling anything live.

If you can't say the point in one sentence, stop and fix that first.

## 2. Pick the visual for the question

| Question | Form |
| --- | --- |
| How did it change over time? | Line chart (`annotated-trend`) |
| How do several signals line up? | `signal-lanes` on one time axis |
| How big is the gap? | Bars from zero, or a dot plot |
| What exactly are the numbers? | A table, or an evidence card |
| How does work flow? | `workflow-step` row with `human-review` where judgment sits |
| What connects to what? | `source-node`, `integration-node`, `connector` (dashed when proposed) |

Prefer a schematic to a screenshot. Use real product UI only to show something live, and only from an approved capture.

## 3. Write the config and the data

`asset.yaml` follows `authoring/schema.ts`. The fields that matter most:

- `claimStatus` for the asset, plus a per-scene `claimStatus` when one step differs.
- `sampleData: true` with an `illustrative` source whenever anything is invented.
- One `sources` entry per input, typed by kind.
- `scenes`, each with a `message` (the one thing it must get across) and a `duration`. Timing lives here, so an editor can retime a scene without touching code.
- `accessibility.alt`, written as what the viewer should learn, not what the shapes are.

`data.json` holds the numbers and nothing else. Use the fictional accounts already in use (Northwind Outfitters, Fellside Gear) so the campaign stays one world.

## 4. Compose in the house style

Start from `foundation/brand.css` and read the House style section of the README. Look at the live homepage hero and the about page's "Why we built Searchscope" diagram before designing. Vary the composition to suit the idea, but keep the language: hairlines, mono labels, colour only on data, one framed element, generous space. Any new token goes in `brand.css`, never as a raw value in an asset's `style.css`.

## 4b. Build

`composition.ts` default-exports `defineComposition({ dataSchema, uses, scenes, variants })`.

- Validate the data with a zod schema.
- Put a `derive()` or `evaluate()` function near the top that computes every figure the viewer reads, and test it in `tests/`.
- Build with the components. Add a new one to `components/` (and to `components/registry.ts`) only when the library can't express the idea.
- For motion, lay scenes out with `sequence()`, use `tl.window()` for hard cuts and `tl.enter()`, `tl.reveal()`, `tl.draw()` and `tl.focus()` within a scene. Keep context still while the signal moves.
- Recompose for each format. A portrait cut is a new layout (vertical order, fewer elements, bigger type), never a crop.
- No CSS imports in `composition.ts`. Asset styles go in `style.css`, which the studio loads.

## 5. Check it

1. `npm run validate -- <id>`
2. `npm run studio`, then open the asset. Scrub every scene and check the frame checks and the motion panel. Try the phone-width zoom.
3. `npm run render -- <id> --variant <preset> --stills`, then look at every still at full size.
4. Render the video and look at the contact sheet and frames around each cut. Then watch it all the way through.

The review questions: Is there one clear point per frame? Can every label be read at phone size? Is anything clipped or overlapping? Are the stamps present on every data frame? Does any figure, axis or annotation disagree with `data.json`? Does anything imply a cause, a live feature or a customer result that we can't back?

## 6. Approve and publish

Set `review.status: approved` and `reviewedBy` once a person has signed it off. Publishing to `holding/visuals/` is phase 2 and not built yet.
