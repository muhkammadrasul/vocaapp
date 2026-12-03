# StudyCards

Mobile-first flashcard study app (Next.js + React + TypeScript + Tailwind). Works offline; add a Supabase project to get accounts and sync.
Being turned into **VocaApp**: see `docs/PLAN.md` and `docs/DECISIONS.md`.

## Run

```bash
npm install
npm run dev        # http://localhost:3100
npm run build      # production build
npm run start      # serve the build (offline support works only here)
npm run typecheck && npm run lint && npm test
```

## Features

- **Home**: "Jump back in" carousel, recents, daily streak with time left, "cards due for review" banner
- **Sets**: 3D flip preview, progress rings (Not studied / Still learning / Know), starred terms, test history, match leaderboard
- **Create / Edit**: title, description, rows with optional example sentence and image, reorder, bulk paste and CSV / Excel import, cover, languages, level, category, tags, public/private, drafts, restored unsaved changes, duplicate warning, restore removed cards
- **Flashcards**: 3D flip, drag-to-swipe, counters and percentage, star, undo, autoplay; missed cards repeat once at the end; front side, shuffle, example sentence and audio speed (0.5x–1.5x) are global preferences. Audio for English sets only. Keyboard: arrows and space
- **Learn**: rounds of 10 words, both directions, 70% multiple choice / 30% typing; a word is mastered after 3 correct answers in a row and comes back for review after 3, 7, 21 days. Hints: audio and first letter
- **Test**: any number of questions; multiple choice, true/false, written, fill in the blank, matching; direction and time limit; 1/2/3 points by type; review, retake all or mistakes only
- **Match**: 4, 6 or 9 pairs depending on screen height, 15 s per pair, wrong tries counted, sound effects, best-time leaderboard
- Blast and Blocks are hidden until replaced by original VocaApp games
- **Library**: my sets, recent, favorites and starred words, folders with shortcuts and automatic level/category groups, saved public sets; search and sort; difficult words; archive; recently deleted (30 days); **Search** for public sets
- **Profile**: name, avatar colour, stats, language (O'zbekcha / English), backup export, install as app (PWA)
- Offline: service worker caches the app; all data lives in `localStorage`; sync changes are queued while offline

Match does not change your learning progress.

## Accounts and cloud sync (optional)

1. Create a project at https://supabase.com
2. SQL Editor: run `supabase/schema.sql` (tables + row level security)
3. Authentication: enable Email, and Google if you want it (add your site URL to the redirect URLs)
4. `cp .env.example .env` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. `npm run build` (sync is enabled only when both variables exist)

How sync works: local-first. Every change is written locally and queued; when signed in and online the queue is pushed to Supabase (sets, cards, card progress, tests, match scores, streak, folders). On sign-in the app pulls your data and merges it (newer set wins). Guest data created before signing in is adopted by the new account. Public sets and the global match leaderboard come from Supabase.

Notes:
- Card images are stored inline as small JPEG data URLs (max 480px). For heavy image use, move them to Supabase Storage.
- The cloud branch type-checks and builds, but it was not run against a live Supabase project here. Test sign-up, sync and the leaderboard on your project before relying on it.
- "Import" in the bottom bar is a local text importer. There is no AI generation (that needs an API key and a backend).

## Structure

```
src/app/*            routes (static shells; data lives in the browser)
src/screens/*        screens
src/components/*     shared UI and the app shell
src/lib/store.ts     state, persistence, actions, offline queue
src/lib/cloud.ts     Supabase auth, pull, push queue, public search, leaderboard
src/lib/study.ts     Leitner, answer checking, test generation, bulk parser
src/lib/router.ts    nav()/back() on top of the Next.js router
src/lib/uz.ts        Uzbek translations
public/sw.js         offline cache
supabase/schema.sql  database schema and policies
```
