"use client";

import { AlertTriangle, Bell, CheckCircle2, ChefHat, Compass, Info, LogOut, Menu as MenuIcon, Search, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ACCESS, roleInfo } from "@/lib/roles";
import { useStore } from "@/lib/store";
import { cn, money, timeOf } from "@/lib/utils";
import { CommandPalette } from "./CommandPalette";
import { ALL_NAV, NAV } from "./nav";
import { Tour } from "./Tour";

export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function AppShell({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const session = useStore((s) => s.session);
  const tourSeen = useStore((s) => s.tourSeen);
  const pathname = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const [tour, setTour] = useState(false);
  const [palette, setPalette] = useState(false);

  useEffect(() => setReady(true), []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((v) => !v); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  useEffect(() => setPalette(false), [pathname]);
  useEffect(() => {
    if (ready && !session) router.replace("/");
  }, [ready, session, router]);
  useEffect(() => setDrawer(false), [pathname]);
  useEffect(() => {
    if (ready && session && !tourSeen && (session.role === "owner" || session.role === "manager")) setTour(true);
  }, [ready, session, tourSeen]);

  if (!ready || !session) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Image src="/logo-mark.png" alt="" width={64} height={54} className="animate-pulse" priority />
      </div>
    );
  }

  const allowed = ACCESS[session.role];
  const current = ALL_NAV.find((n) => pathname.startsWith(n.href));
  const denied = current && !allowed.includes(current.key);
  const kitchenMode = pathname.startsWith("/kitchen");

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className={cn(
        "no-print fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-brand-beige/70 bg-white transition-transform lg:translate-x-0",
        drawer ? "translate-x-0 shadow-2xl" : "-translate-x-full",
      )}>
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <Link href={roleInfo(session.role).home} className="flex items-center gap-2.5">
            <Image src="/logo-mark.png" alt="Wafflesome" width={40} height={34} priority />
            <div>
              <Image src="/logo-text.png" alt="Wafflesome" width={118} height={49} className="h-auto w-[118px]" priority />
            </div>
          </Link>
          <button className="rounded-lg p-1 text-brand-muted lg:hidden" onClick={() => setDrawer(false)} aria-label="Close menu"><X size={20} /></button>
        </div>
        <div className="mx-5 mb-2 flex items-center justify-between rounded-xl bg-brand-wheat px-3 py-2 text-xs text-brand-coffee">
          <span><span className="font-semibold">HQ</span> · Café management</span>
          <span className="rounded-md bg-white/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-muted">{roleInfo(session.role).title}</span>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4 scrollbar-thin">
          {NAV.map((sec) => {
            const items = sec.items.filter((i) => allowed.includes(i.key));
            if (!items.length) return null;
            return (
              <div key={sec.section} className="mt-4">
                <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand-muted/80">{sec.section}</p>
                {items.map((it) => {
                  const active = pathname.startsWith(it.href);
                  const Icon = it.icon;
                  return (
                    <Link key={it.key} href={it.href} className={cn(
                      "group mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 transition",
                      active ? "bg-brand-red text-white shadow-md shadow-brand-red/20" : "text-brand-ink hover:bg-brand-cream",
                    )}>
                      <Icon size={18} className={active ? "text-white" : "text-brand-brown"} />
                      <span className="flex-1 leading-tight">
                        <span className="block text-sm font-medium">{it.label}</span>
                        <span className={cn("block text-[11px]", active ? "text-white/75" : "text-brand-muted")}>{it.hint}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
        <div className="flex items-center justify-between border-t border-brand-beige/60 px-5 py-3 text-[11px] text-brand-muted">
          <span>Wafflesome HQ <span className="text-brand-muted/70">v0.2</span></span>
          <span>by <a href="https://brioways.com" target="_blank" rel="noreferrer" className="font-semibold text-brand-ink hover:text-brand-red">Brioways</a></span>
        </div>
      </aside>
      {drawer && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setDrawer(false)} />}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[264px]">
        <TopBar onMenu={() => setDrawer(true)} onTour={() => setTour(true)} onSearch={() => setPalette(true)} />
        <main className={cn("mx-auto w-full flex-1 px-4 py-6 md:px-8", kitchenMode ? "max-w-none" : "max-w-[1400px]")}>
          {denied ? <NoAccess /> : children}
        </main>
      </div>
      <Toaster />
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      <Tour open={tour} onClose={() => { setTour(false); useStore.getState().setTourSeen(true); }} />
    </div>
  );
}

function TopBar({ onMenu, onTour, onSearch }: { onMenu: () => void; onTour: () => void; onSearch: () => void }) {
  const session = useStore((s) => s.session)!;
  const logout = useStore((s) => s.logout);
  const ingredients = useStore((s) => s.ingredients);
  const orders = useStore((s) => s.orders);
  const bills = useStore((s) => s.bills);
  const reviews = useStore((s) => s.reviews);
  const router = useRouter();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [isMac, setIsMac] = useState(true);
  useEffect(() => setIsMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);

  const alerts = useMemo(() => {
    const a: { icon: ReactNode; text: string; href: string; tone: string }[] = [];
    ingredients.filter((i) => i.stock <= i.reorderAt).forEach((i) =>
      a.push({ icon: <AlertTriangle size={15} />, text: `${i.name} is low (${Math.round(i.stock * 100) / 100} ${i.unit} left)`, href: "/inventory", tone: "text-[#9A5B00] bg-[#FEF4E2]" }));
    const waiting = orders.filter((o) => o.status === "new").length;
    if (waiting) a.unshift({ icon: <ChefHat size={15} />, text: `${waiting} new order${waiting > 1 ? "s" : ""} waiting in kitchen`, href: "/kitchen", tone: "text-brand-red bg-[#FDECEC]" });
    const ready = orders.filter((o) => o.status === "ready").length;
    if (ready) a.unshift({ icon: <CheckCircle2 size={15} />, text: `${ready} order${ready > 1 ? "s" : ""} ready to serve`, href: "/orders", tone: "text-[#15803d] bg-[#EAF5EF]" });
    const due = bills.reduce((s, b) => s + b.amount - b.paid, 0);
    if (due > 0) a.push({ icon: <Info size={15} />, text: `${money(due)} pending to vendors`, href: "/vendors", tone: "text-[#1F5F99] bg-[#E8F1FA]" });
    const bad = reviews.filter((r) => r.rating <= 3 && !r.replied).length;
    if (bad) a.push({ icon: <Info size={15} />, text: `${bad} low-rating review${bad > 1 ? "s" : ""} need a reply`, href: "/customers", tone: "text-[#1F5F99] bg-[#E8F1FA]" });
    return a;
  }, [ingredients, orders, bills, reviews]);

  const allowed = ACCESS[session.role];
  const visible = alerts.filter((a) => allowed.some((k) => a.href === `/${k}`));
  const info = roleInfo(session.role);

  return (
    <header className="no-print sticky top-0 z-20 border-b border-brand-beige/60 bg-brand-cream/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 md:px-8">
        <button onClick={onMenu} className="rounded-xl border border-brand-beige bg-white p-2 lg:hidden" aria-label="Open menu"><MenuIcon size={18} /></button>
        <div className="hidden min-w-0 items-center gap-2 sm:flex">
          <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#178A5B] opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#178A5B]" /></span>
          <span className="truncate text-sm font-medium">GK-1 Flagship · Live</span>
          <span className="text-sm text-brand-muted">· {new Date(now).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, {timeOf(now)}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={onSearch} className="flex items-center gap-2 rounded-xl border border-brand-beige bg-white p-2.5 text-sm text-brand-muted hover:bg-brand-wheat md:min-w-[220px] md:px-3 md:py-2" aria-label="Search">
            <Search size={16} />
            <span className="hidden md:inline">Search or jump to…</span>
            <kbd className="ml-auto hidden rounded border border-brand-beige bg-brand-cream px-1.5 text-[11px] font-medium md:inline">{isMac ? "⌘K" : "Ctrl K"}</kbd>
          </button>
          <button onClick={onTour} className="btn-ghost hidden !px-3 !py-2 md:inline-flex"><Compass size={16} /> Guide</button>
          <div className="relative">
            <button onClick={() => setOpen((v) => !v)} className="relative rounded-xl border border-brand-beige bg-white p-2.5 hover:bg-brand-wheat" aria-label="Alerts">
              <Bell size={17} />
              {visible.length > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand-red px-1 text-[10px] font-bold text-white">{visible.length}</span>}
            </button>
            {open && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
                <div className="animate-pop absolute right-0 z-20 mt-2 w-[min(340px,calc(100vw-2rem))] rounded-2xl border border-brand-beige bg-white p-2 shadow-2xl">
                  <p className="px-3 py-2 font-display text-base font-semibold">Needs your attention</p>
                  {visible.length === 0 && <p className="px-3 pb-3 text-sm text-brand-muted">All good — nothing pending.</p>}
                  <ul className="max-h-80 overflow-y-auto scrollbar-thin">
                    {visible.map((a, i) => (
                      <li key={i}>
                        <button onClick={() => { setOpen(false); router.push(a.href); }} className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-brand-cream">
                          <span className={cn("mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg", a.tone)}>{a.icon}</span>
                          <span>{a.text}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-brand-beige bg-white py-1 pl-1 pr-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-red font-display text-sm font-bold text-white">{session.name[0]}</span>
            <span className="hidden leading-tight sm:block">
              <span className="block text-sm font-semibold">{session.name}</span>
              <span className="block text-[11px] text-brand-muted">{info.title}</span>
            </span>
            <button onClick={() => { logout(); router.replace("/"); }} className="ml-1 rounded-lg p-1.5 text-brand-muted hover:bg-brand-wheat hover:text-brand-red" title="Switch user / Log out" aria-label="Log out"><LogOut size={16} /></button>
          </div>
        </div>
      </div>
    </header>
  );
}

function Toaster() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return (
    <div className="no-print fixed bottom-4 right-4 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className={cn("animate-pop flex items-start gap-3 rounded-2xl px-4 py-3 text-sm text-white shadow-2xl", t.tone === "warn" ? "bg-[#9A5B00]" : t.tone === "info" ? "bg-brand-slate" : "bg-brand-ink")}>
          {t.tone === "warn" ? <AlertTriangle size={18} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#6EE7A8]" />}
          <span className="flex-1">{t.text}</span>
          <button onClick={() => dismiss(t.id)} className="opacity-70 hover:opacity-100" aria-label="Dismiss"><X size={16} /></button>
        </div>
      ))}
    </div>
  );
}

function NoAccess() {
  const session = useStore((s) => s.session)!;
  return (
    <div className="card mx-auto mt-10 max-w-md p-8 text-center">
      <p className="font-display text-2xl font-bold">Not available for {roleInfo(session.role).title}</p>
      <p className="mt-2 text-sm text-brand-muted">Each login only sees what it needs. Ask the owner or manager if you need this page.</p>
      <Link href={roleInfo(session.role).home} className="btn-primary mt-6">Go to my home page</Link>
    </div>
  );
}
