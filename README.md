# Book Me — your journal becomes your book

Voice-first journaling SaaS (codename **Book Me**; the name is used by other
apps, final name pending a clash check). You speak or write a little each day.
Book Me keeps your exact words, then shapes them into chapters of your living
personal book — Modern Memoir, Puranic Epic, Royal Chronicle, Wisdom Parable,
or Simple Diary. Private by default: your device + your own Google Drive.

**v0.1 is a plain static PWA** — no build step, no paid dependencies. It runs
from any static host (GitHub Pages) and works fully offline after first load.

## Design brief

- **Product in one sentence:** a daily voice journal that faithfully rewrites
  itself into your personal book, for Indian users who want their life kept.
- **Primary action per screen:** Today = *Save entry* (Speak is the loud
  secondary); Journal = read/search; My Book = *Generate chapter*, then
  *Approve into my book*; Settings = *Connect Google Drive*.
- **Emotional tone:** calm, reverent, unhurried — a manuscript, not a feed.
- **Palette:** warm parchment paper, iron-gall ink, turmeric gold (primary),
  peacock teal (voice/secondary), madder (danger). OKLCH tokens, light + dark.
  Contrast measured: body text 14.1:1 light / 14.6:1 dark; weakest pair
  (button label on gold) 5.39:1 light / 7.96:1 dark — all above 4.5:1.
- **Type:** Fraunces (display), Literata (book/entry text), Public Sans (UI).
- **References:** Day One (journal calm), Readwise Reader (typography),
  Duolingo (streak habit, without the noise).
- **Must not look like:** a generic SaaS dashboard, an emoji sticker pack,
  a gradient-blob AI landing page.
- **Audience/devices:** mobile-first, mid-range Android, 390px and 1280px
  layouts, keyboard access, `prefers-reduced-motion` respected.

## What works in v0.1

- Onboarding (name, book title, language, style), persisted preferences.
- Daily biographer prompt (14-prompt bank in English, Hindi, Tamil), streak,
  mood + tags, entry edit/delete-with-undo, search, labelled sample entries.
- **Free speech-to-text:** browser Web Speech API dictation in `en-IN`,
  `hi-IN`, `ta-IN` with live interim text and honest unsupported states;
  plus audio recording with playback/download and an optional Whisper
  backend (below).
- **Google Drive storage:** OAuth via Google Identity Services, narrow
  `drive.file` scope, a `BookMe` folder in the user's own Drive holding
  `bookme-data.json` + one readable `chapter-*.md` per approved chapter.
  Local-first, last-write-wins, timestamped backup before every overwrite,
  sync status pill (on device / syncing / in Drive / paused with reason).
- **Book:** chapter generation in 5 styles with side-by-side original vs
  chapter, edit + approve, chapter library, full-screen reader. The v0.1
  rewrite is an **on-device faithful transformer** — it tidies and structures
  your own words and invents nothing — visibly labelled
  "Preview rewrite — AI rewrite connects next".
- **Export:** print-to-PDF stylesheet, Markdown book, standalone HTML book,
  JSON data export/import. EPUB is next phase (not faked).
- Privacy page, delete-all-local-data, theme toggle. No paywall surface —
  premium products don't exist yet.

## Google Drive setup (one time, app owner)

The app needs a Google OAuth **web client ID** (public identifier, safe to
paste into Settings; never paste a client *secret* anywhere).

1. Go to <https://console.cloud.google.com/> and create (or pick) a project,
   e.g. `bookme`.
2. **APIs & Services → Library →** enable **Google Drive API**.
3. **APIs & Services → OAuth consent screen:** External, app name `Book Me`,
   support email yours. Add scope `.../auth/drive.file`. While the app is in
   *Testing*, add your own Google account under **Test users** (up to 100) —
   that is enough for the pilot; publish the consent screen before public
   launch.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID →**
   Web application. Under **Authorized JavaScript origins** add:
   - `https://manojstars.github.io`
   - `http://localhost:8791` (local testing; adjust the port if needed)
   No redirect URI is needed for the token flow this app uses.
5. Copy the client ID (`…apps.googleusercontent.com`) into
   **Book Me → Settings → Google OAuth client ID**, then **Connect Google
   Drive** and pick the account.

Notes and honest limits:

- `drive.file` means the app only sees files **it created**. A `BookMe`
  folder created by hand in Drive (e.g. under "muse apps") is **not** visible
  to the app; on first connect it creates/finds its own `BookMe` folder.
  This is the safe scope — full-Drive access would need Google's restricted
  scope verification.
- Sync is whole-file last-write-wins with a `bookme-data-backup-<time>.json`
  copy written before each overwrite. Good for one user, a few devices;
  real multi-device merge comes with the backend phase.
- Without a client ID the app is fully functional locally.

## Free speech-to-text options

1. **Built in (default):** Web Speech API. Free, no key, English/Hindi/Tamil.
   Best in Chrome/Android. In Chrome, recognition may be processed by
   Google's speech service; Book Me uploads nothing itself.
2. **Self-hosted Whisper (recommended backend):** run
   [faster-whisper](https://github.com/SYSTRAN/faster-whisper) `small`
   (int8) on cotax behind Caddy and expose one endpoint that accepts
   `multipart/form-data` with `file` (audio) + `language`, returns
   `{"text": "..."}`. Paste that URL into **Settings → Whisper backend
   endpoint**. Recorded audio then transcribes through it. Add auth/rate
   limiting before exposing it publicly — never ship an open transcription
   proxy.
3. **Groq free tier:** `whisper-large-v3-turbo` via Groq's
   OpenAI-compatible `/audio/transcriptions`, if a Groq key already exists
   in the FreeLLMAPI pool. The key must stay server-side (cotax), never in
   this client.
4. **Existing pattern on cotax:** OpenHiggsfield already transcribes through
   the FreeLLMAPI router — server-side `POST {base}/audio/transcriptions`
   with multipart `model=auto` + `file`, auth header added on the server
   (`openhiggs-src/src/generation/actions.ts`, `transcribeReferenceAudio`).
   Book Me's backend phase should copy that shape: browser → cotax service
   (auth + rate limit) → FreeLLMAPI Whisper route. No key ever reaches the
   browser.

## Run and test

```sh
python3 -m http.server 8791   # then open http://localhost:8791
node --test tests/core.test.js
```

11 unit tests cover the transformer (no-invention, verse numbering), streaks,
trilingual prompts, sync payload hygiene (client ID/endpoint never sync),
last-write-wins decisions, and export escaping.

## Publish (GitHub Pages)

1. Push this folder's contents to the root of `Manojstars/BookMe` (`main`).
2. Repo **Settings → Pages →** Deploy from branch `main`, folder `/ (root)`.
3. Site appears at `https://manojstars.github.io/BookMe/` — add that origin
   to the OAuth client (above) before testing Drive connect there.
4. Verify the live first screen on a phone, dictate one entry in each
   language, connect Drive, confirm `BookMe/bookme-data.json` appears.

## Roadmap (next phases, in order)

1. AI rewrite backend on cotax (FreeLLMAPI, server-side key, auth, rate
   limit) replacing the preview transformer; same approve-before-book rule.
2. Accounts + encrypted server storage for users without Drive; EPUB export;
   weekly chapter cadence; chapter sharing links.
3. Name clash check + final brand, Android wrapper, premium (planned
   ~₹499/mo) only once store products exist, go-live compliance gate.

## Licence

MIT — see [LICENSE](LICENSE).
