import type { AgentResult } from "@/types";

const systemPrompt = `You are Nabd, a concise personal AI assistant. Use the user's language (Arabic or English).
You may answer normally, or propose ONE tool action using this exact JSON shape:
{"reply":"short explanation","action":{"name":"add_task","title":"Task title","description":"Why this is useful","payload":{"title":"Task title"}}}
Available actions:
- add_task: create a local task (safe local action; it can execute immediately).
- create_external_action: propose an external write/send/delete operation. This MUST be queued for explicit approval and is never executed automatically.
- none: do not use an action.
Never claim an action was completed unless the app confirms it. Never invent tool results.
Return ONLY valid JSON with keys reply and optional action.`;
type ModelJson = { reply?: string; action?: { name?: string; title?: string; description?: string; payload?: Record<string, unknown> } };

async function callGemini(prompt: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is missing.");
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.35 }
    }), cache: "no-store"
  });
  if (!response.ok) throw new Error(`Gemini error ${response.status}: ${await response.text()}`);
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
}

async function callOpenAICompatible(provider: "groq" | "openrouter", prompt: string): Promise<string> {
  const isGroq = provider === "groq";
  const key = isGroq ? process.env.GROQ_API_KEY : process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error(`${isGroq ? "GROQ_API_KEY" : "OPENROUTER_API_KEY"} is missing.`);
  const model = isGroq ? (process.env.GROQ_MODEL || "llama-3.3-70b-versatile") :
    (process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free");
  const response = await fetch(isGroq ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}`, ...(isGroq ? {} : { "HTTP-Referer": process.env.APP_URL || "http://localhost:3000", "X-Title": "Nabd Agent" }) },
    body: JSON.stringify({ model, temperature: 0.35, response_format: { type: "json_object" }, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: prompt }] }),
    cache: "no-store"
  });
  if (!response.ok) throw new Error(`${provider} error ${response.status}: ${await response.text()}`);
  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}

function parseModelJson(raw: string): ModelJson {
  const cleaned = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try { return JSON.parse(cleaned) as ModelJson; }
  catch { return { reply: raw || "I couldn't parse the model response. Please try again." }; }
}

export async function generateAgentResult(prompt: string): Promise<AgentResult> {
  const configured = (process.env.AI_PROVIDER || "auto").toLowerCase();
  const provider = configured === "auto"
    ? (process.env.GEMINI_API_KEY ? "gemini" : process.env.GROQ_API_KEY ? "groq" : process.env.OPENROUTER_API_KEY ? "openrouter" : "")
    : configured;
  if (!["gemini", "groq", "openrouter"].includes(provider)) {
    throw new Error("No AI provider is configured. Add GEMINI_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY in Vercel Environment Variables.");
  }
  const raw = provider === "groq" ? await callOpenAICompatible("groq", prompt) :
    provider === "openrouter" ? await callOpenAICompatible("openrouter", prompt) :
    await callGemini(prompt);
  const parsed = parseModelJson(raw);
  const reply = typeof parsed.reply === "string" && parsed.reply.trim() ? parsed.reply.trim() : "I’m ready. What should we work on?";
  const action = parsed.action;
  if (!action?.name) return { reply };
  if (action.name === "add_task") {
    const title = String(action.payload?.title || action.title || "").slice(0, 240).trim();
    if (!title) return { reply };
    return { reply, approval: { title, description: "Create a task in your private Nabd task list.", tool_name: "add_task", payload: { title } } };
  }
  if (action.name === "create_external_action") {
    return { reply, approval: {
      title: String(action.title || "External action").slice(0, 160),
      description: String(action.description || "The assistant is requesting permission for an external action.").slice(0, 1000),
      tool_name: "external_action",
      payload: action.payload || {}
    }};
  }
  return { reply };
}
