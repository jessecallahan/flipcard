# FlipCard format — the data shape (`.flipcard`)

Two objects, split by what changes:

- **`.flipcard`** — the **thin instance**. Only the things that vary per card:
  which frame style, the photo(s), the name values, the back's stats +
  narrative, the foil. One per answer.
- **`CardEdition`** — the **heavy definition** the instance points at by `type`. Holds
  everything visual and reusable: border pngs, coordinate boxes, text styles,
  animations, anything in the frame/border. One per style, shared by every card
  that uses it.

The `.flipcard` names a `type`; the renderer loads that `CardEdition` and drops the
instance's values into it — exactly how `AnswerCard` hands `slots` to a `CardEdition`
in `frames.tsx` today. See [FlipCard.md](./FlipCard.md) for the *why*.

## Supporting types

```ts
// An asset reference the renderer resolves against a base: absolute URL (web),
// bundle-relative path (a .flipcard zip), or web-root path. Not pinned to a host
// or extension — .png/.jpg/.webp all fine.
type AssetRef = string;

// Proportional 0..1 coordinates (fractions of the card), so layout survives any
// resize. Mirrors frames.tsx's percentage boxes.
interface Box { top: number; left: number; width: number; height: number; }

// The css a renderer applies to a text slot. Every field maps to a real style in
// frames.tsx's lettering.
interface TextStyle {
  sizeCqw: number;                     // font size in cqw (% of card width)
  weight: 400 | 500 | 600 | 700;
  color: string;                       // "#000", "#fff", "rgba(0,0,0,.7)", "#facc15"
  transform: "uppercase" | "none";
  align: "left" | "center" | "right";
  italic?: boolean;                    // e.g. force not-italic over a script font
  scaleX?: number;                     // horizontal stretch (Donruss name 1.25)
  rotate?: number;                     // degrees (Fleer last name -90)
  shadow?: string;                     // css text-shadow for over-photo legibility
  lineHeight?: number;                 // 1 = leading-none (default)
  font?: string;                       // per-slot font-family override (else frame font)
}

interface Foil {                       // reserved overlay — not built yet
  type: "holo";
  mask: AssetRef;
  intensity: number;                   // 0..1
}

// The 7 frame styles today.
type CardEditionId =
  | "topps" | "donruss" | "choice" | "fleer" | "rainbow"  // vertical, single
  | "h2h" | "1979-h2h";                                   // horizontal, head-to-head
```

## `.flipcard` — the instance

```ts
interface Card {
  type: CardEditionId;          // which Edition to load
  gesture: "flip";          // kept here though it basically never changes

  photo1: AssetRef;         // front photo src
  photo2?: AssetRef;        // front photo 2 src (head-to-head only)

  // name VALUES (the Edition owns where/how they render)
  first1?: string; last1?: string; role1?: string;
  first2?: string; last2?: string; role2?: string;

  stats: string;            // back — markdown table string
  narrative: string;        // back — markdown

  foil: Foil | null;        // null until built
}
```

## `CardEdition` — the type the instance points at

```ts
// A text slot's WHERE + HOW, with no value (the instance supplies the value).
interface TextSlotDef { box: Box; style: TextStyle; }

interface CardEdition {
  id: CardEditionId;
  orientation: "vertical" | "horizontal";
  font: string;                        // default lettering font-family

  front: {
    frame: AssetRef;                   // full-cover front border png
    photo1: Box;
    photo2?: Box;                      // head-to-head only
    first1?: TextSlotDef; last1?: TextSlotDef; role1?: TextSlotDef;
    first2?: TextSlotDef; last2?: TextSlotDef; role2?: TextSlotDef;
  };

  back: {
    frame: AssetRef;                   // back border png
    // no layout — the renderer places stats/narrative by orientation
  };

  effects: string[];                   // frame/border animations; flip is implicit,
                                       // [] today, e.g. ["glitter-burst"] later
}
```

## Rules

