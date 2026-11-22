"use client";

import { ChevronDown, Phone, Truck } from "lucide-react";
import { useState } from "react";
import { useNow } from "@/components/AppShell";
import { Badge, HowItHelps, Modal, PageHeader, Progress, Stat } from "@/components/ui";
import { DAY } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { VendorBill } from "@/lib/types";
import { cn, dateOf, money } from "@/lib/utils";

export default function Vendors() {
  const s = useStore();
  const now = useNow();
  const [open, setOpen] = useState<string | null>("v-imports");
  const [paying, setPaying] = useState<VendorBill | null>(null);

  const isOverdue = (b: VendorBill) => b.amount > b.paid && now - b.date > (s.vendors.find((v) => v.id === b.vendorId)?.paymentTermsDays ?? 0) * DAY;
  const totalDue = s.bills.reduce((a, b) => a + b.amount - b.paid, 0);
  const overdue = s.bills.filter(isOverdue).reduce((a, b) => a + b.amount - b.paid, 0);
  const billed30 = s.bills.filter((b) => b.date > now - 30 * DAY).reduce((a, b) => a + b.amount, 0);

  return (
    <div>
      <PageHeader title="Vendors" subtitle="Your suppliers, every bill they've sent, and how much is still to be paid. No more guessing who's owed what." />
      <HowItHelps>When stock arrives through a purchase order, the vendor&apos;s bill is added here automatically. Pay in full or part — the balance updates on its own.</HowItHelps>

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Total to pay" value={money(totalDue)} tone="red" hint={`${s.bills.filter((b) => b.amount > b.paid).length} unpaid bills`} />
        <Stat label="Overdue" value={money(overdue)} hint="past the vendor's credit period" />
        <Stat label="Bought in last 30 days" value={money(billed30)} hint={`from ${s.vendors.length} vendors`} />
      </div>

      <div className="space-y-3">
        {s.vendors.map((v) => {
          const bills = s.bills.filter((b) => b.vendorId === v.id).sort((a, b) => b.date - a.date);
          const billed = bills.reduce((a, b) => a + b.amount, 0);
          const paid = bills.reduce((a, b) => a + b.paid, 0);
          const due = billed - paid;
          const od = bills.some(isOverdue);
          const isOpen = open === v.id;
          return (
            <div key={v.id} className="card overflow-hidden">
              <button onClick={() => setOpen(isOpen ? null : v.id)} className="flex w-full flex-col gap-4 p-5 text-left md:flex-row md:items-center">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-wheat text-brand-brown"><Truck size={22} /></span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">{v.name} {od && <Badge tone="red">Overdue</Badge>} {due === 0 && <Badge tone="green">All paid</Badge>}</p>
                  <p className="truncate text-sm text-brand-muted">{v.supplies}</p>
                  <p className="mt-0.5 flex items-center gap-3 text-xs text-brand-muted"><span className="flex items-center gap-1"><Phone size={12} />{v.phone}</span><span>{v.paymentTermsDays ? `${v.paymentTermsDays}-day credit` : "Pay on delivery"}</span></p>
                </div>
                <div className="w-full md:w-56">
                  <div className="mb-1 flex justify-between text-xs text-brand-muted"><span>Paid {money(paid)}</span><span>of {money(billed)}</span></div>
                  <Progress value={billed ? paid / billed : 1} tone="green" />
                </div>
                <div className="text-right md:w-36">
                  <p className="text-xs text-brand-muted">Still to pay</p>
                  <p className={cn("font-display text-2xl font-bold", due > 0 && "text-brand-red")}>{money(due)}</p>
                </div>
                <ChevronDown size={18} className={cn("hidden shrink-0 text-brand-muted transition md:block", isOpen && "rotate-180")} />
              </button>
              {isOpen && (
                <div className="border-t border-brand-beige/60 bg-brand-cream/40 px-5 py-3">
                  {bills.length === 0 && <p className="py-2 text-sm text-brand-muted">No bills yet.</p>}
                  <ul className="divide-y divide-brand-beige/50">
                    {bills.map((b) => (
                      <li key={b.id} className="flex flex-wrap items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{b.note}</p>
                          <p className="text-xs text-brand-muted">Bill date {dateOf(b.date)}</p>
                        </div>
                        <p className="w-28 text-right text-sm">{money(b.amount)}</p>
                        <div className="w-36 text-right">
                          {b.paid >= b.amount ? <Badge tone="green">Paid</Badge> : isOverdue(b) ? <Badge tone="red">Due {money(b.amount - b.paid)}</Badge> : <Badge tone="amber">Due {money(b.amount - b.paid)}</Badge>}
                        </div>
                        {b.paid < b.amount && <button onClick={() => setPaying(b)} className="btn-dark !px-3 !py-1.5 text-xs">Pay</button>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <PayModal bill={paying} onClose={() => setPaying(null)} />
    </div>
  );
}

function PayModal({ bill, onClose }: { bill: VendorBill | null; onClose: () => void }) {
  const s = useStore();
  const [amt, setAmt] = useState("");
  if (!bill) return null;
  const due = bill.amount - bill.paid;
  const v = s.vendors.find((x) => x.id === bill.vendorId)!;
  const close = () => { setAmt(""); onClose(); };
  return (
    <Modal open onClose={close} title={`Pay ${v.name}`}
      footer={<><button className="btn-ghost" onClick={close}>Cancel</button><button className="btn-primary" onClick={() => { const a = Number(amt || due); s.payBill(bill.id, a); s.toast(`${money(a)} paid to ${v.name}`); close(); }}>Pay {money(Number(amt || due))}</button></>}>
      <p className="text-sm text-brand-muted">{bill.note} · balance {money(due)}</p>
      <label className="label mt-4">Amount</label>
      <input autoFocus className="input" inputMode="numeric" placeholder={String(due)} value={amt} onChange={(e) => setAmt(e.target.value.replace(/\D/g, ""))} />
      <div className="mt-2 flex gap-2">
        <button onClick={() => setAmt(String(due))} className="rounded-lg bg-brand-wheat px-2.5 py-1 text-xs font-medium">Full {money(due)}</button>
        <button onClick={() => setAmt(String(Math.round(due / 2)))} className="rounded-lg bg-brand-wheat px-2.5 py-1 text-xs font-medium">Half</button>
      </div>
    </Modal>
  );
}
