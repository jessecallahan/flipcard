// The two card faces, rendered with satori (HTML/flex -> SVG) + resvg (SVG ->
// PNG) so they use the card's REAL fonts — the same woff families the web card
// uses — instead of jimp's bundled bitmap fonts. Each face comes back as a Jimp
// image so render.ts's flip loop (squash + encode) stays exactly as it was.
//
// Layout reuses EDITIONS's proportional boxes (the server registry), so the
// GIF stays in lockstep with the frame definitions. Photos and border art are
// inlined as data URIs because satori does not fetch remote assets itself.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Jimp from "jimp";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import type { Card, CardEditionId } from "./types.js";
import { EDITIONS, Box } from "./frames.js";

// Bundled assets ship with the module and sit beside the compiled renderer
// (dist/faces.js -> ../assets), so it resolves its own fonts + frame art no
// matter what the consuming app's cwd is.
const ASSET_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets");
const FONT_DIR = path.join(ASSET_DIR, "fonts");
const FRAME_DIR = path.join(ASSET_DIR, "frames");
const artPath = (webPath: string) => path.join(FRAME_DIR, path.basename(webPath));

type FontWeight = 400 | 500 | 600 | 700;
interface SatoriFont {
    name: string;
    data: Buffer;
    weight: FontWeight;
    style: "normal";
}

// Loaded once per process. Names here are the font-family strings the layout
// references; weights are the specific static cuts we downloaded.
let fontsCache: SatoriFont[] | null = null;
function fonts(): SatoriFont[] {
    if (!fontsCache) {
        const read = (f: string): Buffer => fs.readFileSync(path.join(FONT_DIR, f));
        fontsCache = [
            { name: "Oswald", data: read("Oswald-600.woff"), weight: 600, style: "normal" },
            { name: "Oswald", data: read("Oswald-700.woff"), weight: 700, style: "normal" },
            { name: "Satisfy", data: read("Satisfy-400.woff"), weight: 400, style: "normal" },
            { name: "Alfa Slab One", data: read("AlfaSlabOne-400.woff"), weight: 400, style: "normal" },
            { name: "Teko", data: read("Teko-500.woff"), weight: 500, style: "normal" },
            { name: "Teko", data: read("Teko-700.woff"), weight: 700, style: "normal" },
            { name: "Luckiest Guy", data: read("LuckiestGuy-400.woff"), weight: 400, style: "normal" },
            { name: "Anton", data: read("Anton-400.woff"), weight: 400, style: "normal" },
            { name: "Roboto", data: read("Roboto-400.woff"), weight: 400, style: "normal" },
            { name: "Roboto", data: read("Roboto-700.woff"), weight: 700, style: "normal" },
        ];
    }
    return fontsCache;
}

// A minimal hyperscript node — satori consumes the same {type, props} shape
// React elements have, so we build it directly and skip JSX tooling.
type StyleMap = Record<string, string | number>;
interface SNode {
    type: string;
    props: { style?: StyleMap; children?: SChild } & Record<string, unknown>;
}
type SChild = SNode | string | number | null | undefined | SChild[];

function h(type: string, props: Record<string, unknown>, children?: SChild): SNode {
    return { type, props: { ...props, children } };
}

// Proportional box -> absolute-position style in percentages (survives resize).
function boxStyle(box: Box): StyleMap {
    return {
        position: "absolute",
        top: `${box.top * 100}%`,
        left: `${box.left * 100}%`,
        width: `${box.width * 100}%`,
        height: `${box.height * 100}%`,
    };
}

function boxPx(box: Box, W: number, H: number) {
    return {
        x: Math.round(box.left * W),
        y: Math.round(box.top * H),
        w: Math.round(box.width * W),
        h: Math.round(box.height * H),
    };
}

// The front-of-card name value(s): one name, or two for head-to-head. Exported
// so render.ts's slug page shares the exact same logic.
export function nameAt(fc: Card, i: number): string {
    const first = i === 0 ? fc.first1 : fc.first2;
    const last = i === 0 ? fc.last1 : fc.last2;
    return [first, last].filter(Boolean).join(" ");
}

async function imgToDataUri(img: Jimp): Promise<string> {
    const buf = await img.getBufferAsync(Jimp.MIME_PNG);
    return `data:image/png;base64,${buf.toString("base64")}`;
}

// Cover-fit a remote photo to a box; null (leave the window empty) on any
// failure so a dead headshot URL never breaks the whole render.
async function loadPhoto(url: string, w: number, h: number): Promise<string | null> {
    try {
        const img = await Jimp.read(url);
        img.cover(w, h);
        return await imgToDataUri(img);
    } catch {
        return null;
    }
}

