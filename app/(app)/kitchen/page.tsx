"use client";

import { Bell, BellOff, Bike, CheckCheck, Clock, Flame, Maximize2, ShoppingBag, Timer, Utensils } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNow } from "@/components/AppShell";
import { paidToday } from "@/lib/metrics";
import { useStore } from "@/lib/store";
import type { Order, OrderStatus } from "@/lib/types";
import { cn, minsSince } from "@/lib/utils";

const COLS: { status: OrderStatus; title: string; sub: string; next: OrderStatus; action: string; head: string }[] = [
  { status: "new", title: "New orders", sub: "Start cooking", next: "preparing", action: "Start cooking", head: "bg-brand-red" },
  { status: "preparing", title: "Cooking", sub: "Mark ready when plated", next: "ready", action: "Mark ready", head: "bg-[#C98A12]" },
  { status: "ready", title: "Ready to serve", sub: "Waiting for pickup", next: "served", action: "Picked up", head: "bg-[#178A5B]" },
];

/** Two-note chime made with Web Audio, so no sound file is needed. */
function chime(ctx: AudioContext) {
  const t = ctx.currentTime;
  [880, 1318.5].forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + i * 0.18);
    g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.18 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start(t + i * 0.18);
    o.stop(t + i * 0.18 + 0.55);
  });
}

const SOUND_KEY = "wafflesome-kitchen-sound";

function useNewOrderChime(newIds: string[]) {
  const [on, setOn] = useState(true);
  const ctxRef = useRef<AudioContext | null>(null);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    try { if (localStorage.getItem(SOUND_KEY) === "off") setOn(false); } catch { /* storage blocked */ }
    // Browsers only allow audio after the user interacts with the page.
    const unlock = () => {
      if (!ctxRef.current) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) ctxRef.current = new AC();
      }
      void ctxRef.current?.resume();
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);

  useEffect(() => {
    if (seen.current === null) { seen.current = new Set(newIds); return; } // don't ring for orders already on screen
    const fresh = newIds.filter((id) => !seen.current!.has(id));
    newIds.forEach((id) => seen.current!.add(id));
    if (fresh.length && on && ctxRef.current?.state === "running") chime(ctxRef.current);
  }, [newIds, on]);

  const toggle = () => setOn((v) => {
    const next = !v;
    try { localStorage.setItem(SOUND_KEY, next ? "on" : "off"); } catch { /* storage blocked */ }
    if (next && ctxRef.current) chime(ctxRef.current);
    return next;
  });
  return { on, toggle };
}

