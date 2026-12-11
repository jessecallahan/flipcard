// flip-card.js — the FlipCard renderer as a framework-free web component.
//
// <flip-card> reads a FlipCard manifest (the thin per-card instance) and paints
// the vintage, flippable card: the border art, the headshot(s) in the frame's
// photo window(s), the player name(s) in the frame's lettering, flipping to a
// box-score table + narrative on the back. Vanilla HTML/JS/CSS only — no React,
// no Tailwind, no build step — so any page can drop one in: this app's React
// chat bubble, the Express-rendered slug page, or a plain .html file.
//
// Give it a manifest two ways:
//   el.manifest = { type: "topps", title: "...", photo1: "...", stats, ... }  // the app sets a JS object
//   <flip-card><script type="application/json">{ ... }</script></flip-card>    // server-rendered pages inline the JSON
//
// Assets resolve against the origin root: border art at /frames/<id>-{front,back}.png,
// lettering fonts at /fonts/*.woff2 (same place the app already serves them).

// ---------------------------------------------------------------------------
// CardEdition registry — the heavy, shared layout each manifest points at by `type`.
// Ported box-for-box from the React registry (frames.tsx): same ids, fonts,
// photo windows, name boxes, and back content boxes. Coordinates are percentages
// of the card, so the layout survives any render size. Lettering sizes are in
// `cqw` (% of card width) via the `cls` typography classes in the stylesheet, so
// the text scales with the card exactly as it did under Tailwind.
// ---------------------------------------------------------------------------

// A name slot: which player (idx), which part, where it sits (box, in %), and
// the typography class. `rotate` runs the text up a spine; `dynamicSize` steps
// the font down for long names (Fleer's big last name).
const EDITIONS = {
    topps: {
        orientation: "vertical",
        font: "'Oswald', sans-serif",
        front: "/frames/topps-front.png",
        back: "/frames/topps-back.png",
        photos: [{ t: 6.9, l: 8.1, w: 81.5, h: 87.3 }],
        names: [
            { idx: 0, part: "full", box: { t: 87, l: 20, w: 62, h: 6 }, cls: "banner-name" },
        ],
        backBox: { t: 6.9, l: 8.1, w: 81.5, h: 87.3 },
    },
    donruss: {
        orientation: "vertical",
        font: "'Satisfy', cursive",
        front: "/frames/donruss-front.png",
        back: "/frames/donruss-back.png",
        photos: [{ t: 15.9, l: 5.9, w: 89.6, h: 79.9 }],
        names: [
            { idx: 0, part: "full", box: { t: 4, l: 8, w: 84, h: 10 }, cls: "donruss-name" },
            { idx: 0, part: "role", box: { t: 11.5, l: 8, w: 84, h: 4.5 }, cls: "donruss-sub" },
        ],
        backBox: { t: 4.8, l: 5.9, w: 89.6, h: 91 },
    },
    choice: {
        orientation: "vertical",
        font: "'Alfa Slab One', serif",
        front: "/frames/choice-front.png",
        back: "/frames/choice-back.png",
        photos: [{ t: 4.8, l: 5.2, w: 89.6, h: 88.9 }],
        names: [
            { idx: 0, part: "full", box: { t: 87, l: 6, w: 88, h: 8 }, cls: "choice-name" },
        ],
        backBox: { t: 4.8, l: 5.2, w: 89.6, h: 88.9 },
    },
    fleer: {
        orientation: "vertical",
        font: "'Teko', sans-serif",
        front: "/frames/fleer-front.png",
        back: "/frames/fleer-back.png",
        photos: [{ t: 3.7, l: 5.2, w: 72.6, h: 91 }],
        names: [
            { idx: 0, part: "first", box: { t: 5, l: 74, w: 22, h: 9 }, cls: "fleer-first" },
            {
                idx: 0,
                part: "last",
                box: { t: 15, l: 74, w: 22, h: 80 },
                cls: "fleer-last",
                rotate: -90,
                dynamicSize: true,
            },
        ],
        backBox: { t: 3.7, l: 5.2, w: 89.6, h: 91 },
    },
    rainbow: {
        orientation: "vertical",
        font: "'Luckiest Guy', cursive",
        front: "/frames/rainbow-front.png",
        back: "/frames/rainbow-back.png",
        photos: [{ t: 4.8, l: 6.7, w: 86.7, h: 84.7 }],
        names: [
            { idx: 0, part: "full", box: { t: 90, l: 10, w: 80, h: 7 }, cls: "banner-name" },
        ],
        backBox: { t: 4.8, l: 6.7, w: 86.7, h: 90.5 },
    },
    h2h: {
        orientation: "horizontal",
        font: "'Anton', sans-serif",
        front: "/frames/h2h-front.png",
        back: "/frames/h2h-back.png",
        photos: [
            { t: 19.3, l: 4.2, w: 44.4, h: 65.9 },
            { t: 19.3, l: 50.3, w: 45, h: 65.9 },
        ],
        names: [
            { idx: 0, part: "full", box: { t: 86, l: 4, w: 44, h: 6.5 }, cls: "h2h-name" },
            { idx: 0, part: "role", box: { t: 91, l: 4, w: 44, h: 5 }, cls: "h2h-sub" },
            { idx: 1, part: "full", box: { t: 86, l: 50, w: 45, h: 6.5 }, cls: "h2h-name" },
            { idx: 1, part: "role", box: { t: 91, l: 50, w: 45, h: 5 }, cls: "h2h-sub" },
        ],
        backBox: { t: 6.7, l: 4.8, w: 90.5, h: 85.9 },
    },
    "1979-h2h": {
        orientation: "horizontal",
        font: "'Anton', sans-serif",
        front: "/frames/1979-h2h-front.png",
        back: "/frames/1979-h2h-back.png",
        photos: [
            { t: 16.3, l: 4.8, w: 42.9, h: 60.7 },
            { t: 16.3, l: 52.9, w: 42.3, h: 60.7 },
        ],
        names: [
            { idx: 0, part: "full", box: { t: 80, l: 3, w: 45, h: 9 }, cls: "leaders-name" },
            { idx: 0, part: "role", box: { t: 89, l: 3, w: 45, h: 7 }, cls: "leaders-sub" },
            { idx: 1, part: "full", box: { t: 80, l: 52, w: 45, h: 9 }, cls: "leaders-name" },
            { idx: 1, part: "role", box: { t: 89, l: 52, w: 45, h: 7 }, cls: "leaders-sub" },
        ],
        backBox: { t: 6.7, l: 4.8, w: 90.5, h: 86.7 },
    },
};

