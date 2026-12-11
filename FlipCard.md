# FlipCard (or DigiCard) — the format

An open, free format for a collectible, flippable card. Nobody owns it; there's
no trademark; the docs are public. ProBaseballAI *popularizes* the format and
owns the **ecosystem** around it — it does not sell the format itself.

See [VISION.md](./VISION.md) for how this fits the business.

## What it is in one line

A FlipCard is **data** — a small, declarative description of a card (front/back
skins, metadata, which effects, which foil, layout) — that a separate
**renderer** turns into something you can see and flip. Baseball is just the
first fill; the format is world-agnostic.

## The one rule: keep the card as data, not code

This is the rule that makes everything else possible, so it comes first.

- **Data** describes *what the card is*: images, text, a font name, the names of
  the effects it uses, the foil on top of it. It is inert. It cannot *do*
  anything — like a JPEG or a PDF, it just sits there until a renderer draws it.
- **Code** is instructions the device *runs*: arbitrary JavaScript/JSX. Powerful,
  but it can do anything the page can (read your data, abuse the device), it
  must be security-reviewed before you trust it, and it only runs where a JS
  engine exists.

**The rule:** a FlipCard file never contains code. It names behaviors from a
**fixed vocabulary**; the *renderer* holds the code that knows how to perform
each named behavior.

> A card says `effect: "glitter-burst"`. The renderer contains the glitter-burst
> implementation. The card is a recipe that says "bake" — it does not carry the
> oven. (Same as HTML `<video>`: the page says "play this"; the browser has the
> video engine.)

**Why this matters for *our* vision specifically:**
- **Safe to text.** A card from a stranger can't run malicious code on your
  phone — there's no code in it to run.
- **Portable across phones.** The same card renders on the web today, in a
  Swift/iMessage player tomorrow, on Android later — because each platform's
  renderer implements the vocabulary *natively*. A code-card would only run
  where JavaScript runs.
- **Standardizable / open.** A spec can define a finite vocabulary of nouns. It
  cannot define "arbitrary code." Open formats win by being declarative.
- **Reviewable community content.** Skins and foils are submitted as declarative
  templates you validate against the schema — not programs you have to audit.

**How to apply it as we build:** whenever you're tempted to let a card include a
function or script, instead add a *named capability* to the spec and implement
it once in the renderer. The card only ever gains a new **noun**, never a
**verb it runs itself**. Flexibility lives in the renderer + the spec
vocabulary, and in the authoring tool, which *compiles down* to plain data.

## The three layers of interactivity

Interactivity is three **independent** things that compose — not one list. A
plain card is just a flip; a fancy card is flip + an effect + a foil, all
declared as data.

1. **Gesture — `flip`.** Universal. *Every* card flips. This is the baseline and
   the identity of the format, not an option.
2. **Effects — optional, enumerated.** A triggered animation a card *can* opt
   into: `glitter-burst`, later `confetti`, `tilt`/parallax, etc. The card names
   which it uses (`effects: ["glitter-burst"]`); the renderer knows the whole
   menu. Adding an effect = a new spec version, never code shipped in a card.
3. **Foil — optional overlay.** *Not* an effect — a persistent layer that sits on
   top of **any** card, independent of its effects. Shimmer/holo that reacts to
   flip and tilt: `foil: { type: "holo", mask: "foil.png", intensity: 0.7 }`.
   Any card + any foil, mix and match. (Not built yet — reserved in the spec.)

The three never depend on each other. That's what keeps both the spec and the
renderer clean.

## Shape of a card

For the web-link MVP a card is just a **URL** that resolves to a JSON manifest +
hosted PNGs — no downloaded file needed. A real downloadable `.flipcard` comes
later as a zip bundle (exactly how `.epub`, `.docx`, `.glb` work):

```
card.flipcard  (zip — later)
├─ manifest.json   → metadata (title, player, font), layout slots,
│                     effects: ["glitter-burst"], foil params, gesture: "flip"
├─ front.png       → the front skin
├─ back.png        → the back skin
└─ foil.png        → optional gloss/holo mask (reserved; not built yet)
```

The **manifest is JSON, validated by a JSON Schema** — that schema *is* the open
spec.

## Renderers — one spec, many players

HTML doesn't natively "open" a custom format; a tiny JS library reads the
manifest and paints HTML. That's not a hack — it's how every web format works
(the browser doesn't understand Lottie either; `lottie-web` parses the JSON and
draws it). On the web:

- **Flip** = CSS 3D transform (`transform: rotateY(180deg)`). Built in.
- **Foil** = CSS gradient + `mask` + blend modes, or a small WebGL shader for a
  real holo.
- **Effects** (glitter-burst) = CSS keyframes or a Canvas particle burst.

**Embed primitive:** a Web Component — `<flip-card src="betts.flipcard">` —
standards-based and framework-free. Today's React component is one renderer; the
web component is the portable one.

**Proof of concept — this is what proves the format:** one **web / HTML**
renderer of the FlipCard JSON that both (a) flips live on the slug page and (b)
exports a clean looping **auto-flip GIF/MP4** for sharing. One JSON → a live
interactive card *and* a shareable animation. That's the near-term priority
(Android/C# renderers come later). The open-source FlipCard format drops once
this is solid.

## The share flow (today, no app)

1. Send the slug **link**; the receiver's app unfurls it via **Open Graph** into
   a preview bubble, tappable → opens the live interactive card in a browser and
   flips.
2. The preview `og:image` can be a **static PNG** *or* the clean **auto-flip
   GIF** — so on apps that animate it, the card flips right in the preview.

**Tested — GIF as `og:image` (2026-12-07):**

| Platform | GIF `og:image` |
|---|---|
| iMessage, Slack, LinkedIn | **Animates** ✅ |
| Twitter, Facebook | Flattened to a **static** frame |
| WhatsApp | **Shows nothing** ❌ |

**Two-choice fallback (allowlist):** the slug page is Express-rendered, so sniff
the crawler User-Agent — serve the **GIF** only to clients we've confirmed
animate it (iMessage, Slack, LinkedIn), and a **static PNG/JPEG** to everything
else. Safer than a blocklist: unknown clients get a real image, never a blank
(e.g. WhatsApp). Grow the GIF allowlist as we test more clients (Discord, Android
Messages, …). Gotchas: previews are **cached hard** (bust with `?v=2`), and keep
the static fallback small.

## What to base it on (don't invent from scratch)

- **Manifest** → JSON + **JSON Schema** (the schema is the spec).
- **Embed** → **Web Component** / custom element.
- **Container (later)** → zip, like `.epub` / `.docx` / `.glb`.
- **Ethos to copy** → **Lottie**: an open JSON format + free players, with a
  company owning the ecosystem. Almost exactly our shape.
  - Docs: https://airbnb.io/lottie/
  - Player source: https://github.com/airbnb/lottie-web
  - Ecosystem: https://lottiefiles.com
  - **Our difference: stay simpler.** Lottie encodes an arbitrary animation
    timeline; a FlipCard is always 7:5 with proportional (0..1) coords and just
    *names* canned behaviors — so the file is a dozen lines of nouns, not
    kilobytes of keyframes. It must stay simpler than Lottie, especially to start.
