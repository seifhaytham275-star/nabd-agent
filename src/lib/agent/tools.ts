import { db, newId } from "@/lib/db";

export async function addTask(title: string) {
  const client = await db();
  const id = newId();
  await client.execute({ sql: "INSERT INTO tasks (id,title,done,created_at) VALUES (?,?,0,?)", args: [id, title, new Date().toISOString()] });
  return { id, title };
}
export async function listTasks() {
  const client = await db();
  const result = await client.execute("SELECT id,title,done,created_at FROM tasks ORDER BY created_at DESC LIMIT 100");
  return result.rows;
}
export async function webSearch(query: string) {
  const key = process.env.TAVILY_API_KEY;
  if (key) {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: key, query, max_results: 5 }), cache: "no-store"
    });
    if (!response.ok) throw new Error("Search provider returned an error.");
    const data = await response.json();
    return (data.results || []).map((r: { title: string; url: string; content: string }) => ({ title: r.title, url: r.url, snippet: r.content }));
  }
  const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; NabdAgent/1.0)" }, cache: "no-store"
  });
  if (!response.ok) throw new Error("Web search is temporarily unavailable.");
  const html = await response.text();
  const matches = [...html.matchAll(/<a rel="nofollow" class="result__a" href="([^"]+)"[^>]*>(.*?)<\/a>[\s\S]*?<a class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g)].slice(0, 5);
  return matches.map(m => ({ url: m[1], title: m[2].replace(/<[^>]+>/g, ""), snippet: m[3].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&") }));
}
