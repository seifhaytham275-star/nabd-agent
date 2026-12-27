import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { googleAuthUrl, googleConfigured } from "@/lib/google";
export const runtime="nodejs";
export async function POST(){
  try{
    await requireSession();
    if(!googleConfigured())return NextResponse.json({error:"Google OAuth is not configured."},{status:503});
    const state=randomBytes(32).toString("hex");
    const client=await db();
    await client.execute({sql:"DELETE FROM oauth_states WHERE expires_at < ?",args:[new Date().toISOString()]});
    await client.execute({sql:"INSERT INTO oauth_states(state,expires_at) VALUES(?,?)",args:[state,new Date(Date.now()+10*60*1000).toISOString()]});
    return NextResponse.json({url:googleAuthUrl(state)});
  }catch(error){const message=error instanceof Error?error.message:"OAuth start failed";return NextResponse.json({error:message},{status:message==="UNAUTHORIZED"?401:503});}
}
