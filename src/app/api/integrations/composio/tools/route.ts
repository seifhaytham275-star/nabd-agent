import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { createComposioSession, searchComposioTools, composioPublicError } from "@/lib/integrations/composio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireSession();
    const body = await request.json().catch(() => ({}));
    const query = typeof body.query === "string" ? body.query.trim() : "";
    if (query.length < 3) return NextResponse.json({ error: "Describe what you want the connected app to do." }, { status: 400 });
    const sessionId = await createComposioSession();
    const result = await searchComposioTools(sessionId, query);
    if (result.success === false) return NextResponse.json({ error: result.error || "Composio tool search failed." }, { status: 502 });
    return NextResponse.json({
      ok: true,
      query,
      results: result.results || [],
      toolSchemas: result.tool_schemas || {},
      connections: result.toolkit_connection_statuses || [],
      guidance: result.next_steps_guidance || []
    });
  } catch (error) {
    const result = composioPublicError(error);
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
}
