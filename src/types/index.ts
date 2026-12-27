export type ChatRole = "user" | "assistant";
export type ChatMessage = { id: string; role: ChatRole; content: string; created_at?: string };
export type Approval = {
  id: string; title: string; description: string; tool_name: string;
  payload: Record<string, unknown>; status: "pending" | "approved" | "rejected";
  created_at: string;
};
export type Task = { id: string; title: string; done: number; created_at: string };
export type AgentResult = { reply: string; approval?: Omit<Approval, "id" | "status" | "created_at"> };
