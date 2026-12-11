// The FlipCard contract: a thin per-card instance plus the heavy, shared CardEdition
// definition it points at by `type`. The instance carries what varies (photos,
// names, stats, narrative); the CardEdition carries where/how (border art, boxes,
// styles). See flipcardformat.md for the full spec and worked examples.

// An asset reference the renderer resolves against a base: absolute URL (web),
// bundle-relative path, or web-root path. Not pinned to a host or extension.
export type AssetRef = string;

// Proportional 0..1 coordinates (fractions of the card), so layout survives any
// resize.
export interface Box {
    top: number;
    left: number;
    width: number;
    height: number;
}

// The css a renderer applies to a text slot.
export interface TextStyle {
    sizeCqw: number;
    weight: 400 | 500 | 600 | 700;
    color: string;
    transform: "uppercase" | "none";
    align: "left" | "center" | "right";
    italic?: boolean;
    scaleX?: number;
    rotate?: number;
    shadow?: string;
    lineHeight?: number;
    font?: string;
}

// The card's world — decides which slots and skins a frame uses. Just baseball
// today; grows as new worlds are added (e.g. "pokemon", "business", "wedding").
export type CardKind = "baseball";

// The 7 frame styles today: 5 vertical (single) + 2 horizontal (head-to-head).
export type CardEditionId =
    | "topps"
    | "donruss"
    | "choice"
    | "fleer"
    | "rainbow"
    | "h2h"
    | "1979-h2h";

// The thin instance — one per answer. Only the values that vary per card.
export interface Card {
    type: CardEditionId; // which CardEdition to load
    gesture: "flip";

    // The front-of-card name(s), no roles: one player/team/stadium name, or
    // "A v B" for head-to-head. Drives og:title and the share image's banner.
    title: string;

    photo1: AssetRef; // front photo src
    photo2?: AssetRef; // front photo 2 (head-to-head only)

    // Attribution for photo1 when it's a borrowed news photo (general answers):
    // the display source, e.g. "The New York Times". The renderer shows it as a
    // small "Photo via …" caption. Absent for player headshots and team logos.
    source?: string;

    // name VALUES (the CardEdition owns where/how they render)
    first1?: string;
    last1?: string;
    role1?: string;
    first2?: string;
    last2?: string;
    role2?: string;

    stats: string; // back — markdown table string
    narrative: string; // back — markdown

    // Optional foil overlay: a full URL to a (usually animated webp) sheen the
    // renderer lays over BOTH faces. Self-describing like photo1, so a foil can
    // be hosted anywhere (our cdn, or a future user-submitted one). null = none.
    foil: string | null;
}

// A text slot's WHERE + HOW, with no value (the instance supplies the value).
export interface TextSlotDef {
    box: Box;
    style: TextStyle;
}

// The heavy definition the instance points at — one per style, shared by every
// card that uses it. The renderer reads this to place the instance's values.
export interface CardEdition {
    id: CardEditionId; // stable unique key the instance points at via `type`
    kind: CardKind; // the world this frame belongs to; groups frames by input contract
    name: string; // creator-given display name; may differ from id, need not be unique
    orientation: "vertical" | "horizontal";
    font: string; // default lettering font-family

    front: {
        frame: AssetRef; // full-cover front border png
        photo1: Box;
        photo2?: Box; // head-to-head only
        first1?: TextSlotDef;
        last1?: TextSlotDef;
        role1?: TextSlotDef;
        first2?: TextSlotDef;
        last2?: TextSlotDef;
        role2?: TextSlotDef;
    };

    back: {
        frame: AssetRef; // back border png
        // no layout — the renderer places stats/narrative by orientation
    };

    effects: string[]; // frame/border animations; flip is implicit
}
