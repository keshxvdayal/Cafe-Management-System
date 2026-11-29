"use client";

import { ArrowLeftRight, Bike, Check, ChefHat, Minus, Plus, Receipt as ReceiptIcon, Search, ShoppingBag, StickyNote, Trash2, UserPlus, Utensils, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useNow } from "@/components/AppShell";
import { BillModal } from "@/components/BillModal";
import { Badge, Modal } from "@/components/ui";
import { CATEGORIES, TABLES } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { Channel, Order, OrderLine } from "@/lib/types";
import { cn, minsSince, money, orderTotals } from "@/lib/utils";

const CHANNELS: { k: Channel; label: string; icon: typeof Utensils }[] = [
  { k: "dine-in", label: "Dine-in", icon: Utensils },
  { k: "takeaway", label: "Takeaway", icon: ShoppingBag },
  { k: "zomato", label: "Zomato", icon: Bike },
  { k: "swiggy", label: "Swiggy", icon: Bike },
];

const STATUS_TEXT: Record<string, { label: string; tone: "red" | "amber" | "green" | "blue" | "gray" }> = {
  new: { label: "Sent to kitchen", tone: "red" },
  preparing: { label: "Cooking", tone: "amber" },
  ready: { label: "Ready — serve!", tone: "green" },
  served: { label: "Eating", tone: "blue" },
};

export default function POSPage() {
  return <Suspense><POS /></Suspense>;
}

