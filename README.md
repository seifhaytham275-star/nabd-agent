# Nabd Agent

Private personal AI assistant. The complete application source is stored in the numbered base64 archive parts in this repository. GitHub Actions assembles the archive, verifies the Next.js app, builds an Android APK, and uploads it as the `nabd-agent-android-apk` artifact.

Before real use, configure the server environment from `.env.example` in the extracted source. Configure an AI provider, APP_PASSWORD, AUTH_SECRET, persistent database, and Google OAuth credentials. Enable Gmail, Calendar and Drive APIs in Google Cloud and set the callback URL to `https://YOUR_HOST/api/integrations/google/callback`.

Set GitHub Actions repository secret `NABD_SERVER_URL` to the deployed HTTPS URL. If unset, the APK points to the placeholder `https://nabd-agent.vercel.app`, which must be replaced before installation. The APK is a WebView wrapper; server secrets are not embedded in it.