1. **Instance = what, Edition = where/how.** The `.flipcard` carries values
   (photo srcs, name strings, stats, narrative, foil); the `CardEdition` carries
   layout (boxes, pngs, styles, animations).
2. **Names are always `first`/`last`, never a combined `full`** — two slots,
   always. The instance supplies the strings; the Edition positions them.
3. **Slots that share the same `box` in the Edition render as one centered line**,
   in slot order (`first` → `last`), space-joined. That's how a single banner
   shows "JULIO RODRIGUEZ" with no `full` field. Fleer gives `first1`/`last1`
   **different** boxes, so it splits.
4. **`photo2` / `*2` slots exist only on `horizontal` (head-to-head) cards.**
5. **The back carries no layout** — `frame` png on the Edition, `stats` +
   `narrative` on the instance; the renderer places them by orientation
   (vertical = stacked; horizontal = stats column + narrative beside), exactly
   as `frames.tsx` does today.
6. **Three independent interactivity layers** (never nested): `gesture: "flip"`
   is always on; `effects` (on the Edition) is the optional enumerated opt-in;
   `foil` (on the instance) is the separate reserved overlay.

## Worked example

Real content from `POST /api/chat { "prompt": "who is julio rodriguez" }`.

**The instance** (`.flipcard`) — thin:

```json
{
  "type": "topps",
  "gesture": "flip",
  "photo1": "https://a.espncdn.com/i/headshots/mlb/players/full/41044.png",
  "first1": "Julio",
  "last1": "Rodriguez",
  "stats": "## Julio Rodriguez — Career Batting\n\n| Year | PA | AB | H | ... |",
  "narrative": "Julio Rodríguez is the Seattle Mariners' dynamic young star ...",
  "foil": null
}
```

**The Edition it points at** (`"topps"`) — heavy, defined once, reused by every
topps card:

```json
{
  "id": "topps",
  "orientation": "vertical",
  "font": "'Oswald', sans-serif",
  "front": {
    "frame": "/frames/topps-front.png",
    "photo1": { "top": 0.069, "left": 0.081, "width": 0.815, "height": 0.873 },
    "first1": {
      "box": { "top": 0.87, "left": 0.20, "width": 0.62, "height": 0.06 },
      "style": { "sizeCqw": 5.93, "weight": 700, "color": "#000",
                 "transform": "uppercase", "align": "center", "lineHeight": 1 }
    },
    "last1": {
      "box": { "top": 0.87, "left": 0.20, "width": 0.62, "height": 0.06 },
      "style": { "sizeCqw": 5.93, "weight": 700, "color": "#000",
                 "transform": "uppercase", "align": "center", "lineHeight": 1 }
    }
  },
  "back": { "frame": "/frames/topps-back.png" },
  "effects": []
}
```

`first1` and `last1` share one `box` → rule 3 → they render as a single line,
"JULIO RODRIGUEZ".

**A head-to-head instance** (`"h2h"`, from `"verlander vs julio rodriguez"`) —
still thin; only the two photos, four name values, roles, and back text change:

```json
{
  "type": "h2h",
  "gesture": "flip",
  "photo1": "https://a.espncdn.com/i/headshots/mlb/players/full/41044.png",
  "photo2": "https://a.espncdn.com/i/headshots/mlb/players/full/6341.png",
  "first1": "Julio",  "last1": "Rodriguez", "role1": "batter",
  "first2": "Justin", "last2": "Verlander", "role2": "pitcher",
  "stats": "## Julio Rodriguez vs Justin Verlander\n\n| Year | PA | AB | ... |",
  "narrative": "In their matchup sample, Julio Rodríguez has had the better bat ...",
  "foil": null
}
```

---

**Status:** shape validated against all 7 current frames (5 vertical + 2
head-to-head), stamped from real API responses. The eventual "compile" step is
just: pick a `CardEdition` + fill a `FlipCard` instance. The renderer reads any
instance, loads its `CardEdition`, and draws — with the frame definitions being the
only heavy, shared piece.
