// Package entry: re-exports the module's surface. Pure passthrough — every
// symbol lives in the file it comes from; this just gathers them under "flipcard".
export { renderFlipGif, getFlipGif, renderSlugPage } from "./render.js";
export type { RenderInput } from "./render.js";
export { EDITIONS, pickEdition } from "./frames.js";
export type { CardEditionMeta } from "./frames.js";
export { renderFront, renderBack, nameAt } from "./faces.js";
export * from "./types.js";
