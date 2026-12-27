import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { webSearch } from "@/lib/agent/tools";

export const runtime = "nodejs";
export const maxDuration = 30;

type CseItem = { title?: string; link?: string; image?: { thumbnailLink?: string; contextLink?: string; width?: number; height?: number } };

export async function POST(request: Request) {
  try {
    await requireSession();
    const body = await request.json();
    const query = typeof body.query === "string" ? body.query.trim().slice(0, 300) : "";
    const mode = body.mode === "images" ? "images" : "web";
    if (!query) return NextResponse.json({ error: "Enter a search query." }, { status: 400 });

    if (mode === "images") {
      const key = process.env.GOOGLE_CSE_API_KEY;
      const cx = process.env.GOOGLE_CSE_ID;
      if (!key || !cx) return NextResponse.json({ error: "Image search is not configured. Add GOOGLE_CSE_API_KEY and GOOGLE_CSE_ID." }, { status: 503 });
      const url = new URL("https://www.googleapis.com/customsearch/v1");
      url.searchParams.set("key", key);
      url.searchParams.set("cx", cx);
      url.searchParams.set("q", query);
      url.searchParams.set("searchType", "image");
      url.searchParams.set("num", "10");
      url.searchParams.set("safe", "active");
      const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!response.ok) return NextResponse.json({ error: "Image provider request failed." }, { status: 502 });
      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items as CseItem[] : [];
      const images = items.map((item) => ({
        title: String(item.title || "Image").slice(0, 180),
        imageUrl: item.link,
        thumbnailUrl: item.image?.thumbnailLink || item.link,
        sourceUrl: item.image?.contextLink || item.link,
        width: item.image?.width || null,
        height: item.image?.height || null
      })).filter((item) => typeof item.imageUrl === "string" && /^https:\/\//.test(item.imageUrl));
      return NextResponse.json({ mode, query, images });
    }

    const results = await webSearch(query);
    return NextResponse.json({ mode, query, results });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Research request failed.";
    const unauthorized = message === "UNAUTHORIZED";
    return NextResponse.json({ error: unauthorized ? "Please sign in again." : message }, { status: unauthorized ? 401 : 500 });
  }
}
