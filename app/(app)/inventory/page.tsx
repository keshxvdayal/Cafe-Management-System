"use client";

import { PackageCheck, PackagePlus, Plus, Search, ShoppingCart, Trash2, Truck } from "lucide-react";
import { useMemo, useState } from "react";
import { useNow } from "@/components/AppShell";
import { Badge, Card, HowItHelps, Modal, PageHeader, Progress, Segmented, Stat } from "@/components/ui";
import { RECIPES, bizDayStart } from "@/lib/data";
import { dailyUsage, daysLeft } from "@/lib/metrics";
import { useStore } from "@/lib/store";
import type { Ingredient } from "@/lib/types";
import { cn, dateOf, fmtQty, money, stockLevel } from "@/lib/utils";

export default function Inventory() {
  const s = useStore();
  const now = useNow();
  const canManage = s.session!.role === "owner" || s.session!.role === "manager";
  const [tab, setTab] = useState<"stock" | "po" | "waste">("stock");
  const [q, setQ] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [addFor, setAddFor] = useState<Ingredient | null>(null);
  const [wasteFor, setWasteFor] = useState<Ingredient | null>(null);
  const [reorder, setReorder] = useState(false);

  const usage = useMemo(() => dailyUsage(s.menu, now), [s.menu, now]);
  const usedToday = useMemo(() => {
    const m = new Map<string, number>();
    s.orders.filter((o) => o.createdAt >= bizDayStart(now) && o.status !== "cancelled").forEach((o) =>
      o.lines.forEach((l) => (RECIPES[l.itemId] ?? []).forEach(([iid, qty]) => m.set(iid, (m.get(iid) ?? 0) + qty * l.qty))));
    return m;
  }, [s.orders, now]);

  const low = s.ingredients.filter((i) => stockLevel(i) !== "ok");
  const value = s.ingredients.reduce((a, i) => a + i.stock * i.cost, 0);
  const wasteWeek = s.wastage.filter((w) => w.date >= bizDayStart(now) - 6 * 86_400_000).reduce((a, w) => a + w.qty * (s.ingredients.find((i) => i.id === w.ingredientId)?.cost ?? 0), 0);
  const list = s.ingredients
    .filter((i) => i.name.toLowerCase().includes(q.toLowerCase()) && (!onlyLow || stockLevel(i) !== "ok"))
    .sort((a, b) => daysLeft(a, usage) - daysLeft(b, usage));

  return (
    <div>
      <PageHeader title="Stock" subtitle="Every ingredient in the outlet. When an order is placed, the exact quantity used is taken out automatically — so this is always up to date."
        actions={canManage && low.length > 0 && <button className="btn-primary" onClick={() => setReorder(true)}><ShoppingCart size={16} /> Re-order {low.length} low items</button>} />
      <HowItHelps>Example: one Strawberry Nutella Waffle uses 120 g premix, 50 g Nutella, 60 g strawberries and 30 ml cream. Sell 10, and all of that is taken out of stock automatically.</HowItHelps>

      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Items running low" value={low.length} hint="below re-order level" tone={low.length ? "red" : "default"} />
        <Stat label="Out of stock" value={s.ingredients.filter((i) => stockLevel(i) === "out").length} hint="needs urgent action" />
        <Stat label="Stock value" value={money(value)} hint="money sitting in the store room" />
        <Stat label="Wasted this week" value={money(wasteWeek)} hint={`${s.wastage.length} entries recorded`} />
      </div>

      <Segmented className="mb-4" value={tab} onChange={setTab} options={[
        { value: "stock", label: "Stock levels" },
        { value: "po", label: `Purchase orders (${s.purchaseOrders.filter((p) => p.status === "ordered").length} open)` },
        { value: "waste", label: "Wastage" },
      ]} />

      {tab === "stock" && (
        <Card>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} className="h-4 w-4 accent-[#C43531]" /> Show only low items</label>
            <div className="relative sm:w-64">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
              <input className="input !py-2 pl-9" placeholder="Search ingredient…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="border-y border-brand-beige/60 bg-brand-cream/60">
                <tr><th className="th">Ingredient</th><th className="th w-[220px]">In stock</th><th className="th text-right">Used today</th><th className="th">Lasts about</th><th className="th">Status</th><th className="th">Supplier</th><th className="th" /></tr>
              </thead>
              <tbody className="divide-y divide-brand-beige/50">
                {list.map((i) => {
                  const lvl = stockLevel(i);
                  const d = daysLeft(i, usage);
                  return (
                    <tr key={i.id} className={cn(lvl !== "ok" && "bg-[#FFFaf3]")}>
                      <td className="td"><p className="font-medium">{i.name}</p><p className="text-xs text-brand-muted">{money(i.cost)} per {i.unit}</p></td>
                      <td className="td">
                        <div className="flex items-center justify-between text-sm"><span className="font-semibold">{fmtQty(i.stock, i.unit)}</span><span className="text-xs text-brand-muted">re-order at {fmtQty(i.reorderAt, i.unit)}</span></div>
                        <div className="mt-1.5"><Progress value={i.stock / i.parLevel} tone={lvl === "ok" ? "green" : lvl === "low" ? "amber" : "red"} /></div>
                      </td>
                      <td className="td text-right text-brand-muted">{usedToday.get(i.id) ? fmtQty(usedToday.get(i.id)!, i.unit) : "—"}</td>
                      <td className="td">{Number.isFinite(d) ? <span className={cn("font-medium", d < 1 ? "text-[#B42318]" : d < 2 ? "text-[#9A5B00]" : "")}>{d < 1 ? "< 1 day" : `${d.toFixed(1)} days`}</span> : "—"}</td>
                      <td className="td">{lvl === "out" ? <Badge tone="red">Out of stock</Badge> : lvl === "low" ? <Badge tone="amber">Low — re-order</Badge> : <Badge tone="green">Good</Badge>}</td>
                      <td className="td text-sm text-brand-muted">{s.vendors.find((v) => v.id === i.vendorId)?.name}</td>
                      <td className="td">
                        <div className="flex justify-end gap-1">
                          <button onClick={() => setAddFor(i)} className="rounded-lg p-1.5 text-brand-muted hover:bg-[#EAF5EF] hover:text-[#15803d]" title="Add stock"><PackagePlus size={16} /></button>
                          <button onClick={() => setWasteFor(i)} className="rounded-lg p-1.5 text-brand-muted hover:bg-[#FDECEC] hover:text-brand-red" title="Record wastage"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "po" && (
        <div className="space-y-3">
          {s.purchaseOrders.map((po) => {
            const v = s.vendors.find((x) => x.id === po.vendorId)!;
            return (
              <div key={po.id} className="card flex flex-col gap-4 p-5 md:flex-row md:items-center">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-wheat text-brand-brown"><Truck size={22} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{po.id} · {v.name}</p>
                  <p className="text-sm text-brand-muted">{po.lines.map((l) => { const ing = s.ingredients.find((i) => i.id === l.ingredientId)!; return `${ing.name} ${fmtQty(l.qty, ing.unit)}`; }).join(" · ")}</p>
                  <p className="text-xs text-brand-muted">Ordered {dateOf(po.date)}</p>
                </div>
                <p className="font-display text-xl font-bold">{money(po.total)}</p>
                {po.status === "received" ? <Badge tone="green">Received</Badge> : canManage ? (
                  <button className="btn-dark" onClick={() => { s.receivePO(po.id); s.toast(`${po.id} received — stock updated and bill added to ${v.name}`); }}><PackageCheck size={16} /> Mark received</button>
                ) : <Badge tone="amber">On the way</Badge>}
              </div>
            );
          })}
        </div>
      )}

      {tab === "waste" && (
        <Card title="Wastage log" subtitle="Spoiled, expired or spilled — recording it explains where stock went">
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="border-y border-brand-beige/60 bg-brand-cream/60"><tr><th className="th">Date</th><th className="th">Ingredient</th><th className="th text-right">Quantity</th><th className="th text-right">Value lost</th><th className="th">Reason</th></tr></thead>
              <tbody className="divide-y divide-brand-beige/50">
                {s.wastage.map((w) => {
                  const ing = s.ingredients.find((i) => i.id === w.ingredientId)!;
                  return <tr key={w.id}><td className="td">{dateOf(w.date)}</td><td className="td font-medium">{ing.name}</td><td className="td text-right">{fmtQty(w.qty, ing.unit)}</td><td className="td text-right text-brand-red">{money(w.qty * ing.cost)}</td><td className="td text-brand-muted">{w.reason}</td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <QtyModal ing={addFor} title="Add stock" cta="Add to stock" onClose={() => setAddFor(null)} onSave={(i, qty) => { s.adjustStock(i.id, qty); s.toast(`Added ${fmtQty(qty, i.unit)} of ${i.name}`); }} />
      <QtyModal ing={wasteFor} title="Record wastage" cta="Record" reasons onClose={() => setWasteFor(null)} onSave={(i, qty, reason) => { s.addWastage({ ingredientId: i.id, qty, reason: reason || "Other" }); s.toast(`Wastage recorded: ${fmtQty(qty, i.unit)} ${i.name}`, "info"); }} />
      <ReorderModal open={reorder} onClose={() => setReorder(false)} />
    </div>
  );
}

function QtyModal({ ing, title, cta, onClose, onSave, reasons }: { ing: Ingredient | null; title: string; cta: string; onClose: () => void; onSave: (i: Ingredient, q: number, reason?: string) => void; reasons?: boolean }) {
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const close = () => { setQty(""); setReason(""); onClose(); };
  return (
    <Modal open={!!ing} onClose={close} title={ing ? `${title} — ${ing.name}` : ""}
      footer={<><button className="btn-ghost" onClick={close}>Cancel</button><button className="btn-primary" disabled={!Number(qty)} onClick={() => { onSave(ing!, Number(qty), reason); close(); }}>{cta}</button></>}>
      {ing && (
        <>
          <p className="mb-3 text-sm text-brand-muted">Currently {fmtQty(ing.stock, ing.unit)} in stock.</p>
          <label className="label">Quantity ({ing.unit})</label>
          <input autoFocus className="input" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ""))} />
          {reasons && (
            <div className="mt-3 flex flex-wrap gap-2">
              {["Expired", "Spoiled", "Spilled / dropped", "Wrong order made", "Quality check fail"].map((r) => (
                <button key={r} onClick={() => setReason(r)} className={cn("rounded-xl border px-3 py-1.5 text-sm", reason === r ? "border-brand-red bg-brand-red text-white" : "border-brand-beige hover:bg-brand-wheat")}>{r}</button>
              ))}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

function ReorderModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const low = s.ingredients.filter((i) => stockLevel(i) !== "ok");
  const byVendor = s.vendors.map((v) => ({ v, items: low.filter((i) => i.vendorId === v.id) })).filter((x) => x.items.length);
  return (
    <Modal open={open} onClose={onClose} title="Re-order low items" wide
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={() => {
        byVendor.forEach(({ v, items }) => s.createPO(v.id, items.map((i) => ({ ingredientId: i.id, qty: Math.round((i.parLevel - i.stock) * 10) / 10 }))));
        s.toast(`${byVendor.length} purchase orders sent to vendors`);
        onClose();
      }}><Plus size={16} /> Create {byVendor.length} purchase orders</button></>}>
      <p className="mb-4 text-sm text-brand-muted">We&apos;ll fill each item back up to its ideal level and group them by supplier — one order per vendor.</p>
      <div className="space-y-3">
        {byVendor.map(({ v, items }) => (
          <div key={v.id} className="rounded-2xl border border-brand-beige/70 p-4">
            <p className="font-semibold">{v.name}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {items.map((i) => <li key={i.id} className="flex justify-between"><span>{i.name}</span><span className="text-brand-muted">{fmtQty(i.parLevel - i.stock, i.unit)} · {money((i.parLevel - i.stock) * i.cost)}</span></li>)}
            </ul>
          </div>
        ))}
      </div>
    </Modal>
  );
}
