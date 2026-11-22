import type { Ingredient, MenuItem, Order } from "./types";

export const GST_RATE = 0.05;

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function money(n: number) {
  return `₹${inr.format(Math.round(n))}`;
}

/** Short money: ₹1.2L, ₹12.4K — easier for owners to read at a glance. */
export function moneyShort(n: number) {
  const a = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(2)} L`;
  if (a >= 1e3) return `${sign}₹${(a / 1e3).toFixed(1)}K`;
  return `${sign}₹${Math.round(a)}`;
}

export function num(n: number, digits = 0) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }).format(n);
}

export function pct(n: number, digits = 0) {
  return `${(n * 100).toFixed(digits)}%`;
}

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function timeOf(t: number) {
  return new Date(t).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export function dateOf(t: number, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return new Date(t).toLocaleDateString("en-IN", opts);
}

export function minsSince(t: number, now = Date.now()) {
  return Math.max(0, Math.floor((now - t) / 60_000));
}

export function agoLabel(t: number, now = Date.now()) {
  const m = minsSince(t, now);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d > 1 ? "s" : ""} ago`;
}

export function orderTotals(o: Pick<Order, "lines" | "discountPct">, menu: MenuItem[]) {
  const subtotal = o.lines.reduce((s, l) => s + (menu.find((m) => m.id === l.itemId)?.price ?? 0) * l.qty, 0);
  const discount = Math.round((subtotal * o.discountPct) / 100);
  const taxable = subtotal - discount;
  const gst = Math.round(taxable * GST_RATE);
  return { subtotal, discount, gst, total: taxable + gst, net: taxable };
}

export function stockLevel(i: Ingredient): "out" | "low" | "ok" {
  if (i.stock <= 0.0001) return "out";
  if (i.stock <= i.reorderAt) return "low";
  return "ok";
}

export function fmtQty(q: number, unit: string) {
  const v = unit === "pcs" ? Math.round(q) : Math.round(q * 100) / 100;
  return `${num(v, 2)} ${unit}`;
}

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