// On a bad/missing photo the name collapses to this error title, split so framed
// layouts read "Something" up top and "Went Wrong" as the last name.
const PLACEHOLDER = "/card-placeholder-kruk.jpg";
const ERROR_FIRST = "Something";
const ERROR_LAST = "Went Wrong";

// Self-hosted display faces, injected once at the document level so the shadow
// tree (and everything else) can use them. Mirrors index.css's @font-face block.
const FONT_FACES = [
    ["Anton", "/fonts/anton.woff2"],
    ["Oswald", "/fonts/oswald.woff2"],
    ["Alfa Slab One", "/fonts/alfa-slab.woff2"],
    ["Teko", "/fonts/teko.woff2"],
    ["Luckiest Guy", "/fonts/luckiest-guy.woff2"],
    ["Satisfy", "/fonts/satisfy.woff2"],
];

function ensureFonts() {
    if (document.getElementById("flipcard-fonts")) {
        return;
    }
    const style = document.createElement("style");
    style.id = "flipcard-fonts";
    style.textContent = FONT_FACES.map(
        ([family, url]) =>
            `@font-face{font-family:'${family}';src:url('${url}') format('woff2');font-display:swap;}`,
    ).join("");
    document.head.appendChild(style);
}

// The component's self-contained stylesheet. The typography classes carry the
// exact sizes/colors/shadows the Tailwind classes used in frames.tsx; the back
// panel + table rules mirror the chat bubble's compact markdown styling, so the
// card reads identically whether it's 270px in a bubble or larger on a slug page.
const STYLE = `
  /* Self-contained baseline. A web component's shadow tree blocks the host
     page's *class* styles, but inherited CSS properties (text-align,
     letter-spacing, line-height, font-*, color, direction, white-space) still
     cross the shadow boundary from whatever element the card is dropped into.
     Pin them here so the card renders identically in this app's chat bubble,
     the slug page, or any third-party page — none of their text styling leaks
     in and reshapes the back panel. */
  :host {
    display: block; container-type: inline-size;
    text-align: left; letter-spacing: normal; word-spacing: normal;
    text-transform: none; text-indent: 0; direction: ltr; white-space: normal;
    color: #000; font: 16px/normal system-ui, sans-serif;
  }
  /* Default size when the host sets none, so a bare <flip-card> on any page is a
     sensible card (capped per orientation) that shrinks to fit a phone instead
     of stretching to its container. :where() keeps this at zero specificity so a
     host can still size it — this app does, per surface — without a !important. */
  :where(:host) { width: 100%; max-width: 304px; }
  :where(:host(.horizontal)) { max-width: 426px; }
  * { box-sizing: border-box; }

  .perspective { perspective: 1000px; }
  .card {
    position: relative; width: 100%; display: block; border: 0; padding: 0;
    background: none; transform-style: preserve-3d; transition: transform .5s;
    cursor: pointer; aspect-ratio: 5 / 7;
  }
  .card.horizontal { aspect-ratio: 7 / 5; }
  .card.flipped { transform: rotateY(180deg); }

  .face { position: absolute; inset: 0; overflow: hidden; backface-visibility: hidden; }
  /* Back fills with the chat-bubble blue so it never reads as transparent
     (e.g. over the slug page's dark background). Temporary — may change later. */
  .face.back { transform: rotateY(180deg); background: #eff6ff; }

  .art { position: absolute; inset: 0; width: 100%; height: 100%; user-select: none; pointer-events: none; }
  /* Foil: an (animated) webp sheen laid over the whole face, above art + names.
     Non-interactive so a click still flips the card. */
  .foil { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
  .photo { position: absolute; overflow: hidden; background: #fff; }
  .photo img { width: 100%; height: 100%; object-fit: cover; object-position: top; background: #fff; }
  /* Photo credit, overlaid small in the bottom-left corner of a borrowed news
     photo (Guardian / NYT). Hugs the left rather than spanning the width. */
  .credit {
    position: absolute; left: 0; bottom: 0;
    padding: 1px 4px; text-align: left; font-size: 2.22cqw; line-height: 1.1;
    font-style: italic; color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.9);
  }
  /* Top-left variant for frames whose bottom edge is busy (e.g. topps). */
  .credit.credit-top { top: 0; bottom: auto; }

  /* Name slots: self-contained flex boxes; font-family is inherited from the
     frame (set on the front face), matching frames.tsx's .vintage-ink lettering. */
  .name {
    position: absolute; display: flex; align-items: center; justify-content: center;
    text-align: center; line-height: 1; letter-spacing: .3px;
  }
  .banner-name { color: #000; font-weight: 700; text-transform: uppercase; font-size: 5.93cqw; }
  .donruss-name { color: #fff; font-weight: 400; font-size: 8.89cqw; transform: scaleX(1.25); }
  .donruss-sub {
    font-family: system-ui, 'Segoe UI', Roboto, sans-serif; font-weight: 600;
    text-transform: uppercase; font-style: normal; color: rgba(0,0,0,.7); font-size: 3.70cqw;
  }
  .choice-name {
    color: #fff; font-weight: 700; text-transform: uppercase; font-size: 5.93cqw;
    text-shadow: 1px 1px 2px rgb(0 0 0 / 80%);
  }
  .fleer-first {
    color: #fff; font-weight: 600; text-transform: uppercase; font-size: 5.93cqw;
    text-shadow: 1px 1px 2px rgb(0 0 0 / 80%);
  }
  .fleer-last {
    color: #fff; font-weight: 700; text-transform: uppercase; white-space: nowrap;
    text-shadow: 1px 1px 3px rgb(0 0 0 / 90%);
  }
  .h2h-name { color: #fff; font-weight: 700; text-transform: uppercase; font-size: 3.70cqw; }
  .h2h-sub { color: #facc15; font-weight: 600; text-transform: uppercase; font-size: 2.65cqw; }
  .leaders-name { color: #15803d; font-weight: 700; text-transform: uppercase; font-size: 4.23cqw; }
  .leaders-sub { color: #db2777; font-weight: 700; text-transform: uppercase; font-size: 2.91cqw; }

  /* Back: the frame's back art, with a content window holding the stacked box
     score + narrative. Each panel scrolls on its own; text is mono and sized in
     cqw so it scales with the card (7px at the 270px bubble width). */
  .backbox { position: absolute; display: flex; flex-direction: column; overflow: hidden; }
  /* Pin the text color so the back doesn't inherit the page's color (the slug
     page is dark-themed with light-grey text); this keeps it the bubble's grey
     on every surface. */
  .panel {
    flex: 1; min-height: 0; min-width: 0; overflow-y: auto; overflow-x: hidden;
    padding: 4px; font-family: ui-monospace, Consolas, monospace; font-size: 2.59cqw;
    color: #6b6375; text-align: center;
  }
  .panel.left { text-align: left; }
  .panel.gray { color: #6b7280; }

  .panel table { width: 100%; border-collapse: collapse; margin: 0; }
  .panel thead { background: #1a1a2e; color: #fff; }
  .panel th { padding: 0 2px; text-align: left; font-weight: bold; white-space: nowrap; }
  .panel td { padding: 0 2px; text-align: left; white-space: nowrap; }
  .panel tr { border-bottom: 1px solid #ddd; }
  .panel h1, .panel h2, .panel h3 { font-weight: bold; margin: 0; line-height: 1.1; }
  .panel h1 { font-size: 1.2em; }
  .panel h2 { font-size: 1.1em; }
  .panel h3 { font-size: 1em; }
  .panel p { margin: 0; line-height: 1.1; }

  /* Side-by-side comparison (:::cols fence): two career tables lined up in one
     row on a horizontal card. No horizontal scroll and no per-column scroll —
     the panel's single vertical scroll carries both tables together. */
  .panel .cols { display: flex; gap: 8px; align-items: flex-start; }
  .panel .col { flex: 1; min-width: 0; }
`;

