const COMPOSIO_BASE = "https://backend.composio.dev/api/v3.1";

export type ComposioToolkit = {
  name?: string;
  slug: string;
  enabled?: boolean;
  is_no_auth?: boolean;
  meta?: { logo?: string; description?: string; isNoAuth?: boolean };
  connected_account?: { id?: string; status?: string; created_at?: string };
};

function apiKey() {
  const key = process.env.COMPOSIO_API_KEY;
  if (!key) throw new Error("COMPOSIO_NOT_CONFIGURED");
  return key;
}

export async function composioRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${COMPOSIO_BASE}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "x-api-key": apiKey(),
      "Content-Type": "application/json",
      Accept: "application/json",
      ...init.headers
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof payload?.message === "string" ? payload.message : typeof payload?.error === "string" ? payload.error : "Composio request failed.";
    throw new Error(`COMPOSIO_HTTP_${response.status}: ${detail.slice(0, 240)}`);
  }
  return payload as T;
}

export async function createComposioSession() {
  const result = await composioRequest<{ session_id: string }>("/tool_router/session", {
    method: "POST",
    body: JSON.stringify({
      user_id: process.env.COMPOSIO_USER_ID || "nabd-agent-primary",
      instant: false,
      manage_connections: { enable: true, enable_wait_for_connections: false, enable_connection_removal: true },
      search: { enable: true },
      execute: { enable_multi_execute: true },
      proxy_execute: { enable: true },
      workbench: { enable: false }
    })
  });
  if (!result.session_id) throw new Error("Composio did not return a session ID.");
  return result.session_id;
}

export function composioPublicError(error: unknown) {
  const message = error instanceof Error ? error.message : "Integration request failed.";
  if (message === "COMPOSIO_NOT_CONFIGURED") return { error: "Composio is not configured. Add COMPOSIO_API_KEY to the server environment.", status: 503 };
  if (message.startsWith("COMPOSIO_HTTP_")) {
    const status = Number(message.match(/^COMPOSIO_HTTP_(\d+)/)?.[1] || 502);
    return { error: message.replace(/^COMPOSIO_HTTP_\d+:\s*/, ""), status: status >= 400 && status < 600 ? status : 502 };
  }
  return { error: message, status: 500 };
}
