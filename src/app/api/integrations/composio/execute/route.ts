import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { db, newId } from "@/lib/db";
import { createComposioSession, executeComposioTool, isPotentiallyMutatingTool, composioPublicError } from "@/lib/integrations/composio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request) {
  try {
    await requireSession();
    const body = await request.json().catch(() => ({}));
    const toolSlug = typeof body.toolSlug === "string" ? body.toolSlug.trim().toUpperCase() : "";
    const agent = typeof body.agent === "string" ? body.agent.trim().toUpperCase() : "JARVIS";
    const args = body.arguments && typeof body.arguments === "object" && !Array.isArray(body.arguments)
      ? body.arguments as Record<string, unknown> : {};
    const confirm = body.confirm === true;
    if (!/^[A-Z0-9][A-Z0-9_]{2,119}$/.test(toolSlug)) {
      return NextResponse.json({ error: "A valid Composio tool slug is required." }, { status: 400 });
    }
    const allowedAgents = ["JARVIS", "KAREN", "DUM-E", "VISION", "FRIDAY", "EDITH"];
    if (!allowedAgents.includes(agent)) return NextResponse.json({ error: "Unknown AURA TEAM agent." }, { status: 400 });
    const requiresApproval = isPotentiallyMutatingTool(toolSlug);
    if (requiresApproval && !confirm) {
      return NextResponse.json({
        requiresApproval: true,
        error: "This tool may change or send data in an external service. Review its arguments and confirm before execution."
      }, { status: 409 });
    }
    const sessionId = await createComposioSession();
    const result = await executeComposioTool(sessionId, toolSlug, args);
    const status = result.result_type === "completed" ? "completed" : "failed";
    const client = await db();
    await client.execute({
      sql: "INSERT INTO composio_tool_runs (id,agent,tool_slug,status,log_id,result_json,created_at) VALUES (?,?,?,?,?,?,?)",
      args: [newId(), agent, toolSlug, status, result.log_id || null, JSON.stringify(result.data ?? result.error ?? null).slice(0, 20000), new Date().toISOString()]
    });
    if (status !== "completed") {
      return NextResponse.json({ ok: false, status, error: result.error || "Composio tool execution did not complete.", logId: result.log_id || null }, { status: 502 });
    }
    return NextResponse.json({ ok: true, status, data: result.data ?? null, logId: result.log_id || null, approvalConfirmed: requiresApproval });
  } catch (error) {
    const result = composioPublicError(error);
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
}
