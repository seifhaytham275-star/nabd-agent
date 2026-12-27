import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

const COOKIE = "nabd_session";
function sign(value: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters.");
  return createHmac("sha256", secret).update(value).digest("hex");
}
export function createSession() {
  const value = `${Date.now()}.${crypto.randomUUID()}`;
  return `${value}.${sign(value)}`;
}
export function validSession(token?: string) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const value = `${parts[0]}.${parts[1]}`;
  const expected = sign(value);
  const actual = parts[2];
  return actual.length === expected.length && timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
    && Number.isFinite(Number(parts[0])) && Date.now() - Number(parts[0]) < 1000 * 60 * 60 * 24 * 14;
}
export async function requireSession() {
  const [store, requestHeaders] = await Promise.all([cookies(), headers()]);
  const bearer = requestHeaders.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!validSession(bearer || store.get(COOKIE)?.value)) throw new Error("UNAUTHORIZED");
}
export const sessionCookieName = COOKIE;
