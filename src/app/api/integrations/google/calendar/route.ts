import {NextResponse} from "next/server";import {requireSession} from "@/lib/auth";import {googleAccessToken} from "@/lib/google";export const runtime="nodejs";export async function GET(){try{await requireSession();const token=await googleAccessToken();const now=new Date();const end=new Date(now.getTime()+7*86400000);const url=new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");url.searchParams.set("timeMin",now.toISOString());url.searchParams.set("timeMax",end.toISOString());url.searchParams.set("singleEvents","true");url.searchParams.set("orderBy","startTime");url.searchParams.set("maxResults","20");const r=await fetch(url,{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error?.message||"Calendar request failed");return NextResponse.json({events:(d.items||[]).map((e:{id:string,summary?:string,start?:{dateTime?:string,date?:string},end?:{dateTime?:string,date?:string},htmlLink?:string})=>({id:e.id,title:e.summary||"Untitled event",start:e.start?.dateTime||e.start?.date||"",end:e.end?.dateTime||e.end?.date||"",url:e.htmlLink||""}))});}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Calendar unavailable"},{status:400});}}

export async function POST(request:Request){
  try{
    await requireSession();
    const body=await request.json();
    if(typeof body.title!=="string"||!body.title.trim()||typeof body.start!=="string"||typeof body.end!=="string")return NextResponse.json({error:"Title, start and end are required."},{status:400});
    const start=new Date(body.start),end=new Date(body.end);
    if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<=start)return NextResponse.json({error:"Invalid event date range."},{status:400});
    const token=await googleAccessToken();
    const response=await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events",{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({summary:body.title.trim().slice(0,200),start:{dateTime:start.toISOString()},end:{dateTime:end.toISOString()}}),cache:"no-store"});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error?.message||"Calendar event creation failed.");
    return NextResponse.json({created:true,id:data.id,title:data.summary,url:data.htmlLink});
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Calendar event creation failed."},{status:400});}
}
