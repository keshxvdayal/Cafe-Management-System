"use client";

import { ArrowRight, MapPin, Star, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useNow } from "@/components/AppShell";
import { Bars, SERIES } from "@/components/charts";
import { Badge, Card, HowItHelps, PageHeader, Progress, Stat } from "@/components/ui";
import { LIVE_OUTLET, OUTLETS, mulberry32, outletHistory } from "@/lib/data";
import { todaySnapshot } from "@/lib/metrics";
import { useStore } from "@/lib/store";
import { cn, money, moneyShort, num } from "@/lib/utils";

export default function Outlets() {
  const s = useStore();
  const now = useNow();
  const router = useRouter();

  const data = useMemo(() => OUTLETS.map((o) => {
    const h = outletHistory(o.id, now, 30);
    const prev = outletHistory(o.id, now, 60).slice(0, 30);
    const sales = h.reduce((a, x) => a + x.sales, 0);
    const prevSales = prev.reduce((a, x) => a + x.sales, 0);
    const profit = h.reduce((a, x) => a + x.sales * (1 - 0.05 / 1.05) - x.foodCost - x.expenses, 0);
    const orders = h.reduce((a, x) => a + x.orders, 0);
    const food = h.reduce((a, x) => a + x.foodCost, 0) / sales;
    const r = mulberry32(o.id.length * 17 + o.factor * 100);
    return { o, sales, profit, orders, margin: profit / sales, growth: sales / prevSales - 1, food, today: todaySnapshot(o.id, s, now), rating: 4.2 + r() * 0.6 };
  }).sort((a, b) => b.sales - a.sales), [now, s]);

  const maxSales = Math.max(...data.map((d) => d.sales));
  const totalSales = data.reduce((a, d) => a + d.sales, 0);
  const totalProfit = data.reduce((a, d) => a + d.profit, 0);
  const todayTotal = data.reduce((a, d) => a + d.today.sales, 0);

  return (
    <div>
      <PageHeader title="All Outlets" subtitle="All 7 Wafflesome outlets side by side — which one is growing, which one needs attention. Click any outlet to open its dashboard." />
      <HowItHelps>In this demo, GK-1 Flagship is fully live (orders, kitchen, stock). The other outlets show sample numbers so you can see how the company-wide view will look.</HowItHelps>

      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat tone="red" label="All outlets today" value={moneyShort(todayTotal)} hint="sales so far" />
        <Stat label="Last 30 days sales" value={moneyShort(totalSales)} />
        <Stat tone="dark" label="Last 30 days profit" value={moneyShort(totalProfit)} hint={`${Math.round((totalProfit / totalSales) * 100)}% margin`} />
        <Stat label="Best performer" value={data[0].o.short.replace(" (Flagship)", "")} hint={`${moneyShort(data[0].sales)} in 30 days`} />
      </div>

      <Card className="mb-5" title="Sales and profit by outlet" subtitle="Last 30 days">
        <Bars data={data.map((d) => ({ x: d.o.short.replace(" (Flagship)", ""), Sales: Math.round(d.sales), Profit: Math.round(d.profit) }))}
          series={[{ key: "Sales", name: "Sales", color: SERIES.red }, { key: "Profit", name: "Profit", color: SERIES.green }]} height={260} />
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.map((d, i) => (
          <button key={d.o.id} onClick={() => { s.setOutletView(d.o.id); router.push("/dashboard"); }} className="card group p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="flex items-center gap-2 font-display text-xl font-bold">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-wheat text-sm text-brand-brown">{i + 1}</span>{d.o.name}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-brand-muted"><MapPin size={12} />{d.o.address}, {d.o.city}</p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-brand-muted"><UserRound size={12} />{d.o.manager}</p>
              </div>
              {d.o.id === LIVE_OUTLET ? <Badge tone="green">Live</Badge> : <Badge tone="gray">Sample</Badge>}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-brand-cream p-2"><p className="text-[11px] text-brand-muted">Today</p><p className="font-semibold">{moneyShort(d.today.sales)}</p></div>
              <div className="rounded-xl bg-brand-cream p-2"><p className="text-[11px] text-brand-muted">Margin</p><p className={cn("font-semibold", d.margin < 0.12 ? "text-brand-red" : "text-[#15803d]")}>{Math.round(d.margin * 100)}%</p></div>
              <div className="rounded-xl bg-brand-cream p-2"><p className="text-[11px] text-brand-muted">Rating</p><p className="flex items-center justify-center gap-1 font-semibold">{d.rating.toFixed(1)}<Star size={12} className="fill-[#C98A12] text-[#C98A12]" /></p></div>
            </div>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs"><span className="text-brand-muted">30-day sales</span><span className="font-semibold">{money(d.sales)}</span></div>
              <Progress value={d.sales / maxSales} />
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-brand-muted">
              <span>{num(d.orders)} orders · avg {money(d.sales / d.orders)}</span>
              <span className={cn("font-semibold", d.growth >= 0 ? "text-[#15803d]" : "text-[#B42318]")}>{d.growth >= 0 ? "▲" : "▼"} {Math.abs(Math.round(d.growth * 100))}% vs prev.</span>
            </div>
            <p className="mt-3 flex items-center gap-1 text-sm font-semibold text-brand-red opacity-0 transition group-hover:opacity-100">Open dashboard <ArrowRight size={14} /></p>
          </button>
        ))}
      </div>
    </div>
  );
}
