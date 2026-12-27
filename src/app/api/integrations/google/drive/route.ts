import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { googleAccessToken } from "@/lib/google";
export const runtime = "nodejs";
export async function GET() {
  try {
    await requireSession();
    const token = await googleAccessToken();
    const url = new URL("https://www.googleapis.com/drive/v3/files");
    url.searchParams.set("pageSize", "20");
    url.searchParams.set("orderBy", "modifiedTime desc");
    url.searchParams.set("fields", "files(id,name,mimeType,modifiedTime,webViewLink)");
    url.searchParams.set("q", "trashed=false");
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "Drive request failed.");
    return NextResponse.json({ files: data.files || [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Drive unavailable." }, { status: 400 });
  }
}
