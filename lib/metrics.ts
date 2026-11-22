import { DAY, LIVE_OUTLET, OUTLETS, RECIPES, bizDayStart, bizOpen, itemFoodCost, itemSales30, mulberry32, outletHistory } from "./data";
import type { Channel, DailyStat, Expense, Ingredient, MenuItem, Order, PayMode } from "./types";
import { GST_RATE, orderTotals } from "./utils";

/** Fixed monthly costs are shown in the monthly report, not in "today's spend". */
export const FIXED_CATEGORIES = ["Rent", "Salaries", "Electricity"];

export interface TodaySnapshot {
  sales: number;
  orders: number;
  avgBill: number;
  gst: number;
  foodCost: number;
  spend: number;
  profit: number;
  channel: Record<Channel, number>;
  payment: Record<PayMode, number>;
  hourly: { hour: number; sales: number }[];
  topItems: { item: MenuItem; qty: number; revenue: number }[];
  live: boolean;
}

const emptyChannels = (): Record<Channel, number> => ({ "dine-in": 0, takeaway: 0, zomato: 0, swiggy: 0 });
const emptyPay = (): Record<PayMode, number> => ({ upi: 0, card: 0, cash: 0, online: 0 });

/** Hour-by-hour buckets from opening time (10 AM) up to now, crossing midnight correctly. */
function hourBuckets(now: number) {
  const open = bizOpen(now);
  const n = Math.min(16, Math.max(1, Math.ceil((now - open) / 3600_000)));
  return { open, hours: Array.from({ length: n }, (_, i) => new Date(open + i * 3600_000).getHours()) };
}

export function paidToday(orders: Order[], now = Date.now()) {
  const t0 = bizDayStart(now);
  return orders.filter((o) => o.status === "paid" && (o.paidAt ?? o.createdAt) >= t0);
}

function liveSnapshot(orders: Order[], menu: MenuItem[], ingredients: Ingredient[], expenses: Expense[], now: number): TodaySnapshot {
  const paid = paidToday(orders, now);
  const channel = emptyChannels();
  const payment = emptyPay();
  const { open, hours } = hourBuckets(now);
  const buckets = hours.map(() => 0);
  const itemMap = new Map<string, { qty: number; revenue: number }>();
  let sales = 0;
  let gst = 0;
  let foodCost = 0;
  for (const o of paid) {
    const t = orderTotals(o, menu);
    sales += t.total;
    gst += t.gst;
    channel[o.channel] += t.total;
    payment[o.payment ?? "cash"] += t.total;
    const idx = Math.floor(((o.paidAt ?? o.createdAt) - open) / 3600_000);
    buckets[Math.max(0, Math.min(buckets.length - 1, idx))] += t.total;
    for (const l of o.lines) {
      foodCost += itemFoodCost(l.itemId, ingredients) * l.qty;
      const mi = menu.find((m) => m.id === l.itemId);
      const cur = itemMap.get(l.itemId) ?? { qty: 0, revenue: 0 };
      itemMap.set(l.itemId, { qty: cur.qty + l.qty, revenue: cur.revenue + (mi?.price ?? 0) * l.qty });
    }
  }
  const t0 = bizDayStart(now);
  const spend = expenses.filter((e) => e.date >= t0 && !FIXED_CATEGORIES.includes(e.category)).reduce((s, e) => s + e.amount, 0);
  const hourly = hours.map((hour, i) => ({ hour, sales: Math.round(buckets[i]) }));
  const topItems = [...itemMap.entries()]
    .map(([id, v]) => ({ item: menu.find((m) => m.id === id)!, ...v }))
    .filter((x) => x.item)
    .sort((a, b) => b.qty - a.qty);
  return {
    sales, orders: paid.length, avgBill: paid.length ? sales / paid.length : 0, gst, foodCost: Math.round(foodCost), spend,
    profit: Math.round(sales - gst - foodCost - spend), channel, payment, hourly, topItems, live: true,
  };
}