const artCache = new Map<string, string>();
function artDataUri(webPath: string): string {
    const hit = artCache.get(webPath);
    if (hit) {
        return hit;
    }
    const buf = fs.readFileSync(artPath(webPath));
    const uri = `data:image/png;base64,${buf.toString("base64")}`;
    artCache.set(webPath, uri);
    return uri;
}

// Per-frame lettering, ported from the web card (packages/web/.../frames.tsx):
// font-family, weight, color, size (as cqw = % of card width), case, and the
// occasional stretch/shadow. The share render keeps a single name box per face
// (horizontal frames supply two), matching EDITIONS's simplified layout.
interface NameStyle {
    font: string;
    weight: FontWeight;
    color: string;
    cqw: number;
    uppercase: boolean;
    scaleX?: number;
    shadow?: boolean;
}

const NAME_STYLES: Record<CardEditionId, NameStyle> = {
    topps: { font: "Oswald", weight: 700, color: "#000", cqw: 5.93, uppercase: true },
    donruss: { font: "Satisfy", weight: 400, color: "#fff", cqw: 8.89, uppercase: false, scaleX: 1.25 },
    choice: { font: "Alfa Slab One", weight: 400, color: "#fff", cqw: 5.93, uppercase: true, shadow: true },
    fleer: { font: "Teko", weight: 700, color: "#fff", cqw: 7.5, uppercase: true, shadow: true },
    rainbow: { font: "Luckiest Guy", weight: 400, color: "#000", cqw: 5.93, uppercase: true },
    h2h: { font: "Anton", weight: 400, color: "#fff", cqw: 3.7, uppercase: true },
    "1979-h2h": { font: "Anton", weight: 400, color: "#15803d", cqw: 4.23, uppercase: true },
};

function nameNode(text: string, box: Box, ns: NameStyle, W: number): SNode {
    const style: StyleMap = {
        ...boxStyle(box),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        lineHeight: 1,
        fontFamily: ns.font,
        fontWeight: ns.weight,
        color: ns.color,
        fontSize: `${(ns.cqw / 100) * W}px`,
        textTransform: ns.uppercase ? "uppercase" : "none",
    };
    if (ns.scaleX) {
        style.transform = `scaleX(${ns.scaleX})`;
    }
    if (ns.shadow) {
        style.textShadow = "1px 1px 2px rgba(0,0,0,0.8)";
    }
    return h("div", { style }, text);
}

// The role/team line under the name on the frames that print one: Donruss (one,
// below the signature), and the two head-to-head frames (one under each name).
interface RoleStyle {
    boxes: Box[];
    style: NameStyle;
}
const ROLE_STYLES: Partial<Record<CardEditionId, RoleStyle>> = {
    donruss: {
        boxes: [{ top: 0.115, left: 0.08, width: 0.84, height: 0.045 }],
        style: { font: "Roboto", weight: 700, color: "rgba(0,0,0,0.7)", cqw: 3.7, uppercase: true },
    },
    h2h: {
        boxes: [
            { top: 0.91, left: 0.04, width: 0.44, height: 0.05 },
            { top: 0.91, left: 0.5, width: 0.45, height: 0.05 },
        ],
        style: { font: "Anton", weight: 400, color: "#facc15", cqw: 2.65, uppercase: true },
    },
    "1979-h2h": {
        boxes: [
            { top: 0.89, left: 0.03, width: 0.45, height: 0.07 },
            { top: 0.89, left: 0.52, width: 0.45, height: 0.07 },
        ],
        style: { font: "Anton", weight: 400, color: "#db2777", cqw: 2.91, uppercase: true },
    },
};

