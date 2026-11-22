// "Brioways AI" — insights computed from the café's own live data.
// In the prototype these are rule-based; in production the same data feeds an LLM.
import { DAY, LIVE_OUTLET, OUTLETS, outletHistory, startOfDay } from "./data";
import { dailyUsage, daysLeft, forecastTomorrow, history, todaySnapshot } from "./metrics";
import type { AttendanceMark, Customer, Expense, Ingredient, MenuItem, Order, Review, StaffMember, Vendor, VendorBill } from "./types";
import { fmtQty, money, moneyShort, pct } from "./utils";

export interface Insight {
  id: string;
  kind: "alert" | "opportunity" | "tip";
  title: string;
  detail: string;
  impact?: string;
  action?: { label: string; href: string };
}

export interface AIContext {
  menu: MenuItem[];
  ingredients: Ingredient[];
  orders: Order[];
  expenses: Expense[];
  vendors: Vendor[];
  bills: VendorBill[];
  staff: StaffMember[];
  attendance: Record<string, Record<number, AttendanceMark>>;
  customers: Customer[];
  reviews: Review[];
}

export function generateInsights(c: AIContext, now = Date.now()): Insight[] {
  const out: Insight[] = [];
  const usage = dailyUsage(c.menu, now);

  // 1. Stock running out
  const risky = c.ingredients
    .map((i) => ({ i, d: daysLeft(i, usage) }))
    .filter((x) => x.d < 2)
    .sort((a, b) => a.d - b.d);
  if (risky.length) {
    const top = risky[0];
    const need = Math.max(0, top.i.parLevel - top.i.stock);
    const vendor = c.vendors.find((v) => v.id === top.i.vendorId);
    out.push({
      id: "stock",
      kind: "alert",
      title: `${top.i.name} will run out ${top.d < 1 ? "today" : "by tomorrow"}`,
      detail: `Only ${fmtQty(top.i.stock, top.i.unit)} left and you use about ${fmtQty(usage.get(top.i.id) ?? 0, top.i.unit)} a day. Order ${fmtQty(need, top.i.unit)} from ${vendor?.name ?? "your vendor"}.${risky.length > 1 ? ` ${risky.length - 1} more item${risky.length > 2 ? "s" : ""} also need re-ordering.` : ""}`,
      impact: "Avoid 'sold out' on bestsellers",
      action: { label: "Re-order now", href: "/inventory" },
    });
  }

  // 2. Weekend / tomorrow forecast → staffing
  const fc = forecastTomorrow(LIVE_OUTLET, c.menu, now);
  if (fc.ratio > 1.15) {
    out.push({
      id: "forecast",
      kind: "opportunity",
      title: `${fc.dayName} will be ${pct(fc.ratio - 1)} busier than usual`,
      detail: `Expected sales about ${moneyShort(fc.sales)} at GK-1. Add 1 extra waffle chef and 1 server for the 6–11 PM rush, and prep ${fc.items[0].qty}+ ${fc.items[0].item.name}s.`,
      impact: `Up to ${moneyShort(fc.sales * 0.06)} extra sales by cutting wait time`,
      action: { label: "Plan staff", href: "/staff" },
    });
  } else {
    out.push({
      id: "forecast",
      kind: "tip",
      title: `${fc.dayName} looks like a normal day`,
      detail: `Expected sales about ${moneyShort(fc.sales)} and ${fc.orders} orders at GK-1. Top seller will be ${fc.items[0].item.name} (~${fc.items[0].qty}).`,
      action: { label: "See forecast", href: "/ai" },
    });
  }

  // 3. Food cost creeping up
  const h = history(LIVE_OUTLET, now, 28);
  const fcLast = h.slice(-7).reduce((s, d) => s + d.foodCost, 0) / h.slice(-7).reduce((s, d) => s + d.sales, 0);
  const fcPrev = h.slice(0, 21).reduce((s, d) => s + d.foodCost, 0) / h.slice(0, 21).reduce((s, d) => s + d.sales, 0);
  if (fcLast > fcPrev + 0.01) {
    out.push({
      id: "foodcost",
      kind: "alert",
      title: `Ingredient cost went up to ${pct(fcLast, 1)} of sales`,
      detail: `Last 3 weeks it was ${pct(fcPrev, 1)}. Most of the jump is strawberries and imported spreads. Check wastage and portion sizes, or raise Strawberry Nutella items by ₹10–20.`,
      impact: `≈ ${moneyShort((fcLast - fcPrev) * h.slice(-7).reduce((s, d) => s + d.sales, 0) * 4.3)} a month`,
      action: { label: "See wastage", href: "/inventory" },
    });
  }

  // 4. Weakest outlet
  const margins = OUTLETS.map((o) => {
    const d = outletHistory(o.id, now, 30);
    const sales = d.reduce((s, x) => s + x.sales, 0);
    const profit = d.reduce((s, x) => s + x.sales * (1 - 0.05 / 1.05) - x.foodCost - x.expenses, 0);
    return { o, sales, margin: profit / sales };
  }).sort((a, b) => a.margin - b.margin);
  const weak = margins[0];
  const best = margins[margins.length - 1];
  out.push({
    id: "outlet",
    kind: "tip",
    title: `${weak.o.name} has the lowest profit margin (${pct(weak.margin)})`,
    detail: `Compared with ${best.o.name} at ${pct(best.margin)}. Rent and staff take a bigger share of its ${moneyShort(weak.sales)} monthly sales. Try a weekday combo offer to bring in more customers, or share staff with a nearby outlet.`,
    action: { label: "Compare outlets", href: "/outlets" },
  });

  // 5. Lapsed loyal customers
  const lapsed = c.customers.filter((x) => x.visits >= 8 && now - x.lastVisit > 30 * DAY);
  if (lapsed.length) {
    out.push({
      id: "lapsed",
      kind: "opportunity",
      title: `${lapsed.length} regular customers haven't come in 30+ days`,
      detail: `Including ${lapsed.slice(0, 2).map((x) => x.name).join(" and ")}. Send them a "We miss you — free coffee with any waffle" WhatsApp message.`,
      impact: `≈ ${money(lapsed.reduce((s, x) => s + x.spend / x.visits, 0))} if each comes back once`,
      action: { label: "View customers", href: "/customers" },
    });
  }

  // 6. Unanswered bad reviews
  const bad = c.reviews.filter((r) => r.rating <= 3 && !r.replied);
  if (bad.length) {
    out.push({
      id: "reviews",
      kind: "alert",
      title: `${bad.length} unhappy review${bad.length > 1 ? "s" : ""} waiting for a reply`,
      detail: `"${bad[0].text}" — ${bad[0].customer} on ${bad[0].source}. A quick, polite reply often turns a 2★ into a repeat customer.`,
      action: { label: "Reply now", href: "/customers" },
    });
  }

  // 7. Vendor dues
  const overdue = c.bills.filter((b) => b.amount > b.paid && now - b.date > (c.vendors.find((v) => v.id === b.vendorId)?.paymentTermsDays ?? 0) * DAY);
  if (overdue.length) {
    const total = overdue.reduce((s, b) => s + b.amount - b.paid, 0);
    out.push({
      id: "dues",
      kind: "tip",
      title: `${money(total)} of vendor payments are overdue`,
      detail: `${overdue.length} bills are past their credit period. Paying on time keeps prices stable and supply reliable.`,
      action: { label: "Open vendors", href: "/vendors" },
    });
  }

  // 8. Slow movers
  const today = todaySnapshot(LIVE_OUTLET, c, now);
  const sold = new Set(today.topItems.map((t) => t.item.id));
  const slow = c.menu.filter((mi) => mi.available && !sold.has(mi.id) && mi.popularity <= 3);
  if (slow.length >= 2) {
    out.push({
      id: "slow",
      kind: "tip",
      title: `${slow.length} menu items haven't sold today`,
      detail: `${slow.slice(0, 3).map((x) => x.name).join(", ")}. Consider featuring one as "Waffle of the Day" or pairing it in a combo.`,
      action: { label: "Open menu", href: "/menu" },
    });
  }

  // 9. Staff absent today
  const t0 = startOfDay(now);
  const absent = c.staff.filter((s) => c.attendance[s.id]?.[t0] === "absent");
  if (absent.length) {
    out.push({
      id: "absent",
      kind: "alert",
      title: `${absent.length} staff absent today`,
      detail: `${absent.map((a) => `${a.name} (${a.role})`).join(", ")}. Evening rush may be short-handed.`,
      action: { label: "Attendance", href: "/staff" },
    });
  }

  return out;
}

