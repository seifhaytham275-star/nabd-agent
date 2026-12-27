import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
import { exchangeGoogleCode } from "@/lib/google";
export const runtime="nodejs";
function finish(status:string){return NextResponse.redirect(new URL(`nabd://oauth/google?status=${encodeURIComponent(status)}`));}
export async function GET(request:NextRequest){
  const state=request.nextUrl.searchParams.get("state");
  const code=request.nextUrl.searchParams.get("code");
  const error=request.nextUrl.searchParams.get("error");
  try{
    if(!state)return finish("state_error");
    const client=await db();
    const found=await client.execute({sql:"SELECT state FROM oauth_states WHERE state=? AND expires_at>?",args:[state,new Date().toISOString()]});
    await client.execute({sql:"DELETE FROM oauth_states WHERE state=?",args:[state]});
    if(!found.rows.length)return finish("state_error");
    if(error)return finish("denied");
    if(!code)return finish("missing_code");
    await exchangeGoogleCode(code);
    return finish("connected");
  }catch{return finish("error");}
}
