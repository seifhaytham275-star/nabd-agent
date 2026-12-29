import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { composioRequest, createComposioSession, composioPublicError, type ComposioToolkit } from "@/lib/integrations/composio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireSession();
    const sessionId = await createComposioSession();
    const url = new URL(request.url);
    const search = url.searchParams.get("search")?.trim();
    const connectedOnly = url.searchParams.get("connected") === "1";
    const params = new URLSearchParams({ limit: "30" });
    if (search) params.set("search", search);
    if (connectedOnly) params.set("is_connected", "true");
    const result = await composioRequest<{ items?: ComposioToolkit[]; next_cursor?: string; total_items?: number }>(
      `/tool_router/session/${encodeURIComponent(sessionId)}/toolkits?${params.toString()}`
    );
    const items = (result.items || []).map((item) => ({
      name: item.name || item.slug,
      slug: item.slug,
      description: item.meta?.description || "",
      logo: item.meta?.logo || null,
      connected: Boolean(item.connected_account && item.connected_account.status?.toUpperCase() === "ACTIVE"),
      status: item.connected_account?.status || null,
      noAuthRequired: Boolean(item.is_no_auth || item.meta?.isNoAuth)
    }));
    return NextResponse.json({ configured: true, items, nextCursor: result.next_cursor || null, total: result.total_items ?? items.length });
  } catch (error) {
    const result = composioPublicError(error);
    return NextResponse.json({ error: result.error, configured: result.status !== 503 }, { status: result.status });
  }
}

export async function POST(request: Request) {
  try {
    await requireSession();
    const body = await request.json().catch(() => ({}));
    const toolkit = typeof body.toolkit === "string" ? body.toolkit.trim().toLowerCase() : "";
    if (!/^[a-z0-9][a-z0-9_]{1,80}$/.test(toolkit)) {
      return NextResponse.json({ error: "Enter the exact Composio toolkit slug." }, { status: 400 });
    }
    const sessionId = await createComposioSession();
    const appUrl = (process.env.APP_URL || new URL(request.url).origin).replace(/\/$/, "");
    const result = await composioRequest<{ redirect_url?: string; connected_account_id?: string; link_token?: string }>(
      `/tool_router/session/${encodeURIComponent(sessionId)}/link`,
      {
        method: "POST",
        body: JSON.stringify({
          toolkit,
          callback_url: `${appUrl}/?composio=connected`
        })
      }
    );
    if (!result.redirect_url) throw new Error("Composio did not return an authorization link.");
    return NextResponse.json({ ok: true, toolkit, redirectUrl: result.redirect_url });
  } catch (error) {
    const result = composioPublicError(error);
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
}
