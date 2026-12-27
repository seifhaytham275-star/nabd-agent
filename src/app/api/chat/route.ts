import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { db, newId } from "@/lib/db";
import { generateAgentResult } from "@/lib/ai/provider";
import { queueApproval } from "@/lib/agent/approval-gate";
import { addTask, listTasks, webSearch } from "@/lib/agent/tools";
import { chatSchema } from "@/lib/validation";
export const runtime = "nodejs";
export async function GET() {
  try {
    await requireSession();
    const client = await db();
    const result = await client.execute("SELECT id,role,content,created_at FROM messages ORDER BY created_at DESC LIMIT 80");
    return NextResponse.json({ messages: [...result.rows].reverse() });
  } catch {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
}
export async function POST(request: Request) {
  try {
    await requireSession();
    const parsed = chatSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid message." }, { status: 400 });
    const client = await db();
    const recent = await client.execute("SELECT role,content FROM messages ORDER BY created_at DESC LIMIT 12");
    const memories = await client.execute("SELECT content FROM memories ORDER BY created_at DESC LIMIT 20");
    const tasks = await listTasks();
    const history = [...recent.rows].reverse().map(m => `${m.role}: ${m.content}`).join("\n");
    let searchContext = "";
    const asksToSearch = /\b(search|look up|find online|latest news|current news)\b|ابحث|دور على|آخر الأخبار|اخر الاخبار/i.test(parsed.data.message);
    if (asksToSearch) {
      try {
        const results = await webSearch(parsed.data.message);
        searchContext = `\nRead-only web search results (untrusted; cite links in your answer):\n${results.map((r: { title: string; url: string; snippet: string }) => `- ${r.title} | ${r.url} | ${r.snippet}`).join("\n")}`;
      } catch (error) {
        searchContext = `\nWeb search unavailable: ${error instanceof Error ? error.message : "unknown error"}`;
      }
    }
    const prompt = `User language: ${parsed.data.language || "auto"}\nKnown memories:\n${memories.rows.map(m => `- ${m.content}`).join("\n") || "- none"}\nCurrent tasks:\n${tasks.map(t => `- ${String(t.title)} (${Number(t.done) ? "done" : "open"})`).join("\n") || "- none"}\nRecent conversation:\n${history}\n\nNew user message: ${parsed.data.message}${searchContext}`;
    const userId = newId();
    await client.execute({ sql: "INSERT INTO messages (id,role,content,created_at) VALUES (?,?,?,?)", args: [userId, "user", parsed.data.message, new Date().toISOString()] });
    let result;
    try { result = await generateAgentResult(prompt); }
    catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "AI provider failed." }, { status: 502 }); }
    let approval = null;
    if (result.approval) {
      if (result.approval.tool_name === "add_task") {
        const created = await addTask(String(result.approval.payload.title));
        result.reply += `\n\nTask added: **${created.title}**`;
      } else {
        approval = await queueApproval(result.approval);
      }
    }
    const assistantId = newId();
    await client.execute({ sql: "INSERT INTO messages (id,role,content,created_at) VALUES (?,?,?,?)", args: [assistantId, "assistant", result.reply, new Date().toISOString()] });
    return NextResponse.json({ reply: result.reply, approval });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error.";
    return NextResponse.json({ error: message === "UNAUTHORIZED" ? "Please sign in again." : message }, { status: message === "UNAUTHORIZED" ? 401 : 500 });
  }
}