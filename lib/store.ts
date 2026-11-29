"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DAY, RECIPES, SEED_INGREDIENTS, SEED_MENU, SEED_STAFF, SEED_VENDORS, seedAttendance, seedBills,
  seedCustomers, seedDayCloses, seedExpenses, seedOrders, seedPurchaseOrders, seedReviews,
  seedWastage, startOfDay, bizDayStart,
} from "./data";
import type {
  AttendanceMark, Channel, Customer, DayClose, Expense, Ingredient, MenuItem, Order, OrderLine,
  OrderStatus, PayMode, PurchaseOrder, Review, Role, StaffMember, Vendor, VendorBill, WastageEntry,
} from "./types";
import { orderTotals } from "./utils";

export interface Toast {
  id: number;
  text: string;
  tone: "good" | "warn" | "info";
}

interface Data {
  seededFor: number;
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
  wastage: WastageEntry[];
  purchaseOrders: PurchaseOrder[];
  dayCloses: DayClose[];
  openingCash: number;
}

interface State extends Data {
  session: { role: Role; name: string } | null;
  outletView: string; // "all" or outlet id — for analytics pages
  tourSeen: boolean;
  toasts: Toast[];

  login: (role: Role, name: string) => void;
  logout: () => void;
  setOutletView: (id: string) => void;
  setTourSeen: (v: boolean) => void;
  toast: (text: string, tone?: Toast["tone"]) => void;
  dismissToast: (id: number) => void;

  placeOrder: (o: { tableId: string | null; channel: Channel; lines: OrderLine[]; takenBy: string; customerId?: string }) => Order;
  addToOrder: (orderId: string, lines: OrderLine[]) => void;
  setOrderStatus: (orderId: string, status: OrderStatus) => void;
  payOrder: (orderId: string, payment: PayMode, discountPct: number, customerId?: string) => void;
  cancelOrder: (orderId: string, reason: string, by: string) => void;
  moveTable: (orderId: string, toTableId: string) => void;

  toggleItem: (id: string) => void;
  updateItem: (id: string, patch: Partial<MenuItem>) => void;
  addItem: (item: MenuItem) => void;

  adjustStock: (ingredientId: string, delta: number) => void;
  updateIngredient: (id: string, patch: Partial<Ingredient>) => void;
  addWastage: (w: Omit<WastageEntry, "id" | "date">) => void;
  createPO: (vendorId: string, lines: { ingredientId: string; qty: number }[]) => void;
  receivePO: (id: string) => void;

  addExpense: (e: Omit<Expense, "id" | "date"> & { date?: number }) => void;
  deleteExpense: (id: string) => void;
  payBill: (billId: string, amount: number) => void;

  setAttendance: (staffId: string, date: number, mark: AttendanceMark) => void;
  addStaff: (s: Omit<StaffMember, "id">) => void;
  giveAdvance: (staffId: string, amount: number) => void;

  addCustomer: (c: Pick<Customer, "name" | "phone">) => Customer;
  replyReview: (id: string) => void;

  closeDay: (counted: number, expected: number, note: string, closedBy: string) => void;
  resetDemo: () => void;
}

function seed(now = Date.now()): Data {
  const orders = seedOrders(now);
  // Stock levels in SEED_INGREDIENTS are "after today's orders", so no deduction here.
  return {
    seededFor: bizDayStart(now),
    menu: SEED_MENU.map((x) => ({ ...x })),
    ingredients: SEED_INGREDIENTS.map((x) => ({ ...x })),
    orders,
    expenses: seedExpenses(now),
    vendors: SEED_VENDORS,
    bills: seedBills(now),
    staff: SEED_STAFF.map((x) => ({ ...x })),
    attendance: seedAttendance(now),
    customers: seedCustomers(now),
    reviews: seedReviews(now),
    wastage: seedWastage(now),
    purchaseOrders: seedPurchaseOrders(now),
    dayCloses: seedDayCloses(now),
    openingCash: 5000,
  };
}