// Fleer '92's lettering is its own layout: the first name in the top-right
// corner and the LAST name set huge, running up the right spine (rotated 90°) —
// not a bottom banner. Ported from the web card (frames.tsx).
function fleerNames(fc: Card, W: number): SNode[] {
    const nodes: SNode[] = [];
    if (fc.first1) {
        nodes.push(
            nameNode(
                fc.first1,
                { top: 0.05, left: 0.74, width: 0.22, height: 0.09 },
                { font: "Teko", weight: 500, color: "#fff", cqw: 5.93, uppercase: true, shadow: true },
                W,
            ),
        );
    }
    const last = fc.last1 ?? "";
    if (last) {
        // Step the size down for longer names so the spine never overruns.
        const cqw = last.length <= 7 ? 35.56 : 26.67;
        const inner = h(
            "div",
            {
                style: {
                    display: "flex",
                    transform: "rotate(-90deg)",
                    whiteSpace: "nowrap",
                    fontFamily: "Teko",
                    fontWeight: 700,
                    color: "#fff",
                    fontSize: `${(cqw / 100) * W}px`,
                    textTransform: "uppercase",
                    textShadow: "1px 1px 3px rgba(0,0,0,0.9)",
                    lineHeight: 1,
                },
            },
            last,
        );
        nodes.push(
            h(
                "div",
                {
                    style: {
                        ...boxStyle({ top: 0.15, left: 0.74, width: 0.22, height: 0.8 }),
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                    },
                },
                inner,
            ),
        );
    }
    return nodes;
}

// Front face: photos inset into their windows, border art on top (its alpha
// window reveals the photo), names in their banners.
async function frontNode(fc: Card, W: number, H: number): Promise<SNode> {
    const meta = EDITIONS[fc.type];
    const children: SChild[] = [];

    for (let i = 0; i < meta.photos.length; i++) {
        const src = i === 0 ? fc.photo1 : fc.photo2;
        if (!src) {
            continue;
        }
        const b = boxPx(meta.photos[i], W, H);
        const uri = await loadPhoto(src, b.w, b.h);
        if (uri) {
            children.push(
                h("img", {
                    src: uri,
                    width: b.w,
                    height: b.h,
                    style: { ...boxStyle(meta.photos[i]), objectFit: "cover" },
                }),
            );
        }
    }

    children.push(
        h("img", {
            src: artDataUri(meta.frontArt),
            width: W,
            height: H,
            style: { position: "absolute", top: 0, left: 0 },
        }),
    );

    const ns = NAME_STYLES[fc.type];
    const role = ROLE_STYLES[fc.type];
    if (fc.type === "fleer") {
        children.push(...fleerNames(fc, W));
    } else if (meta.orientation === "horizontal") {
        children.push(nameNode(nameAt(fc, 0), meta.nameBoxes[0], ns, W));
        if (meta.nameBoxes[1]) {
            children.push(nameNode(nameAt(fc, 1), meta.nameBoxes[1], ns, W));
        }
        if (role) {
            if (fc.role1) {
                children.push(nameNode(fc.role1, role.boxes[0], role.style, W));
            }
            if (fc.role2 && role.boxes[1]) {
                children.push(nameNode(fc.role2, role.boxes[1], role.style, W));
            }
        }
    } else {
        children.push(nameNode(fc.title, meta.nameBoxes[0], ns, W));
        if (role && fc.role1) {
            children.push(nameNode(fc.role1, role.boxes[0], role.style, W));
        }
    }

    return h(
        "div",
        { style: { position: "relative", width: W, height: H, display: "flex" } },
        children,
    );
}

interface Table {
    headers: string[];
    rows: string[][];
}

// Pull the first markdown table out of the stats blob so we can lay it out as a
// real flex grid. Returns null when there's no table (a general answer).
function parseTable(md: string): Table | null {
    const lines = md.split("\n").map((l) => l.trim());
    const pipeLines: string[] = [];
    for (const l of lines) {
        if (l.includes("|")) {
            pipeLines.push(l);
        } else if (pipeLines.length) {
            break;
        }
    }
    const isSeparator = (l: string) => /^[\s|:\-]+$/.test(l);
    const toCells = (l: string) =>
        l
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((c) => c.trim());
    const body = pipeLines.filter((l) => !isSeparator(l));
    if (body.length < 2) {
        return null;
    }
    return { headers: toCells(body[0]), rows: body.slice(1).map(toCells) };
}

// The stat grid: gray (#1a1a2e) header with white text, zebra body rows, first
// column left-aligned and the rest right-aligned — mirrors the web card's table.
function tableNode(table: Table, fontSize: number): SNode {
    const cols = table.headers.length;
    const allRows = [table.headers, ...table.rows];
    const rowNodes: SNode[] = allRows.map((cells, r) => {
        const isHeader = r === 0;
        const bg = isHeader ? "#1a1a2e" : r % 2 === 0 ? "rgba(0,0,0,0.05)" : "transparent";
        const cellNodes: SNode[] = cells.slice(0, cols).map((cell, ci) =>
            h(
                "div",
                {
                    style: {
                        display: "flex",
                        flex: 1,
                        minWidth: 0,
                        overflow: "hidden",
                        padding: "1px 2px",
                        color: isHeader ? "#fff" : "#111",
                        fontWeight: isHeader ? 700 : 400,
                        justifyContent: ci === 0 ? "flex-start" : "flex-end",
                    },
                },
                cell,
            ),
        );
        return h(
            "div",
            {
                style: {
                    display: "flex",
                    flexDirection: "row",
                    width: "100%",
                    background: bg,
                    borderBottom: "1px solid #ddd",
                },
            },
            cellNodes,
        );
    });
    return h(
        "div",
        {
            style: {
                display: "flex",
                flexDirection: "column",
                width: "100%",
                fontFamily: "Roboto",
                fontSize: `${fontSize}px`,
                lineHeight: 1.2,
            },
        },
        rowNodes,
    );
}

