# AURA AI — Free-first setup

This project is designed to run without a required paid subscription. Free quotas are limited and can change. Do not add a billing method or enable a paid plan just to make the app work.

## What can be free

| Feature | Free-first route | Limits / caveats |
|---|---|---|
| Android APK builds | GitHub Actions on this public repository | Builds can take time; GitHub can change product limits. |
| Chat model | Gemini API free tier or Groq Free plan, where available | Rate limits apply. Check the account's live quota. Do not send secrets or sensitive Vault data to free-tier models. |
| Alternate model routing | OpenRouter free models only if the account is eligible and its terms allow the use | Strict rate limits and availability changes; not a dependable production guarantee. |
| Web search | Existing DuckDuckGo fallback | Public web results only; some sites block automated access. |
| Tasks, chat cache, reminders | Local Android Room database | Stored on the device; uninstalling or clearing app data can remove local records. |
| Voice input/output | Android speech recognition and TextToSpeech APIs | Availability and offline support depend on the installed Android speech services and language packs. |
| Google account features | Google OAuth and the published free API quotas | User consent is required; quotas and scopes apply. |
| Phone call initiated by the user | Open the Android system dialer | The mobile carrier may charge. This is not an AI-initiated call. |

## AI provider setup

1. Keep the app's provider selection on a provider that currently shows a free quota.
2. Have a parent or guardian handle any account setup where the provider's age rules require an adult.
3. Store the API key only in the server's environment variables. Never put it in the APK, source code, a chat message, or the Vault.
4. Do not add billing or upgrade plans. When the free quota is exhausted, AURA AI should show a clear rate-limit message and wait for the quota to reset or use another eligible free provider.
5. Free-tier privacy terms differ. Avoid entering passwords, OTPs, banking details, private messages, precise location, or other sensitive information into model prompts.

Google's unpaid Gemini services may use submitted prompts and outputs to improve products; consult the current provider terms before sending any personal data. Groq free quotas are model- and account-dependent. OpenRouter free models have daily and per-minute limits and can change without notice.

## Calling limitations

AURA AI can open the phone's native dialer with a number the user has chosen. The user must review and press Call. Normal carrier charges may apply.

AURA AI cannot make free automatic calls to ordinary mobile numbers without a PSTN telephony provider. Do not add a paid calling provider by default. Keep AI outbound calling disabled until Egypt coverage, consent requirements, pricing, and age-appropriate account ownership have been verified.

## Zero-billing guardrails

- No paid provider is enabled by default.
- No silent paid-plan upgrade or billing setup.
- No API key is embedded in the APK.
- Rate-limit errors are surfaced rather than hidden.
- External actions require explicit confirmation.
- Banking and payment-account integrations are not enabled in this build.
