"use client";

import { Ban, Download, Eye, Printer, Receipt as ReceiptIcon, Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useNow } from "@/components/AppShell";
import { BillModal, Receipt } from "@/components/BillModal";
import { CHANNEL_LABELS, PAY_LABELS } from "@/components/charts";
import { Badge, Card, Empty, Modal, PageHeader, Segmented } from "@/components/ui";
import { bizDayStart } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { Order } from "@/lib/types";
import { cn, downloadCSV, money, orderTotals, timeOf } from "@/lib/utils";

const CANCEL_REASONS = ["Customer changed mind", "Wrong item entered", "Took too long", "Item ran out", "Duplicate order"];

const STATUS: Record<string, { label: string; tone: "red" | "amber" | "green" | "blue" | "gray" | "dark" }> = {
  new: { label: "In kitchen", tone: "red" },
  preparing: { label: "Cooking", tone: "amber" },
  ready: { label: "Ready", tone: "green" },
  served: { label: "Eating", tone: "blue" },
  paid: { label: "Paid", tone: "gray" },
  cancelled: { label: "Cancelled", tone: "dark" },
};

export default function OrdersPage() {
  return <Suspense><Orders /></Suspense>;
}

function Orders() {
  const s = useStore();
  const now = useNow();
  const [filter, setFilter] = useState<"all" | "open" | "paid" | "cancelled">("all");
  const [q, setQ] = useState("");
  const params = useSearchParams();
  useEffect(() => { const pq = params.get("q"); if (pq) { setQ(pq); setFilter("all"); } }, [params]);
  const [view, setView] = useState<Order | null>(null);
  const [billing, setBilling] = useState<Order | null>(null);
  const [cancel, setCancel] = useState<Order | null>(null);
  const [reason, setReason] = useState("");
  const canBill = s.session!.role !== "waiter";
  const canCancel = s.session!.role === "owner" || s.session!.role === "manager";

  const today = useMemo(() => s.orders.filter((o) => o.createdAt >= bizDayStart(now)).sort((a, b) => b.createdAt - a.createdAt), [s.orders, now]);
  const list = today.filter((o) => {
    if (filter === "open" && ["paid", "cancelled"].includes(o.status)) return false;
    if (filter === "paid" && o.status !== "paid") return false;
    if (filter === "cancelled" && o.status !== "cancelled") return false;
    if (q) {
      const needle = q.trim().toLowerCase();
      const hay = [
        String(o.no), o.tableId ?? "", o.takenBy,
        s.customers.find((c) => c.id === o.customerId)?.name ?? "",
        ...o.lines.map((l) => s.menu.find((m) => m.id === l.itemId)?.name ?? ""),
      ].join(" ").toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
  const paid = today.filter((o) => o.status === "paid");
  const byMode = (["upi", "card", "cash", "online"] as const).map((k) => ({ k, v: paid.filter((o) => o.payment === k).reduce((a, o) => a + orderTotals(o, s.menu).total, 0) }));

  const closeCancel = () => { setCancel(null); setReason(""); };

  const exportCsv = () =>
    downloadCSV(`wafflesome-orders-${new Date(now).toISOString().slice(0, 10)}.csv`, [
      ["Bill", "Time", "Type", "Table", "Items", "Subtotal", "Discount", "GST", "Total", "Payment", "Status", "Taken by", "Cancel reason", "Cancelled by"],
      ...today.map((o) => {
        const t = orderTotals(o, s.menu);
        return [o.no, timeOf(o.createdAt), CHANNEL_LABELS[o.channel], o.tableId ?? "", o.lines.reduce((a, l) => a + l.qty, 0), t.subtotal, t.discount, t.gst, t.total, o.payment ? PAY_LABELS[o.payment] : "", STATUS[o.status].label, o.takenBy, o.cancelReason ?? "", o.cancelledBy ?? ""];
      }),
    ]);

  return (
    <div>
      <PageHeader title="Orders & Bills" subtitle="Every order taken today — open ones, paid bills and cancellations. Tap any row to see the bill."
        actions={<button onClick={exportCsv} className="btn-ghost"><Download size={16} /> Download Excel</button>} />

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <div className="card p-4"><p className="text-xs text-brand-muted">Bills paid</p><p className="font-display text-2xl font-bold tabular-nums">{paid.length}</p></div>
        {byMode.map(({ k, v }) => (
          <div key={k} className="card p-4"><p className="text-xs text-brand-muted">{PAY_LABELS[k]}</p><p className="font-display text-2xl font-bold tabular-nums">{money(v)}</p></div>
        ))}
      </div>

      <Card>
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <Segmented value={filter} onChange={setFilter} options={[
            { value: "all", label: `All (${today.length})` },
            { value: "open", label: `Open (${today.filter((o) => !["paid", "cancelled"].includes(o.status)).length})` },
            { value: "paid", label: "Paid" },
            { value: "cancelled", label: "Cancelled" },
          ]} />
          <div className="relative md:w-64">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
            <input className="input !py-2 pl-9" placeholder="Bill no., table, item or guest…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        {list.length === 0 ? <Empty icon={<ReceiptIcon />} title="No orders match" /> : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-y border-brand-beige/60 bg-brand-cream/60">
                <tr><th className="th">Bill</th><th className="th">Time</th><th className="th">Where</th><th className="th">Items</th><th className="th text-right">Amount</th><th className="th">Paid by</th><th className="th">Status</th><th className="th" /></tr>
              </thead>
              <tbody className="divide-y divide-brand-beige/50">
                {list.map((o) => {
                  const t = orderTotals(o, s.menu);
                  const open = !["paid", "cancelled"].includes(o.status);
                  return (
                    <tr key={o.id} className="cursor-pointer hover:bg-brand-cream/50" onClick={() => setView(o)}>
                      <td className="td font-semibold">#{o.no}</td>
                      <td className="td text-brand-muted">{timeOf(o.createdAt)}</td>
                      <td className="td">{o.tableId ? `Table ${o.tableId}` : CHANNEL_LABELS[o.channel]}</td>
                      <td className="td max-w-[240px] truncate text-brand-muted">{o.lines.map((l) => `${l.qty}× ${s.menu.find((m) => m.id === l.itemId)?.name}`).join(", ")}</td>
                      <td className="td text-right font-semibold">{money(t.total)}{o.discountPct > 0 && <span className="ml-1 text-xs font-normal text-[#15803d]">−{o.discountPct}%</span>}</td>
                      <td className="td">{o.payment ? PAY_LABELS[o.payment] : "—"}</td>
                      <td className="td">
                        <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>
                        {o.status === "cancelled" && o.cancelReason && <p className="mt-1 max-w-[180px] truncate text-[11px] text-brand-muted" title={`${o.cancelReason} — ${o.cancelledBy ?? ""}`}>{o.cancelReason}{o.cancelledBy ? ` · ${o.cancelledBy}` : ""}</p>}
                      </td>
                      <td className="td" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          {open && canBill && <button onClick={() => setBilling(o)} className="btn-primary !px-3 !py-1.5 text-xs">Bill</button>}
                          {open && canCancel && <button onClick={() => setCancel(o)} className="rounded-lg p-1.5 text-brand-muted hover:bg-[#FDECEC] hover:text-brand-red" title="Cancel order"><Ban size={16} /></button>}
                          {!open && <button onClick={() => setView(o)} className="rounded-lg p-1.5 text-brand-muted hover:bg-brand-wheat" title="View bill"><Eye size={16} /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={!!view} onClose={() => setView(null)} title={view ? `Bill #${view.no}` : ""}
        footer={<button className="btn-ghost" onClick={() => window.print()}><Printer size={16} /> Print</button>}>
        {view?.status === "cancelled" && (
          <div className="mb-4 rounded-xl bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
            <p className="font-semibold">Cancelled{view.cancelledAt ? ` at ${timeOf(view.cancelledAt)}` : ""}{view.cancelledBy ? ` by ${view.cancelledBy}` : ""}</p>
            {view.cancelReason && <p className="mt-0.5">Reason: {view.cancelReason}</p>}
          </div>
        )}
        {view && <Receipt order={view} />}
      </Modal>
      <Modal open={!!cancel} onClose={closeCancel} title={cancel ? `Cancel order #${cancel.no}?` : ""}
        footer={<><button className="btn-ghost" onClick={closeCancel}>Keep it</button><button className="btn-primary" disabled={!reason.trim()} onClick={() => { s.cancelOrder(cancel!.id, reason.trim(), s.session!.name); s.toast(`Order #${cancel!.no} cancelled — stock returned`, "info"); closeCancel(); }}>Yes, cancel</button></>}>
        <p className="text-sm text-brand-muted">The ingredients will be added back to stock. The reason, your name and the time are saved with the order for audit.</p>
        <p className="label mt-4">Reason</p>
        <div className="flex flex-wrap gap-2">
          {CANCEL_REASONS.map((r) => (
            <button key={r} onClick={() => setReason(r)} className={cn("rounded-xl border px-3 py-1.5 text-sm", reason === r ? "border-brand-red bg-brand-red text-white" : "border-brand-beige bg-white hover:bg-brand-wheat")}>{r}</button>
          ))}
        </div>
        <input className="input mt-3" placeholder="Or type a reason…" value={CANCEL_REASONS.includes(reason) ? "" : reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
      <BillModal order={billing} onClose={() => setBilling(null)} />
    </div>
  );
}
