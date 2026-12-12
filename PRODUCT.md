# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Native Arabic students** studying the classical Arabic language sciences (nahw, sarf, balagha, tajwid, khat) in more depth than school gave them.
- **Non-native learners** of Arabic, who lean on the English overlay to follow the Arabic lesson.
- **Qur'an-focused learners**, whose goal is to read and understand the Qur'an in Arabic; the "Arabic through the Qur'an" track and tajwid serve them directly.

They use it in three situations: short sessions on a phone (one lesson, a quiz, a review), long desktop study sessions (reading a lesson in full, highlighting, taking notes), and evening/night reading in low light.

## Product Purpose

An interactive, Arabic-first reference for the Arabic language sciences: reading, grammar (nahw), morphology (sarf), rhetoric (balagha), tajwid, calligraphy (khat), and Arabic through the Qur'an. Seven tracks, 88 lessons. Success is a learner who reads a lesson, understands it, checks themselves on its quiz, and comes back to review.

## Positioning

Every lesson is a complete Arabic lesson with a complete English twin, switchable at runtime (the whole page, titles, quizzes and direction flip RTL↔LTR). Examples are drawn from the Qur'an and classical usage, and lessons are authored from cited classical and modern textbooks.

## Operating Context

Self-study. Learners move track → category → lesson, read, use the ⌘K search, mark lessons learned, take the quiz, highlight passages, and return to a spaced-review session. Progress, likes, comments and sessions sync through Cloudflare D1.

## Capabilities and Constraints

- Astro 5 + MDX, prerendered static lesson pages; React islands only for small interactive pieces; Cloudflare Worker for `/api/*`.
- **Must keep:** the AR/EN runtime toggle and RTL/LTR flip; both dark and light themes with a toggle; the full feature set as it is (quizzes, progress, highlights, review, ⌘K search, comments, likes, resume card, TTS pronunciation).
- Lesson content (MDX bodies, front matter) is product truth; a redesign must not change it.
- Track colours are not a binding commitment.

## Brand Commitments

- Name: «تعلم العربية» / "Learn Arabic".
- The user asked for an "old Arabic book" feel with a modern interface: the reading area looks like a printed classical Arabic book you page through (3D page, paper, print typesetting), while the interface around it stays modern with a standard neutral colour scheme. Not a manuscript facsimile, not an "old website" look.

## Evidence on Hand

- 88 real lessons in `src/content/<track>/*.mdx`, with Qur'anic examples, tables, Mermaid diagrams and quizzes.
- Original line-art calligraphy SVGs (`src/components/Calligraphy.astro`).
- No testimonials, usage numbers, or user counts; do not invent them.

## Product Principles

1. Arabic first: the Arabic text is the primary artifact; everything else serves its legibility.
2. Faithful to the sources: Qur'anic text and classical examples are shown exactly, never decorated into illegibility.
3. Two languages, one lesson: the English overlay is a full peer, never an afterthought.
4. Study is a habit: resume, review and progress make returning effortless.

## Accessibility & Inclusion

- Long-form reading in Arabic with full tashkīl: body text must stay large and well-leaded; harakat must not collide.
- Night reading: the dark theme is a first-class reading surface, not an inversion.
- Mobile-first comfort for short sessions; WCAG AA contrast.
