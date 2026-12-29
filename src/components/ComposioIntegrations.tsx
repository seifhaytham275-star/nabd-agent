"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Link2, Loader2, Search, Unplug } from "lucide-react";

type Item = { name: string; slug: string; description: string; logo: string | null; connected: boolean; status: string | null; noAuthRequired: boolean };

export default function ComposioIntegrations({ rtl }: { rtl: boolean }) {
  const [connected, setConnected] = useState<Item[]>([]);
  const [results, setResults] = useState<Item[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadConnected = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/integrations/composio?connected=1");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load Composio connections.");
      setConnected(data.items || []);
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Composio unavailable."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    void loadConnected();
    const params = new URLSearchParams(window.location.search);
    if (params.get("composio") === "connected") {
      window.history.replaceState({}, "", window.location.pathname);
      void loadConnected();
    }
  }, [loadConnected]);

  async function searchApps(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy("search");
    try {
      const response = await fetch(`/api/integrations/composio?search=${encodeURIComponent(query.trim())}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Search failed.");
      setResults(data.items || []);
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Search failed."); }
    finally { setBusy(""); }
  }

  async function connect(item: Item) {
    setBusy(item.slug);
    setError("");
    try {
      const response = await fetch("/api/integrations/composio", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolkit: item.slug })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start connection.");
      if (data.redirectUrl) window.location.assign(data.redirectUrl);
      else throw new Error("Composio did not provide an authorization link.");
    } catch (e) { setError(e instanceof Error ? e.message : "Connection failed."); setBusy(""); }
  }

  return <section className="mb-5 rounded-2xl border border-cyan/20 bg-cyan/5 p-4">
    <div className="mb-3 flex items-center justify-between">
      <div><div className="flex items-center gap-2 text-cyan"><Link2 size={16}/><span className="text-sm font-semibold">Composio Integrations</span></div><p className="mt-1 text-[11px] text-slate-500">{rtl ? "بوابة ربط واحدة للتطبيقات المدعومة وخوادم MCP." : "One gateway for supported apps and custom MCP servers."}</p></div>
      <button onClick={() => void loadConnected()} title="Refresh connections" className="rounded-lg border border-line p-2 text-slate-400 hover:text-cyan"><Unplug size={14}/></button>
    </div>
    <div className="mb-3">
      <p className="mb-2 text-xs font-medium text-slate-300">{rtl ? "الحسابات المتصلة" : "Connected accounts"}</p>
      {loading ? <div className="flex items-center gap-2 py-2 text-xs text-slate-500"><Loader2 size={13} className="animate-spin"/> Loading live connection status…</div> :
        connected.length ? <div className="flex flex-wrap gap-2">{connected.map(item => <span key={item.slug} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/20 bg-emerald-400/5 px-2 py-1.5 text-[11px] text-emerald-200"><CheckCircle2 size={12}/>{item.name}</span>)}</div> :
        <p className="rounded-lg border border-line/70 bg-panel/50 p-2.5 text-[11px] text-slate-500">{rtl ? "لا توجد حسابات متصلة حتى الآن." : "No active app connections yet."}</p>}
    </div>
    <form onSubmit={searchApps} className="flex gap-2">
      <input value={query} onChange={e => setQuery(e.target.value)} placeholder={rtl ? "ابحث عن تطبيق (مثل github أو metricool)" : "Search apps (e.g. github, metricool)"} className="min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 py-2 text-xs outline-none focus:border-cyan"/>
      <button disabled={!query.trim() || busy === "search"} className="rounded-xl bg-cyan px-3 text-ink disabled:opacity-50">{busy === "search" ? <Loader2 size={15} className="animate-spin"/> : <Search size={15}/>}</button>
    </form>
    {results.length > 0 && <div className="mt-3 max-h-52 space-y-2 overflow-y-auto">{results.map(item => <div key={item.slug} className="flex items-center justify-between gap-2 rounded-xl border border-line/70 bg-panel/60 p-2.5"><div className="min-w-0"><p className="truncate text-xs font-medium text-slate-200">{item.name}</p><p className="truncate text-[10px] text-slate-500">{item.slug}{item.description ? ` · ${item.description}` : ""}</p></div>{item.connected ? <span className="text-[10px] text-emerald-300">Connected</span> : <button disabled={Boolean(busy)} onClick={() => void connect(item)} className="flex shrink-0 items-center gap-1 rounded-lg bg-cyan px-2.5 py-1.5 text-[10px] font-semibold text-ink disabled:opacity-50">{busy === item.slug ? <Loader2 size={11} className="animate-spin"/> : <ExternalLink size={11}/>}Connect</button>}</div>)}</div>}
    {error && <p className="mt-2 text-[11px] text-rose-300">{error}</p>}
    <p className="mt-3 text-[10px] leading-4 text-slate-600">{rtl ? "كل اتصال يتم عبر صفحة تفويض Composio الرسمية. ظهور Connected يعتمد على حالة ACTIVE من Composio." : "Authorization happens on Composio's hosted consent page. Connected appears only after Composio reports ACTIVE."}</p>
  </section>;
}
