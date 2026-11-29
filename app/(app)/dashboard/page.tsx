"use client";

import { ArrowRight, ChefHat, IndianRupee, PiggyBank, Receipt, ShoppingBag, Sparkles, Wallet } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { useNow } from "@/components/AppShell";
import { Bars, CHANNEL_COLORS, CHANNEL_LABELS, Donut, PAY_COLORS, PAY_LABELS, RankBars, SERIES, TrendChart } from "@/components/charts";
import { InsightCard } from "@/components/InsightCard";
import { OutletPicker } from "@/components/OutletPicker";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { generateInsights } from "@/lib/ai";
import { LIVE_OUTLET, OUTLETS } from "@/lib/data";
import { dailyUsage, daysLeft, history, todaySnapshot, yesterdaySameTime } from "@/lib/metrics";
import { useStore } from "@/lib/store";
import { dateOf, fmtQty, money, moneyShort, num } from "@/lib/utils";

function greeting(now: number) {
  const h = new Date(now).getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function Dashboard() {
  const s = useStore();
  const now = useNow();
  const outlet = s.outletView;
  const isLive = outlet === LIVE_OUTLET;
  const snap = useMemo(() => todaySnapshot(outlet, s, now), [outlet, s.orders, s.menu, s.ingredients, s.expenses, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const yest = useMemo(() => yesterdaySameTime(outlet, now), [outlet, now]);
  const trend = useMemo(() => history(outlet, now, 30).map((d) => ({ x: d.date, Sales: d.sales, Expenses: d.foodCost + d.expenses, Profit: Math.round(d.sales * (1 - 0.05 / 1.05) - d.foodCost - d.expenses) })), [outlet, now]);
  const insights = useMemo(() => generateInsights(s, now).slice(0, 2),[s.ingredients, s.orders, s.reviews, s.bills, s.attendance, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const usage = useMemo(() => dailyUsage(s.menu, now), [s.menu, now]);
  const low = s.ingredients.filter((i) => i.stock <= i.reorderAt).sort((a, b) => daysLeft(a, usage) - daysLeft(b, usage));
  const kitchen = s.orders.filter((o) => ["new", "preparing", "ready"].includes(o.status));
  const outletName = outlet === "all" ? "All outlets" : OUTLETS.find((o) => o.id === outlet)!.short;
  const leaderboard = useMemo(() => OUTLETS.map((o) => ({ o, t: todaySnapshot(o.id, s, now) })).sort((a, b) => b.t.sales - a.t.sales), [s.orders, now]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <PageHeader
        eyebrow={`${greeting(now)}, ${s.session?.name.split(" ")[0]}`}
        title="Today at a glance"
        subtitle={`Live numbers for ${outletName}. Everything updates automatically as orders are billed.`}
        actions={<><OutletPicker /><Link href="/reports" className="btn-ghost">Full report <ArrowRight size={16} /></Link></>}
      />

      {/* Headline numbers */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat tone="red" label="Today's Sales" value={money(snap.sales)} icon={<IndianRupee size={18} />}
          delta={{ value: yest.sales ? snap.sales / yest.sales - 1 : 0, label: "vs same time yesterday" }}
          help="Total of all bills paid today, including GST. Zomato & Swiggy orders are included." />
        <Stat label="Money Spent Today" value={money(snap.foodCost + snap.spend)} icon={<Wallet size={18} />}
          hint={<>Ingredients {moneyShort(snap.foodCost)} · Bills {moneyShort(snap.spend)}</>}
          help="Ingredients used in today's orders (calculated automatically from recipes) plus expenses entered today, such as milk, fruits and gas." />
        <Stat tone="dark" label="Today's Profit" value={money(snap.profit)} icon={<PiggyBank size={18} />}
          hint={<>{snap.sales ? Math.round((snap.profit / snap.sales) * 100) : 0}% of sales kept</>}
          help="Sales − GST − ingredients used − today's expenses. Rent and salaries are counted in the monthly report." />
        <Stat label="Orders Today" value={num(snap.orders)} icon={<Receipt size={18} />}
          hint={<>Average bill {money(snap.avgBill)}</>}
          delta={{ value: yest.orders ? snap.orders / yest.orders - 1 : 0, label: "vs yesterday" }} />
      </div>

      {/* Sales by hour + payment split */}
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Sales through the day" subtitle="Hover over a bar to see the amount for that hour">
          <Bars height={250} data={snap.hourly.map((h) => ({ x: h.hour, Sales: h.sales }))} series={[{ key: "Sales", name: "Sales", color: SERIES.red }]}
            xFmt={(h) => { const n = Number(h); return `${n % 12 || 12}${n < 12 || n === 24 ? "am" : "pm"}`; }} />
        </Card>
        <Card title="How customers paid" subtitle="Cash, UPI and card shown separately for the day-end match">
          <Donut centerLabel="Collected" centerValue={moneyShort(snap.sales)}
            data={(["upi", "card", "cash", "online"] as const).map((k) => ({ key: k, name: PAY_LABELS[k], value: Math.round(snap.payment[k]), color: PAY_COLORS[k] }))} />
          <Link href="/cash" className="mt-4 flex items-center justify-between rounded-xl bg-brand-cream px-3 py-2.5 text-sm font-medium hover:bg-brand-wheat">
            Cash in drawer should be <span className="font-bold">{money(s.openingCash + snap.payment.cash)}</span>
          </Link>
        </Card>
      </div>

      {/* Trend + AI */}
      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Last 30 days" subtitle="Daily sales, total costs (ingredients, rent, salaries, bills) and what's left as profit">
          <TrendChart data={trend} xFmt={(v) => dateOf(Number(v))} height={360}
            series={[{ key: "Sales", name: "Sales", color: SERIES.red, area: true }, { key: "Expenses", name: "Costs", color: SERIES.amber }, { key: "Profit", name: "Profit", color: SERIES.green }]} />
        </Card>
        <Card title={<span className="flex items-center gap-2"><Sparkles size={18} className="text-brand-red" /> AI suggestions</span>} subtitle="What to do today, based on your numbers"
          action={<Link href="/ai" className="text-sm font-semibold text-brand-red">See all</Link>}>
          <div className="space-y-3">
            {insights.map((i) => <InsightCard key={i.id} insight={i} compact />)}
          </div>
        </Card>
      </div>

      {/* Items, channels, stock, kitchen */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Best sellers today" subtitle="Number of plates / cups sold">
          <RankBars rows={snap.topItems.slice(0, 6).map((t) => ({ label: t.item.name, value: t.qty, sub: moneyShort(t.revenue) }))} valueFmt={(n) => `${n} sold`} />
        </Card>
        <Card title="Where orders came from" subtitle="Dine-in, takeaway and delivery apps">
          <Donut data={(["dine-in", "takeaway", "zomato", "swiggy"] as const).map((k) => ({ key: k, name: CHANNEL_LABELS[k], value: Math.round(snap.channel[k]), color: CHANNEL_COLORS[k] }))} />
        </Card>

        {outlet === "all" ? (
          <Card title="Outlet leaderboard" subtitle="Sales so far today" action={<Link href="/outlets" className="text-sm font-semibold text-brand-red">Compare</Link>}>
            <RankBars rows={leaderboard.map((l) => ({ label: l.o.short, value: Math.round(l.t.sales) }))} valueFmt={moneyShort} color={SERIES.blue} />
          </Card>
        ) : (
          <Card title="Stock alerts" subtitle={isLive ? "Running low — order before it runs out" : "Showing live stock for GK-1 Flagship"}
            action={<Link href="/inventory" className="text-sm font-semibold text-brand-red">Open stock</Link>}>
            {low.length === 0 ? <p className="text-sm text-brand-muted">All ingredients are well stocked.</p> : (
              <ul className="divide-y divide-brand-beige/60">
                {low.slice(0, 6).map((i) => {
                  const d = daysLeft(i, usage);
                  return (
                    <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{i.name}</p>
                        <p className="text-xs text-brand-muted">{fmtQty(i.stock, i.unit)} left</p>
                      </div>
                      <Badge tone={d < 1 ? "red" : "amber"}>{!Number.isFinite(d) ? "Below re-order level" : d < 1 ? "Runs out today" : `~${d.toFixed(1)} days left`}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        )}
      </div>

      {/* Live strip */}
      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
        <Link href="/kitchen" className="card flex items-center gap-4 p-5 transition hover:border-brand-sand hover:shadow-lg">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-wheat text-brand-brown"><ChefHat size={22} /></span>
          <div className="flex-1">
            <p className="text-sm text-brand-muted">In the kitchen right now</p>
            <p className="font-display text-2xl font-bold">{kitchen.length} orders</p>
          </div>
          <div className="text-right text-xs text-brand-muted">
            <p><b className="text-brand-red">{kitchen.filter((o) => o.status === "new").length}</b> new</p>
            <p><b className="text-[#9A5B00]">{kitchen.filter((o) => o.status === "preparing").length}</b> cooking</p>
            <p><b className="text-[#15803d]">{kitchen.filter((o) => o.status === "ready").length}</b> ready</p>
          </div>
        </Link>
        <Link href="/pos" className="card flex items-center gap-4 p-5 transition hover:border-brand-sand hover:shadow-lg">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-red text-white"><ShoppingBag size={22} /></span>
          <div className="flex-1">
            <p className="text-sm text-brand-muted">Tables occupied</p>
            <p className="font-display text-2xl font-bold">{new Set(s.orders.filter((o) => o.tableId && o.status !== "paid" && o.status !== "cancelled").map((o) => o.tableId)).size} of 14</p>
          </div>
          <ArrowRight size={18} className="text-brand-muted" />
        </Link>
        <Link href="/vendors" className="card flex items-center gap-4 p-5 transition hover:border-brand-sand hover:shadow-lg">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-wheat text-brand-brown"><Wallet size={22} /></span>
          <div className="flex-1">
            <p className="text-sm text-brand-muted">Still to pay vendors</p>
            <p className="font-display text-2xl font-bold">{money(s.bills.reduce((a, b) => a + b.amount - b.paid, 0))}</p>
          </div>
          <ArrowRight size={18} className="text-brand-muted" />
        </Link>
      </div>
    </div>
  );
}
