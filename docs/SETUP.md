# Nabd Agent production setup

## Persistent database (Turso / libSQL)

The production app refuses local `file:` databases. Create a free Turso database, then create a database auth token. Add these Vercel environment variables for Production and Preview:

- `DATABASE_URL`: the database URL returned by `turso db show <database-name> --url` (usually `libsql://...`).
- `DATABASE_AUTH_TOKEN`: the token returned by `turso db tokens create <database-name>`.

The server applies the idempotent schema in `src/lib/db/index.ts`; the equivalent initial SQL is in `migrations/0001_initial.sql`.

## AI provider

Set one provider key in Vercel. With `AI_PROVIDER=auto`, Nabd selects Gemini first, then Groq, then OpenRouter.

- Gemini: create a key at https://aistudio.google.com/app/apikey and set `GEMINI_API_KEY`. Optional model override: `GEMINI_MODEL`.
- Groq: create a key at https://console.groq.com/keys and set `GROQ_API_KEY`. Optional model override: `GROQ_MODEL`.
- OpenRouter: create a key at https://openrouter.ai/keys and set `OPENROUTER_API_KEY`. Optional model override: `OPENROUTER_MODEL`.

## Google Workspace

Create a Google Cloud OAuth client with application type **Web application**.

- Authorized JavaScript origin: `https://nabd-agent-five.vercel.app`
- Authorized redirect URI: `https://nabd-agent-five.vercel.app/api/integrations/google/native-callback`

Enable Gmail API, Google Calendar API, and Google Drive API. Configure the Google Auth Platform consent screen and add your Google account as a test user while the app is in Testing. Add the OAuth client values to Vercel:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI` (must exactly match the URI above)
- `GOOGLE_TOKEN_ENCRYPTION_KEY` (64 hexadecimal characters / 32 random bytes)

The app requests OpenID profile/email, Gmail read + send, Calendar read, and Drive read scopes. Refresh tokens are encrypted before storage. In Google's Testing mode, refresh tokens may expire after seven days; move the consent app to the appropriate production status and complete Google's verification requirements for sensitive scopes before broader use.

## App access and sessions

Set `APP_PASSWORD` to a long unique password and `AUTH_SECRET` to at least 32 random characters. Keep all secrets in Vercel Environment Variables, never in Git.

## Android

GitHub Actions builds a Capacitor APK with an offline startup screen and microphone permission declared in the Android manifest. The assistant itself is hosted, so actual chat, AI, and Google features require an internet connection. The offline screen is only a launch fallback, not an offline copy of the assistant.

## Native Android client
The installable app is a Kotlin + Jetpack Compose application in `android/` (no WebView). It uses Room for offline caches, an encrypted session token, WorkManager for reconnect retries, and Chrome Custom Tabs for Google OAuth. The Google OAuth web redirect URI must be `https://nabd-agent-five.vercel.app/api/integrations/google/native-callback`; after consent, the backend redirects to the app link `nabd://oauth/google`. The Android app has no provider API keys embedded in it. It authenticates to the backend using the short-lived signed session token returned by `/api/auth/login`.

GitHub Actions builds `nabd-agent-native-debug-apk`. Optional signed release artifacts require repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`.
