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
User feedback steering this: previous look "cluttered/busy", "Arabic readability", "dated/generic", "light mode weak"; then "more fancy, more old Arabic style", "Rich & ornate", "Aged paper & ink", sketches were "Too timid / plain".

## Direction contract

THESIS: The site is an illuminated study manuscript: every page is a hand-ruled folio on aged paper, framed, headed and ornamented by an illuminator, with the lesson written calmly inside the frame. It refuses the flat modern course-platform page and the generic dark "tech" theme.

OWN-WORLD: Aged rag paper (warm, foxed, faintly stained) ruled with a jadwal of gold between thin red and lapis lines; illuminated sarlawḥ headpieces of gold arabesque interlace on lapis; red-ink rubrics for headings and key terms; gold verse rosettes and shamsa medallions as section and state markers; marginal ornaments; Naskh body ink in carbon black-brown. Night theme is the book's tooled leather binding: oxblood-brown leather with gold-tooled frames and parchment-coloured ink.

STORY: The reader opens a folio, sees at once where they are (track, category, lesson), reads a calm Naskh column, checks themselves on the quiz, and turns to the next folio; the manuscript dressing makes study feel like handling a precious book.

FIRST VIEWPORT: Lesson: a gold-ruled folio frame fills the viewport; an illuminated sarlawḥ headpiece carries the lesson title in gold-outlined Naskh display with breadcrumb above as a rubric line; the intent sits under it; the calm column begins; the contents sit in the margin as a ruled list with medallion marks. Home: a full illuminated double-frame headpiece with the site name and the knowledge proverb in a cartouche, resume card as an ornamented cartouche, tracks as ruled chapter entries with medallions.

FORM: seed: none (pinned) — "make it more fancy and make it more old arabic style"; "Rich & ornate"; "Aged paper & ink"; sketches "Too timid / plain". Earlier rolls (seed:3cb1218cd7f7ccc2) re-rolled twice by the user.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
