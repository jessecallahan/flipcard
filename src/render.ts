// The FlipCard renderer: given a manifest it produces the two share artifacts —
// the slug HTML (live flip + image-dominant Open Graph tags) and the auto-flip
// GIF used as og:image. The GIF is the real vintage card: faces.ts rasterizes
// the front and back with satori (real woff fonts), and this file spins them —
// squashing each face frame by frame — and encodes the flip with gifwrap.
import Jimp from "jimp";
import gifwrap from "gifwrap";
import type { GifFrame as GifFrameType } from "gifwrap";
import type { Card } from "./types.js";
import { EDITIONS } from "./frames.js";
import { renderFront, renderBack } from "./faces.js";

const { BitmapImage, GifFrame, GifUtil, GifCodec } = gifwrap;

// The 7:5 landscape stage the card spins on, so the preview always unfurls as a
// clean landscape card-flip regardless of the card's own orientation.
const STAGE_W = 560;
const STAGE_H = 400;
const STAGE_BG = 0x0b0f17ff;

// Supersample: render + compose at SCALE x, then downscale each frame back to
// STAGE_W x STAGE_H before quantizing. Final dims (and ~file size) are unchanged,
// but every edge/glyph becomes a subpixel average — crisper AA and softer
// gradients for free. Dial to 1.5 if 2x pushes the file bigger than we like.
const SCALE = 2;

const META = (fc: Card) => EDITIONS[fc.type];

// A gentle unsharp mask (kernel sums to 1, so overall brightness is preserved)
// to snap the hero face's lettering and border-logo edges back after the bicubic
// downscale rounds them off.
function sharpenHero(img: Jimp): void {
    img.convolute([
        [0, -0.2, 0],
        [-0.2, 1.8, -0.2],
        [0, -0.2, 0],
    ]);
}

// The flip: squash the face horizontally by |cos(angle)| (front while facing us,
// back past 90°), shade it toward edge-on, and center it on the stage.
export async function renderFlipGif(fc: Card): Promise<Buffer> {
    const horizontal = META(fc).orientation === "horizontal";
    const cardW = (horizontal ? 540 : 271) * SCALE;
    const cardH = (horizontal ? 386 : 380) * SCALE;
    const stageW = STAGE_W * SCALE;
    const stageH = STAGE_H * SCALE;

    const front = await renderFront(fc, cardW, cardH);
    const back = await renderBack(fc, cardW, cardH);

    const frames: GifFrameType[] = [];
    for (let a = 0; a < 360; a += 15) {
        const c = Math.cos((a * Math.PI) / 180);
        // "Hero" (as in a hero image) = the two frames held ~2s at rest (0° front,
        // 180° back) — the only ones the eye actually reads. At |cos| = 1 the face
        // is already full width, so skip the same-size resample and the dim, then
        // sharpen and quantize with a dithered Wu palette so the photo, border
        // logos, and lettering stay crisp. The 22 turn frames blur past → cheap
        // squash + Dekker.
        const isHero = a === 0 || a === 180;
        const face = (c >= 0 ? front : back).clone();
        const w = isHero ? cardW : Math.max(2, Math.round(Math.abs(c) * cardW));
        if (!isHero) {
            face.resize(w, cardH);
            face.brightness(0.5 + 0.5 * Math.abs(c) - 1);
        }

        const stage = new Jimp(stageW, stageH, STAGE_BG);
        stage.composite(
            face,
            Math.round((stageW - w) / 2),
            Math.round((stageH - cardH) / 2),
        );
        // Downscale the supersampled stage to final size before quantizing, so
        // each pixel is a subpixel average (crisp AA) and banding is pre-softened.
        stage.resize(STAGE_W, STAGE_H, Jimp.RESIZE_BICUBIC);
        if (isHero) {
            sharpenHero(stage);
        }

        const bmp = new BitmapImage(stage.bitmap);
        if (isHero) {
            GifUtil.quantizeWu(bmp, 256, undefined, { ditherAlgorithm: "FloydSteinberg" });
        } else {
            GifUtil.quantizeDekker(bmp);
        }
        // Hold ~2s on each readable face, flick through the turn between them.
        const delay = isHero ? 200 : 5;
        frames.push(new GifFrame(bmp, { delayCentisecs: delay }));
    }

    const gif = await new GifCodec().encodeGif(frames, { loops: 0 });
    return gif.buffer;
}

// Minted slugs are immutable, so a rendered GIF is good forever. Cache per slug
// so the first crawler hit renders and the rest are instant.
const gifCache = new Map<string, Buffer>();
export async function getFlipGif(slug: string, fc: Card): Promise<Buffer> {
    const hit = gifCache.get(slug);
    if (hit) {
        return hit;
    }
    const buf = await renderFlipGif(fc);
    if (gifCache.size > 1000) {
        gifCache.clear();
    }
    gifCache.set(slug, buf);
    return buf;
}

export interface RenderInput {
    flipcard: Card;
    prompt: string;
    slug: string;
    origin: string;
}

function esc(s: string): string {
    return s
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// The slug page: the live flippable card plus image-dominant Open Graph tags —
// title (the names) + the GIF, no description, so the embed is the card itself.
// The card is drawn by the same vanilla <flip-card> renderer the chat bubble
// uses — this page just inlines the manifest and loads the module, so the share
// page and the bubble are pixel-for-pixel identical. Nothing else sits under the
// card but a small link back to the app.
export function renderSlugPage({ flipcard, prompt, slug, origin }: RenderInput): string {
    const encoded = encodeURIComponent(slug);
    const url = `${origin}/s/${encoded}`;
    const gif = `${origin}/s/${encoded}.gif`;
    const title = flipcard.title || prompt;
    const horizontal = META(flipcard).orientation === "horizontal";

    // Inline the manifest for the component to read. Escape "<" so a stray "</"
    // in the JSON can't close the script element early.
    const manifestJson = JSON.stringify(flipcard).replace(/</g, "\\u003c");

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>

<meta property="og:type" content="website" />
<meta property="og:site_name" content="Pro Baseball AI" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:url" content="${esc(url)}" />
<meta property="og:image" content="${esc(gif)}" />

<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:image" content="${esc(gif)}" />

<script type="module" src="/flipcard/flip-card.js"></script>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh;
    font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
    background: radial-gradient(1200px 600px at 50% -10%, #16233a, #0b0f17 60%);
    color: #e5e7eb;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 2rem 0.75rem 3rem;
  }
  /* Same px width as the chat-bubble card so the back lettering (sized in cqw)
     matches exactly; max-width lets the horizontal card shrink to fit a phone. */
  flip-card { width: ${horizontal ? "426px" : "304px"}; max-width: 100%; }
  .foot {
    margin-top: 1.25rem; display: flex; gap: .5rem; align-items: center;
    color: #9ca3af; font-size: .8rem;
  }
  .foot a { color: #9ca3af; text-decoration: none; }
  .foot a:hover { color: #e5e7eb; text-decoration: underline; }
</style>
</head>
<body>
  <flip-card><script type="application/json">${manifestJson}</script></flip-card>
  <p class="foot"><a href="/">probaseball.ai</a><span>-</span><span>click card to flip</span></p>
</body>
</html>`;
}
