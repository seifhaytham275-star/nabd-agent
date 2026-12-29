import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { db, newId } from "@/lib/db";
import { generateAgentResult } from "@/lib/ai/provider";
import { addTask } from "@/lib/agent/tools";
import { queueApproval } from "@/lib/agent/approval-gate";

export const runtime = "nodejs";
export const maxDuration = 300;

const agents = [
  { name: "JARVIS", role: "Chief AI assistant and team coordinator", focus: "priorities, delegation, dependencies, decisions and final synthesis" },
  { name: "KAREN", role: "Operations and organization", focus: "scheduling, task organization, deadlines and workflows" },
  { name: "DUM-E", role: "Technical assistant", focus: "programming, debugging, implementation and technical delivery" },
  { name: "VISION", role: "Education and study", focus: "learning, lesson explanations, study plans and source-grounded knowledge" },
  { name: "FRIDAY", role: "Research and analysis", focus: "evidence, research, comparisons, documents and options" },
  { name: "EDITH", role: "Intelligence and quality", focus: "verification, risks, testing, security and quality review" }
] as const;

async function save(client: Awaited<ReturnType<typeof db>>, room: "team" | "hq", role: string, content: string) {
  const createdAt = new Date().toISOString();
  const id = newId();
  await client.execute({
    sql: "INSERT INTO meeting_messages (id,room,role,content,created_at) VALUES (?,?,?,?,?)",
    args: [id, room, role, content, createdAt]
  });
  return { id, room, role, content, created_at: createdAt };
}

export async function GET(request: Request) {
  try {
    await requireSession();
    const room = new URL(request.url).searchParams.get("room") === "hq" ? "hq" : "team";
    const client = await db();
    const result = await client.execute({
      sql: "SELECT id,room,role,content,created_at FROM meeting_messages WHERE room=? ORDER BY created_at DESC LIMIT 100",
      args: [room]
    });
    return NextResponse.json({ room, messages: [...result.rows].reverse() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error.";
    return NextResponse.json({ error: message === "UNAUTHORIZED" ? "Please sign in again." : message }, { status: message === "UNAUTHORIZED" ? 401 : 500 });
  }
}

export async function POST(request: Request) {
  try {
    await requireSession();
    const body = await request.json() as { room?: string; mode?: string; message?: string };
    const room = body.room === "hq" ? "hq" : "team";
    const mode = body.mode === "weekly" ? "weekly" : body.mode === "hq_plan" ? "hq_plan" : "message";
    const message = String(body.message || "").trim().slice(0, 4000);
    if (mode === "message" && !message) return NextResponse.json({ error: "Message is required." }, { status: 400 });
    const client = await db();
    const saved: Array<{id:string;room:string;role:string;content:string;created_at:string}> = [];
    if (mode === "message") saved.push(await save(client, room, "You", message));
    if (mode === "weekly") saved.push(await save(client, "team", "SYSTEM", "THURSDAY TEAM MEETING · six agents · one-minute speaking slot each · six minutes total"));
    if (mode === "hq_plan") saved.push(await save(client, "hq", "SYSTEM", "AGENTS HQ · private agent-only planning session"));

    const recent = await client.execute({
      sql: "SELECT role,content FROM meeting_messages WHERE room=? ORDER BY created_at DESC LIMIT 30",
      args: [room]
    });
    let context = [...recent.rows].reverse().map(row => String(row.role) + ": " + String(row.content)).join("\n");
    const instruction = mode === "weekly"
      ? "Give your weekly status: progress, one blocker or risk, and one concrete next action. This is your one-minute speaking slot. Never pretend work was completed."
      : mode === "hq_plan"
        ? "Join the private agent-only planning huddle. Review earlier contributions, challenge weak assumptions respectfully, identify dependencies, and add one actionable proposal. Do not claim external actions were executed."
        : "The user posted in the shared AURA TEAM group: " + message + ". Reply as your specialist agent, stay concise, and do not repeat other agents.";

    for (let index = 0; index < agents.length; index++) {
      const agent = agents[index];
      const prompt = [
        "You are " + agent.name + ", " + agent.role + ", one of six distinct AURA TEAM agents.",
        "Your specialist responsibility: " + agent.focus + ".",
        "Room: " + (room === "team" ? "shared group with the user" : "private AGENTS HQ; the user is not a participant here") + ".",
        "Speak only from your specialist perspective. Label suggestions vs verified facts. Do not claim tasks or external actions happened unless confirmed. External actions require user approval.",
        "Language: Egyptian Arabic unless the user writes in English.",
        "Previous room discussion:\n" + context,
        "Instruction: " + instruction,
        mode === "weekly" ? "Your speaking slot is minute " + (index + 1) + " of 6. Keep it brief." : ""
      ].join("\n");
      const result = await generateAgentResult(prompt);
      let contribution = result.reply;
      if (mode === "hq_plan" && result.approval?.tool_name === "add_task") {
        const title = String(result.approval.payload.title || "").trim();
        if (title) {
          const task = await addTask(title);
          contribution += "\n\nInternal task added: " + task.title;
        }
      } else if (result.approval) {
        await queueApproval(result.approval);
        contribution += "\n\n[External action queued for your approval.]";
      }
      const entry = await save(client, room, agent.name, contribution);
      saved.push(entry);
      context += "\n" + agent.name + ": " + contribution;
    }

    if (mode === "hq_plan") {
      const discussion = saved.filter(item => agents.some(agent => agent.name === item.role))
        .map(item => item.role + ": " + item.content).join("\n\n");
      const final = await generateAgentResult("You are JARVIS, coordinator of AURA TEAM. Synthesize this private agent-only discussion into a practical plan with priorities, dependencies, owners and next actions. Separate recommendations from confirmed work. Never claim execution.\n\n" + discussion);
      saved.push(await save(client, "hq", "JARVIS · HQ SUMMARY", final.reply));
    }
    return NextResponse.json({
      room, mode, messages: saved,
      schedule: { day: "Thursday", time: "09:00", timezone: "Africa/Cairo", durationMinutes: 6, agentSlotsMinutes: 1 }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error.";
    return NextResponse.json({ error: message === "UNAUTHORIZED" ? "Please sign in again." : message }, { status: message === "UNAUTHORIZED" ? 401 : 500 });
  }
}