// --- tiny markdown renderer (box score tables + headings + narrative) --------
// Scoped to exactly what the app produces: GFM tables, h1-h3, paragraphs, and
// **bold**/*italic*. Not a general parser — intentionally small and dependency
// free so the vanilla module stays one file.
function esc(s) {
    return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function inlineMd(s) {
    return esc(s)
        .replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>")
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>");
}

function splitCells(line) {
    let s = line.trim();
    if (s.startsWith("|")) {
        s = s.slice(1);
    }
    if (s.endsWith("|")) {
        s = s.slice(0, -1);
    }
    return s.split("|").map((c) => c.trim());
}

function renderMd(src) {
    const lines = String(src || "").replace(/\r/g, "").split("\n");
    const out = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) {
            i++;
            continue;
        }
        // Side-by-side columns: `:::cols` … `:::`, inner blocks split by a lone
        // `+++`. Each block renders on its own and the columns sit in one flex
        // row (comparison cards). Nested recursively so each column is full md.
        if (line.trim() === ":::cols") {
            i++;
            const inner = [];
            while (i < lines.length && lines[i].trim() !== ":::") {
                inner.push(lines[i]);
                i++;
            }
            i++; // skip the closing :::
            const chunks = inner.join("\n").split(/^\s*\+\+\+\s*$/m);
            const cols = chunks
                .map((c) => `<div class="col">${renderMd(c)}</div>`)
                .join("");
            out.push(`<div class="cols">${cols}</div>`);
            continue;
        }
        // Table: a row with pipes followed by a |---|---| separator.
        const sep = lines[i + 1];
        if (
            line.includes("|") &&
            sep &&
            sep.includes("-") &&
            /^\s*\|?[\s:|-]+\|?\s*$/.test(sep)
        ) {
            const head = splitCells(line);
            i += 2;
            const rows = [];
            while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
                rows.push(splitCells(lines[i]));
                i++;
            }
            const th = head.map((c) => `<th>${inlineMd(c)}</th>`).join("");
            const body = rows
                .map(
                    (r) =>
                        `<tr>${r.map((c) => `<td>${inlineMd(c)}</td>`).join("")}</tr>`,
                )
                .join("");
            out.push(
                `<table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>`,
            );
            continue;
        }
        const h = line.match(/^(#{1,3})\s+(.*)$/);
        if (h) {
            const n = h[1].length;
            out.push(`<h${n}>${inlineMd(h[2])}</h${n}>`);
            i++;
            continue;
        }
        out.push(`<p>${inlineMd(line.trim())}</p>`);
        i++;
    }
    return out.join("");
}