/* ------------------------------ Ask-the-AI chat ----------------------------- */

export const SUGGESTED_QUESTIONS = [
  "How much did we sell today?",
  "What is my profit today?",
  "Which item sells the most?",
  "What should I re-order?",
  "Which outlet is doing best?",
  "Who is absent today?",
  "How much do we owe vendors?",
  "What will sales be tomorrow?",
];

export function answer(q: string, c: AIContext, now = Date.now()): string {
  const s = q.toLowerCase();
  const today = todaySnapshot(LIVE_OUTLET, c, now);
  const has = (...w: string[]) => w.some((x) => s.includes(x));

  if (has("profit", "munafa", "earn", "kamai", "bacha")) {
    return `Today at GK-1 you've made ${money(today.profit)} profit so far.\n\n• Sales: ${money(today.sales)}\n• GST to pay: −${money(today.gst)}\n• Ingredients used: −${money(today.foodCost)}\n• Today's bills & purchases: −${money(today.spend)}\n\nRent and salaries are counted in the monthly report.`;
  }
  if (has("forecast", "tomorrow", "kal", "predict", "next")) {
    const fc = forecastTomorrow(LIVE_OUTLET, c.menu, now);
    return `For ${fc.dayName} I expect about ${money(fc.sales)} in sales from ~${fc.orders} orders at GK-1.\n\nPrep for these top items:\n${fc.items.slice(0, 5).map((x) => `• ${x.item.name}: ~${x.qty}`).join("\n")}`;
  }
  if (has("sell", "sale", "revenue", "bikri", "becha", "today", "aaj")) {
    if (has("most", "best", "top", "popular", "item")) {
      const t = today.topItems.slice(0, 5);
      return `Top sellers today at GK-1:\n${t.map((x, i) => `${i + 1}. ${x.item.name} — ${x.qty} sold (${money(x.revenue)})`).join("\n")}`;
    }
    const y = outletHistory(LIVE_OUTLET, now, 1)[0];
    return `GK-1 has sold ${money(today.sales)} today from ${today.orders} orders (average bill ${money(today.avgBill)}).\n\nPayments: UPI ${money(today.payment.upi)}, Card ${money(today.payment.card)}, Cash ${money(today.payment.cash)}, Zomato/Swiggy ${money(today.payment.online)}.\n\nYesterday's full-day sales were ${money(y.sales)}.`;
  }
  if (has("item", "popular", "best seller", "bestseller", "top")) {
    const t = today.topItems.slice(0, 5);
    return `Top sellers today at GK-1:\n${t.map((x, i) => `${i + 1}. ${x.item.name} — ${x.qty} sold`).join("\n")}`;
  }
  if (has("stock", "order", "reorder", "re-order", "inventory", "khatam", "running out")) {
    const usage = dailyUsage(c.menu, now);
    const low = c.ingredients.filter((i) => i.stock <= i.reorderAt || daysLeft(i, usage) < 2);
    if (!low.length) return "All ingredients are above their re-order level. Nothing to order right now.";
    return `These need re-ordering:\n${low.map((i) => `• ${i.name}: ${fmtQty(i.stock, i.unit)} left${Number.isFinite(daysLeft(i, usage)) ? ` (≈${Math.max(0, daysLeft(i, usage)).toFixed(1)} days)` : ""} → order ${fmtQty(i.parLevel - i.stock, i.unit)}`).join("\n")}\n\nYou can raise a purchase order from the Stock page in one click.`;
  }
  if (has("outlet", "branch", "store", "best")) {
    const rows = OUTLETS.map((o) => ({ o, t: todaySnapshot(o.id, c, now) })).sort((a, b) => b.t.sales - a.t.sales);
    return `Sales so far today:\n${rows.map((r, i) => `${i + 1}. ${r.o.name} — ${money(r.t.sales)}`).join("\n")}\n\n${rows[0].o.name} is leading today.`;
  }
  if (has("absent", "staff", "attendance", "leave")) {
    const t0 = startOfDay(now);
    const marks = c.staff.map((x) => ({ x, m: c.attendance[x.id]?.[t0] ?? "present" }));
    const away = marks.filter((x) => x.m === "absent" || x.m === "leave");
    const late = marks.filter((x) => x.m === "late");
    return `${marks.length - away.length} of ${marks.length} staff are in today.\n${away.length ? `\nAbsent / on leave: ${away.map((a) => a.x.name).join(", ")}` : ""}${late.length ? `\nCame late: ${late.map((a) => a.x.name).join(", ")}` : ""}`;
  }
  if (has("vendor", "owe", "due", "pay", "udhaar", "baki")) {
    const due = c.vendors.map((v) => ({ v, due: c.bills.filter((b) => b.vendorId === v.id).reduce((s, b) => s + b.amount - b.paid, 0) })).filter((x) => x.due > 0).sort((a, b) => b.due - a.due);
    return `You owe ${money(due.reduce((s, x) => s + x.due, 0))} to vendors:\n${due.map((x) => `• ${x.v.name}: ${money(x.due)}`).join("\n")}`;
  }
  if (has("expense", "spend", "kharcha", "cost")) {
    const t0 = startOfDay(now) - 29 * DAY;
    const by = new Map<string, number>();
    c.expenses.filter((e) => e.date >= t0).forEach((e) => by.set(e.category, (by.get(e.category) ?? 0) + e.amount));
    const rows = [...by.entries()].sort((a, b) => b[1] - a[1]);
    return `GK-1 spending in the last 30 days:\n${rows.map(([k, v]) => `• ${k}: ${money(v)}`).join("\n")}\n\nBiggest cost: ${rows[0][0]}.`;
  }
  if (has("customer", "review", "rating")) {
    const avg = c.reviews.reduce((s, r) => s + r.rating, 0) / c.reviews.length;
    return `Average rating is ${avg.toFixed(1)}★ from ${c.reviews.length} recent reviews. ${c.reviews.filter((r) => !r.replied).length} are waiting for a reply.\nYou have ${c.customers.length} loyalty members; ${c.customers.filter((x) => x.tier === "Gold").length} are Gold.`;
  }
  return `I can answer questions about sales, profit, stock, staff, vendors, outlets, customers and tomorrow's forecast. Try: "${SUGGESTED_QUESTIONS[Math.floor(Math.random() * SUGGESTED_QUESTIONS.length)]}"`;
}