function dayFraction(now: number) {
  return Math.min(1, Math.max(0.15, (now - bizOpen(now)) / (15 * 3600_000)));
}

function simulatedSnapshot(outletId: string, menu: MenuItem[], now: number): TodaySnapshot {
  const hist = outletHistory(outletId, bizOpen(now), 28);
  const dow = new Date(bizOpen(now)).getDay();
  const same = hist.filter((d) => new Date(d.date).getDay() === dow);
  const base = same.reduce((s, d) => s + d.sales, 0) / Math.max(1, same.length);
  const f = dayFraction(now);
  const r = mulberry32(outletId.length * 101 + Math.floor(bizDayStart(now) / DAY));
  const sales = Math.round(base * f * (0.92 + r() * 0.16));
  const orders = Math.round(sales / (410 + r() * 40));
  const gst = Math.round((sales * GST_RATE) / (1 + GST_RATE));
  const foodCost = Math.round(sales * (0.3 + r() * 0.03));
  const spend = Math.round(sales * (0.07 + r() * 0.04));
  const last = hist[hist.length - 1];
  const scale = sales / last.sales;
  const channel = Object.fromEntries(Object.entries(last.channel).map(([k, v]) => [k, Math.round(v * scale)])) as Record<Channel, number>;
  const payment = Object.fromEntries(Object.entries(last.payment).map(([k, v]) => [k, Math.round(v * scale)])) as Record<PayMode, number>;
  const curve = (h: number) => (h < 5 ? 0.6 : h < 12 ? 0.5 : h < 15 ? 0.9 : h < 17 ? 0.7 : h < 22 ? 1.4 : 0.9);
  const hrs = hourBuckets(now).hours;
  const wsum = hrs.reduce((s, h) => s + curve(h), 0);
  const hourly = hrs.map((h) => ({ hour: h, sales: Math.round((sales * curve(h)) / wsum) }));
  const items = itemSales30(outletId, now, menu);
  const totalUnits = items.reduce((s, x) => s + x.units, 0);
  const avgPrice = items.reduce((s, x) => s + x.revenue, 0) / Math.max(1, totalUnits);
  const todayUnits = (sales / 1.05) / avgPrice;
  const topItems = items
    .map((x) => ({ item: x.item, qty: Math.round((x.units / totalUnits) * todayUnits), revenue: 0 }))
    .map((x) => ({ ...x, revenue: x.qty * x.item.price }))
    .sort((a, b) => b.qty - a.qty);
  return { sales, orders, avgBill: orders ? sales / orders : 0, gst, foodCost, spend, profit: sales - gst - foodCost - spend, channel, payment, hourly, topItems, live: false };
}

export function todaySnapshot(
  outletId: string,
  s: { orders: Order[]; menu: MenuItem[]; ingredients: Ingredient[]; expenses: Expense[] },
  now = Date.now(),
): TodaySnapshot {
  if (outletId === LIVE_OUTLET) return liveSnapshot(s.orders, s.menu, s.ingredients, s.expenses, now);
  if (outletId !== "all") return simulatedSnapshot(outletId, s.menu, now);
  const parts = OUTLETS.map((o) => todaySnapshot(o.id, s, now));
  const sum = (k: keyof TodaySnapshot) => parts.reduce((a, p) => a + (p[k] as number), 0);
  const channel = emptyChannels();
  const payment = emptyPay();
  const itemMap = new Map<string, { item: MenuItem; qty: number; revenue: number }>();
  for (const p of parts) {
    (Object.keys(channel) as Channel[]).forEach((k) => (channel[k] += p.channel[k]));
    (Object.keys(payment) as PayMode[]).forEach((k) => (payment[k] += p.payment[k]));
    p.topItems.forEach((t) => {
      const cur = itemMap.get(t.item.id) ?? { item: t.item, qty: 0, revenue: 0 };
      itemMap.set(t.item.id, { item: t.item, qty: cur.qty + t.qty, revenue: cur.revenue + t.revenue });
    });
  }
  const sales = sum("sales");
  const orders = sum("orders");
  return {
    sales, orders, avgBill: orders ? sales / orders : 0, gst: sum("gst"), foodCost: sum("foodCost"), spend: sum("spend"), profit: sum("profit"),
    channel, payment,
    hourly: parts[0].hourly.map((h, i) => ({ hour: h.hour, sales: parts.reduce((a, p) => a + (p.hourly[i]?.sales ?? 0), 0) })),
    topItems: [...itemMap.values()].sort((a, b) => b.qty - a.qty),
    live: false,
  };
}

