# Code-drawn figures (inline SVG / CSS)

When a slide needs a visual and no brand image exists, draw it. It must look like it belongs to the brand system, not clip-art.

- Colours only from the brand variables: strong (main lines), body (secondary), muted (labels/arrows), faint (grid/helpers), fill (light blocks), accent (the ONE thing to point at - counts as the slide's single accent use).
- Generate from real things: real numbers from knowledge.md, the real product shape from products.json/images, the real step order. A set of 4 grid figures comes from one source (one bottle shape, one phone, one face outline) varied by angle/crop/state.
- Geometry exact: coordinates on half pixels, stroke widths 1.5 (thin) / 2.5 (main) / 4 (emphasis), spacing in multiples of 8.
- Few elements: one figure says one thing. Three elements beat five.
- Labels inside figures: 28 px body font in muted colour; no headlines inside figures.
- Forbidden: clip-art, emoji, fake 3D bevel, decorative gradients, glow, hand-drawn wobble, random colours, texture for its own sake.
- Draw big first: fill the slot and let it bleed; first versions are almost always too small.

Common figures
- Process: 3-4 stages left to right, each a small figure + 28 px label, thin arrows; stages are the same object changing step by step.
- Zoom: a large figure with one accent-outlined region, enlarged detail beside it.
- Scale / levels: samples in a row, values below, from small to big or light to dark.
- Data: bars/dots/lines in fill-strong or body, only the compared one in accent; no axis box, only a baseline; tick labels 28 px muted. Plain HTML divs with widths from real values are fine.
- Comparison: same framing and size on both sides, only one variable changes.
- Icons: 32-unit grid, stroke 2.5, round caps/joins, outline only, built from circles, rounded rectangles and lines.

Check: at feed thumbnail size you can still tell what it is; no stray colours; stroke widths consistent.
