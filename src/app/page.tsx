"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowUp, Check, Languages, ListTodo, LockKeyhole, LogOut, Mic, Moon, Plus, ShieldCheck, Sparkles, Sun, X, Phone, PhoneOff, Mail, CalendarDays, Link2 } from "lucide-react";
import type { Approval, ChatMessage, Task } from "@/types";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  start: () => void;
  stop: () => void;
  continuous: boolean;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export default function Home() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [language, setLanguage] = useState<"en" | "ar">("en");
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [showTasks, setShowTasks] = useState(false);
  const [taskDraft, setTaskDraft] = useState("");
  const [memoryDraft, setMemoryDraft] = useState("");
  const [memories, setMemories] = useState<{ id: string; content: string }[]>([]);
  const [dark, setDark] = useState(true);
  const [voiceCall, setVoiceCall] = useState(false);
  const [googleStatus, setGoogleStatus] = useState<{configured:boolean;connected:boolean;account:string|null}>({configured:false,connected:false,account:null});
  const [gmailMessages, setGmailMessages] = useState<{id:string;from:string;subject:string;snippet:string;date:string}[]>([]);
  const [googleError, setGoogleError] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceCallRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);
  const rtl = language === "ar";
  const greeting = useMemo(() => rtl ? "أهلاً، أنا نبض." : "Hello. I'm Nabd.", [rtl]);

  async function refresh() {
    const [a, t, mem, chat] = await Promise.all([fetch("/api/approvals"), fetch("/api/tasks"), fetch("/api/memory"), fetch("/api/chat")]);
    if (a.ok) setApprovals((await a.json()).approvals);
    if (t.ok) setTasks((await t.json()).tasks);
    if (mem.ok) setMemories((await mem.json()).memories);
    if (chat.ok) setMessages((await chat.json()).messages);
    const gs = await fetch("/api/integrations/google"); if (gs.ok) { const status=await gs.json(); setGoogleStatus(status); if(status.connected){const gm=await fetch("/api/integrations/google/gmail");if(gm.ok)setGmailMessages((await gm.json()).messages||[]);}}
  }
  useEffect(() => { fetch("/api/approvals").then(r => { if (r.ok) { setAuthed(true); refresh(); } else setAuthed(false); }).catch(() => setAuthed(false)); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, approvals]);
  useEffect(() => { const params=new URLSearchParams(window.location.search); const result=params.get("google"); if(result){setGoogleError(result==="connected"?"Google account connected successfully.":`Google connection: ${result}`);window.history.replaceState({},"",window.location.pathname);refresh();}}, []);
  async function login(e: React.FormEvent) {
    e.preventDefault(); setLoginError("");
    const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (!response.ok) { setLoginError("Password not accepted."); return; }
    setAuthed(true); setPassword(""); refresh();
  }
  async function logout() { await fetch("/api/auth/logout", { method: "POST" }); setAuthed(false); setMessages([]); }
  async function send(text = input) {
    const value = text.trim(); if (!value || busy) return;
    setMessages(m => [...m, { id: crypto.randomUUID(), role: "user", content: value }]); setInput(""); setBusy(true);
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: value, language }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed.");
      setMessages(m => [...m, { id: crypto.randomUUID(), role: "assistant", content: data.reply }]);
      if (voiceCall && "speechSynthesis" in window) { window.speechSynthesis.cancel(); const utterance=new SpeechSynthesisUtterance(data.reply); utterance.lang=rtl?"ar-EG":"en-US"; window.speechSynthesis.speak(utterance); }
      if (data.approval) setApprovals(a => [data.approval, ...a]);
      refresh();
    } catch (error) { setMessages(m => [...m, { id: crypto.randomUUID(), role: "assistant", content: `Error: ${error instanceof Error ? error.message : "Request failed."}` }]); }
    finally { setBusy(false); }
  }
  async function decide(id: string, decision: "approved" | "rejected") {
    const response = await fetch("/api/approvals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, decision }) });
    const data = await response.json();
    if (!response.ok) { alert(data.error || "Could not process approval."); return; }
    setApprovals(a => a.filter(x => x.id !== id)); refresh();
  }
  async function addTask(e: React.FormEvent) {
    e.preventDefault(); if (!taskDraft.trim()) return;
    const response = await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: taskDraft }) });
    if (response.ok) { setTaskDraft(""); refresh(); }
  }
  async function saveMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!memoryDraft.trim()) return;
    const response = await fetch("/api/memory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: memoryDraft }) });
    if (response.ok) { setMemoryDraft(""); refresh(); }
  }
  async function toggleTask(task: Task) {
    await fetch("/api/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: task.id, done: !task.done }) }); refresh();
  }
  function stopVoiceCall() { voiceCallRef.current=false; setVoiceCall(false); recognitionRef.current?.stop(); recognitionRef.current=null; if("speechSynthesis" in window) window.speechSynthesis.cancel(); }
  function startVoiceCall() {
    const Speech = (window as Window & { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor }).SpeechRecognition || (window as Window & { webkitSpeechRecognition?: SpeechRecognitionConstructor }).webkitSpeechRecognition;
    if (!Speech) { alert(rtl ? "المتصفح لا يدعم المحادثة الصوتية المستمرة. استخدم Chrome مع الميكروفون." : "Continuous voice chat is not supported in this browser. Try Chrome with microphone permission."); return; }
    voiceCallRef.current=true; setVoiceCall(true); const recognition=new Speech(); recognition.lang=rtl?"ar-EG":"en-US"; recognition.interimResults=false; recognition.continuous=true; recognition.onresult=event=>{const last=event.results[event.results.length-1];const transcript=last?.[0]?.transcript?.trim();if(transcript)void send(transcript);}; recognition.onerror=()=>{setVoiceCall(false);recognitionRef.current=null;}; recognition.onend=()=>{if(voiceCallRef.current){try{recognition.start();}catch{setVoiceCall(false);}}}; recognitionRef.current=recognition; try{recognition.start();}catch{setVoiceCall(false);recognitionRef.current=null;}
  }
  function voice() {
    const Speech = (window as Window & { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor }).SpeechRecognition || (window as Window & { webkitSpeechRecognition?: SpeechRecognitionConstructor }).webkitSpeechRecognition;
    if (!Speech) { alert("Speech recognition is not supported in this browser. You can use your keyboard microphone."); return; }
    const recognition = new Speech(); recognition.lang = rtl ? "ar-EG" : "en-US"; recognition.interimResults = false; recognition.onresult = event => setInput(v => `${v}${v ? " " : ""}${event.results[0][0].transcript}`); recognition.start();
  }
  if (authed === null) return <main className="min-h-screen grid place-items-center text-slate-400">Loading Nabd…</main>;
  if (!authed) return <main className="min-h-screen grid place-items-center p-5"><form onSubmit={login} className="panel w-full max-w-md p-8 space-y-5 shadow-glow">
    <div className="flex items-center gap-3"><div className="rounded-2xl bg-cyan/10 p-3 text-cyan"><Activity size={26}/></div><div><h1 className="text-2xl font-semibold">Nabd Agent</h1><p className="text-sm text-slate-400">Private assistant workspace</p></div></div>
    <label className="block text-sm text-slate-300">Workspace password<input type="password" value={password} onChange={e => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-line bg-ink px-4 py-3 outline-none focus:border-cyan" autoComplete="current-password"/></label>
    {loginError && <p className="text-sm text-rose-300">{loginError}</p>}<button className="w-full rounded-xl bg-cyan py-3 font-semibold text-ink">Unlock workspace</button>
    <p className="text-xs text-slate-500">Set APP_PASSWORD and AUTH_SECRET in your server environment.</p>
  </form></main>;

  return <main className={`min-h-screen ${dark ? "bg-ink text-slate-100" : "bg-slate-100 text-slate-900"}`} dir={rtl ? "rtl" : "ltr"}>
    <div className="mx-auto flex min-h-screen max-w-[1500px]">
      <aside className="hidden w-20 shrink-0 flex-col items-center gap-5 border-r border-line/70 py-6 md:flex">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-cyan text-ink shadow-glow"><Activity size={24}/></div>
        <button title="Chat" className="rounded-xl bg-cyan/10 p-3 text-cyan"><Sparkles/></button>
        <button title="Tasks" onClick={() => setShowTasks(v => !v)} className="rounded-xl p-3 text-slate-400 hover:bg-white/5"><ListTodo/></button>
        <button title="Language" onClick={() => setLanguage(v => v === "en" ? "ar" : "en")} className="rounded-xl p-3 text-slate-400 hover:bg-white/5"><Languages/></button>
        <div className="mt-auto flex flex-col gap-4">
          <button title="Toggle theme" onClick={() => setDark(v => !v)} className="rounded-xl p-3 text-slate-400 hover:bg-white/5">{dark ? <Sun/> : <Moon/>}</button>
          <button title="Sign out" onClick={logout} className="rounded-xl p-3 text-slate-400 hover:bg-white/5"><LogOut/></button>
        </div>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line/70 px-4 py-4 md:px-8">
          <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan/10 text-cyan md:hidden"><Activity/></div><div><h1 className="font-semibold tracking-wide">NABD <span className="text-cyan">AGENT</span></h1><p className="text-xs text-slate-500">Personal intelligence workspace</p></div></div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs text-slate-400 sm:flex"><span className="h-2 w-2 rounded-full bg-emerald-400"/> Private session</span>
            <button onClick={() => setLanguage(v => v === "en" ? "ar" : "en")} className="rounded-xl border border-line px-3 py-2 text-sm hover:bg-white/5">{language === "en" ? "عربي" : "EN"}</button>
            <button onClick={() => setShowTasks(v => !v)} className="rounded-xl border border-line p-2.5 text-slate-300 hover:bg-white/5"><ListTodo size={18}/></button>
            <button onClick={logout} className="rounded-xl border border-line p-2.5 text-slate-300 hover:bg-white/5"><LogOut size={18}/></button>
          </div>
        </header>
        <div className="grid flex-1 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px]">
          <div className="flex min-h-[calc(100vh-73px)] flex-col">
            <div className="scrollbar flex-1 space-y-5 overflow-y-auto px-4 py-8 md:px-10">
              {messages.length === 0 && <div className="mx-auto mt-12 max-w-2xl text-center">
                <div className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-3xl border border-cyan/20 bg-cyan/10 text-cyan shadow-glow"><Activity size={32}/></div>
                <p className="mb-2 text-sm font-medium text-cyan">YOUR PERSONAL AI AGENT</p><h2 className="mb-3 text-3xl font-semibold md:text-4xl">{greeting}</h2><p className="mx-auto max-w-lg text-sm leading-7 text-slate-400">{rtl ? "مساعدك الشخصي الذي يتذكر السياق، ينظم مهامك، ويطلب موافقتك قبل أي إجراء خارجي." : "I remember your context, organize your work, and ask before taking external actions."}</p>
                <div className="mt-8 grid gap-3 text-start sm:grid-cols-3">
                  {(rtl ? ["رتّب مهامي لهذا الأسبوع", "لخّص فكرة أعمل عليها", "ابحث عن آخر أخبار الذكاء الاصطناعي"] : ["Organize my week", "Help me think through an idea", "Search the latest AI news"]).map(s => <button key={s} onClick={() => send(s)} className="rounded-2xl border border-line bg-panel/70 p-4 text-sm text-slate-300 transition hover:border-cyan/40 hover:bg-cyan/5">{s}</button>)}
                </div>
              </div>}
              {messages.map(m => <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}><div className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-7 md:max-w-[75%] ${m.role === "user" ? "rounded-br-md bg-cyan text-ink" : "rounded-bl-md border border-line bg-panel text-slate-200"}`}>{m.content}</div></div>)}
              {busy && <div className="flex items-center gap-2 text-sm text-slate-500"><span className="h-2 w-2 animate-pulse rounded-full bg-cyan"/>{rtl ? "نبض يفكر..." : "Nabd is thinking…"}</div>}
              {approvals.map(a => <div key={a.id} className="panel max-w-2xl border-amber-400/30 p-4 shadow-lg">
                <div className="mb-3 flex items-center gap-2 text-amber-300"><ShieldCheck size={18}/><span className="text-sm font-semibold">{rtl ? "موافقتك مطلوبة" : "Approval required"}</span></div>
                <h3 className="font-semibold">{a.title}</h3><p className="mt-1 text-sm leading-6 text-slate-400">{a.description}</p>
                <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => decide(a.id, "approved")} className="flex items-center gap-2 rounded-xl bg-cyan px-4 py-2 text-sm font-semibold text-ink"><Check size={16}/>{rtl ? "موافقة" : "Approve"}</button><button onClick={() => decide(a.id, "rejected")} className="flex items-center gap-2 rounded-xl border border-line px-4 py-2 text-sm text-slate-300"><X size={16}/>{rtl ? "رفض" : "Reject"}</button></div>
              </div>)}
              <div ref={endRef}/>
            </div>
            <div className="sticky bottom-0 border-t border-line/70 bg-ink/90 p-4 backdrop-blur-xl md:px-10 md:py-5">
              <div className="mx-auto max-w-4xl">
                <div className="flex items-end gap-2 rounded-2xl border border-line bg-panel p-2 shadow-glow focus-within:border-cyan/50">
                  <button onClick={voice} title="Voice note / dictation" className="rounded-xl p-3 text-slate-400 hover:bg-white/5 hover:text-cyan"><Mic size={19}/></button>
                  <button onClick={voiceCall ? stopVoiceCall : startVoiceCall} title={voiceCall ? "End voice conversation" : "Start voice conversation"} className={`rounded-xl p-3 ${voiceCall ? "bg-rose-500/15 text-rose-300" : "text-cyan hover:bg-cyan/10"}`}>{voiceCall ? <PhoneOff size={19}/> : <Phone size={19}/>}</button>
                  <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} rows={1} placeholder={rtl ? "اكتب رسالتك إلى نبض..." : "Message Nabd…"} className="max-h-36 min-h-12 flex-1 resize-y bg-transparent px-2 py-3 text-sm outline-none placeholder:text-slate-600"/>
                  <button disabled={busy || !input.trim()} onClick={() => send()} className="rounded-xl bg-cyan p-3 text-ink transition disabled:opacity-40"><ArrowUp size={19}/></button>
                </div>
                <p className="mt-2 text-center text-[11px] text-slate-600">{voiceCall ? (rtl ? "المحادثة الصوتية نشطة — تحدث الآن." : "Voice conversation is active — speak now.") : (rtl ? "الإجراءات الخارجية تتطلب موافقتك الصريحة." : "External actions always require your explicit approval.")}</p>
              </div>
            </div>
          </div>
          <aside className={`${showTasks ? "block" : "hidden"} border-l border-line/70 bg-[#0b1320] p-5 xl:block`}>
            <div className="mb-5 flex items-center justify-between"><div><p className="text-xs font-semibold tracking-widest text-cyan">WORKSPACE</p><h2 className="mt-1 text-lg font-semibold">{rtl ? "نظرة عامة" : "Overview"}</h2></div><Activity className="text-slate-600"/></div>
            <div className="mb-5 rounded-2xl border border-cyan/20 bg-cyan/5 p-4">
              <div className="mb-2 flex items-center gap-2 text-cyan"><Link2 size={16}/><span className="text-sm font-semibold">Connected apps</span></div>
              {googleStatus.connected ? <><p className="mb-3 truncate text-xs text-slate-400">Google · {googleStatus.account}</p><div className="mb-3 flex flex-wrap gap-2"><span className="rounded-lg bg-white/5 px-2 py-1 text-[11px]">Gmail</span><span className="rounded-lg bg-white/5 px-2 py-1 text-[11px]">Calendar</span><span className="rounded-lg bg-white/5 px-2 py-1 text-[11px]">Drive read</span></div><button onClick={async()=>{const r=await fetch('/api/integrations/google',{method:'DELETE'});if(r.ok){setGoogleStatus({configured:true,connected:false,account:null});setGmailMessages([]);}}} className="text-xs text-slate-500 underline">Disconnect Google</button></> : <><p className="mb-3 text-xs leading-5 text-slate-400">Connect Google once to enable Gmail, Calendar and Drive access. You choose permissions in Google&apos;s consent screen.</p><button disabled={!googleStatus.configured} onClick={()=>window.location.assign('/api/integrations/google/connect')} className="w-full rounded-xl bg-cyan py-2.5 text-xs font-semibold text-ink disabled:opacity-40">{googleStatus.configured ? "Connect Google account" : "Google setup required"}</button></>}
              {googleError && <p className="mt-2 text-[11px] text-slate-400">{googleError}</p>}
            </div>
            {googleStatus.connected && <div className="mb-5">
              <div className="mb-2 flex items-center justify-between"><h3 className="flex items-center gap-2 text-sm font-semibold"><Mail size={15}/> Recent Gmail</h3><button onClick={()=>fetch('/api/integrations/google/gmail').then(r=>r.json()).then(d=>setGmailMessages(d.messages||[]))} className="text-[11px] text-cyan">Refresh</button></div>
              <div className="scrollbar max-h-48 space-y-2 overflow-y-auto">{gmailMessages.map(m=><div key={m.id} className="rounded-xl border border-line/70 bg-panel/60 p-3"><p className="truncate text-xs font-medium text-slate-200">{m.subject||"(No subject)"}</p><p className="mt-1 truncate text-[10px] text-slate-500">{m.from}</p><p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-400">{m.snippet}</p></div>)}{!gmailMessages.length&&<p className="py-3 text-xs text-slate-500">No messages returned.</p>}</div>
              <button onClick={()=>fetch('/api/integrations/google/calendar').then(r=>r.json()).then(d=>alert((d.events||[]).map((e:{title:string,start:string})=>`${e.title} — ${e.start}`).join("\n")||d.error||"No upcoming events."))} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-line py-2 text-xs text-slate-300"><CalendarDays size={14}/> View next 7 days in Calendar</button>
              <button onClick={()=>fetch('/api/integrations/google/drive').then(r=>r.json()).then(d=>alert((d.files||[]).map((f:{name:string})=>f.name).join("\n")||d.error||"No Drive files found."))} className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-line py-2 text-xs text-slate-300"><Link2 size={14}/> Browse recent Drive files</button>
            </div>}
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div className="panel p-3"><p className="text-xs text-slate-500">Open tasks</p><p className="mt-1 text-2xl font-semibold">{tasks.filter(t => !t.done).length}</p></div>
              <div className="panel p-3"><p className="text-xs text-slate-500">Approvals</p><p className="mt-1 text-2xl font-semibold">{approvals.length}</p></div>
            </div>
            <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{rtl ? "قائمة المهام" : "Tasks"}</h3><span className="text-xs text-slate-500">{tasks.length} total</span></div>
            <form onSubmit={addTask} className="mb-4 flex gap-2"><input value={taskDraft} onChange={e => setTaskDraft(e.target.value)} placeholder={rtl ? "مهمة جديدة..." : "Add a task…"} className="min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-cyan"/><button className="rounded-xl bg-cyan p-2 text-ink"><Plus size={18}/></button></form>
            <div className="scrollbar max-h-[45vh] space-y-2 overflow-y-auto">
              {tasks.map(t => <button key={t.id} onClick={() => toggleTask(t)} className="flex w-full items-start gap-3 rounded-xl border border-line/70 bg-panel/60 p-3 text-start hover:border-cyan/30"><span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${t.done ? "border-cyan bg-cyan text-ink" : "border-slate-600"}`}>{t.done && <Check size={13}/>}</span><span className={`text-sm ${t.done ? "text-slate-500 line-through" : "text-slate-300"}`}>{t.title}</span></button>)}
              {!tasks.length && <p className="py-6 text-center text-sm text-slate-600">No tasks yet.</p>}
            </div>
            <div className="mt-7 mb-3 flex items-center justify-between"><h3 className="font-semibold">{rtl ? "الذاكرة" : "Memory"}</h3><span className="text-xs text-slate-500">{memories.length} saved</span></div>
            <form onSubmit={saveMemory} className="mb-3 space-y-2">
              <textarea value={memoryDraft} onChange={e => setMemoryDraft(e.target.value)} maxLength={1000} rows={2} placeholder={rtl ? "احفظ تفضيلاً أو معلومة..." : "Save a preference or fact…"} className="w-full resize-none rounded-xl border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-cyan"/>
              <button className="w-full rounded-xl border border-cyan/30 py-2 text-xs font-medium text-cyan hover:bg-cyan/5">Save memory</button>
            </form>
            <div className="scrollbar mb-4 max-h-28 space-y-2 overflow-y-auto">
              {memories.slice(0, 8).map(m => <p key={m.id} className="rounded-lg bg-panel/60 px-3 py-2 text-xs leading-5 text-slate-400">{m.content}</p>)}
            </div>
            <div className="mt-8 rounded-2xl border border-cyan/15 bg-cyan/5 p-4"><div className="mb-2 flex items-center gap-2 text-cyan"><LockKeyhole size={16}/><span className="text-sm font-semibold">Approval Gate</span></div><p className="text-xs leading-6 text-slate-400">Local notes and tasks stay in your workspace. External send, write, and delete operations are never executed automatically.</p></div>
            <p className="mt-6 text-center text-[10px] text-slate-700">NABD AGENT · PRIVATE BY DESIGN</p>
          </aside>
        </div>
      </section>
    </div>
  </main>;
}