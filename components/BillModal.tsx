"use client";

import { Banknote, CheckCircle2, CreditCard, Printer, QrCode, Smartphone } from "lucide-react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import type { Order, PayMode } from "@/lib/types";
import { cn, dateOf, money, orderTotals, timeOf } from "@/lib/utils";
import { Modal } from "./ui";

const MODES: { k: PayMode; label: string; icon: typeof Banknote }[] = [
  { k: "upi", label: "UPI", icon: Smartphone },
  { k: "card", label: "Card", icon: CreditCard },
  { k: "cash", label: "Cash", icon: Banknote },
];

function FakeQR() {
  // Decorative QR-like pattern for the demo
  const cells = useMemo(() => {
    let seed = 7;
    return Array.from({ length: 21 * 21 }, () => ((seed = (seed * 9301 + 49297) % 233280) / 233280) > 0.52);
  }, []);
  const finder = (x: number, y: number) => (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
  return (
    <svg viewBox="0 0 21 21" className="h-36 w-36 rounded-lg bg-white p-1.5" shapeRendering="crispEdges">
      {cells.map((on, i) => {
        const x = i % 21, y = Math.floor(i / 21);
        if (finder(x, y)) {
          const lx = x > 13 ? x - 14 : x, ly = y > 13 ? y - 14 : y;
          const ring = lx === 0 || ly === 0 || lx === 6 || ly === 6;
          const core = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
          return ring || core ? <rect key={i} x={x} y={y} width={1} height={1} fill="#1a1a1a" /> : null;
        }
        return on ? <rect key={i} x={x} y={y} width={1} height={1} fill="#1a1a1a" /> : null;
      })}
    </svg>
  );
}

export function Receipt({ order }: { order: Order }) {
  const menu = useStore((s) => s.menu);
  const customers = useStore((s) => s.customers);
  const t = orderTotals(order, menu);
  const cust = customers.find((c) => c.id === order.customerId);
  return (
    <div id="receipt" className="mx-auto w-full max-w-[320px] rounded-xl border border-dashed border-brand-sand bg-white p-5 font-mono text-[12px] leading-relaxed">
      <div className="flex flex-col items-center text-center">
        <Image src="/logo-text.png" alt="Wafflesome" width={120} height={50} />
        <p className="mt-1 font-body text-[11px] text-brand-muted">M-71, Greater Kailash-1, New Delhi</p>
        <p className="font-body text-[11px] text-brand-muted">Wafflesome Cafe LLP · GSTIN 07XXXXX1234X1ZX</p>
      </div>
      <div className="my-3 border-t border-dashed border-brand-sand" />
      <div className="flex justify-between"><span>Bill #{order.no}</span><span>{dateOf(order.paidAt ?? Date.now())} {timeOf(order.paidAt ?? Date.now())}</span></div>
      <div className="flex justify-between"><span>{order.tableId ? `Table ${order.tableId}` : order.channel.toUpperCase()}</span><span>By {order.takenBy}</span></div>
      {cust && <div>Guest: {cust.name}</div>}
      <div className="my-3 border-t border-dashed border-brand-sand" />
      {order.lines.map((l, i) => {
        const mi = menu.find((m) => m.id === l.itemId)!;
        return (
          <div key={i} className="flex justify-between gap-2">
            <span className="truncate">{l.qty} × {mi.name}</span>
            <span>{money(mi.price * l.qty)}</span>
          </div>
        );
      })}
      <div className="my-3 border-t border-dashed border-brand-sand" />
      <div className="flex justify-between"><span>Subtotal</span><span>{money(t.subtotal)}</span></div>
      {t.discount > 0 && <div className="flex justify-between"><span>Discount ({order.discountPct}%)</span><span>−{money(t.discount)}</span></div>}
      <div className="flex justify-between"><span>CGST 2.5%</span><span>{money(t.gst / 2)}</span></div>
      <div className="flex justify-between"><span>SGST 2.5%</span><span>{money(t.gst / 2)}</span></div>
      <div className="mt-1 flex justify-between text-[14px] font-bold"><span>TOTAL</span><span>{money(t.total)}</span></div>
      {order.payment && <div className="flex justify-between"><span>Paid by</span><span>{order.payment.toUpperCase()}</span></div>}
      <div className="my-3 border-t border-dashed border-brand-sand" />
      <p className="text-center font-body text-[11px] text-brand-muted">100% Vegetarian · No preservatives<br />Thank you — stay Wafflesome! ♥</p>
    </div>
  );
}

export function BillModal({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const menu = useStore((s) => s.menu);
  const customers = useStore((s) => s.customers);
  const payOrder = useStore((s) => s.payOrder);
  const toast = useStore((s) => s.toast);
  const [mode, setMode] = useState<PayMode>("upi");
  const [disc, setDisc] = useState(0);
  const [given, setGiven] = useState("");
  const [paid, setPaid] = useState<Order | null>(null);
  const online = order && (order.channel === "zomato" || order.channel === "swiggy");

  if (!order) return null;
  const t = orderTotals({ ...order, discountPct: disc }, menu);
  const cust = customers.find((c) => c.id === order.customerId);
  const change = Number(given || 0) - t.total;

  const close = () => { setPaid(null); setDisc(0); setGiven(""); setMode("upi"); onClose(); };

  const confirm = () => {
    const pm: PayMode = online ? "online" : mode;
    payOrder(order.id, pm, disc);
    const fresh = useStore.getState().orders.find((o) => o.id === order.id)!;
    setPaid(fresh);
    toast(`Bill #${order.no} paid — ${money(t.total)} by ${pm === "online" ? (order.channel === "zomato" ? "Zomato" : "Swiggy") : pm.toUpperCase()}`);
  };

  if (paid) {
    return (
      <Modal open onClose={close} title="Payment received"
        footer={<><button className="btn-ghost" onClick={() => window.print()}><Printer size={16} /> Print bill</button><button className="btn-primary" onClick={close}>Done</button></>}>
        <div className="mb-4 flex items-center gap-3 rounded-2xl bg-[#EAF5EF] p-4 text-[#15803d]">
          <CheckCircle2 size={22} />
          <p className="text-sm font-semibold">Table is free again. Sale added to today&apos;s numbers{paid.customerId ? " and loyalty points given." : "."}</p>
        </div>
        <Receipt order={paid} />
      </Modal>
    );
  }

  return (
    <Modal open onClose={close} title={`Make bill — ${order.tableId ? `Table ${order.tableId}` : `#${order.no}`}`}
      footer={<><button className="btn-ghost" onClick={close}>Cancel</button><button className="btn-primary min-w-[180px]" onClick={confirm} disabled={!online && mode === "cash" && given !== "" && change < 0}>Confirm {money(t.total)}</button></>}>
      <div className="space-y-1.5 rounded-2xl bg-brand-cream p-4 text-sm">
        {order.lines.map((l, i) => {
          const mi = menu.find((m) => m.id === l.itemId)!;
          return <div key={i} className="flex justify-between"><span>{l.qty} × {mi.name}</span><span className="font-medium">{money(mi.price * l.qty)}</span></div>;
        })}
        <div className="!mt-3 border-t border-brand-beige pt-2" />
        <div className="flex justify-between text-brand-muted"><span>Subtotal</span><span>{money(t.subtotal)}</span></div>
        {t.discount > 0 && <div className="flex justify-between text-[#15803d]"><span>Discount {disc}%</span><span>−{money(t.discount)}</span></div>}
        <div className="flex justify-between text-brand-muted"><span>GST (5%)</span><span>{money(t.gst)}</span></div>
        <div className="flex justify-between pt-1 font-display text-xl font-bold"><span>To pay</span><span>{money(t.total)}</span></div>
      </div>

      {cust && <p className="mt-3 text-sm text-brand-muted">Loyalty: <b className="text-brand-ink">{cust.name}</b> will earn <b className="text-brand-red">{Math.floor(t.total / 20)} points</b> ({cust.points} now).</p>}

      {!online && (
        <>
          <p className="label mt-5">Discount</p>
          <div className="flex flex-wrap gap-2">
            {[0, 5, 10, 15].map((d) => (
              <button key={d} onClick={() => setDisc(d)} className={cn("rounded-xl border px-4 py-2 text-sm font-medium", disc === d ? "border-brand-red bg-brand-red text-white" : "border-brand-beige bg-white hover:bg-brand-wheat")}>{d === 0 ? "None" : `${d}%`}</button>
            ))}
          </div>

          <p className="label mt-5">How is the customer paying?</p>
          <div className="grid grid-cols-3 gap-2">
            {MODES.map(({ k, label, icon: Icon }) => (
              <button key={k} onClick={() => setMode(k)} className={cn("flex flex-col items-center gap-1.5 rounded-2xl border-2 py-4 text-sm font-semibold transition", mode === k ? "border-brand-red bg-[#FDF3F2] text-brand-red" : "border-brand-beige bg-white hover:bg-brand-cream")}>
                <Icon size={22} /> {label}
              </button>
            ))}
          </div>
          {mode === "upi" && (
            <div className="mt-4 flex items-center gap-4 rounded-2xl bg-brand-ink p-4 text-white">
              <FakeQR />
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold"><QrCode size={16} /> Scan to pay</p>
                <p className="mt-1 font-display text-2xl font-bold">{money(t.total)}</p>
                <p className="mt-1 text-xs text-white/70">wafflesome@upi · amount pre-filled. Confirm once the customer&apos;s payment shows success.</p>
              </div>
            </div>
          )}
          {mode === "cash" && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="label">Cash received</label>
                <input className="input" inputMode="numeric" placeholder={String(t.total)} value={given} onChange={(e) => setGiven(e.target.value.replace(/\D/g, ""))} />
                <div className="mt-2 flex gap-1.5">
                  {[t.total, Math.ceil(t.total / 100) * 100, Math.ceil(t.total / 500) * 500].filter((v, i, a) => a.indexOf(v) === i).map((v) => (
                    <button key={v} onClick={() => setGiven(String(v))} className="rounded-lg bg-brand-wheat px-2 py-1 text-xs font-medium">{money(v)}</button>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl bg-brand-cream p-3">
                <p className="text-xs text-brand-muted">Change to return</p>
                <p className={cn("mt-1 font-display text-2xl font-bold", change < 0 && given ? "text-brand-red" : "")}>{given ? (change < 0 ? `Short ${money(-change)}` : money(change)) : "—"}</p>
              </div>
            </div>
          )}
          {mode === "card" && <p className="mt-4 rounded-2xl bg-brand-cream p-4 text-sm text-brand-muted">Swipe or tap the card on the machine for <b className="text-brand-ink">{money(t.total)}</b>, then confirm here.</p>}
        </>
      )}
      {online && <p className="mt-4 rounded-2xl bg-[#FEF4E2] p-4 text-sm text-[#9A5B00]">This is a {order.channel === "zomato" ? "Zomato" : "Swiggy"} order — already paid online. Confirm to close it once the rider has picked it up.</p>}
    </Modal>
  );
}