// Frames whose photo credit sits top-left instead of bottom-left (their bottom
// edge is taken by the frame art / nameplate). Everything else is bottom-left.
const TOP_LEFT_CREDIT = new Set(["topps", "fleer"]);

// ---------------------------------------------------------------------------
class FlipCard extends HTMLElement {
    constructor() {
        super();
        this._manifest = null;
        this._root = this.attachShadow({ mode: "open" });
        this._broken = new Set();
    }

    connectedCallback() {
        if (!this._manifest) {
            // Server-rendered pages inline the manifest as a JSON <script> child.
            const script = this.querySelector('script[type="application/json"]');
            if (script) {
                try {
                    this._manifest = JSON.parse(script.textContent);
                } catch {
                    console.warn("flip-card: bad inline manifest JSON");
                }
            }
        }
        this.render();
    }

    get manifest() {
        return this._manifest;
    }

    set manifest(value) {
        this._manifest = value;
        if (this.isConnected) {
            this.render();
        }
    }

    // Values the frame's name slots read, collapsing to the error title when the
    // slot's photo is missing or failed to load.
    _nameText(idx, part) {
        const m = this._manifest;
        const broken = this._broken.has(idx);
        if (broken) {
            return part === "full"
                ? `${ERROR_FIRST} ${ERROR_LAST}`
                : part === "first"
                  ? ERROR_FIRST
                  : part === "last"
                    ? ERROR_LAST
                    : "";
        }
        const first = m["first" + (idx + 1)] || "";
        const last = m["last" + (idx + 1)] || "";
        if (part === "full") {
            return [first, last].filter(Boolean).join(" ");
        }
        if (part === "first") {
            return first;
        }
        if (part === "last") {
            return last;
        }
        return m["role" + (idx + 1)] || "";
    }

