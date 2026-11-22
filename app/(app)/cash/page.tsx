"use client";

import { Banknote, CheckCircle2, CreditCard, Lock, Smartphone, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { useNow } from "@/components/AppShell";
import { Badge, Card, HowItHelps, PageHeader } from "@/components/ui";
import { bizDayStart } from "@/lib/data";
import { paidToday } from "@/lib/metrics";
import { useStore } from "@/lib/store";
import { cn, dateOf, money, orderTotals, timeOf } from "@/lib/utils";

const NOTES = [500, 200, 100, 50, 20, 10, 5, 2, 1];

export default function Cash() {
  const s = useStore();
  const now = useNow();
  const [count, setCount] = useState<Record<number, string>>({});
  const [note, setNote] = useState("");

  const paid = useMemo(() => paidToday(s.orders, now), [s.orders, now]);
  const sum = (mode: string) => paid.filter((o) => o.payment === mode).reduce((a, o) => a + orderTotals(o, s.menu).total, 0);
  const cashSales = sum("cash");
  const cashOut = s.expenses.filter((e) => e.date >= bizDayStart(now) && e.paidVia === "cash").reduce((a, e) => a + e.amount, 0);
  const expected = s.openingCash + cashSales - cashOut;
  const counted = NOTES.reduce((a, n) => a + n * Number(count[n] || 0), 0);
  const diff = counted - expected;
  const closedToday = s.dayCloses.find((d) => d.date >= bizDayStart(now));

  return (
    <div>
      <PageHeader title="Cash Counter" subtitle="At the end of the day, count the cash in the drawer. The system tells you how much there should be, and flags any difference." />
      <HowItHelps>No more end-of-day calculator. Cash, UPI and card are tracked separately, so you know exactly what to expect in the drawer and in the bank.</HowItHelps>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { l: "Cash sales", v: cashSales, i: Banknote, n: paid.filter((o) => o.payment === "cash").length },
          { l: "UPI (goes to bank)", v: sum("upi"), i: Smartphone, n: paid.filter((o) => o.payment === "upi").length },
          { l: "Card (goes to bank)", v: sum("card"), i: CreditCard, n: paid.filter((o) => o.payment === "card").length },
        ].map(({ l, v, i: Icon, n }) => (
          <div key={l} className="card flex items-center gap-4 p-5">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-wheat text-brand-brown"><Icon size={22} /></span>
            <div><p className="text-sm text-brand-muted">{l}</p><p className="font-display text-2xl font-bold">{money(v)}</p><p className="text-xs text-brand-muted">{n} bills</p></div>
          </div>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[1fr_1.2fr]">
        <Card title="Cash that should be in the drawer">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-brand-muted">Opening cash (morning float)</dt><dd className="font-medium">{money(s.openingCash)}</dd></div>
            <div className="flex justify-between"><dt className="text-brand-muted">+ Cash sales today</dt><dd className="font-medium text-[#15803d]">+{money(cashSales)}</dd></div>
            <div className="flex justify-between"><dt className="text-brand-muted">− Cash paid out (fruits, snacks…)</dt><dd className="font-medium text-brand-red">−{money(cashOut)}</dd></div>
            <div className="flex justify-between border-t border-brand-beige pt-3 font-display text-2xl font-bold"><dt>Expected</dt><dd>{money(expected)}</dd></div>
          </dl>
          <div className={cn("mt-5 rounded-2xl p-4", !counted ? "bg-brand-cream" : diff === 0 ? "bg-[#EAF5EF]" : diff < 0 ? "bg-[#FDECEC]" : "bg-[#FEF4E2]")}>
            <p className="text-sm text-brand-muted">You counted</p>
            <p className="font-display text-3xl font-bold">{money(counted)}</p>
            {counted > 0 && (
              <p className={cn("mt-1 flex items-center gap-1.5 text-sm font-semibold", diff === 0 ? "text-[#15803d]" : diff < 0 ? "text-[#B42318]" : "text-[#9A5B00]")}>
                {diff === 0 ? <><CheckCircle2 size={16} /> Perfect match!</> : diff < 0 ? <><TriangleAlert size={16} /> Short by {money(-diff)}</> : <><TriangleAlert size={16} /> Extra {money(diff)}</>}
              </p>
            )}
          </div>
          {closedToday ? (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-[#EAF5EF] p-3 text-sm font-medium text-[#15803d]"><Lock size={16} /> Today was closed by {closedToday.closedBy} at {timeOf(closedToday.date)}.</p>
          ) : (
            <>
              <input className="input mt-4" placeholder="Note (e.g. reason for difference)" value={note} onChange={(e) => setNote(e.target.value)} />
              <button disabled={!counted} onClick={() => { s.closeDay(counted, expected, note, s.session!.name); s.toast("Day closed and saved. Report sent to owner."); setCount({}); setNote(""); }} className="btn-primary mt-3 w-full !py-3.5">
                <Lock size={17} /> Close the day
              </button>
            </>
          )}
        </Card>

        <Card title="Count the notes" subtitle="Type how many of each note/coin you have — total is calculated for you">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {NOTES.map((n) => (
              <div key={n} className="flex items-center gap-3 rounded-xl border border-brand-beige/70 p-2.5">
                <span className={cn("grid h-10 w-16 shrink-0 place-items-center rounded-lg font-display font-bold", n >= 10 ? "bg-[#EAF5EF] text-[#15803d]" : "bg-brand-wheat text-brand-brown")}>₹{n}</span>
                <span className="text-brand-muted">×</span>
                <input inputMode="numeric" className="input !py-2 text-center" placeholder="0" value={count[n] ?? ""} onChange={(e) => setCount((c) => ({ ...c, [n]: e.target.value.replace(/\D/g, "") }))} />
                <span className="w-20 shrink-0 text-right text-sm font-semibold">{money(n * Number(count[n] || 0))}</span>
              </div>
            ))}
          </div>
          <button onClick={() => {
            let left = Math.round(expected);
            const c: Record<number, string> = {};
            for (const n of NOTES) { const k = Math.floor(left / n); if (k) c[n] = String(k); left -= k * n; }
            setCount(c);
          }} className="btn-soft mt-4 w-full">Demo: fill with the expected amount</button>
        </Card>
      </div>

      <Card className="mt-5" title="Past day-end closings" subtitle="Any shortage is recorded with who closed the counter">
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[620px]">
            <thead className="border-y border-brand-beige/60 bg-brand-cream/60"><tr><th className="th">Date</th><th className="th">Closed by</th><th className="th text-right">Expected</th><th className="th text-right">Counted</th><th className="th">Result</th><th className="th">Note</th></tr></thead>
            <tbody className="divide-y divide-brand-beige/50">
              {s.dayCloses.map((d) => {
                const df = d.counted - d.expected;
                return (
                  <tr key={d.id}>
                    <td className="td">{dateOf(d.date, { weekday: "short", day: "numeric", month: "short" })}</td>
                    <td className="td">{d.closedBy}</td>
                    <td className="td text-right">{money(d.expected)}</td>
                    <td className="td text-right">{money(d.counted)}</td>
                    <td className="td">{df === 0 ? <Badge tone="green">Matched</Badge> : df < 0 ? <Badge tone="red">Short {money(-df)}</Badge> : <Badge tone="amber">Extra {money(df)}</Badge>}</td>
                    <td className="td text-brand-muted">{d.note || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
