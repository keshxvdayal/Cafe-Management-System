"use client";

import { Bike, CornerDownLeft, Receipt, Search, ShoppingBag, UserRound, Utensils } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TABLES } from "@/lib/data";
import { ACCESS } from "@/lib/roles";
import { useStore } from "@/lib/store";
import { cn, money, orderTotals } from "@/lib/utils";
import { ALL_NAV } from "./nav";

interface Cmd {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: ReactNode;
  run: () => void;
  keywords?: string;
}

/** Global "jump to anything" search, opened with ⌘K / Ctrl+K or the search button in the top bar. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const session = useStore((s) => s.session);
  const orders = useStore((s) => s.orders);
  const menu = useStore((s) => s.menu);
  const customers = useStore((s) => s.customers);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => { if (open) { setQ(""); setActive(0); } }, [open]);

  const allowed = session ? ACCESS[session.role] : [];
  const can = (k: (typeof allowed)[number]) => allowed.includes(k);

  const results = useMemo(() => {
    const go = (href: string) => () => { onClose(); router.push(href); };
    const needle = q.trim().toLowerCase();
    const out: Cmd[] = [];

    if (can("pos")) {
      out.push(
        { id: "a-take", group: "Quick actions", label: "New takeaway order", icon: <ShoppingBag size={16} />, run: go("/pos?channel=takeaway"), keywords: "takeaway parcel" },
        { id: "a-zom", group: "Quick actions", label: "New Zomato order", icon: <Bike size={16} />, run: go("/pos?channel=zomato"), keywords: "delivery" },
        { id: "a-swg", group: "Quick actions", label: "New Swiggy order", icon: <Bike size={16} />, run: go("/pos?channel=swiggy"), keywords: "delivery" },
      );
    }

    ALL_NAV.filter((n) => can(n.key)).forEach((n) => {
      const Icon = n.icon;
      out.push({ id: `p-${n.key}`, group: "Pages", label: n.label, hint: n.hint, icon: <Icon size={16} />, run: go(n.href), keywords: n.hint });
    });

    if (can("pos")) {
      TABLES.forEach((t) => {
        const o = orders.find((x) => x.tableId === t.id && !["paid", "cancelled"].includes(x.status));
        out.push({
          id: `t-${t.id}`, group: "Tables", label: `Table ${t.label}`, icon: <Utensils size={16} />,
          hint: o ? `Occupied · ${money(orderTotals(o, menu).total)}` : `Free · ${t.seats} seats · ${t.zone}`,
          run: go(`/pos?table=${t.id}`), keywords: `${t.id} ${t.zone}`,
        });
      });
    }

    if (needle && can("orders")) {
      const n = needle.replace(/^#/, "");
      if (/^\d+$/.test(n)) {
        orders.filter((o) => String(o.no).includes(n)).slice(-5).reverse().forEach((o) => {
          out.push({ id: `o-${o.id}`, group: "Bills", label: `Bill #${o.no}`, hint: `${o.tableId ? `Table ${o.tableId}` : o.channel} · ${money(orderTotals(o, menu).total)} · ${o.status}`, icon: <Receipt size={16} />, run: go(`/orders?q=${o.no}`), keywords: `#${o.no} ${o.no}` });
        });
      }
    }

    if (needle.length >= 2 && can("customers")) {
      customers.filter((c) => c.name.toLowerCase().includes(needle) || c.phone.includes(needle)).slice(0, 4).forEach((c) => {
        out.push({ id: `c-${c.id}`, group: "Customers", label: c.name, hint: `${c.tier} · ${c.points} pts · ${c.phone}`, icon: <UserRound size={16} />, run: go("/customers"), keywords: `${c.phone} ${c.name}` });
      });
    }

    if (!needle) return out.filter((c) => c.group !== "Tables");
    return out.filter((c) => c.group === "Bills" || c.group === "Customers" || `${c.label} ${c.hint ?? ""} ${c.keywords ?? ""}`.toLowerCase().includes(needle));
  }, [q, orders, menu, customers, session]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); results[active]?.run(); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };

  let lastGroup = "";
  return (
    <div className="no-print fixed inset-0 z-[70] flex items-start justify-center bg-brand-ink/40 px-4 pt-[12vh] backdrop-blur-[2px]" onClick={onClose}>
      <div role="dialog" aria-label="Search" className="animate-pop w-full max-w-xl overflow-hidden rounded-2xl border border-brand-beige bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-brand-beige/70 px-4">
          <Search size={18} className="shrink-0 text-brand-muted" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
            placeholder="Search pages, tables, bill no., customers…"
            className="h-14 w-full bg-transparent text-[15px] outline-none placeholder:text-brand-muted/70" />
          <kbd className="shrink-0 rounded border border-brand-beige bg-brand-cream px-1.5 py-0.5 text-[11px] font-medium text-brand-muted">Esc</kbd>
        </div>
        <ul ref={listRef} className="max-h-[min(420px,60vh)] overflow-y-auto p-2 scrollbar-thin">
          {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-brand-muted">No matches for “{q}”</li>}
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? (lastGroup = r.group) : null;
            return (
              <li key={r.id}>
                {header && <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-brand-muted/80 first:pt-1">{header}</p>}
                <button data-idx={i} onMouseMove={() => setActive(i)} onClick={r.run}
                  className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm", i === active ? "bg-brand-cream" : "")}>
                  <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", i === active ? "bg-brand-red text-white" : "bg-brand-wheat text-brand-brown")}>{r.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{r.label}</span>
                    {r.hint && <span className="block truncate text-xs text-brand-muted">{r.hint}</span>}
                  </span>
                  {i === active && <CornerDownLeft size={14} className="shrink-0 text-brand-muted" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 border-t border-brand-beige/70 bg-brand-cream/60 px-4 py-2 text-[11px] text-brand-muted">
          <span><kbd className="font-sans font-semibold">↑↓</kbd> to move</span>
          <span><kbd className="font-sans font-semibold">↵</kbd> to open</span>
          <span className="ml-auto">Tip: type a bill number or table, e.g. “T4”</span>
        </div>
      </div>
    </div>
  );
}