function deduct(ingredients: Ingredient[], lines: OrderLine[], sign = 1) {
  const next = ingredients.map((i) => ({ ...i }));
  for (const l of lines) {
    for (const [iid, q] of RECIPES[l.itemId] ?? []) {
      const ing = next.find((i) => i.id === iid);
      if (ing) ing.stock = Math.max(0, Math.round((ing.stock - sign * q * l.qty) * 1000) / 1000);
    }
  }
  return next;
}

let toastId = 1;
const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...seed(),
      session: null,
      outletView: "gk1",
      tourSeen: false,
      toasts: [],

      login: (role, name) => set({ session: { role, name } }),
      logout: () => set({ session: null }),
      setOutletView: (id) => set({ outletView: id }),
      setTourSeen: (v) => set({ tourSeen: v }),
      toast: (text, tone = "good") => {
        const id = toastId++;
        set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }));
        setTimeout(() => get().dismissToast(id), 3800);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      placeOrder: ({ tableId, channel, lines, takenBy, customerId }) => {
        const s = get();
        const no = Math.max(1000, ...s.orders.map((o) => o.no)) + 1;
        const order: Order = { id: uid("o"), no, tableId, channel, lines, status: "new", createdAt: Date.now(), discountPct: 0, takenBy, customerId };
        const before = s.ingredients;
        const after = deduct(before, lines);
        set({ orders: [...s.orders, order], ingredients: after });
        const newlyLow = after.filter((i, idx) => i.stock <= i.reorderAt && before[idx].stock > before[idx].reorderAt);
        newlyLow.forEach((i) => get().toast(`Stock alert: ${i.name} is running low`, "warn"));
        return order;
      },
      addToOrder: (orderId, lines) =>
        set((s) => ({
          ingredients: deduct(s.ingredients, lines),
          orders: s.orders.map((o) => {
            if (o.id !== orderId) return o;
            const merged = o.lines.map((l) => ({ ...l }));
            for (const l of lines) {
              const ex = merged.find((m) => m.itemId === l.itemId && (m.note ?? "") === (l.note ?? ""));
              if (ex) ex.qty += l.qty;
              else merged.push({ ...l });
            }
            return { ...o, lines: merged, status: o.status === "served" || o.status === "ready" ? "new" : o.status };
          }),
        })),
      setOrderStatus: (orderId, status) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? { ...o, status, readyAt: status === "ready" ? Date.now() : o.readyAt } : o)) })),
      payOrder: (orderId, payment, discountPct, customerId) =>
        set((s) => {
          const order = s.orders.find((o) => o.id === orderId)!;
          const { total } = orderTotals({ ...order, discountPct }, s.menu);
          const cid = customerId ?? order.customerId;
          return {
            orders: s.orders.map((o) => (o.id === orderId ? { ...o, status: "paid", payment, discountPct, paidAt: Date.now(), customerId: cid } : o)),
            customers: cid
              ? s.customers.map((c) => (c.id === cid ? { ...c, visits: c.visits + 1, spend: c.spend + total, points: c.points + Math.floor(total / 20), lastVisit: Date.now() } : c))
              : s.customers,
          };
        }),
      cancelOrder: (orderId, reason, by) =>
        set((s) => {
          const order = s.orders.find((o) => o.id === orderId)!;
          return {
            orders: s.orders.map((o) => (o.id === orderId ? { ...o, status: "cancelled", cancelReason: reason, cancelledBy: by, cancelledAt: Date.now() } : o)),
            ingredients: deduct(s.ingredients, order.lines, -1),
          };
        }),
      moveTable: (orderId, toTableId) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? { ...o, tableId: toTableId } : o)) })),

      toggleItem: (id) => set((s) => ({ menu: s.menu.map((m) => (m.id === id ? { ...m, available: !m.available } : m)) })),
      updateItem: (id, patch) => set((s) => ({ menu: s.menu.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
      addItem: (item) => set((s) => ({ menu: [...s.menu, item] })),

      adjustStock: (ingredientId, delta) =>
        set((s) => ({ ingredients: s.ingredients.map((i) => (i.id === ingredientId ? { ...i, stock: Math.max(0, Math.round((i.stock + delta) * 1000) / 1000) } : i)) })),
      updateIngredient: (id, patch) => set((s) => ({ ingredients: s.ingredients.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      addWastage: (w) => {
        set((s) => ({ wastage: [{ ...w, id: uid("w"), date: Date.now() }, ...s.wastage] }));
        get().adjustStock(w.ingredientId, -w.qty);
      },
      createPO: (vendorId, lines) =>
        set((s) => {
          const total = Math.round(lines.reduce((t, l) => t + (s.ingredients.find((i) => i.id === l.ingredientId)?.cost ?? 0) * l.qty, 0));
          const n = Math.max(2000, ...s.purchaseOrders.map((p) => Number(p.id.split("-")[1]) || 0)) + 1;
          return { purchaseOrders: [{ id: `PO-${n}`, vendorId, date: Date.now(), lines, status: "ordered", total }, ...s.purchaseOrders] };
        }),
      receivePO: (id) =>
        set((s) => {
          const po = s.purchaseOrders.find((p) => p.id === id)!;
          let ingredients = s.ingredients.map((i) => ({ ...i }));
          for (const l of po.lines) {
            const ing = ingredients.find((i) => i.id === l.ingredientId);
            if (ing) ing.stock = Math.round((ing.stock + l.qty) * 1000) / 1000;
          }
          return {
            ingredients,
            purchaseOrders: s.purchaseOrders.map((p) => (p.id === id ? { ...p, status: "received" } : p)),
            bills: [{ id: uid("b"), vendorId: po.vendorId, date: Date.now(), amount: po.total, paid: 0, note: `Goods received — ${po.id}` }, ...s.bills],
          };
        }),

      addExpense: (e) => set((s) => ({ expenses: [{ ...e, id: uid("e"), date: e.date ?? Date.now() }, ...s.expenses] })),
      deleteExpense: (id) => set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) })),
      payBill: (billId, amount) =>
        set((s) => ({ bills: s.bills.map((b) => (b.id === billId ? { ...b, paid: Math.min(b.amount, b.paid + amount) } : b)) })),

      setAttendance: (staffId, date, mark) =>
        set((s) => ({ attendance: { ...s.attendance, [staffId]: { ...s.attendance[staffId], [date]: mark } } })),
      addStaff: (st) =>
        set((s) => {
          const id = uid("s");
          return { staff: [...s.staff, { ...st, id }], attendance: { ...s.attendance, [id]: { [startOfDay(Date.now())]: "present" } } };
        }),
      giveAdvance: (staffId, amount) => set((s) => ({ staff: s.staff.map((x) => (x.id === staffId ? { ...x, advance: x.advance + amount } : x)) })),

      addCustomer: ({ name, phone }) => {
        const c: Customer = { id: uid("c"), name, phone, visits: 0, spend: 0, points: 0, lastVisit: Date.now(), favourite: "—", birthday: "", tier: "Regular" };
        set((s) => ({ customers: [c, ...s.customers] }));
        return c;
      },
      replyReview: (id) => set((s) => ({ reviews: s.reviews.map((r) => (r.id === id ? { ...r, replied: true } : r)) })),

      closeDay: (counted, expected, note, closedBy) =>
        set((s) => ({ dayCloses: [{ id: uid("dc"), date: Date.now(), expected, counted, note, closedBy }, ...s.dayCloses] })),

      resetDemo: () => set({ ...seed(), outletView: "gk1" }),
    }),
    {
      name: "wafflesome-hq-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { toasts, ...rest } = s;
        return rest;
      },
      merge: (persisted, current) => {
        const p = persisted as Partial<State> | undefined;
        // Demo data is "today's" data — refresh it when a new day starts.
        if (!p || p.seededFor !== bizDayStart(Date.now())) {
          return { ...current, session: p?.session ?? null, tourSeen: p?.tourSeen ?? false };
        }
        return { ...current, ...p, toasts: [] };
      },
    },
  ),
);

/* ------------------------------ Derived helpers ----------------------------- */

export const todayStart = () => bizDayStart(Date.now());

export function isToday(t: number) {
  return t >= todayStart() && t < todayStart() + DAY;
}
