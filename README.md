# Nabd Agent

Nabd Agent contains a native Kotlin + Jetpack Compose Android client and a private Next.js API backend. The Android APK is the user-facing product; the backend provides AI, persistent data, and authorized integrations. The legacy PWA is not required by the native Android client.

## Features

- Responsive tablet-first chat interface with Arabic RTL / English LTR.
- Voice dictation through the browser Speech Recognition API where supported.
- Gemini (default), Groq, and OpenRouter provider adapters.
- Persistent chat history (restored on reload), saved memories, tasks, and approval requests using libSQL/SQLite.
- Local task creation and task completion.\n- Manually saved persistent memories, included in the agent context.\n- Read-only web search when the user explicitly asks to search (Tavily if configured, otherwise DuckDuckGo).
- External write/send/delete actions are queued for approval. No external integration is executed unless an explicit executor is implemented.
- Password-protected session using an HttpOnly signed cookie.
- PWA manifest and service worker shell caching.

## Requirements

- Node.js 20.9+
- npm
- A Gemini, Groq, or OpenRouter API key.
- For local development, no external database is needed.

## Quick start

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/nabd-agent.git
cd nabd-agent
npm install
cp .env.example .env.local
```

Edit `.env.local`:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=your_key
APP_PASSWORD=choose-a-long-password
AUTH_SECRET=use-at-least-32-random-characters
DATABASE_URL=file:./data/nabd.db
```

Start the app:

```bash
npm run dev
```

Open http://localhost:3000 on your tablet or computer. Sign in using `APP_PASSWORD`.

## Switch AI provider

Set `AI_PROVIDER` to one of:

- `gemini` (default): set `GEMINI_API_KEY` and optionally `GEMINI_MODEL`.
- `groq`: set `GROQ_API_KEY` and optionally `GROQ_MODEL`.
- `openrouter`: set `OPENROUTER_API_KEY` and optionally `OPENROUTER_MODEL`.

Restart the server after changing environment variables.

## Database

The default is local SQLite through libSQL:

```env
DATABASE_URL=file:./data/nabd.db
```

For a hosted deployment, create a Turso database and configure:

```env
DATABASE_URL=libsql://YOUR_DATABASE.turso.io
DATABASE_AUTH_TOKEN=YOUR_TURSO_AUTH_TOKEN
```

Do not use a local `file:` database on Vercel for durable production data. Serverless filesystems are ephemeral and may be shared inconsistently across instances.

## Deployment

### Vercel

1. Push this repository to GitHub.
2. Import it at https://vercel.com/new.
3. Add `AI_PROVIDER`, the matching model API key, `APP_PASSWORD`, `AUTH_SECRET`, `DATABASE_URL`, and `DATABASE_AUTH_TOKEN` in Project Settings → Environment Variables.
4. Use a hosted Turso/libSQL database for persistence.
5. Deploy.

Set `APP_URL` to the deployed URL if using OpenRouter.

### Netlify / other Node hosts

Use Node 20.9+, build command `npm run build`, publish/runtime command `npm run start`. Configure the same environment variables. Use hosted libSQL or a persistent disk for SQLite.

## Security model

- Provider keys are read only on the server and are never exposed as `NEXT_PUBLIC_*` variables.
- API routes require a signed HttpOnly session cookie.
- All SQL queries use bound parameters.
- Model output is treated as untrusted data.
- External actions are queued. The current approval executor intentionally refuses to execute unconfigured external integrations.
- Before public deployment, use a strong `APP_PASSWORD` and random `AUTH_SECRET`; use HTTPS; rotate leaked API keys; and configure database access controls.

## Tool architecture

`src/lib/ai/provider.ts` normalizes model output into a small JSON contract. `src/lib/agent/tools.ts` contains read/local tools. `src/lib/agent/approval-gate.ts` queues sensitive actions and only executes the explicitly supported local task operation. Add integrations as individual allowlisted executors; never expose arbitrary URL fetch, shell, or SQL execution to the model.

## CI

GitHub Actions runs lint, typecheck, and production build on pushes to `main` and pull requests.

## GitHub setup

Create an empty public repository named `nabd-agent` under your account, then:

```bash
git init
git add .
git commit -m "feat: initial Nabd Agent"
git branch -M main
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/nabd-agent.git
git push -u origin main
```

If you created the repository through the GitHub website with a README/license, clone it first instead of initializing a conflicting history.

## Known limitations

- Speech recognition availability depends on the browser and device; on unsupported browsers use the keyboard's built-in dictation.
- The default service worker caches the app shell, not authenticated API responses or chat data.
- This starter does not yet connect Gmail, Calendar, or other third-party accounts. External approval cards are deliberately non-executable until a reviewed integration is added.
- Model tool selection uses a constrained JSON contract, not native provider function calling. Treat all model output as untrusted and validate it server-side.

## Google apps (Gmail, Calendar, Drive)

Nabd includes a Google OAuth connection for Gmail inbox reading, Gmail sending (only after an explicit confirmation), upcoming Calendar events, and read-only Drive file listing. It does not gain access to every app on a device automatically; each provider needs its own official OAuth/API integration and user consent.

1. Create an OAuth 2.0 **Web application** in Google Cloud Console.
2. Enable Gmail API, Google Calendar API, and Google Drive API.
3. Add the exact authorized redirect URI: `https://YOUR_HOST/api/integrations/google/callback` (for local development use `http://localhost:3000/api/integrations/google/callback`).
4. Configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, and a 32-byte hex key in `GOOGLE_TOKEN_ENCRYPTION_KEY` (`openssl rand -hex 32`).
5. Sign in to Nabd and select **Connect Google account**. Google displays the requested permissions; access tokens are refreshed server-side and refresh tokens are encrypted at rest.

Scopes: basic profile/email, Gmail read + send, Calendar read-only, and Drive read-only. Gmail send endpoint requires `confirm: true`; do not expose it to an autonomous model tool without an additional per-message confirmation screen.

## Voice

The microphone button adds a voice note by dictating into the composer. The phone button starts a hands-free speech loop: recognized speech is sent to Nabd and replies are spoken aloud. This uses browser speech APIs and requires HTTPS and microphone permission; availability varies by Android WebView/device.

## Android APK through GitHub Actions

The `android-apk` job creates a Capacitor Android wrapper and uploads `app-debug.apk` as a workflow artifact. First deploy Nabd to an HTTPS host (for example Vercel), then add a GitHub Actions repository secret named `NABD_SERVER_URL` containing that deployment URL. Push to `main` or manually run **Build Nabd Agent** under Actions. Download `nabd-agent-android-apk` from the completed run. The APK wraps the hosted app; it is not an offline copy of the server APIs. Keep the app password and OAuth/API secrets on the server, never in the APK.


## Native Android research

The Android app includes an in-app Research screen for web and image search. Web search uses the existing authenticated research API and the configured Tavily provider (or DuckDuckGo fallback). Image search uses Google Programmable Search Engine's JSON API and returns image thumbnails and source links directly to the native Compose gallery.

Configure these server-side Vercel variables to enable image search:

- `GOOGLE_CSE_API_KEY`: API key for Google Custom Search JSON API.
- `GOOGLE_CSE_ID`: Programmable Search Engine ID with image search enabled.

Create the search engine at https://programmablesearchengine.google.com/ and enable the Custom Search API in https://console.cloud.google.com/apis/library/customsearch.googleapis.com. Image search returns source URLs and previews; image rights and original source terms remain with the publisher.

The native Research screen is separate from the legacy PWA. No browser window is opened to display the returned search cards.
