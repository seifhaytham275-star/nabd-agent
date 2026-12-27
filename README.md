# Nabd Agent

A tablet-first personal AI assistant with Arabic/English chat, saved memory, tasks, Google Workspace integration, speech dictation, hands-free voice conversation, and Android APK CI.

## Put the application source in this repository

Download the source bundle from the ChatGPT conversation, extract it, open the inner `nabd-agent` folder, and copy its contents into the root of this repository. Then commit and push:

```bash
git add .
git commit -m "feat: add Nabd Agent application"
git push origin main
```

The GitHub Actions workflow is already configured at `.github/workflows/build.yml`. When the application source (including `package.json`) is pushed, it runs lint, TypeScript checks, a production build, and a Capacitor Android debug APK build. Download the `nabd-agent-android-apk` artifact from the completed workflow run under the Actions tab.

## Required setup before real use

- Deploy the Next.js server to an HTTPS host and add repository secret `NABD_SERVER_URL` with its exact URL. If omitted, the APK points to the placeholder `https://nabd-agent.vercel.app` and will not work unless that host is deployed.
- Configure the server environment from `.env.example`: an AI provider key, `APP_PASSWORD`, `AUTH_SECRET`, and a persistent database.
- For Google apps, create a Google OAuth Web application, enable Gmail API, Google Calendar API, and Google Drive API, and set `GOOGLE_REDIRECT_URI` to `https://YOUR_HOST/api/integrations/google/callback`. Configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_TOKEN_ENCRYPTION_KEY` on the server.

The app requests Google consent for Gmail read/send, Calendar read-only, and Drive read-only access. It cannot automatically connect every app installed on a device; each service needs its own official API/OAuth integration and user consent. The APK is a WebView wrapper for the hosted app, not an offline server bundle. Never put API keys or OAuth secrets in the APK.