/* ------------------------- Data snapshot for Gemini ------------------------- */

/** A plain-text summary of the café's live data, sent to Gemini with each question. */
export function buildDataSnapshot(c: AIContext, now = Date.now()): string {
  const today = todaySnapshot(LIVE_OUTLET, c, now);
  const y = outletHistory(LIVE_OUTLET, now, 1)[0];
  const usage = dailyUsage(c.menu, now);
  const fc = forecastTomorrow(LIVE_OUTLET, c.menu, now);
  const t0 = startOfDay(now);
  const L: string[] = [];

  L.push(`Current time: ${new Date(now).toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short" })}`);
  L.push(`\n## GK-1 Flagship (live outlet) — today so far`);
  L.push(`Sales ${money(today.sales)} from ${today.orders} orders, average bill ${money(today.avgBill)}. GST to pay ${money(today.gst)}, ingredients used ${money(today.foodCost)}, today's bills/purchases ${money(today.spend)}, profit so far ${money(today.profit)} (rent & salaries counted monthly).`);
  L.push(`Payments: UPI ${money(today.payment.upi)}, Card ${money(today.payment.card)}, Cash ${money(today.payment.cash)}, Zomato/Swiggy ${money(today.payment.online)}.`);
  L.push(`Channels: ${Object.entries(today.channel).map(([k, v]) => `${k} ${money(v)}`).join(", ")}.`);
  L.push(`Yesterday's full-day sales: ${money(y.sales)} from ${y.orders} orders.`);
  L.push(`Top sellers today: ${today.topItems.slice(0, 8).map((x) => `${x.item.name} ×${x.qty} (${money(x.revenue)})`).join("; ") || "none yet"}.`);

  L.push(`\n## Tomorrow's forecast (GK-1)`);
  L.push(`${fc.dayName}: ~${money(fc.sales)} from ~${fc.orders} orders (${Math.round((fc.ratio - 1) * 100)}% vs average day). Prep: ${fc.items.slice(0, 8).map((x) => `${x.item.name} ~${x.qty}`).join(", ")}.`);

  L.push(`\n## All outlets — sales today`);
  OUTLETS.forEach((o) => L.push(`- ${o.name} (${o.city}, manager ${o.manager}, rent ${money(o.rent)}/month): ${money(todaySnapshot(o.id, c, now).sales)}`));

  L.push(`\n## Stock (GK-1)`);
  c.ingredients.forEach((i) => {
    const d = daysLeft(i, usage);
    const v = c.vendors.find((x) => x.id === i.vendorId)?.name ?? "—";
    L.push(`- ${i.name}: ${fmtQty(i.stock, i.unit)} left${Number.isFinite(d) ? `, ~${Math.max(0, d).toFixed(1)} days` : ""}; re-order at ${fmtQty(i.reorderAt, i.unit)}, ideal ${fmtQty(i.parLevel, i.unit)}; vendor ${v}${i.stock <= i.reorderAt || d < 2 ? " ⚠ NEEDS RE-ORDER" : ""}`);
  });

  L.push(`\n## Menu`);
  L.push(c.menu.map((m) => `${m.name} ${money(m.price)}${m.available ? "" : " (sold out)"}`).join("; "));

  L.push(`\n## Staff today (GK-1)`);
  c.staff.forEach((s) => L.push(`- ${s.name}, ${s.role}: ${c.attendance[s.id]?.[t0] ?? "present"}`));

  L.push(`\n## Vendors — money owed`);
  c.vendors.forEach((v) => {
    const bills = c.bills.filter((b) => b.vendorId === v.id && b.amount > b.paid);
    const due = bills.reduce((s, b) => s + b.amount - b.paid, 0);
    const overdue = bills.filter((b) => now - b.date > v.paymentTermsDays * DAY).reduce((s, b) => s + b.amount - b.paid, 0);
    if (due > 0) L.push(`- ${v.name}: ${money(due)} due${overdue > 0 ? ` (${money(overdue)} overdue)` : ""}, credit period ${v.paymentTermsDays} days`);
  });

  L.push(`\n## GK-1 expenses, last 30 days`);
  const by = new Map<string, number>();
  c.expenses.filter((e) => e.date >= t0 - 29 * DAY).forEach((e) => by.set(e.category, (by.get(e.category) ?? 0) + e.amount));
  [...by.entries()].sort((a, b) => b[1] - a[1]).forEach(([k, v]) => L.push(`- ${k}: ${money(v)}`));

  L.push(`\n## Customers & reviews`);
  const avg = c.reviews.reduce((s, r) => s + r.rating, 0) / Math.max(1, c.reviews.length);
  const lapsed = c.customers.filter((x) => x.visits >= 8 && now - x.lastVisit > 30 * DAY);
  L.push(`${c.customers.length} loyalty members (${c.customers.filter((x) => x.tier === "Gold").length} Gold). ${lapsed.length} regulars haven't visited in 30+ days${lapsed.length ? `: ${lapsed.slice(0, 5).map((x) => x.name).join(", ")}` : ""}.`);
  L.push(`Average rating ${avg.toFixed(1)}★ from ${c.reviews.length} reviews; ${c.reviews.filter((r) => !r.replied).length} unanswered.`);
  c.reviews.slice(0, 8).forEach((r) => L.push(`- ${r.rating}★ ${r.customer} on ${r.source}${r.replied ? "" : " (no reply yet)"}: "${r.text}"`));

  L.push(`\n## Current alerts & suggestions`);
  generateInsights(c, now).forEach((i) => L.push(`- [${i.kind}] ${i.title}: ${i.detail}`));

  return L.join("\n");
}
