// Server-side frame registry with the layout the renderer reads: border art,
// photo-window box(es), name box(es), and the back content box. Coordinates are
// proportional (0..1 fractions of the card) so they survive any render size, and
// are ported straight from the web registry in packages/web/src/components/
// frames.tsx (same ids, names, orientations, fonts, and png paths).
//
// These seven are the seed set; EDITIONS will later accept community-submitted
// frames, validated against the spec (declarative boxes + art, never code).
import type { CardKind, CardEditionId } from "./types.js";

// Proportional 0..1 box: fractions of the card's width/height.
export interface Box {
    top: number;
    left: number;
    width: number;
    height: number;
}

export interface CardEditionMeta {
    id: CardEditionId; // stable unique key the manifest points at via `type`
    kind: CardKind; // the world this frame belongs to; groups frames by input contract
    name: string; // creator-given display name; may differ from id, need not be unique
    orientation: "vertical" | "horizontal";
    font: string;
    frontArt: string; // web path; the renderer resolves the bundled copy by basename
    backArt: string;
    nameColor: "black" | "white"; // which lettering reads over this frame's banner
    photos: Box[]; // one window (vertical) or two (head-to-head)
    nameBoxes: Box[]; // where the name(s) sit on the front
    backBox: Box; // content area for stats/narrative on the back
}

export const EDITIONS: Record<CardEditionId, CardEditionMeta> = {
    topps: {
        id: "topps",
        kind: "baseball",
        name: "1983 Topps",
        orientation: "vertical",
        font: "'Oswald', sans-serif",
        frontArt: "/frames/topps-front.png",
        backArt: "/frames/topps-back.png",
        nameColor: "black",
        photos: [{ top: 0.069, left: 0.081, width: 0.815, height: 0.873 }],
        nameBoxes: [{ top: 0.87, left: 0.2, width: 0.62, height: 0.06 }],
        // Content window = the back art's transparent area (measured), inset a
        // touch so stats never touch the border.
        backBox: { top: 0.07, left: 0.11, width: 0.72, height: 0.85 },
    },
    donruss: {
        id: "donruss",
        kind: "baseball",
        name: "1990 Donruss",
        orientation: "vertical",
        font: "'Satisfy', cursive",
        frontArt: "/frames/donruss-front.png",
        backArt: "/frames/donruss-back.png",
        nameColor: "white",
        photos: [{ top: 0.159, left: 0.059, width: 0.896, height: 0.799 }],
        nameBoxes: [{ top: 0.04, left: 0.08, width: 0.84, height: 0.1 }],
        backBox: { top: 0.07, left: 0.11, width: 0.72, height: 0.86 },
    },
    choice: {
        id: "choice",
        kind: "baseball",
        name: "1991 Choice",
        orientation: "vertical",
        font: "'Alfa Slab One', serif",
        frontArt: "/frames/choice-front.png",
        backArt: "/frames/choice-back.png",
        nameColor: "white",
        photos: [{ top: 0.048, left: 0.052, width: 0.896, height: 0.889 }],
        nameBoxes: [{ top: 0.87, left: 0.06, width: 0.88, height: 0.08 }],
        backBox: { top: 0.06, left: 0.11, width: 0.72, height: 0.81 },
    },
    fleer: {
        id: "fleer",
        kind: "baseball",
        name: "1992 Fleer",
        orientation: "vertical",
        font: "'Teko', sans-serif",
        frontArt: "/frames/fleer-front.png",
        backArt: "/frames/fleer-back.png",
        nameColor: "white",
        photos: [{ top: 0.037, left: 0.052, width: 0.726, height: 0.91 }],
        // Fleer runs the last name up the right spine with the first name in the
        // corner; the renderer (faces.ts fleerNames) draws that layout directly.
        // This box is only a fallback for the generic single-banner path.
        nameBoxes: [{ top: 0.86, left: 0.05, width: 0.66, height: 0.08 }],
        backBox: { top: 0.06, left: 0.11, width: 0.72, height: 0.87 },
    },
    rainbow: {
        id: "rainbow",
        kind: "baseball",
        name: "Rainbow Foil",
        orientation: "vertical",
        font: "'Luckiest Guy', cursive",
        frontArt: "/frames/rainbow-front.png",
        backArt: "/frames/rainbow-back.png",
        nameColor: "black",
        photos: [{ top: 0.048, left: 0.067, width: 0.867, height: 0.847 }],
        nameBoxes: [{ top: 0.9, left: 0.1, width: 0.8, height: 0.07 }],
        backBox: { top: 0.07, left: 0.11, width: 0.72, height: 0.86 },
    },
    h2h: {
        id: "h2h",
        kind: "baseball",
        name: "Head to Head",
        orientation: "horizontal",
        font: "'Anton', sans-serif",
        frontArt: "/frames/h2h-front.png",
        backArt: "/frames/h2h-back.png",
        nameColor: "white",
        photos: [
            { top: 0.193, left: 0.042, width: 0.444, height: 0.659 },
            { top: 0.193, left: 0.503, width: 0.45, height: 0.659 },
        ],
        nameBoxes: [
            { top: 0.86, left: 0.04, width: 0.44, height: 0.065 },
            { top: 0.86, left: 0.5, width: 0.45, height: 0.065 },
        ],
        backBox: { top: 0.09, left: 0.07, width: 0.8, height: 0.82 },
    },
    "1979-h2h": {
        id: "1979-h2h",
        kind: "baseball",
        name: "1979 Head to Head",
        orientation: "horizontal",
        font: "'Anton', sans-serif",
        frontArt: "/frames/1979-h2h-front.png",
        backArt: "/frames/1979-h2h-back.png",
        nameColor: "black",
        photos: [
            { top: 0.163, left: 0.048, width: 0.429, height: 0.607 },
            { top: 0.163, left: 0.529, width: 0.423, height: 0.607 },
        ],
        nameBoxes: [
            { top: 0.8, left: 0.03, width: 0.45, height: 0.09 },
            { top: 0.8, left: 0.52, width: 0.45, height: 0.09 },
        ],
        backBox: { top: 0.08, left: 0.07, width: 0.8, height: 0.84 },
    },
};

const VERTICAL: CardEditionId[] = ["topps", "donruss", "choice", "fleer", "rainbow"];
const HORIZONTAL: CardEditionId[] = ["h2h", "1979-h2h"];

// Pick a frame style for the card's shape: duo (head-to-head) cards need a
// horizontal two-window frame, everything else a vertical one. The pick is
// frozen into the minted FlipCard manifest so the slug always renders the same
// style.
export function pickEdition(shape: "single" | "duo"): CardEditionId {
    const pool = shape === "duo" ? HORIZONTAL : VERTICAL;
    return pool[Math.floor(Math.random() * pool.length)];
}
