"use client";

import { Download, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNow } from "@/components/AppShell";
import { Bars, RankBars, SERIES } from "@/components/charts";
import { Badge, Card, HowItHelps, Modal, PageHeader, Segmented, Stat } from "@/components/ui";
import { DAY, EXPENSE_CATEGORIES, bizDayStart, startOfDay } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { Expense } from "@/lib/types";
import { cn, dateOf, downloadCSV, money, moneyShort } from "@/lib/utils";

export default function Expenses() {
  const s = useStore();
  const now = useNow();
  const [range, setRange] = useState<"today" | "7" | "30" | "month">("30");
  const [cat, setCat] = useState("All");
  const [adding, setAdding] = useState(false);
  const isOwner = s.session!.role === "owner";

  const t0 = startOfDay(now);
  const monthStart = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime();
  const from = range === "today" ? bizDayStart(now) : range === "7" ? t0 - 6 * DAY : range === "30" ? t0 - 29 * DAY : monthStart;
  const inRange = useMemo(() => s.expenses.filter((e) => e.date >= from), [s.expenses, from]);
  const list = inRange.filter((e) => cat === "All" || e.category === cat);
  const total = inRange.reduce((a, e) => a + e.amount, 0);
  const today = s.expenses.filter((e) => e.date >= bizDayStart(now)).reduce((a, e) => a + e.amount, 0);
  const byCat = EXPENSE_CATEGORIES.map((c) => ({ label: c, value: inRange.filter((e) => e.category === c).reduce((a, e) => a + e.amount, 0) })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
  const daily = useMemo(() => Array.from({ length: 30 }, (_, i) => {
    const d = t0 - (29 - i) * DAY;
    return { x: d, Spent: s.expenses.filter((e) => e.date >= d && e.date < d + DAY && !["Rent", "Salaries", "Electricity"].includes(e.category)).reduce((a, e) => a + e.amount, 0) };
  }), [s.expenses, t0]);

  return (
    <div>
      <PageHeader title="Expenses" subtitle="Every rupee that goes out — rent, gas, milk, vendor bills, repairs — saved with a category so you can see where the money goes."
        actions={<>
          <button className="btn-ghost" onClick={() => downloadCSV("wafflesome-expenses.csv", [["Date", "Category", "Description", "Amount", "Paid via", "Added by"], ...list.map((e) => [dateOf(e.date, { day: "2-digit", month: "short", year: "numeric" }), e.category, e.description, e.amount, e.paidVia.toUpperCase(), e.addedBy])])}><Download size={16} /> Excel</button>
          <button className="btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Add expense</button>
        </>} />
      <HowItHelps>Replace the expense register. The cashier or manager adds a bill in 10 seconds from the phone; the owner sees it instantly, grouped by category.</HowItHelps>

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Spent today" value={money(today)} tone="red" />
        <Stat label={range === "today" ? "Today" : range === "month" ? "This month so far" : `Last ${range} days`} value={money(total)} hint={`${inRange.length} entries`} />
        <Stat label="Biggest cost" value={byCat[0]?.label ?? "—"} hint={byCat[0] ? `${money(byCat[0].value)} · ${Math.round((byCat[0].value / total) * 100)}% of spend` : ""} />
      </div>

      <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Daily spending" subtitle="Day-to-day costs only (rent, salaries & electricity are monthly)">
          <Bars data={daily} series={[{ key: "Spent", name: "Spent", color: SERIES.amber }]} xFmt={(v) => dateOf(Number(v))} height={240} />
        </Card>
        <Card title="Where the money went" subtitle="By category, for the selected period">
          <RankBars rows={byCat.slice(0, 7)} valueFmt={moneyShort} color={SERIES.amber} />
        </Card>
      </div>

      <Card>
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Segmented value={range} onChange={setRange} options={[{ value: "today", label: "Today" }, { value: "7", label: "7 days" }, { value: "30", label: "30 days" }, { value: "month", label: "This month" }]} />
          <select className="input lg:!w-60" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option>All</option>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="-mx-5 max-h-[520px] overflow-auto scrollbar-thin">
          <table className="w-full min-w-[720px]">
            <thead className="sticky top-0 border-y border-brand-beige/60 bg-brand-cream"><tr><th className="th">Date</th><th className="th">Category</th><th className="th">What for</th><th className="th">Paid via</th><th className="th text-right">Amount</th><th className="th" /></tr></thead>
            <tbody className="divide-y divide-brand-beige/50">
              {list.map((e) => (
                <tr key={e.id}>
                  <td className="td whitespace-nowrap">{dateOf(e.date)}</td>
                  <td className="td"><Badge tone="brown">{e.category}</Badge></td>
                  <td className="td">{e.description}{e.vendorId && <span className="block text-xs text-brand-muted">{s.vendors.find((v) => v.id === e.vendorId)?.name}</span>}</td>
                  <td className="td uppercase text-brand-muted">{e.paidVia}</td>
                  <td className="td text-right font-semibold">{money(e.amount)}</td>
                  <td className="td">{isOwner && <button onClick={() => { s.deleteExpense(e.id); s.toast("Expense removed", "info"); }} className="rounded-lg p-1.5 text-brand-muted hover:bg-[#FDECEC] hover:text-brand-red" aria-label="Delete"><Trash2 size={15} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <AddExpense open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function AddExpense({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Raw Material");
  const [desc, setDesc] = useState("");
  const [via, setVia] = useState<Expense["paidVia"]>("cash");
  const [when, setWhen] = useState<"today" | "yesterday">("today");
  const close = () => { setAmount(""); setDesc(""); onClose(); };
  return (
    <Modal open={open} onClose={close} title="Add an expense"
      footer={<><button className="btn-ghost" onClick={close}>Cancel</button><button className="btn-primary" disabled={!Number(amount)} onClick={() => {
        s.addExpense({ amount: Number(amount), category, description: desc || category, paidVia: via, addedBy: s.session!.name, date: when === "today" ? Date.now() : Date.now() - DAY });
        s.toast(`${money(Number(amount))} added under ${category}`);
        close();
      }}>Save expense</button></>}>
      <label className="label">Amount (₹)</label>
      <input autoFocus className="input !py-3 font-display !text-2xl font-bold" inputMode="numeric" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
      <p className="label mt-4">Category</p>
      <div className="flex flex-wrap gap-2">
        {EXPENSE_CATEGORIES.map((c) => (
          <button key={c} onClick={() => setCategory(c)} className={cn("rounded-xl border px-3 py-1.5 text-sm", category === c ? "border-brand-red bg-brand-red text-white" : "border-brand-beige hover:bg-brand-wheat")}>{c}</button>
        ))}
      </div>
      <label className="label mt-4">What was it for?</label>
      <input className="input" placeholder="e.g. 5 kg strawberries from mandi" value={desc} onChange={(e) => setDesc(e.target.value)} />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <p className="label">Paid via</p>
          <Segmented value={via} onChange={setVia} options={[{ value: "cash", label: "Cash" }, { value: "upi", label: "UPI" }, { value: "bank", label: "Bank" }]} />
        </div>
        <div>
          <p className="label">When</p>
          <Segmented value={when} onChange={setWhen} options={[{ value: "today", label: "Today" }, { value: "yesterday", label: "Yesterday" }]} />
        </div>
      </div>
      <p className="mt-4 text-xs text-brand-muted">Tip: in the full version, you can snap a photo of the bill and our AI fills this in for you.</p>
    </Modal>
  );
}
