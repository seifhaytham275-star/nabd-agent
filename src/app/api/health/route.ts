import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { listIntegrationAdapters } from "@/lib/integrations/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  let database = "not_configured";
  try {
    const client = await db();
    await client.execute("SELECT 1");
    database = "connected";
  } catch (error) {
    database = error instanceof Error && error.message.includes("not configured")
      ? "not_configured"
      : "unavailable";
  }

  const aiProvider = (process.env.AI_PROVIDER || "auto").toLowerCase();
  const aiConfigured = aiProvider === "auto"
    ? Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY)
    : aiProvider === "gemini" ? Boolean(process.env.GEMINI_API_KEY)
    : aiProvider === "groq" ? Boolean(process.env.GROQ_API_KEY)
    : aiProvider === "openrouter" ? Boolean(process.env.OPENROUTER_API_KEY)
    : false;

  return NextResponse.json({
    status: database === "connected" && aiConfigured ? "ready" : "setup_required",
    database,
    ai: aiConfigured ? "configured" : "missing_key",
    integrations: listIntegrationAdapters().map(({ id, configured }) => ({ id, configured }))
  }, { status: database === "connected" ? 200 : 503 });
}
