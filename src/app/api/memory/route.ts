import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { db, newId } from "@/lib/db";
export const runtime = "nodejs";
export async function GET() {
  try { await requireSession(); const client = await db(); const result = await client.execute("SELECT * FROM memories ORDER BY created_at DESC"); return NextResponse.json({ memories: result.rows }); }
  catch (error) {
    const message = error instanceof Error ? error.message : "Could not load memories.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHORIZED" ? 401 : 503 });
  }
}
export async function POST(request: Request) {
  try {
    await requireSession();
    const body = await request.json();
    if (typeof body.content !== "string" || !body.content.trim() || body.content.length > 1000) return NextResponse.json({ error: "Memory must be 1–1000 characters." }, { status: 400 });
    const client = await db(); const id = newId();
    await client.execute({ sql: "INSERT INTO memories (id,content,created_at) VALUES (?,?,?)", args: [id, body.content.trim(), new Date().toISOString()] });
    return NextResponse.json({ id, content: body.content.trim() });
  } catch { return NextResponse.json({ error: "Could not save memory." }, { status: 500 }); }
}