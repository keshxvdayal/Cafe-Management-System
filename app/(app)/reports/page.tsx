"use client";

import { Download, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { useNow } from "@/components/AppShell";
import { Bars, CHANNEL_COLORS, CHANNEL_LABELS, RankBars, SERIES } from "@/components/charts";
import { OutletPicker } from "@/components/OutletPicker";
import { Card, PageHeader, Segmented, Stat } from "@/components/ui";
import { DAY, OUTLETS, itemSales30, outletHistory, startOfDay } from "@/lib/data";
import { history } from "@/lib/metrics";
import { useStore } from "@/lib/store";
import { cn, dateOf, downloadCSV, money, moneyShort, num } from "@/lib/utils";

export default function Reports() {
  const s = useStore();
  const now = useNow(600_000);
  const outlet = s.outletView;
  const [period, setPeriod] = useState<"month" | "last" | "30">("30");

  const { rows, label } = useMemo(() => {
    const all = history(outlet, now, 70);
    const d = new Date(now);
    const mStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const lStart = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime();
    if (period === "month") return { rows: all.filter((x) => x.date >= mStart), label: d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }) + " (so far)" };
    if (period === "last") return { rows: all.filter((x) => x.date >= lStart && x.date < mStart), label: new Date(lStart).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) };
    return { rows: all.slice(-30), label: "Last 30 days" };
  }, [outlet, now, period]);

  const ids = outlet === "all" ? OUTLETS.map((o) => o.id) : [outlet];
  const n = Math.max(1, rows.length);
  const sales = rows.reduce((a, x) => a + x.sales, 0);
  const gst = Math.round((sales * 0.05) / 1.05);
  const food = rows.reduce((a, x) => a + x.foodCost, 0);
  const exp = rows.reduce((a, x) => a + x.expenses, 0);
  const rent = Math.round(ids.reduce((a, id) => a + OUTLETS.find((o) => o.id === id)!.rent, 0) / 30 * n);
  const salaries = Math.round(ids.reduce((a, id) => a + 12000 * OUTLETS.find((o) => o.id === id)!.factor, 0) * n);
  const online = rows.reduce((a, x) => a + x.channel.zomato + x.channel.swiggy, 0);
  const other = exp - rent - salaries;
  const commission = Math.round(Math.min(other * 0.6, online * 0.2));
  const utilities = other - commission;
  const net = sales - gst - food - exp;
  const orders = rows.reduce((a, x) => a + x.orders, 0);

  const pl: { label: string; value: number; sub?: string; strong?: boolean; tone?: "in" | "out" | "total" }[] = [
    { label: "Total sales (money in)", value: sales, tone: "in", strong: true },
    { label: "GST collected for government", value: -gst, sub: "5% on every bill" },
    { label: "Ingredients used", value: -food, sub: `${Math.round((food / sales) * 100)}% of sales` },
    { label: "Gross profit", value: sales - gst - food, tone: "total", strong: true },
    { label: "Rent", value: -rent },
    { label: "Staff salaries", value: -salaries },
    { label: "Zomato / Swiggy commission", value: -commission },
    { label: "Electricity, gas, repairs, marketing & other", value: -utilities },
    { label: "Net profit (what you keep)", value: net, tone: "total", strong: true },
  ];

  const weekday = useMemo(() => {
    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const h = history(outlet, now, 56);
    return [1, 2, 3, 4, 5, 6, 0].map((d) => {
      const xs = h.filter((x) => new Date(x.date).getDay() === d);
      return { x: names[d], "Avg sales": Math.round(xs.reduce((a, x) => a + x.sales, 0) / xs.length) };
    });
  }, [outlet, now]);

  const weekly = useMemo(() => {
    const h = history(outlet, now, 56);
    const out = [] as Record<string, number | string>[];
    for (let i = 0; i < 8; i++) {
      const w = h.slice(i * 7, i * 7 + 7);
      const row: Record<string, number | string> = { x: `${dateOf(w[0].date)}` };
      (["dine-in", "takeaway", "zomato", "swiggy"] as const).forEach((k) => (row[CHANNEL_LABELS[k]] = w.reduce((a, x) => a + x.channel[k], 0)));
      out.push(row);
    }
    return out;
  }, [outlet, now]);

  const items = useMemo(() => itemSales30(outlet, now, s.menu).sort((a, b) => b.revenue - a.revenue), [outlet, now, s.menu]);
  const outletName = outlet === "all" ? "All outlets" : OUTLETS.find((o) => o.id === outlet)!.name;

  return (
    <div>
      <PageHeader title="Reports" subtitle={`Profit & loss in plain words for ${outletName} — ${label}. Download for your CA anytime.`}
        actions={<>
          <OutletPicker />
          <button className="btn-ghost" onClick={() => downloadCSV(`wafflesome-pnl-${outlet}.csv`, [["Line", "Amount"], ...pl.map((p) => [p.label, p.value]), [], ["Date", "Sales", "Orders", "Ingredients", "Expenses", "Profit"], ...rows.map((r) => [dateOf(r.date, { day: "2-digit", month: "short", year: "numeric" }), r.sales, r.orders, r.foodCost, r.expenses, r.sales - r.foodCost - r.expenses])])}><Download size={16} /> Excel</button>
          <button className="btn-ghost no-print" onClick={() => window.print()}><Printer size={16} /></button>
        </>} />

      <Segmented className="mb-5" value={period} onChange={setPeriod} options={[{ value: "30", label: "Last 30 days" }, { value: "month", label: "This month" }, { value: "last", label: "Last month" }]} />

      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat tone="red" label="Total sales" value={moneyShort(sales)} hint={`${num(orders)} orders`} />
        <Stat tone="dark" label="Net profit" value={moneyShort(net)} hint={`${Math.round((net / sales) * 100)}% of sales`} />
        <Stat label="Average daily sales" value={moneyShort(sales / n)} hint={`over ${n} days`} />
        <Stat label="Average bill" value={money(sales / Math.max(1, orders))} />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr_1fr]">
        <Card title="Profit & loss" subtitle="Where every ₹100 of sales went">
          <ul>
            {pl.map((p) => (
              <li key={p.label} className={cn("flex items-center justify-between gap-3 py-2.5", p.tone === "total" ? "border-t-2 border-brand-beige" : "border-t border-brand-beige/40", p.strong && "font-semibold")}>
                <span>
                  <span className={cn(p.tone === "total" && "font-display text-lg")}>{p.label}</span>
                  {p.sub && <span className="ml-2 text-xs font-normal text-brand-muted">{p.sub}</span>}
                </span>
                <span className="flex items-center gap-3">
                  <span className="hidden w-24 sm:block"><span className="block h-1.5 rounded-full" style={{ width: `${Math.min(100, (Math.abs(p.value) / sales) * 100)}%`, background: p.value < 0 ? SERIES.amber : p.tone === "total" ? SERIES.green : SERIES.red }} /></span>
                  <span className={cn("w-28 text-right", p.tone === "total" && "font-display text-lg", p.value < 0 && "text-brand-muted")}>{p.value < 0 ? `−${money(-p.value)}` : money(p.value)}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-2xl bg-brand-cream p-4 text-sm">
            <p className="font-semibold">Out of every ₹100 of sales</p>
            <div className="mt-2 flex h-4 overflow-hidden rounded-full">
              {[{ v: gst, c: "#9b8f82", l: "GST" }, { v: food, c: SERIES.amber, l: "Ingredients" }, { v: rent + salaries, c: SERIES.blue, l: "Rent & staff" }, { v: commission + utilities, c: "#CBB08A", l: "Other" }, { v: Math.max(0, net), c: SERIES.green, l: "Profit" }].map((x) => (
                <span key={x.l} style={{ width: `${(x.v / sales) * 100}%`, background: x.c }} className="border-r-2 border-white last:border-0" title={`${x.l}: ₹${Math.round((x.v / sales) * 100)}`} />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-brand-muted">
              {[{ v: gst, c: "#9b8f82", l: "GST" }, { v: food, c: SERIES.amber, l: "Ingredients" }, { v: rent + salaries, c: SERIES.blue, l: "Rent & staff" }, { v: commission + utilities, c: "#CBB08A", l: "Other costs" }, { v: net, c: SERIES.green, l: "Your profit" }].map((x) => (
                <span key={x.l} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: x.c }} />{x.l} <b className="text-brand-ink">₹{Math.round((x.v / sales) * 100)}</b></span>
              ))}
            </div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="Busiest days of the week" subtitle="Average sales by day (last 8 weeks) — plan staff around this">
            <Bars data={weekday} series={[{ key: "Avg sales", name: "Avg sales", color: SERIES.red }]} height={210} />
          </Card>
          <Card title="Weekly sales by order type" subtitle="Last 8 weeks">
            <Bars stacked data={weekly} height={230} series={(["dine-in", "takeaway", "zomato", "swiggy"] as const).map((k) => ({ key: CHANNEL_LABELS[k], name: CHANNEL_LABELS[k], color: CHANNEL_COLORS[k] }))} />
          </Card>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Top 10 items by money earned" subtitle="Last 30 days">
          <RankBars rows={items.slice(0, 10).map((x) => ({ label: x.item.name, value: x.revenue, sub: `${num(x.units)} sold` }))} valueFmt={moneyShort} />
        </Card>
        <Card title="Slowest 8 items" subtitle="Consider a combo, a promotion, or removing them">
          <RankBars rows={items.slice(-8).reverse().map((x) => ({ label: x.item.name, value: x.revenue, sub: `${num(x.units)} sold` }))} valueFmt={moneyShort} color={SERIES.amber} />
        </Card>
      </div>

      {outlet === "all" && (
        <Card className="mt-5" title="Outlet-wise profit" subtitle={label}>
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-y border-brand-beige/60 bg-brand-cream/60"><tr><th className="th">Outlet</th><th className="th text-right">Sales</th><th className="th text-right">Ingredients</th><th className="th text-right">Other costs</th><th className="th text-right">Profit</th><th className="th text-right">Margin</th></tr></thead>
              <tbody className="divide-y divide-brand-beige/50">
                {OUTLETS.map((o) => {
                  const h = outletHistory(o.id, now, 70).filter((x) => rows.some((r) => r.date === x.date));
                  const sl = h.reduce((a, x) => a + x.sales, 0), fd = h.reduce((a, x) => a + x.foodCost, 0), ex = h.reduce((a, x) => a + x.expenses, 0);
                  const pr = sl * (1 - 0.05 / 1.05) - fd - ex;
                  return <tr key={o.id}><td className="td font-medium">{o.name}</td><td className="td text-right">{money(sl)}</td><td className="td text-right text-brand-muted">{money(fd)}</td><td className="td text-right text-brand-muted">{money(ex)}</td><td className={cn("td text-right font-semibold", pr < 0 && "text-brand-red")}>{money(pr)}</td><td className="td text-right">{Math.round((pr / sl) * 100)}%</td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <p className="mt-6 text-xs text-brand-muted">Figures before {dateOf(startOfDay(now))} are demo history. Today&apos;s live numbers are on the Dashboard. Data refreshed {dateOf(now - DAY)}.</p>
    </div>
  );
}