function POS() {
  const s = useStore();
  const now = useNow(15_000);
  const role = s.session!.role;
  const canBill = role !== "waiter";
  const [channel, setChannel] = useState<Channel>("dine-in");
  const [tableId, setTableId] = useState<string | null>(null);
  const [cat, setCat] = useState<string>("All");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<OrderLine[]>([]);
  const [noteFor, setNoteFor] = useState<number | null>(null);
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [custOpen, setCustOpen] = useState(false);
  const [billing, setBilling] = useState<Order | null>(null);
  const [mobileCart, setMobileCart] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [customNote, setCustomNote] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const params = useSearchParams();

  // Deep links from the ⌘K search: /pos?table=T4 or /pos?channel=takeaway
  useEffect(() => {
    const t = params.get("table");
    const ch = params.get("channel") as Channel | null;
    if (t && TABLES.some((x) => x.id === t)) { setChannel("dine-in"); setTableId(t); setCart([]); setCustomerId(undefined); }
    else if (ch && CHANNELS.some((c) => c.k === ch)) { setChannel(ch); setTableId(null); setCart([]); }
  }, [params]);

  // Press "/" anywhere on this page to jump to menu search.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable))) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const openOrders = s.orders.filter((o) => !["paid", "cancelled"].includes(o.status));
  const tableOrder = (id: string) => openOrders.find((o) => o.tableId === id);
  const current = channel === "dine-in" && tableId ? tableOrder(tableId) : undefined;
  const openOnline = openOrders.filter((o) => !o.tableId);

  const items = useMemo(() => s.menu.filter((m) => (cat === "All" || m.category === cat) && m.name.toLowerCase().includes(q.toLowerCase())), [s.menu, cat, q]);

  const add = (itemId: string) => {
    setCart((c) => {
      const i = c.findIndex((l) => l.itemId === itemId && !l.note);
      if (i >= 0) return c.map((l, k) => (k === i ? { ...l, qty: l.qty + 1 } : l));
      return [...c, { itemId, qty: 1 }];
    });
  };
  const change = (i: number, d: number) => setCart((c) => c.map((l, k) => (k === i ? { ...l, qty: l.qty + d } : l)).filter((l) => l.qty > 0));
  const cartTotals = orderTotals({ lines: cart, discountPct: 0 }, s.menu);
  const cartCount = cart.reduce((a, l) => a + l.qty, 0);

  const needTable = channel === "dine-in" && !tableId;

  const send = () => {
    if (!cart.length || needTable) return;
    if (current) {
      s.addToOrder(current.id, cart);
      s.toast(`Added ${cartCount} item${cartCount > 1 ? "s" : ""} to Table ${tableId} — sent to kitchen`);
    } else {
      const o = s.placeOrder({ tableId: channel === "dine-in" ? tableId : null, channel, lines: cart, takenBy: s.session!.name.split(" ")[0], customerId });
      s.toast(`Order #${o.no} sent to kitchen${tableId && channel === "dine-in" ? ` for Table ${tableId}` : ""}`);
    }
    setCart([]);
    setCustomerId(undefined);
    setMobileCart(false);
  };

  const customer = s.customers.find((c) => c.id === (current?.customerId ?? customerId));

  const cartPanel = (
    <div className="flex h-full flex-col">
      <div className="border-b border-brand-beige/60 p-4">
        <div className="flex items-center justify-between">
          <p className="font-display text-lg font-semibold">
            {channel === "dine-in" ? (tableId ? `Table ${tableId}` : "Choose a table") : CHANNELS.find((c) => c.k === channel)!.label}
          </p>
          <div className="flex items-center gap-1.5">
            {current && <Badge tone={STATUS_TEXT[current.status]?.tone}>{STATUS_TEXT[current.status]?.label}</Badge>}
            {current && (
              <button onClick={() => setMoveOpen(true)} className="flex items-center gap-1 rounded-lg border border-brand-beige px-2 py-1 text-xs font-medium text-brand-muted hover:bg-brand-wheat hover:text-brand-ink" title="Move this order to another table">
                <ArrowLeftRight size={13} /> Move
              </button>
            )}
          </div>
        </div>
        <button onClick={() => setCustOpen(true)} className="mt-2 flex w-full items-center gap-2 rounded-xl bg-brand-cream px-3 py-2 text-left text-sm hover:bg-brand-wheat">
          <UserPlus size={16} className="text-brand-brown" />
          {customer ? <span><b>{customer.name}</b> · {customer.tier} · {customer.points} pts</span> : <span className="text-brand-muted">Add customer for loyalty points (optional)</span>}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
        {current && (
          <div className="mb-4">
            <p className="label">Already ordered</p>
            <ul className="space-y-1 text-sm">
              {current.lines.map((l, i) => {
                const mi = s.menu.find((m) => m.id === l.itemId)!;
                return <li key={i} className="flex justify-between text-brand-muted"><span>{l.qty} × {mi.name}</span><span>{money(mi.price * l.qty)}</span></li>;
              })}
            </ul>
            <p className="mt-2 text-right text-sm font-semibold">Running bill: {money(orderTotals(current, s.menu).total)}</p>
          </div>
        )}
        {current && <p className="label">Add more</p>}
        {cart.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-brand-beige p-6 text-center text-sm text-brand-muted">
            {needTable ? "Step 1: tap a table on the left." : "Tap menu items to add them here."}
          </div>
        ) : (
          <ul className="space-y-2">
            {cart.map((l, i) => {
              const mi = s.menu.find((m) => m.id === l.itemId)!;
              return (
                <li key={i} className="rounded-xl border border-brand-beige/70 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-tight">{mi.name}</p>
                      <p className="text-xs text-brand-muted">{money(mi.price)} each</p>
                    </div>
                    <p className="text-sm font-semibold">{money(mi.price * l.qty)}</p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <button onClick={() => change(i, -1)} className="grid h-8 w-8 place-items-center rounded-lg bg-brand-wheat" aria-label="Less">{l.qty === 1 ? <Trash2 size={14} /> : <Minus size={14} />}</button>
                      <span className="w-8 text-center font-semibold">{l.qty}</span>
                      <button onClick={() => change(i, 1)} className="grid h-8 w-8 place-items-center rounded-lg bg-brand-wheat" aria-label="More"><Plus size={14} /></button>
                    </div>
                    <button onClick={() => setNoteFor(i)} className={cn("flex items-center gap-1 rounded-lg px-2 py-1 text-xs", l.note ? "bg-[#FEF4E2] text-[#9A5B00]" : "text-brand-muted hover:bg-brand-cream")}>
                      <StickyNote size={13} /> {l.note || "Add note"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-brand-beige/60 p-4">
        {cart.length > 0 && (
          <div className="mb-3 space-y-1 text-sm">
            <div className="flex justify-between text-brand-muted"><span>Items ({cartCount})</span><span>{money(cartTotals.subtotal)}</span></div>
            <div className="flex justify-between text-brand-muted"><span>GST 5%</span><span>{money(cartTotals.gst)}</span></div>
            <div className="flex justify-between font-display text-lg font-bold"><span>Total</span><span>{money(cartTotals.total)}</span></div>
          </div>
        )}
        <button onClick={send} disabled={!cart.length || needTable} className="btn-primary w-full !py-3.5 text-base">
          <ChefHat size={18} /> {current ? "Add to order & send" : "Send to Kitchen"}
        </button>
        {current && canBill && (
          <button onClick={() => setBilling(current)} className="btn-dark mt-2 w-full !py-3"><ReceiptIcon size={17} /> Make Bill · {money(orderTotals(current, s.menu).total)}</button>
        )}
        {current && !canBill && <p className="mt-2 text-center text-xs text-brand-muted">Cashier will make the bill when the guest asks.</p>}
      </div>
    </div>
  );

  return (
    <div className="pb-24 lg:pb-0">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Take Order</h1>
          <ol className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-brand-muted">
            {["Choose table", "Tap items", "Send to kitchen", "Make bill"].map((st, i) => (
              <li key={st} className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-red text-[11px] font-bold text-white">{i + 1}</span>{st}
                {i < 3 && <span className="text-brand-beige">→</span>}
              </li>
            ))}
          </ol>
        </div>
        <div className="flex flex-wrap gap-2">
          {CHANNELS.map(({ k, label, icon: Icon }) => (
            <button key={k} onClick={() => { setChannel(k); setTableId(null); setCart([]); }} className={cn("flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition", channel === k ? "border-brand-red bg-brand-red text-white" : "border-brand-beige bg-white hover:bg-brand-wheat")}>
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-5">
          {/* Tables or open online orders */}
          {channel === "dine-in" ? (
            <div className="card p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-lg font-semibold">Tables</p>
                <div className="flex flex-wrap gap-3 text-xs text-brand-muted">
                  <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-brand-beige bg-white" />Free</span>
                  <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#FEF4E2] ring-1 ring-[#E9C77E]" />Order in kitchen</span>
                  <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#EAF5EF] ring-1 ring-[#9BD1B3]" />Food ready</span>
                  <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-[#E8F1FA] ring-1 ring-[#A9C8E6]" />Eating</span>
                </div>
              </div>
              {["Ground Floor", "First Floor"].map((zone) => (
                <div key={zone} className="mb-2">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-muted">{zone}</p>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 xl:grid-cols-8">
                    {TABLES.filter((t) => t.zone === zone).map((t) => {
                      const o = tableOrder(t.id);
                      const sel = tableId === t.id;
                      const tone = !o ? "bg-white border-brand-beige" : o.status === "ready" ? "bg-[#EAF5EF] border-[#9BD1B3]" : o.status === "served" ? "bg-[#E8F1FA] border-[#A9C8E6]" : "bg-[#FEF4E2] border-[#E9C77E]";
                      return (
                        <button key={t.id} onClick={() => { setTableId(t.id); setCart([]); setCustomerId(undefined); }}
                          className={cn("relative rounded-xl border-2 p-2 text-left transition hover:-translate-y-0.5", tone, sel && "!border-brand-red ring-4 ring-brand-red/15")}>
                          <p className="font-display text-lg font-bold leading-none">{t.label}</p>
                          <p className="mt-1 text-[11px] text-brand-muted">{o ? money(orderTotals(o, s.menu).total) : `${t.seats} seats`}</p>
                          {o && <p className="text-[10px] text-brand-muted">{minsSince(o.createdAt, now)} min</p>}
                          {o?.status === "ready" && <span className="pulse-ring absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-[#178A5B]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : openOnline.length > 0 && (
            <div className="card p-4">
              <p className="mb-3 font-display text-lg font-semibold">Open takeaway & delivery orders</p>
              <div className="flex flex-wrap gap-2">
                {openOnline.map((o) => (
                  <button key={o.id} onClick={() => canBill && setBilling(o)} className="rounded-xl border border-brand-beige bg-white px-3 py-2 text-left text-sm hover:bg-brand-wheat">
                    <span className="font-semibold">#{o.no}</span> · {o.channel} · {money(orderTotals(o, s.menu).total)} <Badge tone={STATUS_TEXT[o.status]?.tone} className="ml-1">{STATUS_TEXT[o.status]?.label}</Badge>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Menu */}
          <div className={cn("card p-4 transition", needTable && "pointer-events-none opacity-50")}>
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <p className="font-display text-lg font-semibold">Menu</p>
              <div className="relative sm:ml-auto sm:w-64">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
                <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => {
                  if (e.key === "Escape") { setQ(""); e.currentTarget.blur(); }
                  if (e.key === "Enter") { const first = items.find((m) => m.available); if (first) { add(first.id); setQ(""); } }
                }} placeholder="Search items…" className="input !py-2 pl-9 pr-10" />
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-brand-beige bg-brand-cream px-1.5 text-[11px] font-medium text-brand-muted sm:block">/</kbd>
              </div>
            </div>
            <div className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-thin">
              {["All", ...CATEGORIES].map((c) => (
                <button key={c} onClick={() => setCat(c)} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition", cat === c ? "bg-brand-ink text-white" : "bg-brand-cream text-brand-muted hover:text-brand-ink")}>{c}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
              {items.map((m) => {
                const inCart = cart.filter((l) => l.itemId === m.id).reduce((a, l) => a + l.qty, 0);
                return (
                  <button key={m.id} disabled={!m.available} onClick={() => add(m.id)}
                    className={cn("relative flex min-h-[92px] flex-col justify-between rounded-xl border p-3 text-left transition active:scale-[0.98]",
                      m.available ? "border-brand-beige/80 bg-white hover:border-brand-red hover:shadow-md" : "cursor-not-allowed border-dashed border-brand-beige bg-brand-cream opacity-60",
                      inCart > 0 && "border-brand-red bg-[#FDF3F2]")}>
                    <span className="text-sm font-medium leading-snug">{m.name}</span>
                    <span className="mt-2 flex items-center justify-between">
                      <span className="font-semibold text-brand-red">{money(m.price)}</span>
                      {!m.available ? <Badge tone="gray">Sold out</Badge> : m.bestseller ? <Badge tone="brown">★ Best</Badge> : null}
                    </span>
                    {inCart > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-brand-red px-1 text-xs font-bold text-white">{inCart}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Cart (desktop) */}
        <aside className="card sticky top-20 hidden h-[calc(100vh-6.5rem)] overflow-hidden lg:block">{cartPanel}</aside>
      </div>

      {/* Cart (mobile) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-brand-beige bg-white p-3 lg:hidden">
        <button onClick={() => setMobileCart(true)} className="btn-primary w-full !py-3.5">
          <ShoppingBag size={18} /> {cartCount ? `View order · ${cartCount} items · ${money(cartTotals.total)}` : current ? `Table ${tableId} · running bill` : "View order"}
        </button>
      </div>
      {mobileCart && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/40 lg:hidden" onClick={() => setMobileCart(false)}>
          <div className="animate-pop h-[85vh] w-full overflow-hidden rounded-t-3xl bg-white" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end p-2"><button onClick={() => setMobileCart(false)} className="rounded-full p-2 hover:bg-brand-wheat"><X size={18} /></button></div>
            <div className="h-[calc(85vh-52px)]">{cartPanel}</div>
          </div>
        </div>
      )}

      {/* Note modal */}
      <Modal open={noteFor !== null} onClose={() => { setNoteFor(null); setCustomNote(""); }} title="Note for the kitchen">
        <form className="mb-4 flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          const n = customNote.trim();
          if (!n) return;
          setCart((c) => c.map((l, k) => (k === noteFor ? { ...l, note: n } : l)));
          setNoteFor(null); setCustomNote("");
        }}>
          <input autoFocus className="input" maxLength={60} placeholder="Type a note, e.g. no nuts" value={customNote} onChange={(e) => setCustomNote(e.target.value)} />
          <button className="btn-primary shrink-0" disabled={!customNote.trim()}>Save</button>
        </form>
        <p className="label">Quick notes</p>
        <div className="flex flex-wrap gap-2">
          {["Less sweet", "Extra crispy", "No whipped cream", "Extra sauce", "Oat milk", "Extra hot", "Cut in 4", "Pack separately"].map((n) => (
            <button key={n} onClick={() => { setCart((c) => c.map((l, k) => (k === noteFor ? { ...l, note: n } : l))); setNoteFor(null); }} className="rounded-xl border border-brand-beige px-3 py-2 text-sm hover:bg-brand-wheat">{n}</button>
          ))}
          <button onClick={() => { setCart((c) => c.map((l, k) => (k === noteFor ? { ...l, note: undefined } : l))); setNoteFor(null); }} className="rounded-xl px-3 py-2 text-sm text-brand-red">Remove note</button>
        </div>
      </Modal>

      {/* Move table modal */}
      <Modal open={moveOpen && !!current} onClose={() => setMoveOpen(false)} title={`Move Table ${tableId} to…`}>
        <p className="mb-3 text-sm text-brand-muted">Pick a free table. The order, its kitchen status and the running bill move with it.</p>
        {["Ground Floor", "First Floor"].map((zone) => (
          <div key={zone} className="mb-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-muted">{zone}</p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {TABLES.filter((t) => t.zone === zone).map((t) => {
                const busy = !!tableOrder(t.id);
                return (
                  <button key={t.id} disabled={busy} onClick={() => {
                    if (!current) return;
                    s.moveTable(current.id, t.id);
                    s.toast(`Order #${current.no} moved from Table ${tableId} to Table ${t.id}`, "info");
                    setTableId(t.id); setMoveOpen(false);
                  }} className={cn("rounded-xl border-2 p-2 text-left transition", busy ? "cursor-not-allowed border-dashed border-brand-beige bg-brand-cream opacity-50" : "border-brand-beige bg-white hover:border-brand-red")}>
                    <p className="font-display text-lg font-bold leading-none">{t.label}</p>
                    <p className="mt-1 text-[11px] text-brand-muted">{busy ? "In use" : `${t.seats} seats`}</p>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </Modal>

      {/* Customer modal */}
      <CustomerPicker open={custOpen} onClose={() => setCustOpen(false)} onPick={(id) => { setCustomerId(id); setCustOpen(false); }} />

      <BillModal order={billing} onClose={() => { setBilling(null); setTableId(null); }} />
    </div>
  );
}

function CustomerPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const customers = useStore((s) => s.customers);
  const addCustomer = useStore((s) => s.addCustomer);
  const [q, setQ] = useState("");
  const [name, setName] = useState("");
  const list = customers.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) || c.phone.includes(q)).slice(0, 6);
  return (
    <Modal open={open} onClose={onClose} title="Find or add customer">
      <input autoFocus className="input" placeholder="Search by name or phone…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-3 divide-y divide-brand-beige/60">
        {list.map((c) => (
          <li key={c.id}>
            <button onClick={() => onPick(c.id)} className="flex w-full items-center justify-between py-2.5 text-left hover:text-brand-red">
              <span><span className="font-medium">{c.name}</span><span className="ml-2 text-xs text-brand-muted">{c.phone}</span></span>
              <span className="flex items-center gap-2"><Badge tone={c.tier === "Gold" ? "amber" : c.tier === "Silver" ? "gray" : "brown"}>{c.tier}</Badge><Check size={16} /></span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-2xl bg-brand-cream p-3">
        <p className="label">New customer</p>
        <div className="flex gap-2">
          <input className="input" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn-primary shrink-0" disabled={!name.trim()} onClick={() => { const c = addCustomer({ name: name.trim(), phone: q || "—" }); setName(""); onPick(c.id); }}>Add</button>
        </div>
      </div>
    </Modal>
  );
}
