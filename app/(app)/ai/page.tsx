"use client";

import { Camera, CalendarClock, MessageSquareText, Mic, Send, Sparkles, TrendingUp, Wand2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNow } from "@/components/AppShell";
import { InsightCard } from "@/components/InsightCard";
import { Badge, Card, PageHeader } from "@/components/ui";
import { SUGGESTED_QUESTIONS, answer, buildDataSnapshot, generateInsights } from "@/lib/ai";
import { askGemini } from "@/lib/gemini";
import { LIVE_OUTLET } from "@/lib/data";
import { forecastTomorrow } from "@/lib/metrics";
import { useStore } from "@/lib/store";
import { cn, money } from "@/lib/utils";

interface Msg { from: "you" | "ai"; text: string }

export default function AIPage() {
  const s = useStore();
  const now = useNow(60_000);
  const insights = useMemo(() => generateInsights(s, now), [s.ingredients, s.orders, s.reviews, s.bills, s.attendance, s.customers, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const fc = useMemo(() => forecastTomorrow(LIVE_OUTLET, s.menu, now), [s.menu, now]);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "ai", text: `Hi ${s.session?.name.split(" ")[0]}! I read all of Wafflesome's numbers every few minutes. Ask me anything — in English or Hinglish.` }]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs, typing]);

  const ask = async (q: string) => {
    if (!q.trim() || typing) return;
    const history = msgs.slice(1);
    setMsgs((m) => [...m, { from: "you", text: q }]);
    setInput("");
    setTyping(true);
    const state = useStore.getState();
    const t = Date.now();
    const text = (await askGemini({ mode: "chat", question: q, history, data: buildDataSnapshot(state, t) })) ?? answer(q, state, t);
    setMsgs((m) => [...m, { from: "ai", text }]);
    setTyping(false);
  };

  return (
    <div>
      <PageHeader eyebrow="Powered by Brioways AI" title="AI Assistant" subtitle="It watches sales, stock, staff and reviews, and tells you what needs attention — like a smart manager who never sleeps." />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_1.1fr]">
        {/* Chat */}
        <div className="card flex h-[640px] flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-brand-beige/60 bg-brand-ink px-5 py-4 text-white">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-red"><Sparkles size={20} /></span>
            <div><p className="font-semibold">Ask Wafflesome AI</p><p className="text-xs text-white/60">Answers from your live data</p></div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto bg-brand-cream/50 p-5 scrollbar-thin">
            {msgs.map((m, i) => (
              <div key={i} className={cn("flex", m.from === "you" ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm", m.from === "you" ? "rounded-br-sm bg-brand-red text-white" : "rounded-bl-sm border border-brand-beige/70 bg-white")}>{m.text}</div>
              </div>
            ))}
            {typing && (
              <div className="flex"><div className="flex gap-1 rounded-2xl rounded-bl-sm border border-brand-beige/70 bg-white px-4 py-3.5">
                {[0, 1, 2].map((d) => <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-brand-tan" style={{ animationDelay: `${d * 0.15}s` }} />)}
              </div></div>
            )}
            <div ref={end} />
          </div>
          <div className="border-t border-brand-beige/60 p-3">
            <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-thin">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button key={q} onClick={() => ask(q)} className="shrink-0 rounded-full border border-brand-beige bg-white px-3 py-1.5 text-xs font-medium text-brand-coffee hover:border-brand-red hover:text-brand-red">{q}</button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="flex gap-2">
              <input className="input" placeholder="e.g. aaj kitna profit hua?" value={input} onChange={(e) => setInput(e.target.value)} />
              <button className="btn-primary !px-4" aria-label="Send"><Send size={17} /></button>
            </form>
          </div>
        </div>

        {/* Insights */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">Today&apos;s suggestions</h2>
            <Badge tone="red">{insights.filter((i) => i.kind === "alert").length} need action</Badge>
          </div>
          <div className="max-h-[600px] space-y-3 overflow-y-auto pr-1 scrollbar-thin">
            {insights.map((i) => <InsightCard key={i.id} insight={i} />)}
          </div>
        </div>
      </div>

      {/* Forecast */}
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card title={<span className="flex items-center gap-2"><TrendingUp size={18} className="text-brand-red" /> Tomorrow&apos;s forecast</span>} subtitle={`${fc.dayName} · GK-1 Flagship`}>
          <p className="text-sm text-brand-muted">Expected sales</p>
          <p className="font-display text-4xl font-bold">{money(fc.sales)}</p>
          <p className="mt-1 text-sm text-brand-muted">~{fc.orders} orders · {fc.ratio > 1.05 ? <b className="text-[#15803d]">{Math.round((fc.ratio - 1) * 100)}% busier than average</b> : fc.ratio < 0.95 ? <b>{Math.round((1 - fc.ratio) * 100)}% quieter than average</b> : "a normal day"}</p>
          <p className="mt-4 rounded-xl bg-brand-cream p-3 text-xs leading-relaxed text-brand-muted">Based on the last 5 {fc.dayName}s, recent growth, and the season. Gets more accurate the longer the system runs.</p>
        </Card>
        <Card className="xl:col-span-2" title="Prep list for tomorrow" subtitle="How many of each item to expect — so the kitchen preps right and wastes less">
          <div className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
            {fc.items.slice(0, 12).map((x) => (
              <div key={x.item.id} className="flex items-center justify-between border-b border-brand-beige/50 py-1.5 text-sm">
                <span className="truncate">{x.item.name}</span>
                <span className="font-semibold">~{x.qty}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Roadmap */}
      <Card className="mt-5" title="Coming in the full version" subtitle="More AI features Brioways can add">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[
            { i: Camera, t: "Snap a bill", d: "Take a photo of a vendor bill — AI reads it and adds the expense." },
            { i: MessageSquareText, t: "Nightly WhatsApp report", d: "Sales, profit and alerts sent to the owner at 1 AM." },
            { i: Mic, t: "Voice orders", d: "Waiter speaks the order — it's typed in automatically." },
            { i: Wand2, t: "Smart pricing", d: "Suggests price changes when ingredient costs move." },
            { i: CalendarClock, t: "Auto staff roster", d: "Builds next week's shifts from the sales forecast." },
          ].map(({ i: Icon, t, d }) => (
            <div key={t} className="rounded-2xl border border-dashed border-brand-sand bg-brand-cream/60 p-4">
              <Icon size={20} className="text-brand-red" />
              <p className="mt-2 font-semibold">{t}</p>
              <p className="mt-1 text-xs leading-relaxed text-brand-muted">{d}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