    // Fleer's last name runs up a fixed strip; step the size down for long names
    // so it never overruns the first name above it (matches frames.tsx).
    _fleerLastSize(idx) {
        return this._nameText(idx, "last").length <= 7 ? "35.56cqw" : "26.67cqw";
    }

    render() {
        const m = this._manifest;
        if (!m) {
            return;
        }
        const frame = EDITIONS[m.type] || EDITIONS.topps;
        const horizontal = frame.orientation === "horizontal";
        // Tag the host element so the stylesheet can pick the right default
        // width for the card's shape: :where(:host(.horizontal)) caps at 426px,
        // the bare :where(:host) at 304px. Only sets a *default* — a host page
        // that sizes the card itself still wins (the :where() keeps it at zero
        // specificity), so this is harmless when the width is set from outside.
        this.classList.toggle("horizontal", horizontal);

        this._root.innerHTML = `<style>${STYLE}</style>
          <div class="perspective">
            <div class="card${horizontal ? " horizontal" : ""}" role="button"
                 tabindex="0" aria-label="Flip card">
              <div class="face front" style="font-family:${frame.font}"></div>
              <div class="face back"></div>
            </div>
          </div>`;

        const card = this._root.querySelector(".card");
        const front = this._root.querySelector(".front");
        const back = this._root.querySelector(".back");

        this._broken = new Set();
        this._creditNode = null;
        this._renderPhotos(front, frame, m);
        front.appendChild(this._art(frame.front)); // art sits above the photos
        this._nameNodes = [];
        this._renderNames(front, frame); // names sit above the art

        back.appendChild(this._art(frame.back));
        back.appendChild(this._renderBack(frame, m));

        // Foil sheen overlays both faces, above everything else. Appended last so
        // it paints on top; pointer-events:none keeps the click-to-flip working.
        if (m.foil) {
            front.appendChild(this._foil(m.foil));
            back.appendChild(this._foil(m.foil));
        }

        const toggle = () => card.classList.toggle("flipped");
        card.addEventListener("click", toggle);
        card.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggle();
            }
        });
    }

    _art(src) {
        const img = document.createElement("img");
        img.className = "art";
        img.src = src;
        img.alt = "";
        return img;
    }

    _foil(src) {
        const img = document.createElement("img");
        img.className = "foil";
        img.src = src;
        img.alt = "";
        return img;
    }

    _box(el, box) {
        el.style.top = box.t + "%";
        el.style.left = box.l + "%";
        el.style.width = box.w + "%";
        el.style.height = box.h + "%";
    }

    _renderPhotos(front, frame, m) {
        const srcs = [m.photo1, m.photo2];
        frame.photos.forEach((box, i) => {
            const win = document.createElement("div");
            win.className = "photo";
            this._box(win, box);
            const img = document.createElement("img");
            const url = srcs[i];
            // Missing url -> placeholder + mark broken so the name collapses.
            if (!url) {
                this._broken.add(i);
                img.src = PLACEHOLDER;
            } else {
                img.src = url;
            }
            img.alt = this._nameText(i, "full") || "Related photo";
            img.addEventListener("error", () => this._onPhotoError(i, img));
            win.appendChild(img);
            // A borrowed news photo (photo1 with a source, no player) carries its
            // required credit overlaid inside the picture.
            if (i === 0 && m.source && !this._broken.has(i)) {
                const credit = document.createElement("span");
                credit.className = TOP_LEFT_CREDIT.has(m.type)
                    ? "credit credit-top"
                    : "credit";
                credit.textContent = `Photo Credit: ${m.source}`;
                win.appendChild(credit);
                this._creditNode = credit;
            }
            front.appendChild(win);
        });
    }

    // A failed load falls back to the placeholder once and collapses the slot's
    // name to the error title.
    _onPhotoError(idx, img) {
        if (img.src.endsWith(PLACEHOLDER)) {
            return;
        }
        this._broken.add(idx);
        img.src = PLACEHOLDER;
        // The photo is now the Kruk placeholder, so drop its news credit.
        if (idx === 0 && this._creditNode) {
            this._creditNode.remove();
            this._creditNode = null;
        }
        for (const node of this._nameNodes || []) {
            if (node.idx === idx) {
                node.el.textContent = this._nameText(idx, node.part);
                if (node.slot.dynamicSize) {
                    node.el.style.fontSize = this._fleerLastSize(idx);
                }
            }
        }
    }

    _renderNames(front, frame) {
        for (const slot of frame.names) {
            const text = this._nameText(slot.idx, slot.part);
            // Omit an empty role line entirely, as the React frames did.
            if (slot.part === "role" && !text) {
                continue;
            }
            const el = document.createElement("div");
            el.className = `name ${slot.cls}`;
            this._box(el, slot.box);
            if (slot.rotate) {
                el.style.transform = `rotate(${slot.rotate}deg)`;
            }
            if (slot.dynamicSize) {
                el.style.fontSize = this._fleerLastSize(slot.idx);
            }
            el.textContent = text;
            front.appendChild(el);
            this._nameNodes.push({ idx: slot.idx, part: slot.part, slot, el });
        }
    }

    _renderBack(frame, m) {
        const wrap = document.createElement("div");
        wrap.className = "backbox";
        this._box(wrap, frame.backBox);

        // A real box score has a markdown table (pipe rows); a "no data" message
        // doesn't — treat the latter as no stats (narrative on top, note below).
        const hasStats = Boolean(m.stats) && m.stats.includes("|");

        const panel = (html, extra) => {
            const d = document.createElement("div");
            d.className = `panel${extra ? " " + extra : ""}`;
            d.innerHTML = html;
            return d;
        };

        if (hasStats) {
            wrap.appendChild(panel(renderMd(m.stats)));
            wrap.appendChild(panel(renderMd(m.narrative), "left"));
        } else {
            wrap.appendChild(panel(renderMd(m.narrative), "left"));
            wrap.appendChild(
                panel(m.stats ? renderMd(m.stats) : "<p>No stats to show</p>", "left gray"),
            );
        }
        return wrap;
    }
}

ensureFonts();
if (!customElements.get("flip-card")) {
    customElements.define("flip-card", FlipCard);
}
