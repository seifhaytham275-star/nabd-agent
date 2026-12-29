# Composio integration gateway

AURA TEAM uses Composio as its single third-party integration gateway.

## Server configuration

Set these variables in the backend deployment (never in the Android app or browser):

- `COMPOSIO_API_KEY`: Composio project API key with session management and session tool execution permissions.
- `COMPOSIO_USER_ID`: stable identity for the workspace. Use a stable database user ID when deploying for multiple users.
- `APP_URL`: public app URL used as the OAuth callback destination.

The app creates a Composio session for the workspace identity, queries the live Composio toolkit catalog, and creates hosted authorization links. OAuth tokens remain with Composio; they are never returned to the client. The app only displays an integration as connected when the Composio toolkit response includes an ACTIVE connected account.

## Add an integration

In the Integrations panel, search by app name. The returned toolkit slug comes from Composio's live catalog. Selecting Connect asks Composio to create a link session and redirects the user to the hosted consent flow. The callback returns to AURA TEAM, which refreshes the connected-account list.

This supports Composio's catalog, not an invented promise that every internet service is supported. If a service is not in the catalog, add its public HTTPS MCP server through Composio Custom MCP (or use its API through a suitable Composio custom toolkit) and then connect that toolkit. Availability, auth method, scopes, rate limits, and provider charges depend on the toolkit and provider.

## Security

- Never place `COMPOSIO_API_KEY` in Android resources, browser code, prompts, logs, or committed secrets.
- Keep Composio sessions scoped to the signed-in app user; do not reuse a shared identity across unrelated users.
- Use least-privilege scopes and require explicit approval before sending, publishing, editing, deleting, purchasing, or otherwise causing external side effects.
- A redirect URL is not proof of connection. Only ACTIVE status returned by Composio is proof.
- The Composio session is created with Instant tools disabled to avoid silently opting into metered Instant actions.