/** Same time yesterday, for the "vs yesterday" comparison. */
export function yesterdaySameTime(outletId: string, now = Date.now()) {
  const ids = outletId === "all" ? OUTLETS.map((o) => o.id) : [outletId];
  const f = dayFraction(now);
  let sales = 0;
  let orders = 0;
  for (const id of ids) {
    const y = outletHistory(id, bizOpen(now), 1)[0];
    sales += y.sales * f;
    orders += y.orders * f;
  }
  return { sales, orders };
}

export function history(outletId: string, now: number, days: number): DailyStat[] {
  const ids = outletId === "all" ? OUTLETS.map((o) => o.id) : [outletId];
  const all = ids.map((id) => outletHistory(id, now, days));
  return all[0].map((d, i) => {
    const acc: DailyStat = { date: d.date, sales: 0, orders: 0, foodCost: 0, expenses: 0, channel: emptyChannels(), payment: emptyPay() };
    for (const h of all) {
      const x = h[i];
      acc.sales += x.sales;
      acc.orders += x.orders;
      acc.foodCost += x.foodCost;
      acc.expenses += x.expenses;
      (Object.keys(acc.channel) as Channel[]).forEach((k) => (acc.channel[k] += x.channel[k]));
      (Object.keys(acc.payment) as PayMode[]).forEach((k) => (acc.payment[k] += x.payment[k]));
    }
    return acc;
  });
}

/** Average daily use of each ingredient at the live outlet (from the last 30 days of item sales). */
export function dailyUsage(menu: MenuItem[], now = Date.now()) {
  const sales = itemSales30(LIVE_OUTLET, now, menu);
  const use = new Map<string, number>();
  for (const s of sales) {
    for (const [iid, q] of RECIPES[s.item.id] ?? []) use.set(iid, (use.get(iid) ?? 0) + (q * s.units) / 30);
  }
  return use;
}

export function daysLeft(ing: Ingredient, usage: Map<string, number>) {
  const u = usage.get(ing.id) ?? 0;
  return u > 0 ? ing.stock / u : Infinity;
}

/** Tomorrow's expected sales and item quantities (same weekday average × recent trend). */
export function forecastTomorrow(outletId: string, menu: MenuItem[], now = Date.now()) {
  const ref = bizOpen(now);
  const hist = history(outletId, ref, 35);
  const tomorrowDow = new Date(ref + DAY).getDay();
  const same = hist.filter((d) => new Date(d.date).getDay() === tomorrowDow);
  const sales = (same.reduce((s, d) => s + d.sales, 0) / Math.max(1, same.length)) * 1.03;
  const items = itemSales30(outletId, now, menu);
  const avgDaily = hist.slice(-30).reduce((s, d) => s + d.sales, 0) / 30;
  const ratio = sales / avgDaily;
  return {
    sales: Math.round(sales),
    orders: Math.round(same.reduce((s, d) => s + d.orders, 0) / Math.max(1, same.length) * 1.03),
    ratio,
    dayName: new Date(ref + DAY).toLocaleDateString("en-IN", { weekday: "long" }),
    items: items.map((x) => ({ item: x.item, qty: Math.round((x.units / 30) * ratio) })).sort((a, b) => b.qty - a.qty),
  };
}