// Back face: border art, then the stat grid in the top half and the narrative in
// the bottom half — the same 50/50, top-aligned split the live web card's back
// uses, for both orientations. Long stats clip at the half line (intentional,
// mirroring the real card's scroll).
async function backNode(fc: Card, W: number, H: number): Promise<SNode> {
    const meta = EDITIONS[fc.type];
    const b = boxPx(meta.backBox, W, H);
    const pad = 6;
    const panelW = b.w - pad * 2;

    const panelChildren: SChild[] = [];
    const table = parseTable(fc.stats);
    if (table) {
        // Size the type as BIG as the widest cell allows while still fitting the
        // panel width — columns fill the width (never clipped left/right) and the
        // grid reads large, like the stat block on a real card back. It still
        // lives in the top half and clips at the half line if there are more rows
        // than fit (no scroll — it's a still frame).
        const colW = panelW / table.headers.length;
        const maxLen = Math.max(
            ...table.headers.map((c) => c.length),
            ...table.rows.flatMap((r) => r.map((c) => c.length)),
        );
        const fontSize = Math.max(6, Math.min(16, (colW - 4) / (maxLen * 0.62)));
        panelChildren.push(
            h(
                "div",
                {
                    style: {
                        display: "flex",
                        alignItems: "flex-start",
                        width: "100%",
                        height: "50%",
                        overflow: "hidden",
                    },
                },
                tableNode(table, fontSize),
            ),
        );
    }

    const narrative = fc.narrative.replace(/\s+/g, " ").trim();
    if (narrative) {
        panelChildren.push(
            h(
                "div",
                {
                    style: {
                        display: "flex",
                        alignItems: "flex-start",
                        width: "100%",
                        fontFamily: "Roboto",
                        // Match the live card's narrative: 2.59cqw (% of card
                        // width), so it scales with the card instead of sitting
                        // at a fixed size that reads tiny when the GIF is blown up.
                        fontSize: `${(2.59 / 100) * W}px`,
                        lineHeight: 1.4,
                        color: "#333",
                        overflow: "hidden",
                        // Share the window 50/50 with the stats; fill it when alone.
                        ...(table ? { height: "50%" } : { flex: 1 }),
                    },
                },
                narrative,
            ),
        );
    }

    // No panel fill — the content sits on the card's back window (the back art's
    // transparent area). The box is the measured content window
    // (EDITIONS.backBox), top-aligned so the stats hug the top like the real card.
    const panel = h(
        "div",
        {
            style: {
                position: "absolute",
                top: `${b.y}px`,
                left: `${b.x}px`,
                width: `${b.w}px`,
                height: `${b.h}px`,
                padding: `${pad}px`,
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-start",
                overflow: "hidden",
            },
        },
        panelChildren,
    );

    return h(
        "div",
        { style: { position: "relative", width: W, height: H, display: "flex", background: "#f5f5f0" } },
        [
            h("img", {
                src: artDataUri(meta.backArt),
                width: W,
                height: H,
                style: { position: "absolute", top: 0, left: 0 },
            }),
            panel,
        ],
    );
}

// Rasterize a satori node tree to a Jimp image at W x H.
async function rasterize(node: SNode, W: number, H: number): Promise<Jimp> {
    const svg = await satori(node as unknown as Parameters<typeof satori>[0], {
        width: W,
        height: H,
        fonts: fonts(),
    });
    const png = new Resvg(svg, { fitTo: { mode: "width", value: W } }).render().asPng();
    return Jimp.read(Buffer.from(png));
}

export async function renderFront(fc: Card, W: number, H: number): Promise<Jimp> {
    return rasterize(await frontNode(fc, W, H), W, H);
}

export async function renderBack(fc: Card, W: number, H: number): Promise<Jimp> {
    return rasterize(await backNode(fc, W, H), W, H);
}
