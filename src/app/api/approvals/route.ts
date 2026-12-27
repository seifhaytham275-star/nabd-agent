import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { decideApproval } from "@/lib/agent/approval-gate";
import { approvalSchema } from "@/lib/validation";
export const runtime = "nodejs";
export async function GET() {
  try { await requireSession(); const client = await db(); const result = await client.execute("SELECT * FROM approvals WHERE status='pending' ORDER BY created_at DESC"); return NextResponse.json({ approvals: result.rows.map(r => ({ ...r, payload: JSON.parse(String(r.payload)) })) }); }
  catch (error) {
    const message = error instanceof Error ? error.message : "Could not load approvals.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHORIZED" ? 401 : 503 });
  }
}
export async function POST(request: Request) {
  try {
    await requireSession();
    const parsed = approvalSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid approval request." }, { status: 400 });
    const result = await decideApproval(parsed.data.id, parsed.data.decision);
    return NextResponse.json(result);
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Approval failed." }, { status: 400 }); }
}