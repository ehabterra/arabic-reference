---
version: 1
slug: "src-layouts-baselayout-astro"
primary_target: "src/layouts/BaseLayout.astro"
related_targets: ["src/layouts/PageLayout.astro","src/pages/index.astro","src/styles/global.css"]
---

# Surface brief: site-wide redesign (lesson pages, home, track landings, mobile)

Scope: replacement visual world for the whole site (src/styles, layouts, components). Content (MDX) untouched.
Mode: read (lesson pages lead); home and track landings share the frame.
Audience: native Arabic students, non-native learners, Qur'an-focused learners; phone short sessions, desktop long study, night reading.
Must keep: AR/EN toggle + RTL/LTR flip, dark + light themes with toggle, full feature set.
User feedback steering this: previous look "cluttered/busy", "Arabic readability", "dated/generic", "light mode weak"; then "more fancy, more old Arabic style". The ornate illuminated-manuscript build (lapis headpieces, gold interlace, leather night skin) was REJECTED as "old website style": "when I said old arabic I wanted to say like an old book style not like an old website style", "follow standard colors schema", "it can be modernized but the style like reading an ancient arabic book with modern interface … browsing a 3d old book with fashion fancy style".

## Direction contract

THESIS: A modern reading app with one old object in it: the lesson is a physical old Arabic book lying open on the desk, and the reader pages through it. Everything around the book is plain, current interface.

OWN-WORLD: Interface in a standard neutral scheme (white / near-black surfaces, grey text levels, one deep printer's-red accent, standard green/red for right/wrong), modern sans. The book: aged cream paper with grain and darkened edges, a shadowed spine gutter, a visible stack of page edges, a leather hardcover with a gold tooled line behind it; inside, classic Arabic print typesetting — Amiri, a double-rule frame around the text block, centred title with a fleuron, red chapter headings, book-ruled tables. Dark theme is the same book read under a lamp (dark paper, light ink, neutral dark interface), not a costume.

STORY: Open the site, the book is on the desk; read a calm printed page; follow a link and the page turns over the spine in 3D to the next.

FIRST VIEWPORT: Lesson: modern bar, then the open book: breadcrumb, centred title with fleuron, lede, meta line, first section begins; contents in the page margin. Home: the book's title page — name, fleuron, the knowledge proverb as an epigraph, then progress and the tracks as printed boxes.

FORM: seed: none (pinned by the user's words above). Rejected: illuminated-manuscript dressing (headpieces, interlace, medallions, gold-on-lapis). Earlier rolls (seed:3cb1218cd7f7ccc2) re-rolled twice by the user.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