function Ticket({ o, col, now }: { o: Order; col: (typeof COLS)[number]; now: number }) {
  const menu = useStore((s) => s.menu);
  const setStatus = useStore((s) => s.setOrderStatus);
  const toast = useStore((s) => s.toast);
  const m = minsSince(o.createdAt, now);
  const late = col.status !== "ready" && m >= 15;
  const warn = col.status !== "ready" && m >= 10 && !late;
  const Icon = o.channel === "dine-in" ? Utensils : o.channel === "takeaway" ? ShoppingBag : Bike;
  return (
    <div className={cn("animate-pop overflow-hidden rounded-2xl border-2 bg-[#2a2420] text-white", late ? "border-brand-red" : warn ? "border-[#C98A12]" : "border-white/10")}>
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <div>
          <p className="font-display text-2xl font-bold leading-none">{o.tableId ? `Table ${o.tableId}` : o.channel === "zomato" ? "Zomato" : o.channel === "swiggy" ? "Swiggy" : "Takeaway"}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-white/60"><Icon size={12} /> #{o.no} · by {o.takenBy}</p>
        </div>
        <span className={cn("flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold", late ? "bg-brand-red" : warn ? "bg-[#C98A12]" : "bg-white/10")}>
          <Clock size={14} /> {m}m
        </span>
      </div>
      <ul className="space-y-1.5 px-4 py-3">
        {o.lines.map((l, i) => {
          const mi = menu.find((x) => x.id === l.itemId);
          return (
            <li key={i}>
              <p className="flex gap-2 text-[15px] leading-snug"><span className="font-bold text-[#F5C77E]">{l.qty}×</span><span>{mi?.name}</span></p>
              {l.note && <p className="ml-6 mt-0.5 inline-block rounded bg-[#F5C77E] px-1.5 text-xs font-semibold text-brand-ink">⚑ {l.note}</p>}
            </li>
          );
        })}
      </ul>
      <button
        onClick={() => { setStatus(o.id, col.next); toast(`${o.tableId ? `Table ${o.tableId}` : `#${o.no}`}: ${col.action.toLowerCase()}`, "info"); }}
        className={cn("w-full py-3.5 text-base font-semibold transition hover:brightness-110", col.head)}>
        {col.action}
      </button>
    </div>
  );
}

export default function Kitchen() {
  const orders = useStore((s) => s.orders);
  const now = useNow(10_000);
  const active = orders.filter((o) => ["new", "preparing", "ready"].includes(o.status)).sort((a, b) => a.createdAt - b.createdAt);
  const done = paidToday(orders, now).filter((o) => o.readyAt);
  const avgPrep = done.length ? done.reduce((s, o) => s + (o.readyAt! - o.createdAt), 0) / done.length / 60_000 : 0;
  const late = active.filter((o) => o.status !== "ready" && minsSince(o.createdAt, now) >= 15).length;
  const newKey = active.filter((o) => o.status === "new").map((o) => o.id).join(",");
  const newIds = useMemo(() => (newKey ? newKey.split(",") : []), [newKey]);
  const sound = useNewOrderChime(newIds);

  return (
    <div className="-mx-4 -my-6 min-h-[calc(100vh-4rem)] bg-[#1c1714] px-4 py-6 md:-mx-8 md:px-8">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-script text-xl text-[#F5C77E]">Kitchen display</p>
          <h1 className="font-display text-3xl font-bold text-white">What to cook now</h1>
          <p className="mt-1 text-sm text-white/60">New orders appear here the moment a waiter sends them. Tap the button on each ticket to move it along.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm text-white"><Flame size={16} className="text-[#F5C77E]" /> {active.length} active</span>
          <span className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm text-white"><Timer size={16} className="text-[#F5C77E]" /> Avg {avgPrep.toFixed(0)} min</span>
          {late > 0 && <span className="flex items-center gap-2 rounded-xl bg-brand-red px-3 py-2 text-sm font-semibold text-white">{late} running late</span>}
          <button onClick={sound.toggle} aria-pressed={sound.on} title={sound.on ? "Chime plays when a new order arrives" : "Sound is off"}
            className={cn("flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold", sound.on ? "bg-white/10 text-white" : "bg-white/5 text-white/50")}>
            {sound.on ? <Bell size={15} className="text-[#F5C77E]" /> : <BellOff size={15} />} Sound {sound.on ? "on" : "off"}
          </button>
          <button onClick={() => document.documentElement.requestFullscreen?.()} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-brand-ink"><Maximize2 size={15} /> Full screen</button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {COLS.map((col) => {
          const list = active.filter((o) => o.status === col.status);
          return (
            <section key={col.status} className="min-w-0">
              <div className="mb-3 flex items-center gap-2">
                <span className={cn("h-3 w-3 rounded-full", col.head)} />
                <h2 className="font-display text-xl font-semibold text-white">{col.title}</h2>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-sm font-semibold text-white">{list.length}</span>
              </div>
              <div className="space-y-3">
                {list.length === 0 && (
                  <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/15 py-10 text-white/40">
                    <CheckCheck size={28} />
                    <p className="mt-2 text-sm">Nothing here</p>
                  </div>
                )}
                {list.map((o) => <Ticket key={o.id} o={o} col={col} now={now} />)}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
