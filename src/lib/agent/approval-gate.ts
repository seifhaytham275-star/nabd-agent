import { db, newId } from "@/lib/db";

export async function queueApproval(input: { title: string; description: string; tool_name: string; payload: Record<string, unknown> }) {
  const client = await db();
  const id = newId();
  await client.execute({
    sql: "INSERT INTO approvals (id,title,description,tool_name,payload,status,created_at) VALUES (?,?,?,?,?,'pending',?)",
    args: [id, input.title, input.description, input.tool_name, JSON.stringify(input.payload), new Date().toISOString()]
  });
  return { ...input, id, status: "pending" as const, created_at: new Date().toISOString() };
}

// This executor intentionally supports only local task creation.
// External actions stay pending until an explicit integration is implemented and reviewed.
export async function decideApproval(id: string, decision: "approved" | "rejected") {
  const client = await db();
  const found = await client.execute({ sql: "SELECT * FROM approvals WHERE id=? AND status='pending'", args: [id] });
  const item = found.rows[0];
  if (!item) throw new Error("Approval not found or already handled.");
  if (decision === "approved") {
    if (item.tool_name === "add_task") {
      const payload = JSON.parse(String(item.payload)) as { title?: string };
      const title = String(payload.title || "").trim().slice(0, 240);
      if (!title) throw new Error("Invalid task payload.");
      await client.execute({ sql: "INSERT INTO tasks (id,title,done,created_at) VALUES (?,?,0,?)", args: [newId(), title, new Date().toISOString()] });
    } else {
      throw new Error("This external integration is not configured. No external action was executed.");
    }
  }
  await client.execute({ sql: "UPDATE approvals SET status=? WHERE id=?", args: [decision, id] });
  return { id, status: decision };
}
