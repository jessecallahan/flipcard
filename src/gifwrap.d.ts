// Minimal typed surface for the bits of gifwrap the renderer uses (the package
// ships no types). Kept narrow on purpose — expand if we use more of the API.
//
// The flow: jimp draws each frame's pixels, then gifwrap turns that stack of
// frames into one animated .gif. Its pieces, in the order we use them:
//   BitmapImage           - wraps a jimp frame's raw pixels so gifwrap can read them
//   GifUtil.quantizeDekker - squashes a frame's colors down to the gif's 256-color
//                            limit (photos have thousands; gif can't hold them)
//   GifFrame              - one quantized frame + how long it shows (delayCentisecs)
//   GifCodec.encodeGif    - stitches the frames into the final animated .gif bytes
declare module "gifwrap" {
    interface JimpBitmap {
        width: number;
        height: number;
        data: Buffer;
    }

    // Wraps a jimp frame's raw pixel buffer in the shape gifwrap works with.
    export class BitmapImage {
        constructor(bitmap: JimpBitmap);
    }

    // One frame of the animation: its pixels plus its on-screen duration
    // (delayCentisecs = hundredths of a second).
    export class GifFrame {
        constructor(bitmap: BitmapImage, opts?: { delayCentisecs?: number });
    }

    // Error-diffusion dithering options (a subset, imported from image-q). Passed
    // to a quantizer to trade a little noise for far less banding on photos.
    interface DitherOptions {
        ditherAlgorithm:
            | "FloydSteinberg"
            | "FalseFloydSteinberg"
            | "Stucki"
            | "Atkinson"
            | "Jarvis"
            | "Burkes"
            | "Sierra"
            | "TwoSierra"
            | "SierraLite";
        serpentine?: boolean;
        minimumColorDistanceToDither?: number;
        calculateErrorLikeGIMP?: boolean;
    }

    interface GifUtilApi {
        // Reduce a frame to <=256 colors in place so it's gif-legal.
        quantizeDekker(frame: BitmapImage): void;
        // Wu quantizer — better for photographic content than Dekker, and takes
        // an optional dither config. significantBits defaults when omitted.
        quantizeWu(
            frame: BitmapImage,
            maxColorIndexes?: number,
            significantBits?: number,
            dither?: DitherOptions,
        ): void;
    }

    export const GifUtil: GifUtilApi;

    export class GifCodec {
        // Encode the ordered frames into the final animated .gif byte buffer.
        encodeGif(
            frames: GifFrame[],
            opts?: { loops?: number },
        ): Promise<{ buffer: Buffer }>;
    }

    // gifwrap is CommonJS; the whole module is also its default export, so the
    // renderer does `import gifwrap from "gifwrap"` for the runtime values and
    // `import type { GifFrame } from "gifwrap"` for annotations.
    const gifwrap: {
        BitmapImage: typeof BitmapImage;
        GifFrame: typeof GifFrame;
        GifUtil: GifUtilApi;
        GifCodec: typeof GifCodec;
    };
    export default gifwrap;
}
