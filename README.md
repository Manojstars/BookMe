# Read Me — Speak. AI makes your book.

You journal by speaking. AI takes the stories you told and makes it a book.
Super simple. (Display name **Read Me**, Manu's choice 2026-12-16; name
clash check still owed before store launch — repo and URL stay BookMe.)

**The whole app is two screens:**

1. **Speak** — one huge mic. Tap it, tell your story (English / Hindi /
   Tamil dictation, live transcript), tap **Done**. The story is saved and
   automatically written into your book as a chapter. A quiet
   *type instead* link covers browsers without dictation.
2. **My Book** — your chapters in order, readable, with **Download PDF**.
   Each chapter expands to show *what I said* (your exact original words).
   Delete a chapter with undo.

A tiny gear opens Settings: language, Google Drive connect/sync,
export/import, privacy, theme, delete all. Nothing else. No modes, no
styles picker, no prompts, no streaks, no classification screens —
transcription, classification, rewriting and sync happen invisibly.

First run asks only your name and book title, and is skippable.

**Plain static PWA** — no build step, no paid dependencies. Runs from any
static host (GitHub Pages), works fully offline after first load.

## Design brief

- **Product in one sentence:** you speak your life; it becomes your book.
- **Primary action per screen:** Speak = the huge mic; My Book =
  *Download PDF*. Settings hides behind the gear.
- **Emotional tone:** calm, reverent, unhurried — a manuscript, not a feed.
- **Palette:** warm parchment paper, iron-gall ink, turmeric gold (primary),
  peacock teal (secondary), madder (danger/recording). OKLCH tokens,
  light + dark. Contrast measured: body text 14.1:1 light / 14.6:1 dark;
  weakest pair (button label on gold) 5.39:1 light / 7.96:1 dark — all
  above 4.5:1.
- **Type:** Fraunces (display), Literata (book text), Public Sans (UI).
- **Must not look like:** a dashboard, a settings maze, an emoji sticker
  pack, a gradient-blob AI landing page.
- **Audience/devices:** mobile-first, mid-range Android, 390px and 1280px
  layouts, keyboard access, `prefers-reduced-motion` respected.

## How it works

- **Free speech-to-text:** browser Web Speech API (`en-IN`, `hi-IN`,
  `ta-IN`), live interim transcript, tap mic to pause/resume, honest
  unsupported-browser state with typing fallback. In Chrome, recognition
  may be processed by Google's speech service; Read Me uploads nothing.
- **Auto-chapter:** Done → entry saved + chapter written in one step
  (`Core.addStory`). The current rewrite is an **on-device faithful
  transformer** — it tidies and structures your own words and invents
  nothing (unit-tested). A small preview note lives in Settings; the AI
  rewrite backend connects next phase, behind the same never-invent rule.
- **Backward compatible:** v0.1/v0.2 local data and Drive
  `bookme-data.json` load unchanged; stories told in older versions are
  automatically written into the book on load (`Core.ensureBook`,
  idempotent; deleted chapters stay deleted; sample entries never enter
  the book). Classification fields are still filled invisibly and synced.
- **Google Drive storage:** OAuth via Google Identity Services, narrow
  `drive.file` scope, a `BookMe` folder in the user's own Drive holding
  `bookme-data.json` + one readable `chapter-*.md` per chapter.
  Local-first, last-write-wins, timestamped backup before every overwrite.
- **Export:** print-to-PDF book, JSON data export/import in Settings.
- Privacy page, delete-all-local-data, theme toggle. No paywall surface —
  premium products don't exist yet.

## Google Drive setup (one time, app owner)

The app needs a Google OAuth **web client ID** (public identifier, safe to
paste into Settings; never paste a client *secret* anywhere).

1. Go to <https://console.cloud.google.com/> and create (or pick) a project,
   e.g. `bookme`.
2. **APIs & Services → Library →** enable **Google Drive API**.
3. **APIs & Services → OAuth consent screen:** External, app name `Read Me`,
   support email yours. Add scope `.../auth/drive.file`. While the app is in
   *Testing*, add your own Google account under **Test users** (up to 100).
4. **APIs & Services → Credentials → Create credentials → OAuth client ID →**
   Web application. Under **Authorized JavaScript origins** add
   `https://manojstars.github.io` and `http://localhost:8791` (local
   testing). No redirect URI is needed for the token flow this app uses.
5. Copy the client ID (`…apps.googleusercontent.com`) into
   **Read Me → gear → Google OAuth client ID**, then **Connect Google
   Drive** and pick the account.

Notes: `drive.file` means the app only sees files **it created** — a
hand-made `BookMe` folder is not visible to it; first connect creates its
own. Sync is whole-file last-write-wins with a timestamped backup before
each overwrite. Without a client ID the app is fully functional locally.

## Run and test

```sh
python3 -m http.server 8791   # then open http://localhost:8791
node --test tests/core.test.js
```

Unit tests cover auto-chapter-on-save, old-data migration into the book,
the faithful transformer (never invents), classification heuristics, sync
payload hygiene (client ID/endpoint never sync), last-write-wins, and
export escaping.

## Publish (GitHub Pages)

1. Push this folder's contents to the root of `Manojstars/BookMe` (`main`).
2. Repo **Settings → Pages →** Deploy from branch `main`, folder `/ (root)`.
3. Site: `https://manojstars.github.io/BookMe/`.
4. Verify on a phone: one huge mic, speak one story, see it in My Book,
   download the PDF, connect Drive.

## Roadmap

1. AI rewrite backend on cotax (FreeLLMAPI, server-side key, auth, rate
   limit) replacing the preview transformer; free Whisper STT fallback
   there too. Same never-invent rule.
2. Accounts + encrypted server storage; EPUB; printed book.
3. Name clash check + final brand, native Android app, premium only once
   store products exist, go-live compliance gate.

## Licence

MIT — see [LICENSE](LICENSE).
