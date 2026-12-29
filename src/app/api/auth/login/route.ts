import { NextResponse } from "next/server";
import { createSession, sessionCookieName } from "@/lib/auth";
export const runtime = "nodejs";

// Native APK session bootstrap. No user password is requested or stored.
export async function POST() {
  const token = createSession();
  const response = NextResponse.json({ ok: true, token, expiresIn: 60 * 60 * 24 * 14 });
  response.cookies.set(sessionCookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 14 });
  return response;
}
