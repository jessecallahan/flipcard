# FlipCard

An open, framework-free format for a collectible, flippable card. This repo is
the **renderer** — spun out of the ProBaseballAI app. Baseball is just the first
`CardKind`; the format is world-agnostic.

## Two parts
1. **Browser renderer** — `browser/flip-card.js`: a vanilla `<flip-card>` web
   component (no React, no build step). Reads a manifest, paints the card, flips
   on click, overlays an optional foil.
2. **Node renderer** — `src/`: bakes the same manifest into a shareable auto-flip
   GIF with satori (HTML→SVG, real woff fonts) + resvg + jimp + gifwrap.

Same manifest, two surfaces → a card looks identical live and in a link preview.

## The hierarchy
`FlipCard → CardKind → CardEdition → Card`
- **FlipCard** — the format.
- **CardKind** — the world (`"baseball"`; later business, wedding…).
- **CardEdition** — one style (topps, donruss, h2h…): border art + slot boxes +
  font. The heavy, shared definition a card points at by `type`.
- **Card** — one minted instance (the thin manifest: photos, names, stats,
  narrative, optional foil URL).

## Layout
- `src/types.ts` — the `Card` + `CardEdition` contract.
- `src/frames.ts` — `EDITIONS`: the server-side edition registry (`CardEditionMeta`).
- `src/faces.ts` — satori rasterizer for the GIF faces.
- `src/render.ts` — `renderFlipGif` (+ `renderSlugPage`/`getFlipGif`, currently
  carried along; app-chrome to peel out).
- `src/index.ts` — package entry (barrel).
- `browser/flip-card.js` — the web component (its own copy of the edition layout).
- `assets/{frames,fonts,foils}` — border PNGs, woff/woff2 fonts, foil webps.

## Assets
Node renderer reads `assets/` relative to itself (`import.meta.url`). The browser
component fetches edition art / fonts / foils by URL — hosted on a CDN
(`cdn.probaseball.ai`) so the whole catalog isn't bundled; a card only pulls the
one edition + foil + fonts it uses.

## Build
`npm install && npm run build` → `dist/` (strict TS, no `any`).

## Spec
`FlipCard.md` (the why) and `flipcardformat.md` (the data shape).

## Known debt (not done yet)
- `faces.ts` holds per-edition layout specials (`NAME_STYLES`, `ROLE_STYLES`,
  `fleerNames`) that duplicate the registry — refactor to a generic slot-walker
  driven by declarative editions.
- The edition layout lives twice (browser `EDITIONS` vs server `EDITIONS`) —
  converge to one declarative source.
- `src/frames.ts` + the `/frames` asset path still use the old "frame" word
  (paths/filenames, not the type) — optional rename to `editions`.
