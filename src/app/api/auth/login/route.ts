import { NextResponse } from "next/server";
import { createSession, sessionCookieName } from "@/lib/auth";
import { z } from "zod";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const parsed = z.object({ password: z.string().min(1).max(500) }).safeParse(body);
  if (!parsed.success || !process.env.APP_PASSWORD || parsed.data.password !== process.env.APP_PASSWORD) {
    return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  }
  const token = createSession();
  const response = NextResponse.json({ ok: true, token, expiresIn: 60 * 60 * 24 * 14 });
  response.cookies.set(sessionCookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 14 });
  return response;
}
