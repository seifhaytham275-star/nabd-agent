import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { db, newId } from "@/lib/db";
import { taskSchema } from "@/lib/validation";
export const runtime = "nodejs";
export async function GET() {
  try { await requireSession(); const client = await db(); const result = await client.execute("SELECT * FROM tasks ORDER BY created_at DESC"); return NextResponse.json({ tasks: result.rows }); }
  catch (error) {
    const message = error instanceof Error ? error.message : "Could not load tasks.";
    return NextResponse.json({ error: message }, { status: message === "UNAUTHORIZED" ? 401 : 503 });
  }
}
export async function POST(request: Request) {
  try {
    await requireSession();
    const parsed = taskSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid task." }, { status: 400 });
    const client = await db(); const id = newId();
    await client.execute({ sql: "INSERT INTO tasks (id,title,done,created_at) VALUES (?,?,0,?)", args: [id, parsed.data.title, new Date().toISOString()] });
    return NextResponse.json({ id, title: parsed.data.title });
  } catch { return NextResponse.json({ error: "Could not create task." }, { status: 500 }); }
}
export async function PATCH(request: Request) {
  try {
    await requireSession();
    const body = await request.json();
    if (typeof body.id !== "string" || typeof body.done !== "boolean") return NextResponse.json({ error: "Invalid task update." }, { status: 400 });
    const client = await db();
    await client.execute({ sql: "UPDATE tasks SET done=? WHERE id=?", args: [body.done ? 1 : 0, body.id] });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Could not update task." }, { status: 500 }); }
}